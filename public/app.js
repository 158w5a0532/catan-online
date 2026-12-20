const RESOURCES = ["wood", "brick", "sheep", "wheat", "ore"];
const RES_LABELS = { wood: "Wood", brick: "Brick", sheep: "Sheep", wheat: "Wheat", ore: "Ore" };
const TERRAIN_FILL = {
  wood: "#15803d",
  brick: "#c2410c",
  sheep: "#65a30d",
  wheat: "#ca8a04",
  ore: "#64748b",
  desert: "#d6b57c",
};
const DEV_LABELS = {
  knight: "Knight",
  vp: "Victory Point (+1)",
  road_building: "Road Building",
  year_of_plenty: "Year of Plenty",
  monopoly: "Monopoly",
};

let ws = null;
let state = null;
let buildMode = null; // null | "road" | "settlement" | "city"
let discardModalOpen = false;
let stealModalOpen = false;

const $ = (id) => document.getElementById(id);

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}

function showToast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add("hidden"), 3200);
}

function randomRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function getOrCreateToken(roomCode) {
  const key = `catan_token_${roomCode}`;
  let tok = localStorage.getItem(key);
  if (!tok) {
    tok = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2);
    localStorage.setItem(key, tok);
  }
  return tok;
}

function send(payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function connectToRoom(name, roomCode) {
  roomCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!name.trim()) {
    $("join-error").textContent = "Please enter your name.";
    return;
  }
  if (roomCode.length < 2) {
    $("join-error").textContent = "Room code must be at least 2 characters.";
    return;
  }
  $("join-error").textContent = "";
  localStorage.setItem("catan_name", name.trim());

  const token = getOrCreateToken(roomCode);
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${proto}//${location.host}/api/room/${encodeURIComponent(roomCode)}/ws?name=${encodeURIComponent(name.trim())}&token=${encodeURIComponent(token)}`;

  const url = new URL(location.href);
  url.searchParams.set("room", roomCode);
  history.replaceState({}, "", url);

  ws = new WebSocket(wsUrl);
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "ERROR") {
      showToast(msg.message);
      return;
    }
    if (msg.type === "STATE") {
      state = msg.state;
      render();
    }
  };
  ws.onclose = () => {
    showToast("Disconnected from room. Refresh to reconnect.");
  };
}

// --- Initialization ---
(function init() {
  const params = new URLSearchParams(location.search);
  $("input-name").value = localStorage.getItem("catan_name") || "";
  $("input-room").value = (params.get("room") || randomRoomCode()).toUpperCase();

  $("btn-random-room").onclick = () => {
    $("input-room").value = randomRoomCode();
  };
  $("btn-join").onclick = () => {
    connectToRoom($("input-name").value, $("input-room").value);
  };
  $("btn-copy-link").onclick = () => {
    navigator.clipboard.writeText(location.href);
    showToast("Invite link copied!");
  };
  $("btn-add-bot").onclick = () => send({ type: "ADD_BOT" });
  $("btn-start-game").onclick = () => send({ type: "START_GAME" });

  $("btn-roll").onclick = () => send({ type: "ROLL_DICE" });
  $("btn-buy-dev").onclick = () => send({ type: "BUY_DEV_CARD" });
  $("btn-end-turn").onclick = () => {
    buildMode = null;
    send({ type: "END_TURN" });
  };
  $("btn-bank-trade").onclick = openBankTradeModal;
  $("btn-player-trade").onclick = openPlayerTradeModal;

  ["btn-build-road", "btn-build-settlement", "btn-build-city"].forEach((id) => {
    $(id).onclick = () => {
      const m = $(id).dataset.mode;
      buildMode = buildMode === m ? null : m;
      render();
    };
  });
})();

function getMe() {
  return state.players.find((p) => p.id === state.youId);
}

function getActive() {
  return state.players[state.turnIndex];
}

function render() {
  if (!state) return;
  if (state.phase === "LOBBY") {
    showScreen("lobby-screen");
    renderLobby();
  } else {
    showScreen("game-screen");
    renderGame();
  }
}

