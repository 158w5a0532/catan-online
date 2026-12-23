import { DurableObject } from "cloudflare:workers";
import {
  createInitialRoomState,
  createPlayer,
  generateBoard,
  swapBoardTiles,
  swapBoardNumbers,
  startGame,
  applyAction,
  serializeStateForPlayer,
  addLog,
  addChat,
  getPlayer,
  getActivePlayer,
} from "./gameEngine.js";
import {
  chooseBotAction,
  chooseBotDiscard,
  evaluateBotTradeResponse,
} from "./botAI.js";

const BOT_NAMES = ["Bot Ada", "Bot Alan", "Bot Grace", "Bot Linus"];
const IDLE_CLEANUP_MS = 6 * 60 * 60 * 1000; // 6 hours of zero connected humans -> delete room SQLite data
const CHAT_COOLDOWN_MS = 1000; // 1 message per second per player

export class CatanRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.state = null;
    this.lastChatAt = new Map();
  }

  async loadState(roomCode = "ROOM") {
    if (!this.state) {
      const saved = await this.ctx.storage.get("state");
      this.state = saved || createInitialRoomState(roomCode);
      if (!this.state.chat) this.state.chat = [];
      if (this.state.phase === "LOBBY" && !this.state.board) this.state.board = generateBoard();
    }
    return this.state;
  }

  async saveState() {
    if (this.state) {
      this.state.lastActivity = Date.now();
      await this.ctx.storage.put("state", this.state);
    }
  }

  ensureActiveHost() {
    if (!this.state) return;
    const currentHost = this.state.players.find((p) => p.id === this.state.hostId);
    if (currentHost && !currentHost.isBot && currentHost.connected) return;
    const nextHuman = this.state.players.find((p) => !p.isBot && p.connected);
    if (nextHuman && nextHuman.id !== this.state.hostId) {
      this.state.hostId = nextHuman.id;
      addLog(this.state, `${nextHuman.name} is now the room host.`);
    }
  }

  async fetch(request) {
    const url = new URL(request.url);

    // Preflight join check (returns clear JSON reason if room is full or already started)
    if (url.pathname === "/check") {
      const roomCode = (url.searchParams.get("room") || "CATAN").toUpperCase();
      const token = url.searchParams.get("token") || "";
      const utcDay = url.searchParams.get("utcDay") || "";
      await this.loadState(roomCode);
      if (this.state.createdUtcDay && utcDay && this.state.createdUtcDay !== utcDay) {
        return Response.json({ ok: false, error: "This room expired at the end of the UTC day. Create a new room." }, { status: 410 });
      }
      if (!this.state.createdUtcDay && utcDay) this.state.createdUtcDay = utcDay;
      if (this.state.phase === "GAME_OVER" || this.state.usedForGame) {
        const existing = token ? this.state.players.find((p) => !p.isBot && p.token === token) : null;
        if (existing && this.state.phase === "GAME_OVER") {
          return Response.json({ ok: false, error: "This single-use room has completed. Create a new room." }, { status: 410 });
        }
        if (!existing) {
          return Response.json({ ok: false, error: "This room key has already been used or completed." }, { status: 410 });
        }
      }
      const existing = token ? this.state.players.find((p) => !p.isBot && p.token === token) : null;
      if (existing) return Response.json({ ok: true, reconnect: true });
      if (this.state.phase !== "LOBBY") {
        return Response.json({ ok: false, error: "That game has already started. Use a new room code." }, { status: 403 });
      }
      if (this.state.players.length >= 4) {
        return Response.json({ ok: false, error: "Room is full (4/4 players). Use a new room code." }, { status: 403 });
      }
      return Response.json({ ok: true });
    }

    const upgradeHeader = request.headers.get("Upgrade");
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const roomCode = (url.searchParams.get("room") || "CATAN").toUpperCase();
    const playerName = (url.searchParams.get("name") || "Player").trim().slice(0, 18) || "Player";
    const token = url.searchParams.get("token") || crypto.randomUUID();

    await this.loadState(roomCode);

    const utcDay = url.searchParams.get("utcDay") || "";
    if (this.state.createdUtcDay && utcDay && this.state.createdUtcDay !== utcDay) {
      return new Response("Room expired at UTC day end", { status: 410 });
    }
    if (!this.state.createdUtcDay && utcDay) this.state.createdUtcDay = utcDay;

    let player = this.state.players.find((p) => !p.isBot && p.token === token);

    if (!player) {
      if (this.state.phase === "GAME_OVER" || this.state.usedForGame) {
        return new Response("Single-use room already completed", { status: 410 });
      }
      if (this.state.phase !== "LOBBY") return new Response("Game already started", { status: 403 });
      if (this.state.players.length >= 4) return new Response("Room is full (max 4 players)", { status: 403 });
      const id = `p_${crypto.randomUUID().slice(0, 8)}`;
      player = createPlayer({
        id,
        token,
        name: playerName,
        isBot: false,
        colorIndex: this.state.players.length,
      });
      this.state.players.push(player);
      if (!this.state.hostId) this.state.hostId = player.id;
      addLog(this.state, `${player.name} joined the lobby.`);
    } else {
      player.connected = true;
      if (playerName && this.state.phase === "LOBBY") player.name = playerName;
    }

    this.ensureActiveHost();

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId: player.id, roomCode, inVoice: false, voiceMuted: false });

    await this.saveState();
    this.broadcastState();
    try {
      server.send(JSON.stringify({ type: "VOICE_STATE", peers: this.getVoicePeers() }));
    } catch {}
    await this.scheduleNextAlarm();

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


    // Cleanly leave room
    if (msg.type === "LEAVE_ROOM") {
      const idx = this.state.players.findIndex((p) => p.id === playerId);
      if (idx !== -1) {
        const p = this.state.players[idx];
        if (this.state.phase === "LOBBY") {
          this.state.players.splice(idx, 1);
          addLog(this.state, `${p.name} left the lobby.`);
        } else {
          p.connected = false;
          addLog(this.state, `${p.name} left the game.`);
        }
        this.ensureActiveHost();
        await this.saveState();
        this.broadcastState();
        await this.scheduleNextAlarm();
      }
      if (meta.inVoice) {
        ws.serializeAttachment({ ...meta, inVoice: false, voiceMuted: false });
        this.broadcastVoiceState();
      }
      try { ws.close(4002, "Left room"); } catch {}
      return;
    }

    // Heartbeat ping
    if (msg.type === "PING") {
      try { ws.send(JSON.stringify({ type: "PONG" })); } catch {}
      return;
    }

    // In-Game Group Voice Chat signaling (stored on WS attachment — ZERO SQLite writes!)
    if (msg.type === "VOICE_JOIN") {
      if (this.state.phase === "LOBBY") {
        return this.sendError(ws, "Voice call is available once the game starts.");
      }
      ws.serializeAttachment({ ...meta, inVoice: true, voiceMuted: !!msg.muted });
      this.broadcastVoiceState();
      return;
    }

    if (msg.type === "VOICE_MUTE") {
      if (meta.inVoice) {
        ws.serializeAttachment({ ...meta, voiceMuted: !!msg.muted });
        this.broadcastVoiceState();
      }
      return;
    }

    if (msg.type === "VOICE_LEAVE") {
      if (meta.inVoice) {
        ws.serializeAttachment({ ...meta, inVoice: false, voiceMuted: false });
        this.broadcastVoiceState();
      }
      return;
    }

    if (msg.type === "VOICE_OFFER" || msg.type === "VOICE_ANSWER" || msg.type === "VOICE_ICE") {
      if (!meta.inVoice || !msg.toPlayerId) return;
      this.sendToPlayer(msg.toPlayerId, {
        type: msg.type,
        fromPlayerId: playerId,
        sdp: msg.sdp || null,
        candidate: msg.candidate || null,
      });
      return;
    }

    // Live room chat with anti-spam rate limit
    if (msg.type === "CHAT") {
      const now = Date.now();
      const prev = this.lastChatAt.get(playerId) || 0;
      if (now - prev < CHAT_COOLDOWN_MS) {
        return this.sendError(ws, "Slow down — wait a second before sending another message.");
      }
      const player = getPlayer(this.state, playerId);
      const text = String(msg.text || "").trim();
      if (player && text) {
        this.lastChatAt.set(playerId, now);
        addChat(this.state, player, text);
        await this.saveState();
        this.broadcastState();
      }
      return;
    }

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

    if (msg.type === "REMOVE_BOT" || msg.type === "KICK_PLAYER") {
      if (this.state.phase !== "LOBBY") return this.sendError(ws, "Can only remove seats in the lobby.");
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can remove seats.");
      const targetId = msg.botId || msg.playerId;
      if (targetId === playerId) return this.sendError(ws, "You cannot remove yourself.");
      const idx = this.state.players.findIndex((p) => p.id === targetId);
      if (idx !== -1) {
        const removed = this.state.players.splice(idx, 1)[0];
        addLog(this.state, `${removed.name} was removed from the lobby.`);
        // Close kicked player's socket if open
        for (const s of this.ctx.getWebSockets()) {
          if (s.deserializeAttachment()?.playerId === targetId) {
            try { s.close(4001, "Removed from lobby"); } catch {}
          }
        }
        await this.saveState();
        this.broadcastState();
      }
      return;
    }

    // Mid-game Bot Takeover for a disconnected human (prevents permanent soft-locks!)
    if (msg.type === "REPLACE_WITH_BOT") {
      if (this.state.phase === "LOBBY" || this.state.phase === "GAME_OVER") {
        return this.sendError(ws, "Not during active gameplay.");
      }
      if (playerId !== this.state.hostId) {
        return this.sendError(ws, "Only the host can assign a bot takeover.");
      }
      const target = getPlayer(this.state, msg.targetPlayerId);
      if (!target || target.isBot || target.connected) {
        return this.sendError(ws, "Player is still connected or already a bot.");
      }
      target.isBot = true;
      target.connected = true;
      if (!target.name.includes("(Bot)")) target.name = `${target.name} (Bot)`;
      addLog(this.state, `🤖 AI Bot took over for disconnected player ${target.name}.`);
      await this.saveState();
      this.broadcastState();
      await this.scheduleNextAlarm();
      return;
    }


    if (msg.type === "SHUFFLE_BOARD") {
      if (this.state.phase !== "LOBBY") return this.sendError(ws, "Board can only be shuffled before starting.");
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can shuffle the board.");
      this.state.board = generateBoard();
      addLog(this.state, "Host shuffled the board layout.");
      await this.saveState();
      this.broadcastState();
      return;
    }

    if (msg.type === "SWAP_TILES") {
      if (this.state.phase !== "LOBBY") return this.sendError(ws, "Board can only be edited before starting.");
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can adjust board tiles.");
      const res = swapBoardTiles(this.state, Number(msg.hexIdA), Number(msg.hexIdB));
      if (res.error) return this.sendError(ws, res.error);
      await this.saveState();
      this.broadcastState();
      return;
    }

    if (msg.type === "SWAP_NUMBERS") {
      if (this.state.phase !== "LOBBY") return this.sendError(ws, "Board can only be edited before starting.");
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can adjust numbers.");
      const res = swapBoardNumbers(this.state, Number(msg.hexIdA), Number(msg.hexIdB));
      if (res.error) return this.sendError(ws, res.error);
      await this.saveState();
      this.broadcastState();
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
      await this.scheduleNextAlarm();
      return;
    }

    if (msg.type === "BACK_TO_LOBBY") {
      if (playerId !== this.state.hostId) return this.sendError(ws, "Only the host can reset to lobby.");
      this.state.phase = "LOBBY";
      this.state.board = generateBoard();
      this.state.winnerId = null;
      this.state.dice = null;
      this.state.lastProduction = null;
      this.state.activeTrade = null;
      this.state.pendingDiscards = [];
      this.state.stealTargets = [];
      this.state.freeRoadsLeft = 0;
      this.state.roundId = 0;
      this.state.diceRolledThisRound = [];
      this.state.chat = [];
      this.state.activityFeed = [];
      this.state.activitySeq = 0;
      for (const s of this.ctx.getWebSockets()) {
        const m = s.deserializeAttachment();
        if (m?.inVoice) s.serializeAttachment({ ...m, inVoice: false, voiceMuted: false });
      }
      addLog(this.state, "Returned to lobby.");
      await this.saveState();
      this.broadcastState();
      this.broadcastVoiceState();
      return;
    }

    const result = applyAction(this.state, playerId, msg);
    if (result.error) {
      this.sendError(ws, result.error);
      return;
    }

    await this.saveState();
    this.broadcastState();
    await this.scheduleNextAlarm();
  }

  async webSocketClose(ws) {
    const meta = ws.deserializeAttachment();
    if (!meta?.playerId) return;
    const wasInVoice = !!meta.inVoice;
    if (wasInVoice) {
      try { ws.serializeAttachment({ ...meta, inVoice: false, voiceMuted: false }); } catch {}
    }
    await this.loadState(meta.roomCode);
    const p = getPlayer(this.state, meta.playerId);
    if (p && !p.isBot) {
      // Only mark disconnected if no other socket for this same player is open
      const stillOpen = this.ctx.getWebSockets().some(
        (s) => s !== ws && s.deserializeAttachment()?.playerId === meta.playerId
      );
      if (!stillOpen) {
        p.connected = false;
        this.ensureActiveHost();
        await this.saveState();
        this.broadcastState();
        await this.scheduleNextAlarm();
      }
    }
    if (wasInVoice) {
      this.broadcastVoiceState();
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  async scheduleNextAlarm() {
    if (!this.state) return;

    const anyHumanConnected = this.state.players.some((p) => !p.isBot && p.connected);

    // If game is active and a bot needs to act, run bot alarm in 850ms
    if (this.state.phase !== "LOBBY" && this.state.phase !== "GAME_OVER" && anyHumanConnected) {
      const botNeedsDiscard = this.state.phase === "DISCARD" &&
        this.state.pendingDiscards.some((id) => getPlayer(this.state, id)?.isBot);

      const botNeedsTradeResponse = this.state.activeTrade && (
        this.state.activeTrade.kind === "port"
          ? !!getPlayer(this.state, this.state.activeTrade.portOwnerId)?.isBot
          : this.state.players.some(
              (p) =>
                p.isBot &&
                p.id !== this.state.activeTrade.fromPlayerId &&
                !this.state.activeTrade.declinedBy.includes(p.id)
            )
      );

      const active = getActivePlayer(this.state);
      const botNeedsRollOff = this.state.phase === "ROLL_OFF" &&
        (this.state.rollOffPending || []).some((id) => getPlayer(this.state, id)?.isBot);
      const botIsActive = (active?.isBot && this.state.phase !== "DISCARD") || botNeedsRollOff;

      const activeTradeFromBot = this.state.activeTrade &&
        getPlayer(this.state, this.state.activeTrade.fromPlayerId)?.isBot;

      if (botNeedsDiscard || botNeedsTradeResponse) {
        await this.ctx.storage.setAlarm(Date.now() + 850);
        return;
      }
      if (activeTradeFromBot) {
        const expiresAt = (this.state.activeTrade.createdAt || Date.now()) + 15000;
        await this.ctx.storage.setAlarm(Math.max(Date.now() + 500, expiresAt));
        return;
      }
      if (botIsActive) {
        await this.ctx.storage.setAlarm(Date.now() + 850);
        return;
      }
    }

    // If nobody is connected, schedule automatic storage cleanup after 6 hours
    if (!anyHumanConnected) {
      await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS);
    }
  }

  async alarm() {
    await this.loadState();
    if (!this.state) return;

    const anyHumanConnected = this.state.players.some((p) => !p.isBot && p.connected);
    if (!anyHumanConnected) {
      const idleFor = Date.now() - (this.state.lastActivity || 0);
      if (idleFor >= IDLE_CLEANUP_MS - 5000) {
        await this.ctx.storage.deleteAll();
        this.state = null;
      } else {
        await this.ctx.storage.setAlarm(Date.now() + (IDLE_CLEANUP_MS - idleFor));
      }
      return;
    }

    if (this.state.phase === "LOBBY" || this.state.phase === "GAME_OVER") return;

    let changed = false;

    if (this.state.phase === "DISCARD") {
      const botId = this.state.pendingDiscards.find((id) => getPlayer(this.state, id)?.isBot);
      if (botId) {
        const bot = getPlayer(this.state, botId);
        const res = applyAction(this.state, botId, { type: "DISCARD", resources: chooseBotDiscard(bot) });
        if (res.ok) changed = true;
      }
    } else if (this.state.activeTrade) {
      const bot = this.state.activeTrade.kind === "port"
        ? (getPlayer(this.state, this.state.activeTrade.portOwnerId)?.isBot
            ? getPlayer(this.state, this.state.activeTrade.portOwnerId)
            : null)
        : this.state.players.find(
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
      } else {
        const proposer = getPlayer(this.state, this.state.activeTrade.fromPlayerId);
        const ageMs = Date.now() - (this.state.activeTrade.createdAt || 0);
        if (proposer?.isBot && ageMs >= 14500) {
          addLog(this.state, `${proposer.name}'s trade offer expired.`);
          this.state.activeTrade = null;
          changed = true;
        }
      }
    } else {
      const active = getActivePlayer(this.state);
      if (active?.isBot) {
        const action = chooseBotAction(this.state);
        if (action) {
          const res = applyAction(this.state, active.id, action);
          if (res.ok) {
            changed = true;
          } else if (this.state.phase === "MAIN") {
            applyAction(this.state, active.id, { type: "END_TURN" });
            changed = true;
          }
        }
      }
    }

    if (changed) {
      await this.saveState();
      this.broadcastState();
      await this.scheduleNextAlarm();
    }
  }

  sendError(ws, message) {
    try { ws.send(JSON.stringify({ type: "ERROR", message })); } catch {}
  }

  getVoicePeers() {
    const byPlayer = new Map();
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment();
      if (meta?.playerId && meta.inVoice) {
        byPlayer.set(meta.playerId, { playerId: meta.playerId, muted: !!meta.voiceMuted });
      }
    }
    return [...byPlayer.values()];
  }

  broadcastVoiceState() {
    const payload = JSON.stringify({ type: "VOICE_STATE", peers: this.getVoicePeers() });
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(payload); } catch {}
    }
  }

  sendToPlayer(targetPlayerId, data) {
    const payload = JSON.stringify(data);
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment();
      if (meta?.playerId === targetPlayerId && meta.inVoice) {
        try { ws.send(payload); } catch {}
      }
    }
  }

  broadcastState() {
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment();
      if (!meta?.playerId) continue;
      try {
        ws.send(JSON.stringify({ type: "STATE", state: serializeStateForPlayer(this.state, meta.playerId) }));
      } catch {}
    }
  }
}
