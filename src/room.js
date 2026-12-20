import { DurableObject } from "cloudflare:workers";
import {
  createInitialRoomState,
  createPlayer,
  startGame,
  applyAction,
  serializeStateForPlayer,
  addLog,
  getPlayer,
  getActivePlayer,
} from "./gameEngine.js";
import {
  chooseBotAction,
  chooseBotDiscard,
  evaluateBotTradeResponse,
} from "./botAI.js";

const BOT_NAMES = ["Bot Ada", "Bot Alan", "Bot Grace", "Bot Linus"];

export class CatanRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.state = null;
  }

  async loadState(roomCode = "ROOM") {
    if (!this.state) {
      const saved = await this.ctx.storage.get("state");
      this.state = saved || createInitialRoomState(roomCode);
    }
    return this.state;
  }

  async saveState() {
    if (this.state) {
      await this.ctx.storage.put("state", this.state);
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    const upgradeHeader = request.headers.get("Upgrade");
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const roomCode = (url.searchParams.get("room") || "CATAN").toUpperCase();
    const playerName = (url.searchParams.get("name") || "Player").trim().slice(0, 18) || "Player";
    const token = url.searchParams.get("token") || crypto.randomUUID();

    await this.loadState(roomCode);

    // Find existing player by token (reconnection) or create new seat
    let player = this.state.players.find((p) => !p.isBot && p.token === token);

    if (!player) {
      if (this.state.phase !== "LOBBY") {
        return new Response("Game already started", { status: 403 });
      }
      if (this.state.players.length >= 4) {
        return new Response("Room is full (max 4 players)", { status: 403 });
      }
      const id = `p_${crypto.randomUUID().slice(0, 8)}`;
      player = createPlayer({
        id,
        token,
        name: playerName,
        isBot: false,
        colorIndex: this.state.players.length,
      });
      this.state.players.push(player);
      if (!this.state.hostId) {
        this.state.hostId = player.id;
      }
      addLog(this.state, `${player.name} joined the lobby.`);
    } else {
      player.connected = true;
      if (playerName && this.state.phase === "LOBBY") {
        player.name = playerName;
      }
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    // Hibernatable WebSocket API
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId: player.id, roomCode });

    await this.saveState();
    this.broadcastState();

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, rawMessage) {
    const meta = ws.deserializeAttachment();
    if (!meta?.playerId) return;

    await this.loadState(meta.roomCode);

    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }

    const playerId = meta.playerId;

    // Lobby controls (Host only)
    if (msg.type === "ADD_BOT") {
      if (this.state.phase !== "LOBBY") return this.sendError(ws, "Game already started.");
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can add AI bots.");
      if (this.state.players.length >= 4) return this.sendError(ws, "Room is full (4 players max).");

      const usedNames = new Set(this.state.players.map((p) => p.name));
      const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${this.state.players.length + 1}`;
      const bot = createPlayer({
        id: `bot_${crypto.randomUUID().slice(0, 6)}`,
        token: null,
        name: botName,
        isBot: true,
        colorIndex: this.state.players.length,
      });
      this.state.players.push(bot);
      addLog(this.state, `${bot.name} (AI) added to lobby.`);
      await this.saveState();
      this.broadcastState();
      return;
    }

    if (msg.type === "REMOVE_BOT") {
      if (this.state.phase !== "LOBBY") return this.sendError(ws, "Game already started.");
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can remove AI bots.");
      const idx = this.state.players.findIndex((p) => p.id === msg.botId && p.isBot);
      if (idx !== -1) {
        const removed = this.state.players.splice(idx, 1)[0];
        addLog(this.state, `${removed.name} removed from lobby.`);
        await this.saveState();
        this.broadcastState();
      }
      return;
    }

    if (msg.type === "START_GAME") {
      if (this.state.phase !== "LOBBY" && this.state.phase !== "GAME_OVER") {
        return this.sendError(ws, "Game already in progress.");
      }
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can start the game.");
      const res = startGame(this.state);
      if (res.error) return this.sendError(ws, res.error);
      await this.saveState();
      this.broadcastState();
      await this.scheduleBotIfNeeded();
      return;
    }

    if (msg.type === "BACK_TO_LOBBY") {
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can reset to lobby.");
      this.state.phase = "LOBBY";
      this.state.board = null;
      this.state.winnerId = null;
      addLog(this.state, "Returned to lobby.");
      await this.saveState();
      this.broadcastState();
      return;
    }

    // Gameplay actions
    const result = applyAction(this.state, playerId, msg);
    if (result.error) {
      this.sendError(ws, result.error);
      return;
    }

    await this.saveState();
    this.broadcastState();
    await this.scheduleBotIfNeeded();
  }

  async webSocketClose(ws) {
    const meta = ws.deserializeAttachment();
    if (!meta?.playerId) return;
    await this.loadState(meta.roomCode);
    const p = getPlayer(this.state, meta.playerId);
    if (p && !p.isBot) {
      p.connected = false;
      await this.saveState();
      this.broadcastState();
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  async scheduleBotIfNeeded() {
    if (!this.state || this.state.phase === "LOBBY" || this.state.phase === "GAME_OVER") return;

    const botNeedsDiscard = this.state.phase === "DISCARD" &&
      this.state.pendingDiscards.some((id) => getPlayer(this.state, id)?.isBot);

    const botNeedsTradeResponse = this.state.activeTrade &&
      this.state.players.some(
        (p) =>
          p.isBot &&
          p.id !== this.state.activeTrade.fromPlayerId &&
          !this.state.activeTrade.declinedBy.includes(p.id)
      );

    const active = getActivePlayer(this.state);
    const botIsActive = active?.isBot && this.state.phase !== "DISCARD";

    if (botNeedsDiscard || botNeedsTradeResponse || botIsActive) {
      await this.ctx.storage.setAlarm(Date.now() + 850);
    }
  }

  async alarm() {
    await this.loadState();
    if (!this.state || this.state.phase === "LOBBY" || this.state.phase === "GAME_OVER") return;

    let changed = false;

    // 1. Handle bot discards
    if (this.state.phase === "DISCARD") {
      const botId = this.state.pendingDiscards.find((id) => getPlayer(this.state, id)?.isBot);
      if (botId) {
        const bot = getPlayer(this.state, botId);
        const res = applyAction(this.state, botId, {
          type: "DISCARD",
          resources: chooseBotDiscard(bot),
        });
        if (res.ok) changed = true;
      }
    }
    // 2. Handle bot responses to a human's trade offer
    else if (this.state.activeTrade) {
      const bot = this.state.players.find(
        (p) =>
          p.isBot &&
          p.id !== this.state.activeTrade.fromPlayerId &&
          !this.state.activeTrade.declinedBy.includes(p.id)
      );
      if (bot) {
        const decision = evaluateBotTradeResponse(this.state, bot);
        if (decision) {
          const res = applyAction(this.state, bot.id, decision);
          if (res.ok) changed = true;
        }
      }
    }
    // 3. Handle active bot turn
    else {
      const active = getActivePlayer(this.state);
      if (active?.isBot) {
        const action = chooseBotAction(this.state);
        if (action) {
          const res = applyAction(this.state, active.id, action);
          if (res.ok) {
            changed = true;
          } else {
            // Fallback: end turn if bot ever picks an invalid main-phase action
            if (this.state.phase === "MAIN") {
              applyAction(this.state, active.id, { type: "END_TURN" });
              changed = true;
            }
          }
        }
      }
    }

    if (changed) {
      await this.saveState();
      this.broadcastState();
      await this.scheduleBotIfNeeded();
    }
  }

  sendError(ws, message) {
    try {
      ws.send(JSON.stringify({ type: "ERROR", message }));
    } catch {}
  }

  broadcastState() {
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment();
      if (!meta?.playerId) continue;
      try {
        ws.send(
          JSON.stringify({
            type: "STATE",
            state: serializeStateForPlayer(this.state, meta.playerId),
          })
        );
      } catch {}
    }
  }
}