function renderLobby() {
  $("lobby-code").textContent = state.roomCode;
  const isHost = state.youId === state.hostId;
  $("host-controls").classList.toggle("hidden", !isHost);
  $("guest-wait-msg").classList.toggle("hidden", isHost);

  const list = $("lobby-seats");
  list.innerHTML = "";
  for (let i = 0; i < 4; i++) {
    const p = state.players[i];
    const div = document.createElement("div");
    div.className = "seat-item";
    if (p) {
      div.innerHTML = `
        <div class="seat-left">
          <span class="color-dot" style="background:${p.color}"></span>
          <strong>${escapeHtml(p.name)}</strong>
          ${p.id === state.hostId ? '<span class="tag host">Host</span>' : ""}
          ${p.isBot ? '<span class="tag bot">AI Bot</span>' : '<span class="tag">Human</span>'}
          ${p.id === state.youId ? '<span class="tag">You</span>' : ""}
        </div>
        <div>
          ${isHost && p.isBot ? `<button class="btn-secondary" data-remove="${p.id}">Remove</button>` : ""}
        </div>
      `;
    } else {
      div.innerHTML = `<div class="seat-left" style="color:var(--muted)">Empty Seat ${i + 1}</div>`;
    }
    list.appendChild(div);
  }

  list.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.onclick = () => send({ type: "REMOVE_BOT", botId: btn.dataset.remove });
  });

  $("btn-add-bot").disabled = state.players.length >= 4;
  $("btn-start-game").disabled = state.players.length < 3;
  $("btn-start-game").textContent =
    state.players.length < 3
      ? `Start Game (Need ${3 - state.players.length} more)`
      : `Start Game (${state.players.length} Players)`;
}

function renderGame() {
  const me = getMe();
  const active = getActive();
  const isMyTurn = active && active.id === state.youId;

  $("game-room-badge").textContent = state.roomCode;
  $("deck-badge").textContent = `Dev Deck: ${state.devDeckCount}`;

  // Phase banner
  const phaseNames = {
    SETUP_SETTLEMENT_1: `${active.name}: Place 1st Settlement`,
    SETUP_ROAD_1: `${active.name}: Place 1st Road`,
    SETUP_SETTLEMENT_2: `${active.name}: Place 2nd Settlement`,
    SETUP_ROAD_2: `${active.name}: Place 2nd Road`,
    PRE_ROLL: `${active.name}: Roll Dice`,
    DISCARD: `7 Rolled — Waiting for discards`,
    MOVE_ROBBER: `${active.name}: Move the Robber`,
    STEAL: `${active.name}: Choose who to steal from`,
    ROAD_BUILDING: `${active.name}: Place Free Road (${state.freeRoadsLeft} left)`,
    MAIN: `${active.name}'s Turn`,
    GAME_OVER: `Game Over — ${state.players.find((p) => p.id === state.winnerId)?.name || ""} Wins!`,
  };
  $("phase-banner").textContent = phaseNames[state.phase] || state.phase;

  // Dice
  const diceEl = $("dice-display");
  if (state.dice) {
    diceEl.innerHTML = `<div class="die">${state.dice[0]}</div><div class="die">${state.dice[1]}</div>`;
  } else {
    diceEl.innerHTML = "";
  }

  // Players list
  const pp = $("players-panel");
  pp.innerHTML = "";
  for (const p of state.players) {
    const card = document.createElement("div");
    card.className = `player-card ${p.id === active?.id ? "active-turn" : ""}`;
    card.innerHTML = `
      <div class="player-head">
        <span><span class="color-dot" style="background:${p.color};margin-right:6px"></span><strong>${escapeHtml(p.name)}</strong>${p.id === state.youId ? " (You)" : ""}</span>
        <strong>${p.vpVisible} VP</strong>
      </div>
      <div class="player-stats">
        <span>Cards: ${p.resourceCount}</span>
        <span>Devs: ${p.devCardCount}</span>
        <span>Knights: ${p.knightsPlayed}</span>
        ${state.longestRoadPlayerId === p.id ? '<span class="award-badge">Longest Road</span>' : ""}
        ${state.largestArmyPlayerId === p.id ? '<span class="award-badge">Largest Army</span>' : ""}
      </div>
    `;
    pp.appendChild(card);
  }

  // Log
  const logEl = $("game-log");
  logEl.innerHTML = state.log.map((l) => `<div class="log-entry">${escapeHtml(l.text)}</div>`).join("");
  logEl.scrollTop = logEl.scrollHeight;

  // My resources
  const resEl = $("my-resources");
  resEl.innerHTML = RESOURCES.map(
    (r) => `<div class="res-pill res-${r}">${RES_LABELS[r]}<span class="count">${me.resources[r]}</span></div>`
  ).join("");

  // Action buttons state
  const inMain = isMyTurn && state.phase === "MAIN";
  if (!inMain) buildMode = null;

  $("btn-roll").disabled = !(isMyTurn && state.phase === "PRE_ROLL");
  $("btn-build-road").disabled = !inMain;
  $("btn-build-settlement").disabled = !inMain;
  $("btn-build-city").disabled = !inMain;
  $("btn-buy-dev").disabled = !inMain || state.devDeckCount === 0;
  $("btn-bank-trade").disabled = !inMain;
  $("btn-player-trade").disabled = !inMain || !!state.activeTrade;
  $("btn-end-turn").disabled = !inMain;

  $("btn-build-road").classList.toggle("selected", buildMode === "road");
  $("btn-build-settlement").classList.toggle("selected", buildMode === "settlement");
  $("btn-build-city").classList.toggle("selected", buildMode === "city");

  // Dev cards
  const dcEl = $("my-dev-cards");
  if (!me.devCards || me.devCards.length === 0) {
    dcEl.innerHTML = `<div class="subtitle" style="margin:0;font-size:0.8rem">No development cards</div>`;
  } else {
    dcEl.innerHTML = "";
    me.devCards.forEach((c) => {
      const canPlay =
        isMyTurn &&
        !me.devCardPlayedThisTurn &&
        c.type !== "vp" &&
        c.boughtTurn < state.turnNumber &&
        (state.phase === "MAIN" || (state.phase === "PRE_ROLL" && c.type === "knight"));
      const row = document.createElement("div");
      row.className = "dev-card-item";
      row.innerHTML = `<span>${DEV_LABELS[c.type] || c.type}</span>`;
      if (c.type !== "vp") {
        const btn = document.createElement("button");
        btn.className = "btn-primary";
        btn.textContent = "Play";
        btn.disabled = !canPlay;
        btn.onclick = () => playDevCard(c.type);
        row.appendChild(btn);
      }
      dcEl.appendChild(row);
    });
  }

  // Active trade banner
  const tb = $("active-trade-box");
  if (state.activeTrade) {
    const tr = state.activeTrade;
    const fromP = state.players.find((p) => p.id === tr.fromPlayerId);
    const giveStr = formatResObj(tr.give);
    const wantStr = formatResObj(tr.want);
    tb.classList.remove("hidden");
    if (tr.fromPlayerId === state.youId) {
      tb.innerHTML = `
        <strong>Your Trade Offer</strong><br/>
        Give: ${giveStr}<br/>Want: ${wantStr}
        <div class="trade-box-actions">
          <button class="btn-danger" id="btn-cancel-trade">Cancel Offer</button>
        </div>
      `;
      $("btn-cancel-trade").onclick = () => send({ type: "CANCEL_TRADE" });
    } else if (tr.declinedBy.includes(state.youId)) {
      tb.innerHTML = `<strong>${escapeHtml(fromP.name)}'s Trade</strong> (Declined)`;
    } else {
      tb.innerHTML = `
        <strong>${escapeHtml(fromP.name)} Offers Trade</strong><br/>
        You Get: ${giveStr}<br/>You Give: ${wantStr}
        <div class="trade-box-actions">
          <button class="btn-primary" id="btn-accept-trade">Accept</button>
          <button class="btn-secondary" id="btn-decline-trade">Decline</button>
        </div>
      `;
      $("btn-accept-trade").onclick = () => send({ type: "RESPOND_TRADE", accept: true });
      $("btn-decline-trade").onclick = () => send({ type: "RESPOND_TRADE", accept: false });
    }
  } else {
    tb.classList.add("hidden");
  }

  // Modals for Discard / Steal / Game Over
  if (state.phase === "DISCARD" && state.pendingDiscards.includes(state.youId)) {
    if (!discardModalOpen) openDiscardModal();
  } else if (discardModalOpen) {
    discardModalOpen = false;
    closeModal();
  }

  if (state.phase === "STEAL" && isMyTurn) {
    if (!stealModalOpen) openStealModal();
  } else if (stealModalOpen) {
    stealModalOpen = false;
    closeModal();
  }

  if (state.phase === "GAME_OVER") {
    openGameOverModal();
  }

  renderBoard(isMyTurn);
}

function renderBoard(isMyTurn) {
  const svg = $("board-svg");
  const board = state.board;
  if (!board) return;

  const R = 60;
  let html = "";

  // 1. Ports
  for (const p of board.ports) {
    const v1 = board.vertices[p.v1];
    const v2 = board.vertices[p.v2];
    const label = p.type === "3:1" ? "3:1" : `2:1 ${p.type.slice(0, 2).toUpperCase()}`;
    html += `
      <line x1="${p.x}" y1="${p.y}" x2="${v1.x}" y2="${v1.y}" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="3 3" />
      <line x1="${p.x}" y1="${p.y}" x2="${v2.x}" y2="${v2.y}" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="3 3" />
      <circle cx="${p.x}" cy="${p.y}" r="18" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5" />
      <text x="${p.x}" y="${p.y + 4}" text-anchor="middle" fill="#fef3c7" font-size="9" font-weight="700">${label}</text>
    `;
  }

  // 2. Hexes
  const canMoveRobber = isMyTurn && state.phase === "MOVE_ROBBER";
  for (const h of board.hexes) {
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k + 30);
      pts.push(`${(h.x + R * Math.cos(a)).toFixed(1)},${(h.y + R * Math.sin(a)).toFixed(1)}`);
    }
    const isRobber = h.id === board.robberHexId;
    const clickable = canMoveRobber && !isRobber ? `class="hex-clickable" data-hex="${h.id}"` : "";
    const numColor = h.number === 6 || h.number === 8 ? "#dc2626" : "#0f172a";

    html += `<g ${clickable}>
      <polygon points="${pts.join(" ")}" fill="${TERRAIN_FILL[h.terrain]}" stroke="#f8fafc" stroke-width="2.5" />
      <text x="${h.x}" y="${h.y - 24}" text-anchor="middle" fill="rgba(255,255,255,0.85)" font-size="9" font-weight="700">${h.terrain.toUpperCase()}</text>
    `;
    if (h.number) {
      html += `
        <circle cx="${h.x}" cy="${h.y + 2}" r="16" fill="#fef3c7" stroke="#78350f" stroke-width="1.5" />
        <text x="${h.x}" y="${h.y + 7}" text-anchor="middle" fill="${numColor}" font-size="14" font-weight="800">${h.number}</text>
      `;
    }
    if (isRobber) {
      html += `
        <circle cx="${h.x + 22}" cy="${h.y + 18}" r="12" fill="#111827" stroke="#f59e0b" stroke-width="2" />
        <text x="${h.x + 22}" y="${h.y + 22}" text-anchor="middle" fill="#f59e0b" font-size="12" font-weight="800">R</text>
      `;
    }
    html += `</g>`;
  }

  // 3. Built Roads
  for (const e of board.edges) {
    if (!e.road) continue;
    const v1 = board.vertices[e.v1];
    const v2 = board.vertices[e.v2];
    const owner = state.players.find((p) => p.id === e.road.playerId);
    html += `
      <line x1="${v1.x}" y1="${v1.y}" x2="${v2.x}" y2="${v2.y}" stroke="#0f172a" stroke-width="10" stroke-linecap="round" />
      <line x1="${v1.x}" y1="${v1.y}" x2="${v2.x}" y2="${v2.y}" stroke="${owner.color}" stroke-width="6" stroke-linecap="round" />
    `;
  }

  // 4. Clickable Road Targets
  const showRoadTargets =
    isMyTurn &&
    (state.phase === "SETUP_ROAD_1" ||
      state.phase === "SETUP_ROAD_2" ||
      state.phase === "ROAD_BUILDING" ||
      (state.phase === "MAIN" && buildMode === "road"));

  if (showRoadTargets) {
    const isSetup = state.phase === "SETUP_ROAD_1" || state.phase === "SETUP_ROAD_2";
    for (const e of board.edges) {
      if (!clientEdgeLegal(e, state.youId, isSetup ? state.lastSetupVertexId : null)) continue;
      const v1 = board.vertices[e.v1];
      const v2 = board.vertices[e.v2];
      html += `<line class="edge-target" data-edge="${e.id}" x1="${v1.x}" y1="${v1.y}" x2="${v2.x}" y2="${v2.y}" />`;
    }
  }

  // 5. Built Settlements & Cities
  for (const v of board.vertices) {
    if (!v.building) continue;
    const owner = state.players.find((p) => p.id === v.building.playerId);
    if (v.building.type === "settlement") {
      html += `<polygon points="${v.x},${v.y - 11} ${v.x + 10},${v.y - 2} ${v.x + 10},${v.y + 9} ${v.x - 10},${v.y + 9} ${v.x - 10},${v.y - 2}" fill="${owner.color}" stroke="#fff" stroke-width="2" />`;
    } else {
      html += `<rect x="${v.x - 12}" y="${v.y - 12}" width="24" height="24" rx="4" fill="${owner.color}" stroke="#fde047" stroke-width="2.5" />
               <text x="${v.x}" y="${v.y + 4}" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">C</text>`;
    }
  }

  // 6. Clickable Vertex Targets (Settlement or City)
  const showSettlementTargets =
    isMyTurn &&
    (state.phase === "SETUP_SETTLEMENT_1" ||
      state.phase === "SETUP_SETTLEMENT_2" ||
      (state.phase === "MAIN" && buildMode === "settlement"));

  if (showSettlementTargets) {
    const isSetup = state.phase === "SETUP_SETTLEMENT_1" || state.phase === "SETUP_SETTLEMENT_2";
    for (const v of board.vertices) {
      if (!clientVertexLegal(v, state.youId, isSetup)) continue;
      html += `<circle class="node-target" data-vertex="${v.id}" cx="${v.x}" cy="${v.y}" r="9" />`;
    }
  }

  if (isMyTurn && state.phase === "MAIN" && buildMode === "city") {
    for (const v of board.vertices) {
      if (v.building?.playerId === state.youId && v.building.type === "settlement") {
        html += `<circle class="node-target" data-city="${v.id}" cx="${v.x}" cy="${v.y}" r="13" />`;
      }
    }
  }

  svg.innerHTML = html;

  // Bind SVG clicks
  svg.querySelectorAll("[data-hex]").forEach((el) => {
    el.onclick = () => send({ type: "MOVE_ROBBER", hexId: Number(el.dataset.hex) });
  });
  svg.querySelectorAll("[data-vertex]").forEach((el) => {
    el.onclick = () => {
      buildMode = null;
      send({ type: "PLACE_SETTLEMENT", vertexId: Number(el.dataset.vertex) });
    };
  });
  svg.querySelectorAll("[data-edge]").forEach((el) => {
    el.onclick = () => {
      buildMode = null;
      send({ type: "PLACE_ROAD", edgeId: Number(el.dataset.edge) });
    };
  });
  svg.querySelectorAll("[data-city]").forEach((el) => {
    el.onclick = () => {
      buildMode = null;
      send({ type: "UPGRADE_CITY", vertexId: Number(el.dataset.city) });
    };
  });

  // Hint pill
  const hint = $("board-hint");
  let hintText = "";
  if (showSettlementTargets) hintText = "Click a glowing intersection to place your settlement.";
  else if (showRoadTargets) hintText = "Click a glowing edge to place your road.";
  else if (canMoveRobber) hintText = "Click any other hex to move the Robber.";
  else if (buildMode === "city") hintText = "Click one of your settlements to upgrade to a City.";
  hint.textContent = hintText;
  hint.classList.toggle("hidden", !hintText);
}

// Client-side visual highlight helpers (server still enforces all rules!)
function clientVertexLegal(v, playerId, isSetup) {
  if (v.building) return false;
  if (v.adjVertices.some((id) => state.board.vertices[id].building)) return false;
  if (isSetup) return true;
  return v.adjEdges.some((eId) => state.board.edges[eId].road?.playerId === playerId);
}

function clientEdgeLegal(e, playerId, setupVertexId) {
  if (e.road) return false;
  if (setupVertexId !== null) return e.v1 === setupVertexId || e.v2 === setupVertexId;
  for (const vId of [e.v1, e.v2]) {
    const v = state.board.vertices[vId];
    if (v.building?.playerId === playerId) return true;
    if (v.building && v.building.playerId !== playerId) continue;
    if (v.adjEdges.some((adj) => adj !== e.id && state.board.edges[adj].road?.playerId === playerId)) return true;
  }
  return false;
}

// --- Modals ---
function openModal(html) {
  $("modal-box").innerHTML = html;
  $("modal-backdrop").classList.remove("hidden");
}
function closeModal() {
  $("modal-backdrop").classList.add("hidden");
}

function openBankTradeModal() {
  const me = getMe();
  const options = RESOURCES.map((r) => {
    let rate = 4;
    for (const v of state.board.vertices) {
      if (v.building?.playerId === state.youId && v.port) {
        if (v.port === r) rate = 2;
        else if (v.port === "3:1") rate = Math.min(rate, 3);
      }
    }
    return `<option value="${r}">${RES_LABELS[r]} (${rate}:1 — you have ${me.resources[r]})</option>`;
  }).join("");

  const recvOpts = RESOURCES.map((r) => `<option value="${r}">${RES_LABELS[r]}</option>`).join("");

  openModal(`
    <h3>Bank / Port Trade</h3>
    <label>Give<select id="bt-give">${options}</select></label>
    <label>Receive (1 card)<select id="bt-recv">${recvOpts}</select></label>
    <div class="modal-actions">
      <button class="btn-secondary" id="m-cancel">Cancel</button>
      <button class="btn-primary" id="m-confirm">Trade</button>
    </div>
  `);
  $("m-cancel").onclick = closeModal;
  $("m-confirm").onclick = () => {
    send({ type: "BANK_TRADE", give: $("bt-give").value, receive: $("bt-recv").value });
    closeModal();
  };
}

function openPlayerTradeModal() {
  const me = getMe();
  const rows = (prefix, maxFromMe) =>
    RESOURCES.map(
      (r) => `<div class="modal-row">
        <span>${RES_LABELS[r]}${maxFromMe ? ` (have ${me.resources[r]})` : ""}</span>
        <input type="number" min="0" max="${maxFromMe ? me.resources[r] : 10}" value="0" id="${prefix}-${r}" />
      </div>`
    ).join("");

  openModal(`
    <h3>Propose Player Trade</h3>
    <p class="subtitle" style="margin-bottom:8px">You Give:</p>
    ${rows("pt-g", true)}
    <p class="subtitle" style="margin:10px 0 8px">You Want:</p>
    ${rows("pt-w", false)}
    <div class="modal-actions">
      <button class="btn-secondary" id="m-cancel">Cancel</button>
      <button class="btn-primary" id="m-confirm">Send Offer</button>
    </div>
  `);
  $("m-cancel").onclick = closeModal;
  $("m-confirm").onclick = () => {
    const give = {};
    const want = {};
    RESOURCES.forEach((r) => {
      give[r] = Number($(`pt-g-${r}`).value || 0);
      want[r] = Number($(`pt-w-${r}`).value || 0);
    });
    send({ type: "OFFER_TRADE", give, want });
    closeModal();
  };
}

function openDiscardModal() {
  discardModalOpen = true;
  const me = getMe();
  const total = RESOURCES.reduce((s, r) => s + me.resources[r], 0);
  const req = Math.floor(total / 2);

  openModal(`
    <h3>7 Rolled — Discard ${req} Cards</h3>
    <p class="subtitle">Select exactly ${req} cards to discard.</p>
    ${RESOURCES.map(
      (r) => `<div class="modal-row">
        <span>${RES_LABELS[r]} (have ${me.resources[r]})</span>
        <input type="number" min="0" max="${me.resources[r]}" value="0" id="disc-${r}" />
      </div>`
    ).join("")}
    <div class="modal-actions">
      <button class="btn-primary" id="m-disc-confirm">Discard ${req} Cards</button>
    </div>
  `);

  $("m-disc-confirm").onclick = () => {
    const resources = {};
    RESOURCES.forEach((r) => (resources[r] = Number($(`disc-${r}`).value || 0)));
    send({ type: "DISCARD", resources });
  };
}

function openStealModal() {
  stealModalOpen = true;
  const btns = state.stealTargets
    .map((id) => {
      const p = state.players.find((pl) => pl.id === id);
      return `<button class="btn-primary full-width" style="margin-bottom:8px" data-steal="${id}">Steal from ${escapeHtml(p.name)} (${p.resourceCount} cards)</button>`;
    })
    .join("");
  openModal(`<h3>Choose a Player to Steal From</h3>${btns}`);
  $("modal-box").querySelectorAll("[data-steal]").forEach((b) => {
    b.onclick = () => {
      send({ type: "STEAL", targetPlayerId: b.dataset.steal });
    };
  });
}

function playDevCard(cardType) {
  if (cardType === "knight" || cardType === "road_building") {
    send({ type: "PLAY_DEV_CARD", cardType });
    return;
  }
  const opts = RESOURCES.map((r) => `<option value="${r}">${RES_LABELS[r]}</option>`).join("");
  if (cardType === "year_of_plenty") {
    openModal(`
      <h3>Year of Plenty — Pick 2 Resources</h3>
      <label>Resource 1<select id="yop-1">${opts}</select></label>
      <label>Resource 2<select id="yop-2">${opts}</select></label>
      <div class="modal-actions">
        <button class="btn-secondary" id="m-cancel">Cancel</button>
        <button class="btn-primary" id="m-confirm">Play Card</button>
      </div>
    `);
    $("m-cancel").onclick = closeModal;
    $("m-confirm").onclick = () => {
      send({ type: "PLAY_DEV_CARD", cardType, res1: $("yop-1").value, res2: $("yop-2").value });
      closeModal();
    };
  } else if (cardType === "monopoly") {
    openModal(`
      <h3>Monopoly — Claim All Cards of One Resource</h3>
      <label>Resource<select id="mono-r">${opts}</select></label>
      <div class="modal-actions">
        <button class="btn-secondary" id="m-cancel">Cancel</button>
        <button class="btn-primary" id="m-confirm">Play Card</button>
      </div>
    `);
    $("m-cancel").onclick = closeModal;
    $("m-confirm").onclick = () => {
      send({ type: "PLAY_DEV_CARD", cardType, resource: $("mono-r").value });
      closeModal();
    };
  }
}

function openGameOverModal() {
  const winner = state.players.find((p) => p.id === state.winnerId);
  const isHost = state.youId === state.hostId;
  openModal(`
    <h3>🏆 ${escapeHtml(winner?.name || "Player")} Wins!</h3>
    <p class="subtitle">Final Victory Points (including hidden VP cards):</p>
    ${state.players
      .map((p) => `<div class="modal-row"><span>${escapeHtml(p.name)}</span><strong>${p.vpVisible} VP</strong></div>`)
      .join("")}
    <div class="modal-actions">
      ${isHost ? '<button class="btn-secondary" id="go-lobby">Back to Lobby</button><button class="btn-primary" id="go-again">Play Again</button>' : '<button class="btn-secondary" id="go-close">Close</button>'}
    </div>
  `);
  if ($("go-lobby")) $("go-lobby").onclick = () => { closeModal(); send({ type: "BACK_TO_LOBBY" }); };
  if ($("go-again")) $("go-again").onclick = () => { closeModal(); send({ type: "START_GAME" }); };
  if ($("go-close")) $("go-close").onclick = closeModal;
}

function formatResObj(obj) {
  return RESOURCES.filter((r) => obj[r] > 0)
    .map((r) => `${obj[r]} ${RES_LABELS[r]}`)
    .join(", ");
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
