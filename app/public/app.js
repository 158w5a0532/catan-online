const RESOURCES = ["wood", "brick", "sheep", "wheat", "ore"];
const RES_LABELS = { wood: "Wood", brick: "Brick", sheep: "Sheep", wheat: "Wheat", ore: "Ore" };
const COSTS = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  devCard: { sheep: 1, wheat: 1, ore: 1 },
};

const DEV_INFO = {
  knight: { icon: "⚔️", title: "Knight", desc: "Move the robber & steal 1 card. 3+ Knights = Largest Army (+2 VP)." },
  vp: { icon: "🏆", title: "Victory Point", desc: "+1 secret Victory Point (counts automatically toward 10 VP)." },
  road_building: { icon: "🛤️", title: "Road Building", desc: "Place 2 roads on the board for free immediately." },
  year_of_plenty: { icon: "🌾", title: "Year of Plenty", desc: "Take any 2 resource cards of your choice from the bank." },
  monopoly: { icon: "💰", title: "Monopoly", desc: "Name 1 resource and claim all cards of that type from opponents." },
};

// Crisp Custom Illustrated SVG Icons for Resource Cards & Recipes
const RES_SVG = {
  wood: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <polygon points="20,4 8,20 14,20 6,31 34,31 26,20 32,20" fill="#4ade80" stroke="#14532d" stroke-width="1.5"/>
    <rect x="17" y="30" width="6" height="7" rx="1" fill="#78350f"/>
    <polygon points="20,8 13,18 27,18" fill="#86efac" opacity="0.5"/>
  </svg>`,
  brick: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="24" width="15" height="9" rx="1.5" fill="#fb923c" stroke="#7c2d12" stroke-width="1.5"/>
    <rect x="21" y="24" width="15" height="9" rx="1.5" fill="#ea580c" stroke="#7c2d12" stroke-width="1.5"/>
    <rect x="12" y="14" width="16" height="9" rx="1.5" fill="#f97316" stroke="#7c2d12" stroke-width="1.5"/>
    <rect x="6" y="7" width="14" height="7" rx="1.5" fill="#fdba74" stroke="#7c2d12" stroke-width="1.5"/>
  </svg>`,
  sheep: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <circle cx="15" cy="21" r="7" fill="#f8fafc"/>
    <circle cx="23" cy="20" r="8" fill="#ffffff"/>
    <circle cx="19" cy="15" r="6" fill="#f8fafc"/>
    <circle cx="29" cy="22" r="5" fill="#1e293b"/>
    <circle cx="30.5" cy="21" r="1.1" fill="#fff"/>
    <rect x="14" y="27" width="3" height="7" rx="1" fill="#1e293b"/>
    <rect x="23" y="27" width="3" height="7" rx="1" fill="#1e293b"/>
  </svg>`,
  wheat: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 36 L20 8" stroke="#fef08a" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="15" cy="25" rx="4.5" ry="2.5" transform="rotate(-35 15 25)" fill="#fde047"/>
    <ellipse cx="25" cy="25" rx="4.5" ry="2.5" transform="rotate(35 25 25)" fill="#facc15"/>
    <ellipse cx="15" cy="18" rx="4.5" ry="2.5" transform="rotate(-35 15 18)" fill="#fde047"/>
    <ellipse cx="25" cy="18" rx="4.5" ry="2.5" transform="rotate(35 25 18)" fill="#facc15"/>
    <ellipse cx="16" cy="11" rx="4" ry="2.2" transform="rotate(-35 16 11)" fill="#fef08a"/>
    <ellipse cx="24" cy="11" rx="4" ry="2.2" transform="rotate(35 24 11)" fill="#fde047"/>
  </svg>`,
  ore: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <polygon points="4,34 16,10 28,34" fill="#94a3b8" stroke="#1e293b" stroke-width="1.5"/>
    <polygon points="16,34 26,14 36,34" fill="#64748b" stroke="#1e293b" stroke-width="1.5"/>
    <polygon points="16,10 12,18 20,18" fill="#e2e8f0"/>
    <polygon points="26,14 23,20 29,20" fill="#cbd5e1"/>
    <polygon points="14,25 18,22 20,27 16,29" fill="#38bdf8"/>
  </svg>`,
};

// Unique-per-SVG Gradient & Photo Pattern Defs (Zero duplicate IDs, zero SVG <filter> bugs)
function isPortraitMobileBoard() {
  return false;
}

function boardPt(x, y) {
  return { x, y };
}

function getSnugPortPos(board, port) {
  const v1 = board.vertices[port.v1];
  const v2 = board.vertices[port.v2];
  const mx = (v1.x + v2.x) / 2;
  const my = (v1.y + v2.y) / 2;
  const sharedHexId = v1.hexIds.find((id) => v2.hexIds.includes(id));
  const ownerHex = sharedHexId !== undefined ? board.hexes[sharedHexId] : null;
  const nxRaw = ownerHex ? (mx - ownerHex.x) : mx;
  const nyRaw = ownerHex ? (my - ownerHex.y) : my;
  const nLen = Math.hypot(nxRaw, nyRaw) || 1;
  return {
    x: +(mx + (nxRaw / nLen) * 31).toFixed(2),
    y: +(my + (nyRaw / nLen) * 31).toFixed(2),
  };
}

function renderStreetSvg(x1, y1, x2, y2, color) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const ix1 = (x1 + dx * 0.16).toFixed(1);
  const iy1 = (y1 + dy * 0.16).toFixed(1);
  const ix2 = (x2 - dx * 0.16).toFixed(1);
  const iy2 = (y2 - dy * 0.16).toFixed(1);
  return `<g class="street-group">
    <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#0b1324" stroke-width="14" stroke-linecap="round" />
    <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(248,250,252,0.72)" stroke-width="10.5" stroke-linecap="round" />
    <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="8" stroke-linecap="round" />
    <line x1="${ix1}" y1="${iy1}" x2="${ix2}" y2="${iy2}" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 4.5" stroke-linecap="butt" opacity="0.95" />
  </g>`;
}

function renderHomePieceSvg(vx, vy, color, ownerName) {
  return `<g class="piece-group" transform="translate(${vx.toFixed(1)},${vy.toFixed(1)})">
    <title>${escapeHtml(ownerName)}'s House</title>
    <rect x="4.5" y="-14" width="4.2" height="8" rx="0.8" fill="${color}" stroke="#ffffff" stroke-width="1.4" />
    <rect x="-11" y="-2" width="22" height="14.5" rx="1.8" fill="${color}" stroke="#ffffff" stroke-width="2" />
    <polygon points="0,-17 14.5,-1.5 -14.5,-1.5" fill="${color}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round" />
    <polygon points="0,-14.8 11.8,-2.6 -11.8,-2.6" fill="rgba(0,0,0,0.2)" />
    <rect x="-3" y="3.8" width="6" height="8.7" rx="1.2" fill="#0f172a" stroke="#fde68a" stroke-width="1.1" />
    <rect x="-8.5" y="1.8" width="3.6" height="3.6" rx="0.6" fill="#fef08a" />
    <rect x="4.9" y="1.8" width="3.6" height="3.6" rx="0.6" fill="#fef08a" />
  </g>`;
}

function renderCityPieceSvg(vx, vy, color, ownerName) {
  return `<g class="piece-group" transform="translate(${vx.toFixed(1)},${vy.toFixed(1)})">
    <title>${escapeHtml(ownerName)}'s City (2x yield)</title>
    <rect x="-15.5" y="-4" width="10.5" height="18" rx="1.5" fill="${color}" stroke="#fde047" stroke-width="2" />
    <rect x="-14" y="-2.5" width="7.5" height="15" fill="rgba(0,0,0,0.18)" />
    <rect x="5" y="-6.5" width="10.5" height="20.5" rx="1.5" fill="${color}" stroke="#fde047" stroke-width="2" />
    <rect x="6.5" y="-5" width="7.5" height="17.5" fill="rgba(0,0,0,0.18)" />
    <path d="M-7.5,14 L-7.5,-17.5 L-3.8,-17.5 L-3.8,-14 L-1.6,-14 L-1.6,-17.5 L1.6,-17.5 L1.6,-14 L3.8,-14 L3.8,-17.5 L7.5,-17.5 L7.5,14 Z" fill="${color}" stroke="#fde047" stroke-width="2" stroke-linejoin="round" />
    <path d="M-3.5,14 L-3.5,6.2 A3.5,3.5 0 0,1 3.5,6.2 L3.5,14 Z" fill="#0f172a" stroke="#fde047" stroke-width="1.1" />
    <rect x="-4.4" y="-10" width="3.2" height="4.2" rx="0.6" fill="#fef08a" />
    <rect x="1.2" y="-10" width="3.2" height="4.2" rx="0.6" fill="#fef08a" />
    <rect x="-12.4" y="1" width="3.4" height="4" rx="0.6" fill="#fef08a" />
    <rect x="8.8" y="-1.2" width="3.4" height="4" rx="0.6" fill="#fef08a" />
  </g>`;
}

function getHexPatternsDefs(prefix, isPortrait = false) {
  const imgW = isPortrait ? 122 : 106;
  const imgH = isPortrait ? 106 : 122;
  const photoDefs = Object.entries(CUSTOM_PHOTOS).map(([t, src]) =>
    `<pattern id="${prefix}-photo-${t}" patternUnits="objectBoundingBox" width="1" height="1">
      <image href="${src}" x="0" y="0" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMid slice" />
    </pattern>`
  ).join("");
  return `<defs>
    <radialGradient id="${prefix}-grad-wood" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#15803d"/><stop offset="100%" stop-color="#14532d"/>
    </radialGradient>
    <radialGradient id="${prefix}-grad-brick" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#ea580c"/><stop offset="100%" stop-color="#9a3412"/>
    </radialGradient>
    <radialGradient id="${prefix}-grad-sheep" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#84cc16"/><stop offset="100%" stop-color="#4d7c0f"/>
    </radialGradient>
    <radialGradient id="${prefix}-grad-wheat" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#eab308"/><stop offset="100%" stop-color="#a16207"/>
    </radialGradient>
    <radialGradient id="${prefix}-grad-ore" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/>
    </radialGradient>
    <radialGradient id="${prefix}-grad-desert" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#f5d08a"/><stop offset="100%" stop-color="#c29552"/>
    </radialGradient>
    ${photoDefs}
  </defs>`;
}

function hexIllustration(terrain, x, y) {
  if (terrain === "wood") {
    return `<g opacity="0.45" transform="translate(${x},${y})">
      <polygon points="-24,-10 -34,12 -14,12" fill="#052e16"/>
      <polygon points="24,-8 14,14 34,14" fill="#052e16"/>
      <polygon points="0,-38 -11,-16 11,-16" fill="#052e16"/>
      <polygon points="-14,14 -24,34 -4,34" fill="#064e3b"/>
      <polygon points="16,14 6,34 26,34" fill="#064e3b"/>
    </g>`;
  }
  if (terrain === "brick") {
    return `<g opacity="0.38" transform="translate(${x},${y})">
      <rect x="-32" y="-14" width="18" height="8" rx="1.5" fill="#431407"/>
      <rect x="14" y="-14" width="18" height="8" rx="1.5" fill="#431407"/>
      <rect x="-24" y="20" width="20" height="8" rx="1.5" fill="#431407"/>
      <rect x="6" y="20" width="20" height="8" rx="1.5" fill="#431407"/>
      <rect x="-10" y="-34" width="20" height="8" rx="1.5" fill="#431407"/>
    </g>`;
  }
  if (terrain === "sheep") {
    return `<g opacity="0.55" transform="translate(${x},${y})">
      <ellipse cx="-24" cy="-8" rx="8" ry="5" fill="#f8fafc"/>
      <circle cx="-17" cy="-8" r="3" fill="#1e293b"/>
      <ellipse cx="22" cy="18" rx="8" ry="5" fill="#f8fafc"/>
      <circle cx="29" cy="18" r="3" fill="#1e293b"/>
      <ellipse cx="0" cy="-30" rx="7" ry="4.5" fill="#f8fafc"/>
      <circle cx="6" cy="-30" r="2.5" fill="#1e293b"/>
    </g>`;
  }
  if (terrain === "wheat") {
    return `<g opacity="0.4" stroke="#713f12" stroke-width="2" transform="translate(${x},${y})">
      <path d="M-26,18 L-26,-8 M-20,20 L-20,-4 M22,18 L22,-8 M28,20 L28,-4 M-4,-20 L-4,-38 M4,-20 L4,-38"/>
    </g>`;
  }
  if (terrain === "ore") {
    return `<g opacity="0.45" transform="translate(${x},${y})">
      <polygon points="-36,24 -18,-14 0,24" fill="#1e293b"/>
      <polygon points="0,24 18,-16 36,24" fill="#0f172a"/>
      <polygon points="-18,-14 -24,-2 -12,-2" fill="#f1f5f9"/>
      <polygon points="18,-16 12,-4 24,-4" fill="#f1f5f9"/>
    </g>`;
  }
  return `<g opacity="0.4" transform="translate(${x},${y})">
    <path d="M-34,12 Q-12,-4 10,12 T36,10" fill="none" stroke="#92400e" stroke-width="2.5"/>
    <path d="M-28,26 Q0,14 28,26" fill="none" stroke="#92400e" stroke-width="2"/>
  </g>`;
}


// Bundled real-world photos in /images/{terrain}.jpg
const CUSTOM_PHOTOS = {
  wood: "/images/wood.jpg?v=15",
  brick: "/images/brick.jpg?v=15",
  sheep: "/images/sheep.jpg?v=15",
  wheat: "/images/wheat.jpg?v=15",
  ore: "/images/ore.jpg?v=15",
  desert: "/images/desert.jpg?v=15",
};

let quickChatMode = "Need"; // "Need" | "Have"

function getPlayerInitials(name) {
  const clean = String(name || "P").replace(/^Bot\s+/i, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function renderResArt(r) {
  if (CUSTOM_PHOTOS[r]) {
    return `<img src="${CUSTOM_PHOTOS[r]}" alt="${RES_LABELS[r]}" />`;
  }
  return RES_SVG[r];
}

function formatChatTextWithIcons(raw) {
  let html = escapeHtml(raw);
  // Replace [wood] or plain resource words with visual icon chips
  RESOURCES.forEach((r) => {
    const chip = `<span class="chat-inline-chip bg-${r}">${renderResArt(r)}${RES_LABELS[r]}</span>`;
    const re = new RegExp(`\\[${r}\\]|\\b${r}\\b`, "gi");
    html = html.replace(re, chip);
  });
  return html;
}

function renderQuickChatBar(container) {
  if (!container) return;
  container.innerHTML = `
    <div class="qc-row-res">
      <button type="button" class="qc-mode-btn ${quickChatMode === "Need" ? "active" : ""}" data-qcm="Need">Need</button>
      <button type="button" class="qc-mode-btn ${quickChatMode === "Have" ? "active" : ""}" data-qcm="Have">Have</button>
      ${RESOURCES.map((r) => `<button type="button" class="qc-res-btn bg-${r}" data-qcr="${r}" title="${quickChatMode} ${RES_LABELS[r]}">${renderResArt(r)}</button>`).join("")}
    </div>
    <div class="qc-row-react">
      <button type="button" class="qc-react-btn" data-qct="🤝 Want to trade?">🤝 Trade?</button>
      <button type="button" class="qc-react-btn" data-qct="👍 Deal!">👍 Deal</button>
      <button type="button" class="qc-react-btn" data-qct="👎 No thanks">👎 No</button>
      <button type="button" class="qc-react-btn" data-qct="🔥 Nice roll!">🔥 Nice</button>
    </div>
  `;
  container.querySelectorAll("[data-qcm]").forEach((b) => {
    b.onclick = () => {
      quickChatMode = b.dataset.qcm;
      renderQuickChatBar(container);
    };
  });
  container.querySelectorAll("[data-qcr]").forEach((b) => {
    b.onclick = () => send({ type: "CHAT", text: `${quickChatMode} [${b.dataset.qcr}]` });
  });
  container.querySelectorAll("[data-qct]").forEach((b) => {
    b.onclick = () => send({ type: "CHAT", text: b.dataset.qct });
  });
}


let lastDiceRollKey = null;
let diceAnimTimer = null;

function diePipsSvg(val) {
  const map = {
    1: [[20, 20]],
    2: [[10, 10], [30, 30]],
    3: [[10, 10], [20, 20], [30, 30]],
    4: [[10, 10], [30, 10], [10, 30], [30, 30]],
    5: [[10, 10], [30, 10], [20, 20], [10, 30], [30, 30]],
    6: [[10, 9], [30, 9], [10, 20], [30, 20], [10, 31], [30, 31]],
  };
  const pips = map[val] || map[1];
  const color = val === 1 ? "#dc2626" : "#0f172a";
  return `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    ${pips.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="4.2" fill="${color}" />`).join("")}
  </svg>`;
}

function stopDiceAnimation() {
  if (diceAnimTimer) {
    clearInterval(diceAnimTimer);
    diceAnimTimer = null;
  }
}

function renderBoardDiceTray(isMyTurn) {
  const tray = $("board-dice-tray");
  if (!tray || !state) return;

  const isSetup = state.phase.startsWith("SETUP_");
  if (isSetup || state.phase === "LOBBY") {
    stopDiceAnimation();
    tray.classList.add("hidden");
    return;
  }
  tray.classList.remove("hidden");

  const active = getActive();
  const isRollOffTurn = state.phase === "ROLL_OFF" && (state.rollOffPending || []).includes(state.youId);
  const canRollNow = (isMyTurn && state.phase === "PRE_ROLL") || isRollOffTurn;
  tray.classList.toggle("can-roll", canRollNow);
  tray.onclick = canRollNow
    ? () => send({ type: state.phase === "ROLL_OFF" ? "ROLL_OFF" : "ROLL_DICE" })
    : null;

  if (canRollNow) {
    stopDiceAnimation();
    tray.innerHTML = `
      <div class="dice-pair">
        <div class="board-die">${diePipsSvg(5)}</div>
        <div class="board-die">${diePipsSvg(6)}</div>
      </div>
      <div class="dice-tray-label" style="color:var(--accent)">🎲 Tap to Roll!</div>
    `;
    return;
  }

  if (!state.dice) {
    stopDiceAnimation();
    tray.innerHTML = `
      <div class="dice-pair" style="opacity:0.55">
        <div class="board-die">${diePipsSvg(3)}</div>
        <div class="board-die">${diePipsSvg(4)}</div>
      </div>
      <div class="dice-tray-label">${escapeHtml(active?.name || "")} rolling...</div>
    `;
    return;
  }

  const rollKey = `${state.turnNumber}:${state.dice[0]},${state.dice[1]}`;
  const isNewRoll = rollKey !== lastDiceRollKey;
  // If the same roll is currently mid-tumble, let the animation finish cleanly without flicker
  if (!isNewRoll && diceAnimTimer) return;

  lastDiceRollKey = rollKey;
  stopDiceAnimation();

  const [d1, d2] = state.dice;
  const sum = d1 + d2;
  const isSeven = sum === 7;
  const labelHtml = isSeven
    ? `<span class="dice-sum-pill seven">7 ROBBER!</span>`
    : `<span>${escapeHtml(active?.name || "")}</span><span class="dice-sum-pill">${sum}</span>`;

  tray.innerHTML = `
    <div class="dice-pair">
      <div id="bd-1" class="board-die ${isNewRoll ? "rolling" : ""}">${diePipsSvg(d1)}</div>
      <div id="bd-2" class="board-die ${isNewRoll ? "rolling-2" : ""}">${diePipsSvg(d2)}</div>
    </div>
    <div class="dice-tray-label">${labelHtml}</div>
  `;

  if (isNewRoll) {
    playSound("dice");
    let ticks = 0;
    diceAnimTimer = setInterval(() => {
      ticks++;
      const el1 = $("bd-1");
      const el2 = $("bd-2");
      if (!el1 || !el2 || ticks >= 6) {
        stopDiceAnimation();
        if (el1) el1.innerHTML = diePipsSvg(d1);
        if (el2) el2.innerHTML = diePipsSvg(d2);
        return;
      }
      el1.innerHTML = diePipsSvg(1 + Math.floor(Math.random() * 6));
      el2.innerHTML = diePipsSvg(1 + Math.floor(Math.random() * 6));
    }, 75);
  }
}


// --- V6 PRIVATE PASSWORD, AUTO-RECONNECT, SOUND & ANIMATION STATE ---
let authPassword = localStorage.getItem("settlers_pass") || "";
let activeRoomName = "";
let activeRoomCode = "";
let reconnectAttempts = 0;
let reconnectTimer = null;
let heartbeatTimer = null;
let intentionalClose = false;
let gameOverDismissed = false;
let prevMyResources = null;
let gainedResources = new Set();
let lastProdAnimId = null;
let soundEnabled = localStorage.getItem("settlers_sound") !== "off";
let audioCtx = null;

let voiceJoined = false;
let voiceJoining = false;
let voiceMuted = false;
let voiceLocalStream = null;
let voiceIceCache = null; // { servers, fetchedAt, roomCode }
let voicePeersMap = new Map(); // playerId -> { playerId, muted }
let voiceSpeakingIds = new Set();
const voicePCs = new Map(); // remotePlayerId -> RTCPeerConnection
const voicePendingIce = new Map(); // remotePlayerId -> RTCIceCandidateInit[]
const voiceAudioEls = new Map(); // remotePlayerId -> HTMLAudioElement
const voiceAnalysers = new Map(); // playerId -> { analyser, data, source }
let voiceMeterCtx = null;
let voiceMeterTimer = null;

function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function playSound(kind) {
  if (!soundEnabled) return;
  if (voiceJoined && isIOSDevice()) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (kind === "dice") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.16);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now); osc.stop(now + 0.21);
    } else if (kind === "gain") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.07);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now); osc.stop(now + 0.25);
    } else if (kind === "build") {
      osc.type = "square";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.09);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now); osc.stop(now + 0.13);
    } else if (kind === "yourTurn") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.11);
      osc.frequency.setValueAtTime(783.99, now + 0.22);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.start(now); osc.stop(now + 0.43);
    } else if (kind === "alert") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.setValueAtTime(240, now + 0.1);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now); osc.stop(now + 0.23);
    }
  } catch {}
}

async function verifyPassword(pwd, roomCode = "") {
  try {
    const targetRoom = (roomCode || $("input-room")?.value || "CATAN").trim().toUpperCase();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pwd, room: targetRoom }),
    });
    const data = await res.json();
    if (data.ok && data.inviteToken) {
      localStorage.setItem(`settlers_invite_${targetRoom}`, data.inviteToken);
    }
    return !!data.ok;
  } catch {
    return false;
  }
}


let rollInFlight = false;
let lastSheetRenderKey = "";
let mobileChatSubTab = "chat"; // "chat" | "log"

async function copyInviteLink() {
  const url = location.href;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      showToast("Invite link copied!");
      return;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = url;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (ok) {
      showToast("Invite link copied!");
      return;
    }
  } catch {}
  openModal(`
    <h3>🔗 Copy Invite Link</h3>
    <p class="subtitle">Select and copy this link to invite friends:</p>
    <input id="fallback-link-inp" type="text" readonly value="${escapeHtml(url)}" />
    <div class="modal-actions"><button class="btn-primary" id="m-link-close">Done</button></div>
  `);
  const inp = $("fallback-link-inp");
  if (inp) { inp.focus(); inp.select(); }
  $("m-link-close").onclick = () => closeModal(false);
}

function requestRollDice() {
  if (rollInFlight) return;
  rollInFlight = true;
  send({ type: "ROLL_DICE" });
  setTimeout(() => { rollInFlight = false; }, 1200);
}

function leaveCurrentRoom() {
  leaveVoiceCall(false);
  intentionalClose = true;
  clearTimeout(reconnectTimer);
  clearInterval(heartbeatTimer);
  if (ws && ws.readyState === WebSocket.OPEN) {
    try { ws.send(JSON.stringify({ type: "LEAVE_ROOM" })); } catch {}
    ws.close();
  }
  ws = null;
  state = null;
  activeRoomCode = "";
  buildMode = null;
  resetClientMatchState();
  closeBottomSheet();
  closeModal(true);
  showScreen("join-screen");
}

function openGameMenuModal() {
  if (!state) return;
  const isHost = state.youId === state.hostId;
  const offlineHumans = state.players.filter((p) => !p.isBot && !p.connected);
  const offlineHtml = isHost && offlineHumans.length > 0
    ? `<div style="margin-bottom:12px">
        <div class="section-title" style="margin-bottom:6px">Disconnected Players</div>
        ${offlineHumans.map((p) => `<button class="btn-secondary full-width" style="margin-bottom:6px" data-menu-bot="${p.id}">🤖 Replace ${escapeHtml(p.name)} with AI Bot</button>`).join("")}
      </div>`
    : "";

  openModal(`
    <h3>⚙️ Game Menu (Room ${escapeHtml(state.roomCode)})</h3>
    ${offlineHtml}
    <div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn-secondary full-width" id="gm-copy">🔗 Copy Invite Link</button>
      ${isHost ? '<button class="btn-secondary full-width" id="gm-lobby">🏠 Reset Match to Lobby</button>' : ""}
      <button class="btn-danger full-width" id="gm-leave">🚪 Leave Room</button>
      <button class="btn-primary full-width" id="gm-close">Resume Game</button>
    </div>
  `, "menu");

  $("modal-box").querySelectorAll("[data-menu-bot]").forEach((b) => {
    b.onclick = () => {
      send({ type: "REPLACE_WITH_BOT", targetPlayerId: b.dataset.menuBot });
      closeModal();
    };
  });
  $("gm-copy").onclick = () => { closeModal(true); copyInviteLink(); };
  if ($("gm-lobby")) {
    $("gm-lobby").onclick = () => {
      closeModal();
      send({ type: "BACK_TO_LOBBY" });
    };
  }
  $("gm-leave").onclick = leaveCurrentRoom;
  $("gm-close").onclick = () => closeModal(false);
}

let lobbySwapMode = "tiles"; // "tiles" | "numbers"
let lobbySelectedHexId = null;
let ws = null;
let state = null;
let buildMode = null;
let openSheet = null; // null | "build" | "trade" | "cards" | "chat"
let tradeTab = "bank"; // "bank" | "players" | "port"
let bankGivePick = null;
let bankGetPick = null;
let tradeGive = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
let tradeWant = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
let portDealKey = null; // `${ownerId}|${portType}`
let portGivePick = null;
let portGetPick = null;
let portFee = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
let discardPick = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
let discardModalOpen = false;
let stealModalOpen = false;
let activeModalType = null;
let lastSeenChatCount = 0;
let acknowledgedTurnKey = "";
let notifiedTurnKey = "";
let lastSeenActivityId = null;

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
  showToast._timer = setTimeout(() => t.classList.add("hidden"), 3000);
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
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}

function canAffordClient(res, cost) {
  return Object.entries(cost).every(([k, v]) => (res[k] || 0) >= v);
}

function getMyPortRate(resource) {
  let rate = 4;
  if (!state?.board) return rate;
  for (const v of state.board.vertices) {
    if (v.building?.playerId === state.youId && v.port) {
      if (v.port === resource) return 2;
      if (v.port === "3:1") rate = Math.min(rate, 3);
    }
  }
  return rate;
}

async function connectToRoom(name, roomCode) {
  roomCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!name.trim()) { $("join-error").textContent = "Please enter your name."; return; }
  if (roomCode.length < 2) { $("join-error").textContent = "Room code must be at least 2 characters."; return; }
  $("join-error").textContent = "";
  $("btn-join").disabled = true;

  const token = getOrCreateToken(roomCode);
  const savedInvite = localStorage.getItem(`settlers_invite_${roomCode}`) || "";
  try {
    const res = await fetch(
      `/api/room/${encodeURIComponent(roomCode)}/check?token=${encodeURIComponent(token)}&pass=${encodeURIComponent(authPassword)}&invite=${encodeURIComponent(savedInvite)}`
    );
    const data = await res.json();
    if (!data.ok) {
      $("join-error").textContent = data.error || "Cannot join that room.";
      $("btn-join").disabled = false;
      playSound("alert");
      return;
    }
  } catch {
    $("join-error").textContent = "Network error. Check your connection and try again.";
    $("btn-join").disabled = false;
    return;
  }
  $("btn-join").disabled = false;

  localStorage.setItem("catan_name", name.trim());
  activeRoomName = name.trim();
  activeRoomCode = roomCode;
  reconnectAttempts = 0;
  intentionalClose = false;

  const url = new URL(location.href);
  url.searchParams.set("room", roomCode);
  if (savedInvite) url.searchParams.set("invite", savedInvite);
  history.replaceState({}, "", url);

  openRoomSocket();
}

function openRoomSocket() {
  const inviteTok = activeRoomCode ? (localStorage.getItem(`settlers_invite_${activeRoomCode}`) || "") : "";
  if (!activeRoomCode || (!authPassword && !inviteTok)) return;
  clearTimeout(reconnectTimer);
  clearInterval(heartbeatTimer);

  const token = getOrCreateToken(activeRoomCode);
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${proto}//${location.host}/api/room/${encodeURIComponent(activeRoomCode)}/ws?name=${encodeURIComponent(activeRoomName)}&token=${encodeURIComponent(token)}&pass=${encodeURIComponent(authPassword)}&invite=${encodeURIComponent(inviteTok)}`;

  ws = new WebSocket(wsUrl);
  ws.onopen = () => {
    reconnectAttempts = 0;
    $("conn-pill")?.classList.add("hidden");
    heartbeatTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "PING" }));
      }
    }, 25000);
    if (voiceJoined && voiceLocalStream && state?.phase !== "LOBBY") {
      send({ type: "VOICE_JOIN", muted: voiceMuted });
    }
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "PONG") return;
    if (msg.type === "VOICE_STATE") { handleVoiceState(msg.peers || []); return; }
    if (msg.type === "VOICE_OFFER") { handleVoiceOffer(msg); return; }
    if (msg.type === "VOICE_ANSWER") { handleVoiceAnswer(msg); return; }
    if (msg.type === "VOICE_ICE") { handleVoiceIce(msg); return; }
    if (msg.type === "ERROR") { showToast(msg.message); playSound("alert"); return; }
    if (msg.type === "STATE") {
      rollInFlight = false;
      const prevPhase = state?.phase;
      state = msg.state;
      if (prevPhase !== "GAME_OVER" && state.phase === "GAME_OVER") {
        gameOverDismissed = false;
      }
      if (state.phase !== "GAME_OVER") {
        gameOverDismissed = false;
      }
      render();
    }
  };
  ws.onclose = (ev) => {
    clearInterval(heartbeatTimer);
    if (intentionalClose) return;
    if (ev.code === 4001 || ev.code === 4002) {
      if (ev.code === 4001) showToast("You were removed from the lobby.");
      showScreen("join-screen");
      return;
    }
    $("conn-pill")?.classList.remove("hidden");
    if (reconnectAttempts < 8) {
      const delay = Math.min(8000, 1000 * Math.pow(1.6, reconnectAttempts));
      reconnectAttempts++;
      reconnectTimer = setTimeout(openRoomSocket, delay);
    } else {
      showToast("Connection lost. Tap Refresh to rejoin.");
    }
  };
}

// Instant reconnect when waking a mobile phone screen or regaining network
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && activeRoomCode && (!ws || ws.readyState !== WebSocket.OPEN)) {
    reconnectAttempts = 0;
    openRoomSocket();
  }
});
window.addEventListener("online", () => {
  if (activeRoomCode && (!ws || ws.readyState !== WebSocket.OPEN)) {
    reconnectAttempts = 0;
    openRoomSocket();
  }
});

let lastBoardPortraitMode = isPortraitMobileBoard();
window.addEventListener("resize", () => {
  const nowPortrait = isPortraitMobileBoard();
  if (nowPortrait !== lastBoardPortraitMode) {
    lastBoardPortraitMode = nowPortrait;
    if (state) {
      if (state.phase === "LOBBY") renderLobbyBoard();
      else renderBoard(getActive()?.id === state.youId);
    }
  }
});

// --- Initialization ---
(function init() {
  const params = new URLSearchParams(location.search);
  $("input-name").value = localStorage.getItem("catan_name") || "";
  const urlRoom = (params.get("room") || "").toUpperCase();
  const urlInvite = params.get("invite") || "";
  $("input-room").value = urlRoom || randomRoomCode();
  if (urlRoom && urlInvite) {
    localStorage.setItem(`settlers_invite_${urlRoom}`, urlInvite);
    showScreen("join-screen");
  }

  // Sound toggle button
  const soundBtn = $("btn-sound");
  soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
  soundBtn.onclick = () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("settlers_sound", soundEnabled ? "on" : "off");
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
  };

  if ($("btn-voice-join")) $("btn-voice-join").onclick = () => joinVoiceCall();
  if ($("btn-voice-mute")) $("btn-voice-mute").onclick = () => toggleVoiceMute();
  if ($("btn-voice-leave")) $("btn-voice-leave").onclick = () => leaveVoiceCall(true);
  if ($("btn-scorecard")) $("btn-scorecard").onclick = () => { gameOverDismissed = false; openGameOverModal(); };

  // Private Password Gate logic
  $("auth-form").onsubmit = async (e) => {
    e.preventDefault();
    const pwd = $("input-password").value.trim();
    const targetRoom = ($("input-room").value || "CATAN").trim().toUpperCase();
    $("auth-error").textContent = "";
    $("btn-unlock").disabled = true;
    const ok = await verifyPassword(pwd, targetRoom);
    $("btn-unlock").disabled = false;
    if (ok) {
      authPassword = pwd;
      localStorage.setItem("settlers_pass", pwd);
      $("input-password").value = "";
      showScreen("join-screen");
    } else {
      $("auth-error").textContent = "Incorrect password. Ask the host for the access code.";
      playSound("alert");
    }
  };

  $("btn-lock").onclick = () => {
    intentionalClose = true;
    if (ws) ws.close();
    authPassword = "";
    localStorage.removeItem("settlers_pass");
    showScreen("auth-screen");
  };

  // Auto-verify saved password on load
  if (authPassword) {
    verifyPassword(authPassword).then((ok) => {
      if (ok) showScreen("join-screen");
      else {
        authPassword = "";
        localStorage.removeItem("settlers_pass");
        showScreen("auth-screen");
      }
    });
  }

  $("btn-random-room").onclick = () => { $("input-room").value = randomRoomCode(); };
  $("btn-join").onclick = () => connectToRoom($("input-name").value, $("input-room").value);
  $("btn-copy-link").onclick = copyInviteLink;
  $("btn-lobby-leave").onclick = leaveCurrentRoom;
  $("btn-game-menu").onclick = openGameMenuModal;
  $("btn-add-bot").onclick = () => send({ type: "ADD_BOT" });
  $("btn-start-game").onclick = () => { lobbySelectedHexId = null; send({ type: "START_GAME" }); };
  $("btn-shuffle-board").onclick = () => { lobbySelectedHexId = null; send({ type: "SHUFFLE_BOARD" }); };
  $("btn-mode-tiles").onclick = () => {
    lobbySwapMode = "tiles";
    lobbySelectedHexId = null;
    renderLobbyBoard();
  };
  $("btn-mode-nums").onclick = () => {
    lobbySwapMode = "numbers";
    lobbySelectedHexId = null;
    renderLobbyBoard();
  };

  $("d-btn-roll").onclick = () => { if (state?.phase === "ROLL_OFF") send({ type: "ROLL_OFF" }); else requestRollDice(); };
  $("d-btn-trade").onclick = () => openBottomSheet("trade");
  $("d-btn-end").onclick = () => { buildMode = null; send({ type: "END_TURN" }); };
  $("btn-costs-guide").onclick = openCostsGuideModal;

  $("btn-close-sheet").onclick = closeBottomSheet;
  $("sheet-backdrop").onclick = closeBottomSheet;

  $("btn-turn-alert-ok").onclick = () => {
    if (state) {
      acknowledgedTurnKey = `PRE_ROLL:${state.turnNumber}`;
    }
    $("turn-alert-backdrop").classList.add("hidden");
  };

  // Desktop left sidebar Chat / Log tabs
  document.querySelectorAll("[data-left-tab]").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("[data-left-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.leftTab;
      $("desktop-chat-pane").classList.toggle("hidden", tab !== "chat");
      $("desktop-log-pane").classList.toggle("hidden", tab !== "log");
    };
  });

  $("desktop-chat-form").onsubmit = (e) => {
    e.preventDefault();
    const inp = $("desktop-chat-input");
    if (inp.value.trim()) {
      send({ type: "CHAT", text: inp.value.trim() });
      inp.value = "";
    }
  };

  // Mobile bottom nav buttons
  document.querySelectorAll("[data-sheet]").forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.sheet;
      if (openSheet === target) closeBottomSheet();
      else openBottomSheet(target);
    };
  });
})();

function getMe() { return state.players.find((p) => p.id === state.youId); }
function getActive() { return state.players[state.turnIndex]; }

function resetClientMatchState() {
  leaveVoiceCall(false);
  stopDiceAnimation();
  buildMode = null;
  discardModalOpen = false;
  stealModalOpen = false;
  activeModalType = null;
  gameOverDismissed = false;
  prevMyResources = null;
  gainedResources.clear();
  lastDiceRollKey = null;
  lastProdAnimId = null;
  acknowledgedTurnKey = "";
  notifiedTurnKey = "";
  lastSeenActivityId = null;
  $("turn-alert-backdrop")?.classList.add("hidden");
  const af = $("activity-feed-banners");
  if (af) af.innerHTML = "";
}

function render() {
  if (!state) return;
  if (state.phase === "LOBBY") {
    resetClientMatchState();
    closeBottomSheet();
    closeModal(true);
    const gameSvg = $("board-svg");
    if (gameSvg) gameSvg.innerHTML = "";
    showScreen("lobby-screen");
    renderLobby();
  } else {
    const lobbySvg = $("lobby-board-svg");
    if (lobbySvg) lobbySvg.innerHTML = "";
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
          ${!p.isBot && !p.connected ? '<span class="offline-tag">Offline</span>' : ""}
          ${isHost && (p.isBot || (p.id !== state.youId && !p.connected)) ? `<button class="btn-secondary" data-remove="${p.id}">Remove</button>` : ""}
        </div>
      `;
    } else {
      div.innerHTML = `<div class="seat-left" style="color:var(--muted)">Empty Seat ${i + 1} (Optional)</div>`;
    }
    list.appendChild(div);
  }
  list.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.onclick = () => send({ type: "KICK_PLAYER", playerId: btn.dataset.remove });
  });

  $("btn-add-bot").disabled = state.players.length >= 4;
  $("btn-start-game").disabled = state.players.length < 2;
  $("btn-start-game").textContent =
    state.players.length < 2
      ? "Start Game (Need 1 more)"
      : `Start Game (${state.players.length} Players)`;

  renderLobbyBoard();
}

function renderLobbyBoard() {
  const svg = $("lobby-board-svg");
  const board = state?.board;
  if (!svg || !board) return;

  const isHost = state.youId === state.hostId;
  $("host-board-tools").classList.toggle("hidden", !isHost);
  $("btn-mode-tiles").classList.toggle("active", lobbySwapMode === "tiles");
  $("btn-mode-nums").classList.toggle("active", lobbySwapMode === "numbers");

  if (!isHost) {
    $("lobby-board-hint").textContent = "Host can shuffle or swap tiles before starting.";
  } else if (lobbySelectedHexId !== null) {
    $("lobby-board-hint").textContent = `Tap a 2nd hex to swap ${lobbySwapMode === "tiles" ? "tiles" : "numbers"} (or tap again to cancel).`;
  } else {
    $("lobby-board-hint").textContent = `Tap any 2 hexes to swap ${lobbySwapMode === "tiles" ? "their tiles" : "their numbers"}, or Shuffle.`;
  }

  const portrait = isPortraitMobileBoard();
  svg.setAttribute("viewBox", portrait ? "-274 -272 548 544" : "-270 -272 540 544");

  const R = 60;
  let html = getHexPatternsDefs("lobby", portrait);

  // Snug Coastal Port Dock Lines (underneath hexes) + Badges (drawn above hexes)
  let lobbyPortBadgesHtml = "";
  for (const p of board.ports) {
    const v1 = boardPt(board.vertices[p.v1].x, board.vertices[p.v1].y, portrait);
    const v2 = boardPt(board.vertices[p.v2].x, board.vertices[p.v2].y, portrait);
    const rawPort = getSnugPortPos(board, p);
    const pp = boardPt(rawPort.x, rawPort.y, portrait);
    const label = p.type === "3:1" ? "3:1" : "2:1";
    const sub = p.type === "3:1" ? "ANY" : p.type.slice(0, 3).toUpperCase();
    html += `
      <line x1="${pp.x.toFixed(1)}" y1="${pp.y.toFixed(1)}" x2="${v1.x.toFixed(1)}" y2="${v1.y.toFixed(1)}" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="3 3" opacity="0.82" />
      <line x1="${pp.x.toFixed(1)}" y1="${pp.y.toFixed(1)}" x2="${v2.x.toFixed(1)}" y2="${v2.y.toFixed(1)}" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="3 3" opacity="0.82" />
    `;
    lobbyPortBadgesHtml += `
      <circle cx="${pp.x.toFixed(1)}" cy="${pp.y.toFixed(1)}" r="16.5" fill="#0f172a" stroke="#f59e0b" stroke-width="2" />
      <text x="${pp.x.toFixed(1)}" y="${(pp.y - 1).toFixed(1)}" text-anchor="middle" fill="#fde68a" font-size="9.5" font-weight="900">${label}</text>
      <text x="${pp.x.toFixed(1)}" y="${(pp.y + 9).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-size="7.5" font-weight="800">${sub}</text>
    `;
  }

  // 3D Extruded Hexes (upright text in both standard and portrait orientations)
  for (const h of board.hexes) {
    const hc = boardPt(h.x, h.y, portrait);
    const pts = [];
    const basePts = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k + 30);
      const cp = boardPt(h.x + R * Math.cos(a), h.y + R * Math.sin(a), portrait);
      pts.push(`${cp.x.toFixed(1)},${cp.y.toFixed(1)}`);
      basePts.push(`${cp.x.toFixed(1)},${(cp.y + 7).toFixed(1)}`);
    }
    const isSel = h.id === lobbySelectedHexId;
    const isDisabledNum = lobbySwapMode === "numbers" && h.terrain === "desert";
    const cls = [
      isHost && !isDisabledNum ? "hex-clickable" : "",
      isSel ? "hex-swap-selected" : "",
    ].filter(Boolean).join(" ");
    const dataAttr = isHost && !isDisabledNum ? `data-lhex="${h.id}"` : "";
    const numColor = h.number === 6 || h.number === 8 ? "#dc2626" : "#0f172a";

    html += `<g class="hex-group ${cls}" ${dataAttr}>
      <polygon points="${basePts.join(" ")}" fill="#1e293b" stroke="#0f172a" stroke-width="1.5" />
      <polygon points="${pts.join(" ")}" fill="url(#${CUSTOM_PHOTOS[h.terrain] ? "lobby-photo-" : "lobby-grad-"}${h.terrain})" stroke="${isSel ? "#fde047" : "#f8fafc"}" stroke-width="${isSel ? "5" : "2.5"}" />
      <rect x="${(hc.x - 28).toFixed(1)}" y="${(hc.y - 38.5).toFixed(1)}" width="56" height="15" rx="7.5" fill="rgba(11,19,36,0.8)" />
      <text x="${hc.x.toFixed(1)}" y="${(hc.y - 27.8).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="900" letter-spacing="0.5">${h.terrain.toUpperCase()}</text>
    `;
    if (h.number) {
      const dots = 6 - Math.abs(7 - h.number);
      html += `
        <circle cx="${hc.x.toFixed(1)}" cy="${(hc.y + 8).toFixed(1)}" r="23" fill="#fef3c7" stroke="#78350f" stroke-width="2.2" />
        <text x="${hc.x.toFixed(1)}" y="${(hc.y + 13).toFixed(1)}" text-anchor="middle" fill="${numColor}" font-size="21" font-weight="900">${h.number}</text>
        <text x="${hc.x.toFixed(1)}" y="${(hc.y + 24.5).toFixed(1)}" text-anchor="middle" fill="${numColor}" font-size="9" letter-spacing="0.8">${"•".repeat(dots)}</text>
      `;
    } else if (h.terrain !== "desert" && h.chitLetter) {
      html += `
        <circle cx="${hc.x.toFixed(1)}" cy="${(hc.y + 8).toFixed(1)}" r="22" fill="#1e293b" stroke="#fde68a" stroke-width="2.2" />
        <text x="${hc.x.toFixed(1)}" y="${(hc.y + 14.5).toFixed(1)}" text-anchor="middle" fill="#fde68a" font-size="19" font-weight="900">${escapeHtml(h.chitLetter)}</text>
      `;
    }
    html += `</g>`;
  }

  html += lobbyPortBadgesHtml;
  svg.innerHTML = html;

  if (isHost) {
    svg.querySelectorAll("[data-lhex]").forEach((el) => {
      el.onclick = () => {
        const id = Number(el.dataset.lhex);
        if (lobbySelectedHexId === null) {
          lobbySelectedHexId = id;
          playSound("build");
          renderLobbyBoard();
        } else if (lobbySelectedHexId === id) {
          lobbySelectedHexId = null;
          renderLobbyBoard();
        } else {
          const first = lobbySelectedHexId;
          lobbySelectedHexId = null;
          playSound("gain");
          send({
            type: lobbySwapMode === "tiles" ? "SWAP_TILES" : "SWAP_NUMBERS",
            hexIdA: first,
            hexIdB: id,
          });
        }
      };
    });
  }
}

function renderGame() {
  const me = getMe();
  const active = getActive();
  const isMyTurn = active && active.id === state.youId;
  const inMain = isMyTurn && state.phase === "MAIN";
  if (!inMain) buildMode = null;

  $("game-room-badge").textContent = state.roomCode;
  $("btn-scorecard")?.classList.toggle("hidden", state.phase !== "GAME_OVER");
  $("deck-badge-desktop").textContent = `Deck: ${state.devDeckCount}`;

  const phaseNames = {
    ROLL_OFF: `🎲 Roll-Off (Round ${state.rollOffRound || 1}): ${active.name} to roll`,
    SETUP_SETTLEMENT_1: `${active.name}: Place 1st House`,
    SETUP_ROAD_1: `${active.name}: Place 1st Road`,
    SETUP_SETTLEMENT_2: `${active.name}: Place 2nd House`,
    SETUP_ROAD_2: `${active.name}: Place 2nd Road`,
    PRE_ROLL: `${active.name}: Roll Dice`,
    DISCARD: `7 Rolled — Discarding`,
    MOVE_ROBBER: `${active.name}: Move Robber`,
    STEAL: `${active.name}: Steal Card`,
    ROAD_BUILDING: `${active.name}: Free Road (${state.freeRoadsLeft} left)`,
    MAIN: `${active.name}'s Turn`,
    GAME_OVER: `🏆 ${state.players.find((p) => p.id === state.winnerId)?.name || ""} Wins!`,
  };
  $("phase-banner").textContent = phaseNames[state.phase] || state.phase;

  // On-Board Animated Dice Tray
  renderBoardDiceTray(isMyTurn);

  // Players (Desktop + Mobile Strip)
  const pp = $("players-panel");
  const mp = $("mobile-players-strip");
  pp.innerHTML = "";
  mp.innerHTML = "";
  for (const p of state.players) {
    const isAct = p.id === active?.id;
    const lr = state.longestRoadPlayerId === p.id ? "🛤️" : "";
    const la = state.largestArmyPlayerId === p.id ? "⚔️" : "";

    const vPeer = voicePeersMap.get(p.id);
    const vBadge = vPeer ? `<span class="voice-tag ${vPeer.muted ? "muted" : ""}" title="${vPeer.muted ? "Muted in Voice" : "In Voice Call"}">${vPeer.muted ? "🔇" : "🎙️"}</span>` : "";
    const isSpk = voiceSpeakingIds.has(p.id);

    const card = document.createElement("div");
    card.dataset.playerCard = p.id;
    card.className = `player-card ${isAct ? "active-turn" : ""} ${isSpk ? "voice-speaking" : ""}`;
    const isOfflineHuman = !p.isBot && !p.connected;
    const canTakeover = isOfflineHuman && state.youId === state.hostId;
    card.innerHTML = `
      <div class="player-head">
        <span><span class="color-dot" style="background:${p.color};margin-right:6px"></span><strong>${escapeHtml(p.name)}</strong>${p.id === state.youId ? " (You)" : ""} ${lr}${la}${vBadge}${isOfflineHuman ? '<span class="offline-tag">Offline</span>' : ""}</span>
        <strong>${p.vpVisible} VP</strong>
      </div>
      <div class="player-stats">
        <span>🃏 ${p.resourceCount}</span>
        <span>📜 ${p.devCardCount}</span>
        <span>⚔️ ${p.knightsPlayed}</span>
      </div>
      ${canTakeover ? `<button class="takeover-btn" data-takeover="${p.id}">🤖 Replace with AI Bot</button>` : ""}
    `;
    const tkBtn = card.querySelector("[data-takeover]");
    if (tkBtn) {
      tkBtn.onclick = () => send({ type: "REPLACE_WITH_BOT", targetPlayerId: tkBtn.dataset.takeover });
    }
    pp.appendChild(card);

    const chip = document.createElement("div");
    chip.dataset.playerChip = p.id;
    chip.className = `m-player-chip ${isAct ? "active-turn" : ""} ${isSpk ? "voice-speaking" : ""}`;
    chip.innerHTML = `
      <span class="color-dot" style="background:${p.color}"></span>
      <span>${escapeHtml(p.name)}</span>
      <span class="vp-num">${p.vpVisible}VP</span>
      <span style="color:var(--muted)">🃏${p.resourceCount}</span>
      ${lr}${la}${vBadge}
      ${isOfflineHuman ? '<span class="offline-tag">Off</span>' : ""}
      ${canTakeover ? `<button class="m-takeover-btn" data-mtk="${p.id}">🤖 Bot</button>` : ""}
    `;
    const mtkBtn = chip.querySelector("[data-mtk]");
    if (mtkBtn) {
      mtkBtn.onclick = (e) => {
        e.stopPropagation();
        send({ type: "REPLACE_WITH_BOT", targetPlayerId: mtkBtn.dataset.mtk });
      };
    }
    mp.appendChild(chip);
  }

  // Special Award Cards
  const specialHtml = renderSpecialCardsHtml();
  $("desktop-special-cards").innerHTML = specialHtml;

  // Chat & Log
  const chatList = $("desktop-chat-list");
  chatList.innerHTML = renderChatHtml();
  chatList.scrollTop = chatList.scrollHeight;
  renderQuickChatBar($("desktop-quick-chat"));
  renderBoardLegend();

  const logEl = $("desktop-log-pane");
  logEl.innerHTML = state.log.map((l) => `<div class="log-entry">${escapeHtml(l.text)}</div>`).join("");
  logEl.scrollTop = logEl.scrollHeight;

  const chatCount = (state.chat || []).length;
  if (chatCount === 0) lastSeenChatCount = 0;
  if (openSheet === "chat") lastSeenChatCount = chatCount;
  $("dot-chat").classList.toggle("hidden", chatCount <= lastSeenChatCount);
  const leftChatTab = document.querySelector('[data-left-tab="chat"]');
  if (leftChatTab && state.players?.length) {
    const rolled = state.diceRolledCount || 0;
    const totalP = state.players.length;
    leftChatTab.textContent = `💬 Chat (${rolled}/${totalP} rolled)`;
  }

  // Detect resource gains for card bounce animation + sound
  gainedResources.clear();
  if (prevMyResources) {
    RESOURCES.forEach((r) => {
      if ((me.resources[r] || 0) > (prevMyResources[r] || 0)) gainedResources.add(r);
    });
    if (gainedResources.size > 0) playSound("gain");
  }
  prevMyResources = { ...me.resources };

  // Resource Cards Hand (Desktop + Mobile) with Animated Game-Icon Frames
  const handHtml = RESOURCES.map((r) => {
    const cnt = me.resources[r];
    const gainedCls = gainedResources.has(r) ? "gained" : "";
    return `<div class="res-card bg-${r} ${cnt === 0 ? "zero" : ""} ${gainedCls}" data-quick-trade="${r}" title="Tap to trade ${RES_LABELS[r]}">
      <div class="rc-badge">${cnt}</div>
      <div class="rc-art">${renderResArt(r)}</div>
      <div class="rc-name">${RES_LABELS[r]}</div>
    </div>`;
  }).join("");
  $("desktop-resources").innerHTML = handHtml;
  $("mobile-resources").innerHTML = handHtml;

  // Tap any owned resource card in your hand -> opens Trade pre-selected
  document.querySelectorAll("[data-quick-trade]").forEach((el) => {
    el.onclick = () => {
      if (!inMain) return;
      const r = el.dataset.quickTrade;
      resetTradeDraft();
      if (me.resources[r] >= getMyPortRate(r)) {
        tradeTab = "bank";
        bankGivePick = r;
      } else {
        tradeTab = "players";
        if (me.resources[r] > 0) tradeGive[r] = 1;
      }
      openBottomSheet("trade");
    };
  });

  // Desktop Action Buttons
  const canRollOffMe = state.phase === "ROLL_OFF" && (state.rollOffPending || []).includes(state.youId);
  $("d-btn-roll").disabled = !((isMyTurn && state.phase === "PRE_ROLL") || canRollOffMe);
  $("d-btn-roll").textContent = canRollOffMe ? "🎲 Roll-Off" : "🎲 Roll Dice";
  $("d-btn-trade").disabled = !inMain;
  $("d-btn-end").disabled = !inMain;

  // Build Recipes (Desktop)
  $("desktop-build-list").innerHTML = renderBuildRecipesHtml(me, inMain);
  bindBuildButtons($("desktop-build-list"));

  // Dev Cards (Desktop)
  $("desktop-dev-cards").innerHTML = renderDevCardsHtml(me, isMyTurn);
  bindDevCardButtons($("desktop-dev-cards"));

  // Mobile Primary Button (Roll / End Turn / Waiting)
  const mPrim = $("m-btn-primary");
  if (state.phase === "ROLL_OFF" && (state.rollOffPending || []).includes(state.youId)) {
    mPrim.disabled = false;
    mPrim.className = "btn-primary m-primary-btn";
    mPrim.textContent = "🎲 Roll-Off";
    mPrim.onclick = () => send({ type: "ROLL_OFF" });
  } else if (isMyTurn && state.phase === "PRE_ROLL") {
    mPrim.disabled = false;
    mPrim.className = "btn-primary m-primary-btn";
    mPrim.textContent = "🎲 Roll";
    mPrim.onclick = requestRollDice;
  } else if (inMain) {
    mPrim.disabled = false;
    mPrim.className = "btn-danger m-primary-btn";
    mPrim.textContent = "End Turn";
    mPrim.onclick = () => { buildMode = null; closeBottomSheet(); send({ type: "END_TURN" }); };
  } else {
    mPrim.disabled = true;
    mPrim.className = "btn-secondary m-primary-btn";
    mPrim.textContent = isMyTurn ? "Tap Board" : "Wait...";
    mPrim.onclick = null;
  }

  // Mobile Badges
  const canBuildAnything = inMain && (
    canAffordClient(me.resources, COSTS.road) ||
    canAffordClient(me.resources, COSTS.settlement) ||
    canAffordClient(me.resources, COSTS.city) ||
    (state.devDeckCount > 0 && canAffordClient(me.resources, COSTS.devCard))
  );
  $("dot-build").classList.toggle("hidden", !canBuildAnything);
  const devCnt = (me.devCards || []).length;
  $("badge-dev-count").textContent = devCnt;
  $("badge-dev-count").classList.toggle("hidden", devCnt === 0);

  // Floating Active Trade Banner
  renderFloatingTrade();

  // Refresh open bottom sheet if any
  if (openSheet) renderSheetContent(false);

  // Modals (Discard / Steal / Game Over) — never clobber Guide/Menu, always restore mandatory prompts
  const mustDiscard = state.phase === "DISCARD" && state.pendingDiscards.includes(state.youId);
  const mustSteal = state.phase === "STEAL" && isMyTurn;

  if (mustDiscard) {
    if (!discardModalOpen && !activeModalType) openDiscardModal();
  } else if (discardModalOpen) {
    discardModalOpen = false;
    if (activeModalType === "discard") closeModal(true);
  }

  if (mustSteal) {
    if (!stealModalOpen && !activeModalType) openStealModal();
  } else if (stealModalOpen) {
    stealModalOpen = false;
    if (activeModalType === "steal") closeModal(true);
  }

  if (state.phase === "GAME_OVER" && !gameOverDismissed && activeModalType !== "menu" && activeModalType !== "guide") {
    openGameOverModal();
  }

  updateTurnAlert(me, isMyTurn);
  updateActivityBanners();
  updateVoiceUi();
  renderBoard(isMyTurn);
}

function updateTurnAlert(me, isMyTurn) {
  const backdrop = $("turn-alert-backdrop");
  if (!backdrop || !state) return;

  const shouldAlert = isMyTurn && state.phase === "PRE_ROLL";
  if (!shouldAlert) {
    backdrop.classList.add("hidden");
    return;
  }

  const turnKey = `PRE_ROLL:${state.turnNumber}`;
  if (acknowledgedTurnKey === turnKey) {
    backdrop.classList.add("hidden");
    return;
  }

  const hasPlayableKnight = !me.devCardPlayedThisTurn &&
    (me.devCards || []).some((c) => c.type === "knight" && c.boughtTurn < state.turnNumber);

  $("turn-alert-title").textContent = "It's Your Turn!";
  $("turn-alert-msg").textContent = "Your turn to roll the dice.";
  const sub = $("turn-alert-sub");
  if (hasPlayableKnight) {
    sub.textContent = "Tip: You can also play a Knight card before rolling.";
    sub.classList.remove("hidden");
  } else {
    sub.classList.add("hidden");
  }

  backdrop.classList.remove("hidden");

  if (notifiedTurnKey !== turnKey) {
    notifiedTurnKey = turnKey;
    playSound("yourTurn");
    try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch {}
  }
}

function showActivityBanner(ev) {
  const stack = $("activity-feed-banners");
  if (!stack) return;
  const pill = document.createElement("div");
  pill.className = "activity-pill";
  pill.style.borderLeftColor = ev.color || "#f59e0b";
  pill.innerHTML = `
    <span class="activity-dot" style="background:${ev.color || "#f59e0b"}"></span>
    <span class="activity-icon">${ev.icon || "📣"}</span>
    <span class="activity-text">${escapeHtml(ev.text)}</span>
  `;
  stack.innerHTML = "";
  stack.appendChild(pill);
  setTimeout(() => {
    pill.classList.add("fade-out");
    setTimeout(() => pill.remove(), 350);
  }, 4500);
}

function updateActivityBanners() {
  const feed = state?.activityFeed || [];
  if (lastSeenActivityId === null) {
    // First sync on join/reconnect: baseline to latest event without replaying history
    lastSeenActivityId = feed.length > 0 ? feed[feed.length - 1].id : 0;
    return;
  }
  const fresh = feed.filter((ev) => ev.id > lastSeenActivityId);
  if (fresh.length === 0) return;
  lastSeenActivityId = fresh[fresh.length - 1].id;
  // Show only the latest 1 event so the top bar stays slim
  showActivityBanner(fresh[fresh.length - 1]);
}


function renderBoardLegend() {
  const el = $("board-legend");
  if (!el || !state?.players) return;
  el.innerHTML = state.players.map((p) => {
    const tag = getPlayerInitials(p.name);
    const you = p.id === state.youId ? " (You)" : "";
    return `<span class="legend-pill"><span class="legend-tag" style="background:${p.color}">${tag}</span>${escapeHtml(p.name)}${you}</span>`;
  }).join("");
}

function renderSpecialCardsHtml() {
  const lrHolder = state.players.find((p) => p.id === state.longestRoadPlayerId);
  const laHolder = state.players.find((p) => p.id === state.largestArmyPlayerId);
  return `
    <div class="special-card ${lrHolder ? "claimed" : ""}">
      <div class="sc-icon">🛤️</div>
      <div style="min-width:0">
        <div class="sc-title">Longest Road +2</div>
        <div class="sc-holder">${lrHolder ? `${escapeHtml(lrHolder.name)} (${state.longestRoadLength})` : "5+ roads"}</div>
      </div>
    </div>
    <div class="special-card ${laHolder ? "claimed" : ""}">
      <div class="sc-icon">⚔️</div>
      <div style="min-width:0">
        <div class="sc-title">Largest Army +2</div>
        <div class="sc-holder">${laHolder ? `${escapeHtml(laHolder.name)} (${state.largestArmyCount})` : "3+ knights"}</div>
      </div>
    </div>
  `;
}

function costChipsHtml(cost) {
  return Object.entries(cost)
    .map(([r, amt]) => `<span class="mini-res-chip bg-${r}">${renderResArt(r)}<span class="mrc-text">${amt} ${RES_LABELS[r]}</span></span>`)
    .join("");
}

function renderBuildRecipesHtml(me, inMain) {
  const items = [
    { key: "road", icon: "🛤️", name: "Road", vp: "Expand / Longest Road", cost: COSTS.road },
    { key: "settlement", icon: "🏠", name: "House", vp: "+1 VP", cost: COSTS.settlement },
    { key: "city", icon: "🏰", name: "City Upgrade", vp: "+2 VP (2x yield)", cost: COSTS.city },
    { key: "devCard", icon: "🃏", name: "Dev Card", vp: `Special (${state.devDeckCount} left)`, cost: COSTS.devCard },
  ];
  return items.map((it) => {
    const aff = inMain && canAffordClient(me.resources, it.cost) && (it.key !== "devCard" || state.devDeckCount > 0);
    const sel = buildMode === it.key;
    return `<button class="recipe-btn ${aff ? "affordable" : ""} ${sel ? "selected" : ""}" data-build="${it.key}" ${!aff ? "disabled" : ""}>
      <div class="recipe-top">
        <div class="recipe-left">
          <span class="recipe-icon">${it.icon}</span>
          <span class="recipe-name">${it.name}</span>
        </div>
        <span class="recipe-vp">${it.vp}</span>
      </div>
      <div class="cost-icons">${costChipsHtml(it.cost)}</div>
    </button>`;
  }).join("");
}

function bindBuildButtons(container) {
  container.querySelectorAll("[data-build]").forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.build;
      if (k === "devCard") {
        send({ type: "BUY_DEV_CARD" });
        if (openSheet === "build") closeBottomSheet();
        return;
      }
      buildMode = buildMode === k ? null : k;
      if (openSheet === "build") closeBottomSheet();
      render();
    };
  });
}

function renderDevCardsHtml(me, isMyTurn) {
  if (!me.devCards || me.devCards.length === 0) {
    return `<div class="subtitle" style="grid-column:1/-1;margin:0;font-size:0.8rem">No development cards yet. Buy one for Sheep + Wheat + Ore.</div>`;
  }
  return me.devCards.map((c) => {
    const info = DEV_INFO[c.type] || { icon: "🃏", title: c.type, desc: "" };
    const canPlay =
      isMyTurn &&
      !me.devCardPlayedThisTurn &&
      c.type !== "vp" &&
      c.boughtTurn < state.turnNumber &&
      (state.phase === "MAIN" || (state.phase === "PRE_ROLL" && c.type === "knight"));
    return `<div class="dev-visual-card ${c.type === "vp" ? "vp-card" : ""}">
      <div>
        <div class="dev-card-top"><span>${info.icon}</span><span>${info.title}</span></div>
        <div class="dev-card-desc">${info.desc}</div>
      </div>
      ${c.type !== "vp" ? `<button class="btn-primary" data-play-dev="${c.type}" ${!canPlay ? "disabled" : ""}>Play</button>` : `<span class="tag host" style="text-align:center">Auto +1 VP</span>`}
    </div>`;
  }).join("");
}

function bindDevCardButtons(container) {
  container.querySelectorAll("[data-play-dev]").forEach((btn) => {
    btn.onclick = () => {
      closeBottomSheet();
      playDevCard(btn.dataset.playDev);
    };
  });
}

function renderChatHtml() {
  const chats = state.chat || [];
  if (chats.length === 0) {
    return `<div style="color:var(--muted);font-size:0.78rem">No messages yet. Say hi or negotiate a trade!</div>`;
  }
  return chats.map((m) =>
    m.isSystem
      ? `<div class="chat-msg chat-system" style="border-left-color:${m.color || "#f59e0b"}">${formatChatTextWithIcons(m.text)}</div>`
      : `<div class="chat-msg"><span class="chat-author" style="color:${m.color}">${escapeHtml(m.name)}:</span>${formatChatTextWithIcons(m.text)}</div>`
  ).join("");
}

function renderFloatingTrade() {
  const box = $("floating-trade-banner");
  const tr = state.activeTrade;
  if (!tr) { box.classList.add("hidden"); return; }

  const fromP = state.players.find((p) => p.id === tr.fromPlayerId);
  box.classList.remove("hidden");

  if (tr.kind === "port") {
    const ownerP = state.players.find((p) => p.id === tr.portOwnerId);
    const portLabel = tr.portType === "3:1" ? "3:1 Any" : `2:1 ${RES_LABELS[tr.portType]}`;
    const feeObj = Object.fromEntries(RESOURCES.filter((r) => (tr.fee?.[r] || 0) > 0).map((r) => [r, tr.fee[r]]));
    const feeChips = Object.keys(feeObj).length
      ? costChipsHtml(feeObj)
      : `<span class="mini-pill" style="border:1px solid var(--border)">Free (0 cards)</span>`;
    const bankGiveChip = costChipsHtml({ [tr.bankGive]: tr.rate });
    const bankGetChip = costChipsHtml({ [tr.receive]: 1 });

    if (tr.fromPlayerId === state.youId) {
      box.innerHTML = `
        <strong>⚓ Port Request to ${escapeHtml(ownerP?.name || "Owner")} (Waiting...)</strong>
        <div class="trade-visual-row"><span>${portLabel}:</span>${bankGiveChip}<span>→</span>${bankGetChip}</div>
        <div class="trade-visual-row"><span>Owner Fee:</span>${feeChips}</div>
        <div class="trade-actions-row"><button class="btn-danger" id="ft-cancel">Cancel Request</button></div>
      `;
      $("ft-cancel").onclick = () => send({ type: "CANCEL_TRADE" });
    } else if (tr.portOwnerId === state.youId) {
      box.innerHTML = `
        <strong>⚓ ${escapeHtml(fromP?.name || "Player")} Wants Your ${portLabel} Port</strong>
        <div class="trade-visual-row"><span>You Get (Fee):</span>${feeChips}</div>
        <div class="trade-visual-row" style="font-size:0.74rem;color:var(--muted)"><span>Bank trade:</span>${bankGiveChip}<span>→</span>${bankGetChip}<span>(You give 0)</span></div>
        <div class="trade-actions-row">
          <button class="btn-success" id="ft-accept">Accept</button>
          <button class="btn-secondary" id="ft-decline">Decline</button>
        </div>
      `;
      $("ft-accept").onclick = () => send({ type: "RESPOND_TRADE", accept: true });
      $("ft-decline").onclick = () => send({ type: "RESPOND_TRADE", accept: false });
    } else {
      box.innerHTML = `
        <strong>⚓ ${escapeHtml(fromP?.name || "Player")} → ${escapeHtml(ownerP?.name || "Owner")}'s ${portLabel} Port</strong>
        <div class="trade-visual-row"><span>Fee:</span>${feeChips}<span>• Waiting...</span></div>
      `;
    }
    return;
  }

  const giveChips = costChipsHtml(Object.fromEntries(RESOURCES.filter((r) => tr.give[r] > 0).map((r) => [r, tr.give[r]])));
  const wantChips = costChipsHtml(Object.fromEntries(RESOURCES.filter((r) => tr.want[r] > 0).map((r) => [r, tr.want[r]])));

  if (tr.fromPlayerId === state.youId) {
    box.innerHTML = `
      <strong>Your Trade Offer (Waiting...)</strong>
      <div class="trade-visual-row"><span>Give:</span>${giveChips}<span>→ Want:</span>${wantChips}</div>
      <div class="trade-actions-row"><button class="btn-danger" id="ft-cancel">Cancel Offer</button></div>
    `;
    $("ft-cancel").onclick = () => send({ type: "CANCEL_TRADE" });
  } else if (tr.declinedBy.includes(state.youId)) {
    box.innerHTML = `<strong>${escapeHtml(fromP.name)}'s Trade</strong> (You declined)`;
  } else {
    const me = getMe();
    const canAccept = canAffordClient(me.resources, tr.want);
    box.innerHTML = `
      <strong>🤝 ${escapeHtml(fromP.name)} Offers a Trade</strong>
      <div class="trade-visual-row"><span>You Get:</span>${giveChips}<span>| You Give:</span>${wantChips}</div>
      <div class="trade-actions-row">
        <button class="btn-success" id="ft-accept" ${!canAccept ? "disabled" : ""}>Accept</button>
        <button class="btn-secondary" id="ft-decline">Decline</button>
      </div>
    `;
    $("ft-accept").onclick = () => send({ type: "RESPOND_TRADE", accept: true });
    $("ft-decline").onclick = () => send({ type: "RESPOND_TRADE", accept: false });
  }
}

// --- BOTTOM SHEET CONTROLLER (BUILD / TAP-TO-TRADE / CARDS / CHAT) ---
function resetTradeDraft() {
  bankGivePick = null;
  bankGetPick = null;
  tradeGive = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  tradeWant = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  portDealKey = null;
  portGivePick = null;
  portGetPick = null;
  portFee = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

function getOpponentPorts() {
  if (!state?.board) return [];
  const seen = new Set();
  const list = [];
  for (const v of state.board.vertices) {
    if (!v.building || !v.port || v.building.playerId === state.youId) continue;
    const key = `${v.building.playerId}|${v.port}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const owner = state.players.find((p) => p.id === v.building.playerId);
    if (!owner) continue;
    list.push({
      key,
      ownerId: owner.id,
      ownerName: owner.name,
      ownerColor: owner.color,
      portType: v.port,
      rate: v.port === "3:1" ? 3 : 2,
      label: v.port === "3:1" ? "3:1 Any" : `2:1 ${RES_LABELS[v.port]}`,
    });
  }
  return list;
}

function openBottomSheet(name) {
  openSheet = name;
  lastSheetRenderKey = "";
  if (name === "chat") lastSeenChatCount = (state.chat || []).length;
  $("sheet-backdrop").classList.remove("hidden");
  $("bottom-sheet").classList.remove("hidden");
  document.querySelectorAll("[data-sheet]").forEach((b) => b.classList.toggle("active", b.dataset.sheet === name));
  renderSheetContent(true);
}

function closeBottomSheet() {
  openSheet = null;
  lastSheetRenderKey = "";
  $("sheet-backdrop").classList.add("hidden");
  $("bottom-sheet").classList.add("hidden");
  document.querySelectorAll("[data-sheet]").forEach((b) => b.classList.remove("active"));
}

function renderSheetContent(force = false) {
  const me = getMe();
  const active = getActive();
  const isMyTurn = active && active.id === state.youId;
  const inMain = isMyTurn && state.phase === "MAIN";
  const body = $("sheet-body");
  if (openSheet !== "trade") body.classList.remove("trade-sheet-body");
  const prevScroll = body.scrollTop;

  if (openSheet === "build") {
    const key = JSON.stringify(["build", me.resources, inMain, buildMode, state.devDeckCount]);
    if (!force && key === lastSheetRenderKey) return;
    lastSheetRenderKey = key;
    $("sheet-title").textContent = "🏗️ Build & Costs";
    body.innerHTML = `
      <div class="build-recipe-grid">${renderBuildRecipesHtml(me, inMain)}</div>
      ${!inMain ? `<p class="subtitle" style="margin-top:10px;margin-bottom:0">You can build during your main turn after rolling the dice.</p>` : ""}
    `;
    bindBuildButtons(body);
    body.scrollTop = prevScroll;
  } else if (openSheet === "trade") {
    const oppPorts = getOpponentPorts();
    const key = JSON.stringify([
      "trade", tradeTab, me.resources, inMain, state.activeTrade,
      bankGivePick, bankGetPick, tradeGive, tradeWant,
      portDealKey, portGivePick, portGetPick, portFee, oppPorts.map((p) => p.key)
    ]);
    if (!force && key === lastSheetRenderKey) return;
    lastSheetRenderKey = key;
    $("sheet-title").textContent = "🤝 Trade Center";
    body.classList.add("trade-sheet-body");
    renderTapTradeSheet(body, me, inMain, oppPorts);
  } else if (openSheet === "cards") {
    const key = JSON.stringify(["cards", me.devCards, isMyTurn, state.phase, state.turnNumber, state.longestRoadPlayerId, state.largestArmyPlayerId, state.devDeckCount]);
    if (!force && key === lastSheetRenderKey) return;
    lastSheetRenderKey = key;
    $("sheet-title").textContent = "🃏 Cards & Special Awards";
    body.innerHTML = `
      <div class="section-title" style="margin-bottom:6px">Special Award Cards</div>
      <div class="special-cards-row" style="margin-bottom:14px">${renderSpecialCardsHtml()}</div>
      <div class="section-title" style="margin-bottom:6px">Your Development Cards (Deck: ${state.devDeckCount})</div>
      <div class="dev-cards-grid">${renderDevCardsHtml(me, isMyTurn)}</div>
    `;
    bindDevCardButtons(body);
    body.scrollTop = prevScroll;
  } else if (openSheet === "chat") {
    $("sheet-title").textContent = "💬 Room Chat & Game Log";
    const existingList = $("sheet-chat-list");
    const existingLog = $("sheet-log-list");
    if (!force && existingList && existingLog) {
      // Update messages & log in-place so typing in #sheet-chat-input is NEVER wiped!
      existingList.innerHTML = renderChatHtml();
      existingList.scrollTop = existingList.scrollHeight;
      existingLog.innerHTML = state.log.slice(-25).map((l) => `<div class="log-entry">${escapeHtml(l.text)}</div>`).join("");
      existingLog.scrollTop = existingLog.scrollHeight;
      return;
    }
    body.innerHTML = `
      <div class="sheet-chat-wrap">
        <div class="tab-bar" style="margin-bottom:8px;flex-shrink:0">
          <button type="button" class="tab-btn ${mobileChatSubTab === "chat" ? "active" : ""}" data-ms-tab="chat">💬 Quick Chat</button>
          <button type="button" class="tab-btn ${mobileChatSubTab === "log" ? "active" : ""}" data-ms-tab="log">📜 Game Log</button>
        </div>
        <div id="sheet-chat-panel" class="chat-pane ${mobileChatSubTab !== "chat" ? "hidden" : ""}">
          <div id="sheet-chat-list" class="chat-list">${renderChatHtml()}</div>
          <div id="sheet-quick-chat" class="quick-chat-bar"></div>
          <form id="sheet-chat-form" class="chat-form">
            <input id="sheet-chat-input" type="text" maxlength="200" placeholder="Optional message..." autocomplete="off" />
            <button type="submit" class="btn-primary">Send</button>
          </form>
        </div>
        <div id="sheet-log-list" class="game-log ${mobileChatSubTab !== "log" ? "hidden" : ""}">
          ${state.log.slice(-25).map((l) => `<div class="log-entry">${escapeHtml(l.text)}</div>`).join("")}
        </div>
      </div>
    `;
    const scl = $("sheet-chat-list");
    scl.scrollTop = scl.scrollHeight;
    const sll = $("sheet-log-list");
    sll.scrollTop = sll.scrollHeight;
    renderQuickChatBar($("sheet-quick-chat"));
    body.querySelectorAll("[data-ms-tab]").forEach((btn) => {
      btn.onclick = () => {
        mobileChatSubTab = btn.dataset.msTab;
        body.querySelectorAll("[data-ms-tab]").forEach((b) => b.classList.toggle("active", b.dataset.msTab === mobileChatSubTab));
        $("sheet-chat-panel").classList.toggle("hidden", mobileChatSubTab !== "chat");
        $("sheet-log-list").classList.toggle("hidden", mobileChatSubTab !== "log");
      };
    });
    $("sheet-chat-form").onsubmit = (e) => {
      e.preventDefault();
      const inp = $("sheet-chat-input");
      if (inp.value.trim()) {
        send({ type: "CHAT", text: inp.value.trim() });
        inp.value = "";
      }
    };
  }
}

function renderTapTradeSheet(body, me, inMain, oppPorts = []) {
  const prevScrollEl = body.querySelector(".trade-tab-scroll");
  const savedTabScroll = prevScrollEl ? prevScrollEl.scrollTop : 0;

  // Validate selections against current hand
  if (bankGivePick && me.resources[bankGivePick] < getMyPortRate(bankGivePick)) {
    bankGivePick = null;
  }
  if (bankGivePick && bankGetPick === bankGivePick) bankGetPick = null;

  const tabsHtml = `
    <div class="trade-tabs-bar">
      <button type="button" class="trade-tab-btn ${tradeTab === "bank" ? "active" : ""}" data-ttab="bank">🏦 Bank / Port</button>
      <button type="button" class="trade-tab-btn ${tradeTab === "players" ? "active" : ""}" data-ttab="players">🤝 Players</button>
      <button type="button" class="trade-tab-btn ${tradeTab === "port" ? "active" : ""}" data-ttab="port">⚓ Player's Port${oppPorts.length ? ` (${oppPorts.length})` : ""}</button>
    </div>
  `;

  let contentHtml = "";
  let footerHtml = "";

  if (!inMain) {
    contentHtml = `<div class="trade-empty-note">You can trade during your main turn after rolling the dice.</div>`;
    footerHtml = `<div class="trade-pinned-footer"><button type="button" class="btn-secondary full-width" id="tr-close-wait">Close</button></div>`;
  } else if (tradeTab === "bank") {
    const giveCardsHtml = RESOURCES.map((r) => {
      const rate = getMyPortRate(r);
      const have = me.resources[r] || 0;
      const can = have >= rate;
      const sel = bankGivePick === r;
      return `<button type="button" class="trade-pick-card bg-${r} ${can ? "can-afford" : "short"} ${sel ? "selected" : ""}" data-bgive="${r}" ${!can ? "disabled" : ""}>
        <span class="tp-badge">${have}</span>
        <span class="tp-img">${renderResArt(r)}</span>
        <span class="tp-name">${RES_LABELS[r]}</span>
        <span class="tp-rate">${can ? `Give ${rate}` : `Need ${rate}`}</span>
      </button>`;
    }).join("");

    const getCardsHtml = RESOURCES.map((r) => {
      const disabled = !bankGivePick || r === bankGivePick;
      const sel = bankGetPick === r;
      return `<button type="button" class="trade-pick-card bg-${r} ${sel ? "selected" : ""}" data-bget="${r}" ${disabled ? "disabled" : ""}>
        <span class="tp-img">${renderResArt(r)}</span>
        <span class="tp-name">${RES_LABELS[r]}</span>
        <span class="tp-rate">Get 1</span>
      </button>`;
    }).join("");

    const ready = !!(bankGivePick && bankGetPick && bankGivePick !== bankGetPick && me.resources[bankGivePick] >= getMyPortRate(bankGivePick));
    const rate = bankGivePick ? getMyPortRate(bankGivePick) : 4;
    const btnText = ready
      ? `🏦 Trade ${rate} ${RES_LABELS[bankGivePick]} → Get 1 ${RES_LABELS[bankGetPick]}`
      : (bankGivePick ? `Tap 1 Card You Want to Get` : `Tap a Highlighted Card to Give`);

    contentHtml = `
      <div class="trade-section">
        <div class="trade-section-label">1. Tap Resource to Give (Your Rate Shown)</div>
        <div class="trade-pick-grid">${giveCardsHtml}</div>
      </div>
      <div class="trade-section" style="margin-bottom:4px">
        <div class="trade-section-label">2. Tap 1 Resource You Want from Bank</div>
        <div class="trade-pick-grid">${getCardsHtml}</div>
      </div>
    `;
    footerHtml = `
      <div class="trade-pinned-footer">
        <button type="button" class="btn-primary full-width trade-action-main" id="tr-bank-exec" ${!ready ? "disabled" : ""}>${btnText}</button>
      </div>
    `;
  } else if (tradeTab === "players") {
    const ownedResources = RESOURCES.filter((r) => me.resources[r] > 0);
    const giveButtonsHtml = ownedResources.length === 0
      ? `<div class="trade-empty-note" style="padding:10px">You have no cards in hand to offer right now.</div>`
      : ownedResources.map((r) => {
          const left = me.resources[r] - tradeGive[r];
          return `<button type="button" class="trade-pick-card bg-${r} ${tradeGive[r] > 0 ? "selected" : ""}" data-add-give="${r}" ${left <= 0 ? "disabled" : ""}>
            <span class="tp-badge">${left}</span>
            <span class="tp-img">${renderResArt(r)}</span>
            <span class="tp-name">${RES_LABELS[r]}</span>
            <span class="tp-rate">${tradeGive[r] > 0 ? `Giving ${tradeGive[r]}` : "+1 Give"}</span>
          </button>`;
        }).join("");

    const wantButtonsHtml = RESOURCES.map((r) =>
      `<button type="button" class="trade-pick-card bg-${r} ${tradeWant[r] > 0 ? "selected" : ""}" data-add-want="${r}">
        <span class="tp-img">${renderResArt(r)}</span>
        <span class="tp-name">${RES_LABELS[r]}</span>
        <span class="tp-rate">${tradeWant[r] > 0 ? `Want ${tradeWant[r]}` : "+1 Want"}</span>
      </button>`
    ).join("");

    const givePills = RESOURCES.filter((r) => tradeGive[r] > 0)
      .map((r) => `<span class="offer-pill bg-${r}" data-rem-give="${r}">${tradeGive[r]}× ${RES_LABELS[r]} ✕</span>`).join("");
    const wantPills = RESOURCES.filter((r) => tradeWant[r] > 0)
      .map((r) => `<span class="offer-pill bg-${r}" data-rem-want="${r}">${tradeWant[r]}× ${RES_LABELS[r]} ✕</span>`).join("");

    const hasGive = RESOURCES.some((r) => tradeGive[r] > 0);
    const hasWant = RESOURCES.some((r) => tradeWant[r] > 0);

    contentHtml = `
      <div class="trade-section">
        <div class="trade-section-label">1. Tap Cards You Give (from your hand)</div>
        <div class="trade-pick-grid">${giveButtonsHtml}</div>
      </div>
      <div class="trade-section" style="margin-bottom:4px">
        <div class="trade-section-label">2. Tap Cards You Want</div>
        <div class="trade-pick-grid">${wantButtonsHtml}</div>
      </div>
    `;
    footerHtml = `
      <div class="trade-pinned-footer">
        <div class="offer-tray compact-tray">
          ${givePills || '<span class="tray-ph">Give...</span>'}
          <span style="color:var(--accent);font-weight:900">⇄</span>
          ${wantPills || '<span class="tray-ph">Want...</span>'}
        </div>
        <div class="trade-footer-btns">
          <button type="button" class="btn-secondary" id="tr-clear">Clear</button>
          <button type="button" class="btn-primary trade-action-main" id="tr-send" ${!(hasGive && hasWant && !state.activeTrade) ? "disabled" : ""}>${state.activeTrade ? "Trade Pending..." : "🤝 Send to Players"}</button>
        </div>
      </div>
    `;
  } else if (tradeTab === "port") {
    if (oppPorts.length === 0) {
      contentHtml = `<div class="trade-empty-note">No other player owns a coastal port yet. Once someone builds on a 2:1 or 3:1 port, you can request to use it here.</div>`;
      footerHtml = `<div class="trade-pinned-footer"><button type="button" class="btn-secondary full-width" id="tr-close-wait">Close</button></div>`;
    } else {
      // Auto-select first port if none chosen or previous disappeared
      let selPort = oppPorts.find((p) => p.key === portDealKey);
      if (!selPort) {
        selPort = oppPorts[0];
        portDealKey = selPort.key;
        portGivePick = selPort.portType === "3:1" ? null : selPort.portType;
        portGetPick = null;
        portFee = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
      }
      if (selPort.portType !== "3:1") {
        portGivePick = selPort.portType;
      }
      if (portGivePick && me.resources[portGivePick] < selPort.rate) {
        if (selPort.portType === "3:1") portGivePick = null;
      }
      if (portGivePick && portGetPick === portGivePick) portGetPick = null;

      // Clamp fee against remaining cards after bank cost
      for (const r of RESOURCES) {
        const reserved = r === portGivePick ? selPort.rate : 0;
        const maxFee = Math.max(0, (me.resources[r] || 0) - reserved);
        if (portFee[r] > maxFee) portFee[r] = maxFee;
      }

      const portButtonsHtml = oppPorts.map((p) => `
        <button type="button" class="port-owner-pill ${p.key === selPort.key ? "selected" : ""}" data-pdeal="${escapeHtml(p.key)}">
          <span class="color-dot" style="background:${p.ownerColor}"></span>
          <span><strong>${escapeHtml(p.ownerName)}</strong> • ${p.label}</span>
        </button>
      `).join("");

      let stepBankGiveHtml = "";
      if (selPort.portType === "3:1") {
        const gCards = RESOURCES.map((r) => {
          const have = me.resources[r] || 0;
          const can = have >= 3;
          const sel = portGivePick === r;
          return `<button type="button" class="trade-pick-card bg-${r} ${can ? "can-afford" : "short"} ${sel ? "selected" : ""}" data-pgive="${r}" ${!can ? "disabled" : ""}>
            <span class="tp-badge">${have}</span>
            <span class="tp-img">${renderResArt(r)}</span>
            <span class="tp-name">${RES_LABELS[r]}</span>
            <span class="tp-rate">${can ? "Pay 3" : "Need 3"}</span>
          </button>`;
        }).join("");
        stepBankGiveHtml = `
          <div class="trade-section">
            <div class="trade-section-label">2. Tap 3 Cards to Pay Bank (via 3:1 Port)</div>
            <div class="trade-pick-grid">${gCards}</div>
          </div>
        `;
      } else {
        const have = me.resources[selPort.portType] || 0;
        const can = have >= 2;
        stepBankGiveHtml = `
          <div class="trade-section">
            <div class="trade-section-label">2. Bank Cost (2:1 ${RES_LABELS[selPort.portType]} Port)</div>
            <div class="port-rate-note ${can ? "ok" : "warn"}">
              ${can
                ? `✅ You have ${have} ${RES_LABELS[selPort.portType]} — paying <strong>2 ${RES_LABELS[selPort.portType]}</strong> to the Bank.`
                : `⚠️ You need at least <strong>2 ${RES_LABELS[selPort.portType]}</strong> (you have ${have}).`}
            </div>
          </div>
        `;
      }

      const canPayBank = !!(portGivePick && (me.resources[portGivePick] || 0) >= selPort.rate);
      const getCardsHtml = RESOURCES.map((r) => {
        const disabled = !canPayBank || r === portGivePick;
        const sel = portGetPick === r;
        return `<button type="button" class="trade-pick-card bg-${r} ${sel ? "selected" : ""}" data-pget="${r}" ${disabled ? "disabled" : ""}>
          <span class="tp-img">${renderResArt(r)}</span>
          <span class="tp-name">${RES_LABELS[r]}</span>
          <span class="tp-rate">Get 1</span>
        </button>`;
      }).join("");

      const feeCardsHtml = RESOURCES.map((r) => {
        const reserved = r === portGivePick ? selPort.rate : 0;
        const spare = Math.max(0, (me.resources[r] || 0) - reserved - portFee[r]);
        return `<button type="button" class="trade-pick-card bg-${r} ${portFee[r] > 0 ? "selected" : ""}" data-pfee-add="${r}" ${(!canPayBank || spare <= 0) ? "disabled" : ""}>
          <span class="tp-badge">${spare}</span>
          <span class="tp-img">${renderResArt(r)}</span>
          <span class="tp-name">${RES_LABELS[r]}</span>
          <span class="tp-rate">${portFee[r] > 0 ? `Fee ${portFee[r]}` : "+1 Fee"}</span>
        </button>`;
      }).join("");

      const feePills = RESOURCES.filter((r) => portFee[r] > 0)
        .map((r) => `<span class="offer-pill bg-${r}" data-pfee-rem="${r}">${portFee[r]}× ${RES_LABELS[r]} ✕</span>`).join("");
      const feeCount = RESOURCES.reduce((s, r) => s + (portFee[r] || 0), 0);
      const ready = canPayBank && !!portGetPick && portGetPick !== portGivePick && !state.activeTrade;

      const askText = state.activeTrade
        ? "Trade Pending..."
        : ready
          ? `⚓ Ask ${selPort.ownerName}: ${selPort.rate} ${RES_LABELS[portGivePick]} → 1 ${RES_LABELS[portGetPick]}${feeCount ? ` (+${feeCount} Fee)` : " (Free)"}`
          : (!canPayBank ? `Need ${selPort.rate} cards for this port` : "Tap 1 Card You Want from Bank");

      contentHtml = `
        <div class="trade-section">
          <div class="trade-section-label">1. Choose Opponent's Port</div>
          <div class="port-owner-list">${portButtonsHtml}</div>
        </div>
        ${stepBankGiveHtml}
        <div class="trade-section">
          <div class="trade-section-label">3. Tap 1 Card You Want from Bank</div>
          <div class="trade-pick-grid">${getCardsHtml}</div>
        </div>
        <div class="trade-section" style="margin-bottom:4px">
          <div class="trade-section-label">4. Optional Fee for ${escapeHtml(selPort.ownerName)} (0+ cards • Owner must accept)</div>
          <div class="trade-pick-grid">${feeCardsHtml}</div>
        </div>
      `;
      footerHtml = `
        <div class="trade-pinned-footer">
          <div class="offer-tray compact-tray">
            <span class="tray-ph">Fee to ${escapeHtml(selPort.ownerName)}:</span>
            ${feePills || '<span class="mini-pill" style="border:1px solid var(--border)">Free (0 cards)</span>'}
          </div>
          <div class="trade-footer-btns">
            <button type="button" class="btn-secondary" id="tr-port-clear">Reset Fee</button>
            <button type="button" class="btn-primary trade-action-main" id="tr-port-send" ${!ready ? "disabled" : ""}>${askText}</button>
          </div>
        </div>
      `;
    }
  }

  body.innerHTML = `
    <div class="trade-sheet-wrap">
      ${tabsHtml}
      <div class="trade-tab-scroll">${contentHtml}</div>
      ${footerHtml}
    </div>
  `;

  const newScrollEl = body.querySelector(".trade-tab-scroll");
  if (newScrollEl) newScrollEl.scrollTop = savedTabScroll;

  // Bind tab switches
  body.querySelectorAll("[data-ttab]").forEach((b) => {
    b.onclick = () => {
      tradeTab = b.dataset.ttab;
      renderSheetContent(true);
    };
  });

  if ($("tr-close-wait")) $("tr-close-wait").onclick = closeBottomSheet;

  // Bind Bank tab controls
  body.querySelectorAll("[data-bgive]").forEach((b) => {
    b.onclick = () => {
      bankGivePick = b.dataset.bgive;
      if (bankGetPick === bankGivePick) bankGetPick = null;
      renderSheetContent(true);
    };
  });
  body.querySelectorAll("[data-bget]").forEach((b) => {
    b.onclick = () => {
      bankGetPick = b.dataset.bget;
      renderSheetContent(true);
    };
  });
  if ($("tr-bank-exec")) {
    $("tr-bank-exec").onclick = () => {
      if (!bankGivePick || !bankGetPick) return;
      send({ type: "BANK_TRADE", give: bankGivePick, receive: bankGetPick });
      resetTradeDraft();
      renderSheetContent(true);
    };
  }

  // Bind Players tab controls
  body.querySelectorAll("[data-add-give]").forEach((b) => {
    b.onclick = () => { tradeGive[b.dataset.addGive] += 1; renderSheetContent(true); };
  });
  body.querySelectorAll("[data-add-want]").forEach((b) => {
    b.onclick = () => { tradeWant[b.dataset.addWant] += 1; renderSheetContent(true); };
  });
  body.querySelectorAll("[data-rem-give]").forEach((b) => {
    b.onclick = () => { tradeGive[b.dataset.remGive] = Math.max(0, tradeGive[b.dataset.remGive] - 1); renderSheetContent(true); };
  });
  body.querySelectorAll("[data-rem-want]").forEach((b) => {
    b.onclick = () => { tradeWant[b.dataset.remWant] = Math.max(0, tradeWant[b.dataset.remWant] - 1); renderSheetContent(true); };
  });
  if ($("tr-clear")) $("tr-clear").onclick = () => { resetTradeDraft(); renderSheetContent(true); };
  if ($("tr-send")) {
    $("tr-send").onclick = () => {
      send({ type: "OFFER_TRADE", give: { ...tradeGive }, want: { ...tradeWant } });
      resetTradeDraft();
      closeBottomSheet();
    };
  }

  // Bind Player's Port tab controls
  body.querySelectorAll("[data-pdeal]").forEach((b) => {
    b.onclick = () => {
      portDealKey = b.dataset.pdeal;
      const p = oppPorts.find((x) => x.key === portDealKey);
      portGivePick = p && p.portType !== "3:1" ? p.portType : null;
      portGetPick = null;
      portFee = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
      renderSheetContent(true);
    };
  });
  body.querySelectorAll("[data-pgive]").forEach((b) => {
    b.onclick = () => {
      portGivePick = b.dataset.pgive;
      if (portGetPick === portGivePick) portGetPick = null;
      renderSheetContent(true);
    };
  });
  body.querySelectorAll("[data-pget]").forEach((b) => {
    b.onclick = () => {
      portGetPick = b.dataset.pget;
      renderSheetContent(true);
    };
  });
  body.querySelectorAll("[data-pfee-add]").forEach((b) => {
    b.onclick = () => {
      portFee[b.dataset.pfeeAdd] += 1;
      renderSheetContent(true);
    };
  });
  body.querySelectorAll("[data-pfee-rem]").forEach((b) => {
    b.onclick = () => {
      portFee[b.dataset.pfeeRem] = Math.max(0, portFee[b.dataset.pfeeRem] - 1);
      renderSheetContent(true);
    };
  });
  if ($("tr-port-clear")) {
    $("tr-port-clear").onclick = () => {
      portFee = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
      renderSheetContent(true);
    };
  }
  if ($("tr-port-send")) {
    $("tr-port-send").onclick = () => {
      const p = oppPorts.find((x) => x.key === portDealKey);
      if (!p || !portGivePick || !portGetPick) return;
      send({
        type: "OFFER_PORT_TRADE",
        portOwnerId: p.ownerId,
        portType: p.portType,
        bankGive: portGivePick,
        receive: portGetPick,
        fee: { ...portFee },
      });
      resetTradeDraft();
      closeBottomSheet();
    };
  }
}

// --- BOARD SVG RENDERER ---
function renderBoard(isMyTurn) {
  const svg = $("board-svg");
  const board = state.board;
  if (!board) return;

  const portrait = isPortraitMobileBoard();
  svg.setAttribute("viewBox", portrait ? "-274 -272 548 544" : "-270 -272 540 544");

  const R = 60;
  let html = getHexPatternsDefs("game", portrait);

  // 1. Snug Coastal Port Dock Lines (underneath hexes) + Badges (drawn above hexes)
  let gamePortBadgesHtml = "";
  for (const p of board.ports) {
    const v1 = boardPt(board.vertices[p.v1].x, board.vertices[p.v1].y, portrait);
    const v2 = boardPt(board.vertices[p.v2].x, board.vertices[p.v2].y, portrait);
    const rawPort = getSnugPortPos(board, p);
    const pp = boardPt(rawPort.x, rawPort.y, portrait);
    const label = p.type === "3:1" ? "3:1" : "2:1";
    const sub = p.type === "3:1" ? "ANY" : p.type.slice(0, 3).toUpperCase();
    html += `
      <line x1="${pp.x.toFixed(1)}" y1="${pp.y.toFixed(1)}" x2="${v1.x.toFixed(1)}" y2="${v1.y.toFixed(1)}" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="3 3" opacity="0.82" />
      <line x1="${pp.x.toFixed(1)}" y1="${pp.y.toFixed(1)}" x2="${v2.x.toFixed(1)}" y2="${v2.y.toFixed(1)}" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="3 3" opacity="0.82" />
    `;
    gamePortBadgesHtml += `
      <circle cx="${pp.x.toFixed(1)}" cy="${pp.y.toFixed(1)}" r="16.5" fill="#0f172a" stroke="#f59e0b" stroke-width="2" />
      <text x="${pp.x.toFixed(1)}" y="${(pp.y - 1).toFixed(1)}" text-anchor="middle" fill="#fde68a" font-size="9.5" font-weight="900">${label}</text>
      <text x="${pp.x.toFixed(1)}" y="${(pp.y + 9).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-size="7.5" font-weight="800">${sub}</text>
    `;
  }

  // 2. Illustrated Hexes (+ Production Glow, enlarged upright numbers & labels)
  const canMoveRobber = isMyTurn && state.phase === "MOVE_ROBBER";
  const prod = state.lastProduction;
  const isFreshProd = prod && prod.id !== lastProdAnimId;
  const prodHexSet = new Set(prod?.hexIds || []);
  for (const h of board.hexes) {
    const hc = boardPt(h.x, h.y, portrait);
    const pts = [];
    const basePts = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k + 30);
      const cp = boardPt(h.x + R * Math.cos(a), h.y + R * Math.sin(a), portrait);
      pts.push(`${cp.x.toFixed(1)},${cp.y.toFixed(1)}`);
      basePts.push(`${cp.x.toFixed(1)},${(cp.y + 7).toFixed(1)}`);
    }
    const isRobber = h.id === board.robberHexId;
    const classes = ["hex-group"];
    if (canMoveRobber && !isRobber) classes.push("hex-clickable");
    if (prodHexSet.has(h.id)) classes.push("hex-producing");
    const clsAttr = classes.length ? `class="${classes.join(" ")}"` : "";
    const dataAttr = canMoveRobber && !isRobber ? `data-hex="${h.id}"` : "";
    const numColor = h.number === 6 || h.number === 8 ? "#dc2626" : "#0f172a";

    html += `<g ${clsAttr} ${dataAttr}>
      <polygon points="${basePts.join(" ")}" fill="#1e293b" stroke="#0f172a" stroke-width="1.5" />
      <polygon points="${pts.join(" ")}" fill="url(#${CUSTOM_PHOTOS[h.terrain] ? "game-photo-" : "game-grad-"}${h.terrain})" stroke="#f8fafc" stroke-width="2.5" />
      ${CUSTOM_PHOTOS[h.terrain] ? "" : hexIllustration(h.terrain, hc.x, hc.y)}
      <rect x="${(hc.x - 28).toFixed(1)}" y="${(hc.y - 38.5).toFixed(1)}" width="56" height="15" rx="7.5" fill="rgba(11,19,36,0.8)" />
      <text x="${hc.x.toFixed(1)}" y="${(hc.y - 27.8).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="900" letter-spacing="0.5">${h.terrain.toUpperCase()}</text>
    `;
    if (h.number) {
      const dots = 6 - Math.abs(7 - h.number);
      html += `
        <circle cx="${hc.x.toFixed(1)}" cy="${(hc.y + 8).toFixed(1)}" r="23" fill="#fef3c7" stroke="#78350f" stroke-width="2.2" />
        <text x="${hc.x.toFixed(1)}" y="${(hc.y + 13).toFixed(1)}" text-anchor="middle" fill="${numColor}" font-size="21" font-weight="900">${h.number}</text>
        <text x="${hc.x.toFixed(1)}" y="${(hc.y + 24.5).toFixed(1)}" text-anchor="middle" fill="${numColor}" font-size="9" letter-spacing="0.8">${"•".repeat(dots)}</text>
      `;
    } else if (h.terrain !== "desert" && h.chitLetter) {
      html += `
        <circle cx="${hc.x.toFixed(1)}" cy="${(hc.y + 8).toFixed(1)}" r="22" fill="#1e293b" stroke="#fde68a" stroke-width="2.2" />
        <text x="${hc.x.toFixed(1)}" y="${(hc.y + 14.5).toFixed(1)}" text-anchor="middle" fill="#fde68a" font-size="19" font-weight="900">${escapeHtml(h.chitLetter)}</text>
      `;
    }
    if (isRobber) {
      html += `
        <g transform="translate(${(hc.x + 26).toFixed(1)},${(hc.y + 18).toFixed(1)})">
          <title>Robber — Blocks resource production on this hex!</title>
          <circle cx="0" cy="0" r="14" fill="#0f172a" stroke="#ef4444" stroke-width="2.5" />
          <circle cx="0" cy="-3.5" r="4" fill="#f87171" />
          <path d="M-6.5,6.5 Q0,0.5 6.5,6.5" fill="#f87171" />
        </g>
      `;
    }
    html += `</g>`;
  }

  // 2b. Port Badges rendered above hexes (below streets/buildings)
  html += gamePortBadgesHtml;

  // 3. Built Streets (Paved roadbed + player color + white dashed lane markings)
  for (const e of board.edges) {
    if (!e.road) continue;
    const v1 = boardPt(board.vertices[e.v1].x, board.vertices[e.v1].y, portrait);
    const v2 = boardPt(board.vertices[e.v2].x, board.vertices[e.v2].y, portrait);
    const owner = state.players.find((p) => p.id === e.road.playerId);
    html += renderStreetSvg(v1.x, v1.y, v2.x, v2.y, owner.color);
  }

  // 4. Clickable Street Targets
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
      const v1 = boardPt(board.vertices[e.v1].x, board.vertices[e.v1].y, portrait);
      const v2 = boardPt(board.vertices[e.v2].x, board.vertices[e.v2].y, portrait);
      html += `<line class="edge-target" data-edge="${e.id}" x1="${v1.x.toFixed(1)}" y1="${v1.y.toFixed(1)}" x2="${v2.x.toFixed(1)}" y2="${v2.y.toFixed(1)}" />`;
    }
  }

  // 5. Built Homes (Settlements) & Multi-Tower Cities (Pure illustrated silhouettes)
  for (const v of board.vertices) {
    if (!v.building) continue;
    const owner = state.players.find((p) => p.id === v.building.playerId);
    const vp = boardPt(v.x, v.y, portrait);
    if (v.building.type === "settlement") {
      html += renderHomePieceSvg(vp.x, vp.y, owner.color, owner.name);
    } else {
      html += renderCityPieceSvg(vp.x, vp.y, owner.color, owner.name);
    }
  }

  // 6. Clickable Home / City Targets
  const showSettlementTargets =
    isMyTurn &&
    (state.phase === "SETUP_SETTLEMENT_1" ||
      state.phase === "SETUP_SETTLEMENT_2" ||
      (state.phase === "MAIN" && buildMode === "settlement"));

  if (showSettlementTargets) {
    const isSetup = state.phase === "SETUP_SETTLEMENT_1" || state.phase === "SETUP_SETTLEMENT_2";
    for (const v of board.vertices) {
      if (!clientVertexLegal(v, state.youId, isSetup)) continue;
      const vp = boardPt(v.x, v.y, portrait);
      html += `<circle class="node-target" data-vertex="${v.id}" cx="${vp.x.toFixed(1)}" cy="${vp.y.toFixed(1)}" r="12" />`;
    }
  }

  if (isMyTurn && state.phase === "MAIN" && buildMode === "city") {
    for (const v of board.vertices) {
      if (v.building?.playerId === state.youId && v.building.type === "settlement") {
        const vp = boardPt(v.x, v.y, portrait);
        html += `<circle class="node-target" data-city="${v.id}" cx="${vp.x.toFixed(1)}" cy="${vp.y.toFixed(1)}" r="16" />`;
      }
    }
  }

  // 7. Floating +1/+2 Production Popups on newly hit hexes
  if (isFreshProd && prod.popups?.length) {
    lastProdAnimId = prod.id;
    const byHex = new Map();
    for (const p of prod.popups) {
      if (!byHex.has(p.hexId)) byHex.set(p.hexId, []);
      byHex.get(p.hexId).push(p);
    }
    for (const [hexId, list] of byHex.entries()) {
      const h = board.hexes[hexId];
      if (!h) continue;
      const hc = boardPt(h.x, h.y, portrait);
      list.forEach((item, idx) => {
        const ox = hc.x + (idx - (list.length - 1) / 2) * 28;
        const oy = hc.y - 10;
        html += `<g class="prod-popup">
          <rect x="${(ox - 16).toFixed(1)}" y="${(oy - 12).toFixed(1)}" width="32" height="20" rx="10" fill="${item.color}" stroke="#fde047" stroke-width="2" />
          <text x="${ox.toFixed(1)}" y="${(oy + 2).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="900">+${item.amount}</text>
        </g>`;
      });
    }
  }

  svg.innerHTML = html;

  svg.querySelectorAll("[data-hex]").forEach((el) => {
    el.onclick = () => send({ type: "MOVE_ROBBER", hexId: Number(el.dataset.hex) });
  });
  svg.querySelectorAll("[data-vertex]").forEach((el) => {
    el.onclick = () => { buildMode = null; playSound("build"); send({ type: "PLACE_SETTLEMENT", vertexId: Number(el.dataset.vertex) }); };
  });
  svg.querySelectorAll("[data-edge]").forEach((el) => {
    el.onclick = () => { buildMode = null; playSound("build"); send({ type: "PLACE_ROAD", edgeId: Number(el.dataset.edge) }); };
  });
  svg.querySelectorAll("[data-city]").forEach((el) => {
    el.onclick = () => { buildMode = null; playSound("build"); send({ type: "UPGRADE_CITY", vertexId: Number(el.dataset.city) }); };
  });

  const hint = $("board-hint");
  let hintText = "";
  if (showSettlementTargets) hintText = "Tap a glowing circle to place your House";
  else if (showRoadTargets) hintText = "Tap a glowing line to place your road";
  else if (canMoveRobber) hintText = "Tap another hex to move the Robber";
  else if (buildMode === "city") hintText = "Tap one of your Houses to upgrade to a City";
  hint.textContent = hintText;
  hint.classList.toggle("hidden", !hintText);
}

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

// --- MODALS ---
function openModal(html, type = "generic") {
  activeModalType = type;
  $("modal-box").innerHTML = html;
  $("modal-backdrop").classList.remove("hidden");
}
function closeModal(force = false) {
  const closingType = activeModalType;
  activeModalType = null;
  if (closingType === "discard") discardModalOpen = false;
  if (closingType === "steal") stealModalOpen = false;
  $("modal-backdrop").classList.add("hidden");

  // If closing an optional modal (Guide/Menu/Link) while a mandatory Discard or Steal is pending, restore it immediately
  if (!force && state && state.phase !== "LOBBY") {
    const active = getActive();
    const isMyTurn = active && active.id === state.youId;
    if (state.phase === "DISCARD" && state.pendingDiscards.includes(state.youId)) {
      discardModalOpen = true;
      renderDiscardModal();
    } else if (state.phase === "STEAL" && isMyTurn) {
      openStealModal();
    }
  }
}

function openCostsGuideModal() {
  const guideRows = [
    { icon: "🛤️", name: "Road", vp: "0 VP • 5+ = Longest Road", cost: COSTS.road },
    { icon: "🏠", name: "House", vp: "1 VP • 1x yield", cost: COSTS.settlement },
    { icon: "🏰", name: "City", vp: "2 VP • 2x yield", cost: COSTS.city },
    { icon: "🃏", name: "Development Card", vp: "Knight, VP, or Progress", cost: COSTS.devCard },
  ];
  const rowsHtml = guideRows.map((row) => `
    <div class="recipe-btn guide-recipe-card">
      <div class="recipe-top">
        <div class="recipe-left">
          <span class="recipe-icon">${row.icon}</span>
          <span class="recipe-name">${row.name}</span>
        </div>
        <span class="recipe-vp">${row.vp}</span>
      </div>
      <div class="cost-icons">${costChipsHtml(row.cost)}</div>
    </div>
  `).join("");
  openModal(`
    <h3>📖 Building Costs & Special Cards</h3>
    <div class="build-recipe-grid" style="margin-bottom:14px">${rowsHtml}</div>
    <div class="special-cards-row" style="margin-bottom:12px">${renderSpecialCardsHtml()}</div>
    <div class="modal-actions"><button class="btn-primary" id="m-guide-close">Got it</button></div>
  `, "guide");
  $("m-guide-close").onclick = () => closeModal(false);
}

function openDiscardModal() {
  discardModalOpen = true;
  discardPick = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  renderDiscardModal();
}

function renderDiscardModal() {
  const me = getMe();
  const total = RESOURCES.reduce((s, r) => s + me.resources[r], 0);
  const req = Math.floor(total / 2);
  const picked = RESOURCES.reduce((s, r) => s + discardPick[r], 0);

  const btns = RESOURCES.filter((r) => me.resources[r] > 0).map((r) => {
    const left = me.resources[r] - discardPick[r];
    return `<button class="tap-res-btn bg-${r}" data-d-add="${r}" ${left <= 0 || picked >= req ? "disabled" : ""}>
      <span class="tap-count">${left}</span>${renderResArt(r)}<span>${RES_LABELS[r]}</span>
    </button>`;
  }).join("");

  const pills = RESOURCES.filter((r) => discardPick[r] > 0)
    .map((r) => `<span class="offer-pill bg-${r}" data-d-rem="${r}">${discardPick[r]}× ${RES_LABELS[r]} ✕</span>`).join("");

  openModal(`
    <h3>7 Rolled — Discard ${req} Cards (${picked}/${req})</h3>
    <p class="subtitle">Tap cards from your hand to discard them:</p>
    <div class="tap-card-row" style="margin-bottom:10px">${btns}</div>
    <div class="offer-tray">${pills || '<span style="color:var(--muted);font-size:0.78rem">Selected to discard...</span>'}</div>
    <div class="modal-actions">
      <button class="btn-primary" id="m-disc-go" ${picked !== req ? "disabled" : ""}>Discard ${req} Cards</button>
    </div>
  `, "discard");
  $("modal-box").querySelectorAll("[data-d-add]").forEach((b) => {
    b.onclick = () => { discardPick[b.dataset.dAdd] += 1; renderDiscardModal(); };
  });
  $("modal-box").querySelectorAll("[data-d-rem]").forEach((b) => {
    b.onclick = () => { discardPick[b.dataset.dRem] -= 1; renderDiscardModal(); };
  });
  $("m-disc-go").onclick = () => send({ type: "DISCARD", resources: { ...discardPick } });
}

function openStealModal() {
  stealModalOpen = true;
  const btns = state.stealTargets.map((id) => {
    const p = state.players.find((pl) => pl.id === id);
    return `<button class="btn-primary full-width" style="margin-bottom:8px" data-steal="${id}">Steal from ${escapeHtml(p.name)} (${p.resourceCount} cards)</button>`;
  }).join("");
  openModal(`<h3>Robber — Choose Target</h3>${btns}`, "steal");
  $("modal-box").querySelectorAll("[data-steal]").forEach((b) => {
    b.onclick = () => send({ type: "STEAL", targetPlayerId: b.dataset.steal });
  });
}

function playDevCard(cardType) {
  if (cardType === "knight" || cardType === "road_building") {
    send({ type: "PLAY_DEV_CARD", cardType });
    return;
  }
  if (cardType === "year_of_plenty") {
    const picks = [];
    const draw = () => {
      openModal(`
        <h3>🌾 Year of Plenty — Tap 2 Resources (${picks.length}/2)</h3>
        <div class="tap-card-row" style="margin-bottom:12px">
          ${RESOURCES.map((r) => `<button class="tap-res-btn bg-${r}" data-yop="${r}">${renderResArt(r)}<span>${RES_LABELS[r]}</span></button>`).join("")}
        </div>
        <div class="modal-actions"><button class="btn-secondary" id="m-cancel">Cancel</button></div>
      `);
      $("m-cancel").onclick = () => closeModal(false);
      $("modal-box").querySelectorAll("[data-yop]").forEach((b) => {
        b.onclick = () => {
          picks.push(b.dataset.yop);
          if (picks.length === 2) {
            send({ type: "PLAY_DEV_CARD", cardType, res1: picks[0], res2: picks[1] });
            closeModal();
          } else draw();
        };
      });
    };
    draw();
  } else if (cardType === "monopoly") {
    openModal(`
      <h3>💰 Monopoly — Tap 1 Resource to Claim All</h3>
      <div class="tap-card-row" style="margin-bottom:12px">
        ${RESOURCES.map((r) => `<button class="tap-res-btn bg-${r}" data-mono="${r}">${renderResArt(r)}<span>${RES_LABELS[r]}</span></button>`).join("")}
      </div>
      <div class="modal-actions"><button class="btn-secondary" id="m-cancel">Cancel</button></div>
    `);
    $("m-cancel").onclick = () => closeModal(false);
    $("modal-box").querySelectorAll("[data-mono]").forEach((b) => {
      b.onclick = () => { send({ type: "PLAY_DEV_CARD", cardType, resource: b.dataset.mono }); closeModal(); };
    });
  }
}

function getWinSummaryText(winner) {
  if (!winner || !state) return "";
  const parts = [];
  if (winner.citiesBuilt > 0) parts.push(`${winner.citiesBuilt} ${winner.citiesBuilt === 1 ? "City" : "Cities"} (+${winner.citiesBuilt * 2})`);
  if (winner.settlementsBuilt > 0) parts.push(`${winner.settlementsBuilt} ${winner.settlementsBuilt === 1 ? "House" : "Houses"} (+${winner.settlementsBuilt})`);
  if (state.longestRoadPlayerId === winner.id) parts.push("Longest Road (+2)");
  if (state.largestArmyPlayerId === winner.id) parts.push("Largest Army (+2)");
  const vpCards = (winner.devCards || []).filter((c) => c.type === "vp").length;
  if (vpCards > 0) parts.push(`${vpCards} VP ${vpCards === 1 ? "Card" : "Cards"} (+${vpCards})`);
  return parts.length ? `Won with: ${parts.join(" • ")}` : "";
}

function openGameOverModal() {
  const winner = state.players.find((p) => p.id === state.winnerId);
  const ranked = [...state.players].sort((a, b) => (b.vpVisible || 0) - (a.vpVisible || 0));

  const rowsHtml = ranked.map((p, idx) => {
    const vpCards = (p.devCards || []).filter((c) => c.type === "vp").length;
    const hasLR = state.longestRoadPlayerId === p.id;
    const hasLA = state.largestArmyPlayerId === p.id;
    const isWin = p.id === state.winnerId;
    return `
      <div class="scorecard-row ${isWin ? "winner" : ""}">
        <div class="scorecard-head">
          <span><strong>#${idx + 1}</strong> <span class="color-dot" style="background:${p.color};margin:0 5px"></span><strong>${escapeHtml(p.name)}</strong>${p.id === state.youId ? " (You)" : ""}${isWin ? " 👑" : ""}</span>
          <strong>${p.vpVisible} VP</strong>
        </div>
        <div class="scorecard-breakdown">
          <span class="scorecard-chip">🏠 Houses: ${p.settlementsBuilt} (${p.settlementsBuilt} VP)</span>
          <span class="scorecard-chip">🏰 Cities: ${p.citiesBuilt} (${p.citiesBuilt * 2} VP)</span>
          <span class="scorecard-chip">🛤️ Longest Road: ${hasLR ? "+2 VP" : "0"}</span>
          <span class="scorecard-chip">⚔️ Largest Army: ${hasLA ? "+2 VP" : "0"}</span>
          <span class="scorecard-chip">🏆 VP Cards: ${vpCards}</span>
          <span class="scorecard-chip stat-muted">🛣️ Roads Built: ${p.roadsBuilt || 0}</span>
          <span class="scorecard-chip stat-muted">🛡️ Knights Played: ${p.knightsPlayed || 0}</span>
        </div>
      </div>
    `;
  }).join("");

  openModal(`
    <h3>🏆 Victory Scorecard</h3>
    <div class="scorecard-banner">
      <strong>${escapeHtml(winner?.name || "Player")} Wins (${winner?.vpVisible ?? 0} VP)</strong>
      <span>${escapeHtml(getWinSummaryText(winner))}</span>
    </div>
    <div class="scorecard-list">${rowsHtml}</div>
    <p class="subtitle" style="margin-top:10px">Tap 🏆 in the top bar anytime after closing to reopen this scorecard.</p>
    <div class="modal-actions">
      <button class="btn-secondary" id="go-close">View Board</button>
      <button class="btn-primary" id="go-leave">New Room</button>
    </div>
  `, "gameover");
  if ($("go-leave")) $("go-leave").onclick = leaveCurrentRoom;
  if ($("go-close")) $("go-close").onclick = () => { gameOverDismissed = true; closeModal(); };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// =========================================================
// V18: IN-GAME GROUP VOICE CALL (WEBRTC MESH + CLOUDFLARE TURN/STUN)
// =========================================================
function isInAppWebview() {
  const ua = navigator.userAgent || "";
  return /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat|TikTok/i.test(ua);
}

async function fetchVoiceIceServers() {
  const now = Date.now();
  if (
    voiceIceCache &&
    voiceIceCache.roomCode === activeRoomCode &&
    now - voiceIceCache.fetchedAt < 3 * 60 * 60 * 1000
  ) {
    return voiceIceCache.servers;
  }
  const fallback = [{ urls: "stun:stun.cloudflare.com:3478" }];
  if (!activeRoomCode) return fallback;
  const inviteTok = localStorage.getItem(`settlers_invite_${activeRoomCode}`) || "";
  try {
    const res = await fetch(`/api/room/${encodeURIComponent(activeRoomCode)}/turn`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authPassword ? { "X-Game-Password": authPassword } : {}),
        ...(inviteTok ? { "X-Room-Invite": inviteTok } : {}),
      },
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    const servers = Array.isArray(data.iceServers) && data.iceServers.length ? data.iceServers : fallback;
    voiceIceCache = { servers, fetchedAt: now, roomCode: activeRoomCode };
    return servers;
  } catch {
    return fallback;
  }
}

function updateVoiceUi() {
  const joinBtn = $("btn-voice-join");
  const muteBtn = $("btn-voice-mute");
  const leaveBtn = $("btn-voice-leave");
  const countEl = $("voice-count");
  if (!joinBtn || !muteBtn || !leaveBtn) return;

  const peerCount = voicePeersMap.size;
  if (countEl) {
    countEl.textContent = String(peerCount);
    countEl.classList.toggle("hidden", peerCount === 0);
  }
  joinBtn.classList.toggle("hidden", voiceJoined);
  joinBtn.classList.toggle("voice-has-peers", !voiceJoined && peerCount > 0);
  joinBtn.disabled = voiceJoining;
  joinBtn.title = peerCount > 0
    ? `Join Group Voice Call (${peerCount} in call)`
    : "Join In-Game Group Voice Call";

  muteBtn.classList.toggle("hidden", !voiceJoined);
  leaveBtn.classList.toggle("hidden", !voiceJoined);
  muteBtn.textContent = voiceMuted ? "🔇" : "🎙️";
  muteBtn.classList.toggle("voice-muted", voiceMuted);
  muteBtn.classList.toggle("voice-live", !voiceMuted);
  muteBtn.title = voiceMuted ? "Unmute Microphone" : "Mute Microphone";
}

function attachSpeakingAnalyser(playerId, stream) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!voiceMeterCtx) voiceMeterCtx = new AC();
    if (voiceMeterCtx.state === "suspended") voiceMeterCtx.resume().catch(() => {});
    detachSpeakingAnalyser(playerId);
    const source = voiceMeterCtx.createMediaStreamSource(stream);
    const analyser = voiceMeterCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    voiceAnalysers.set(playerId, { analyser, data: new Uint8Array(analyser.fftSize), source });
    ensureVoiceMeterLoop();
  } catch {}
}

function detachSpeakingAnalyser(playerId) {
  const item = voiceAnalysers.get(playerId);
  if (item) {
    try { item.source.disconnect(); } catch {}
    voiceAnalysers.delete(playerId);
  }
  voiceSpeakingIds.delete(playerId);
  applySpeakingClass(playerId, false);
}

function applySpeakingClass(playerId, speaking) {
  const card = document.querySelector(`[data-player-card="${CSS.escape(playerId)}"]`);
  if (card) card.classList.toggle("voice-speaking", speaking);
  const chip = document.querySelector(`[data-player-chip="${CSS.escape(playerId)}"]`);
  if (chip) chip.classList.toggle("voice-speaking", speaking);
}

function ensureVoiceMeterLoop() {
  if (voiceMeterTimer) return;
  voiceMeterTimer = setInterval(() => {
    if (!voiceJoined && voiceAnalysers.size === 0) {
      clearInterval(voiceMeterTimer);
      voiceMeterTimer = null;
      return;
    }
    for (const [pid, { analyser, data }] of voiceAnalysers.entries()) {
      const peerInfo = voicePeersMap.get(pid);
      if ((pid === state?.youId && voiceMuted) || peerInfo?.muted) {
        if (voiceSpeakingIds.has(pid)) {
          voiceSpeakingIds.delete(pid);
          applySpeakingClass(pid, false);
        }
        continue;
      }
      analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const isSpk = rms > 0.032;
      const wasSpk = voiceSpeakingIds.has(pid);
      if (isSpk !== wasSpk) {
        if (isSpk) voiceSpeakingIds.add(pid);
        else voiceSpeakingIds.delete(pid);
        applySpeakingClass(pid, isSpk);
      }
    }
  }, 180);
}

async function joinVoiceCall() {
  if (voiceJoined || voiceJoining) return;
  if (!state || state.phase === "LOBBY") {
    showToast("Voice call is available once the game starts.");
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast("Open this link in Safari or Chrome to use Voice Chat.");
    return;
  }
  voiceJoining = true;
  updateVoiceUi();

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    voiceLocalStream = stream;
    voiceMuted = false;
    voiceJoined = true;
    await fetchVoiceIceServers();
    if (state?.youId) attachSpeakingAnalyser(state.youId, stream);
    send({ type: "VOICE_JOIN", muted: false });
    showToast("📞 Joined group voice call");
  } catch (err) {
    const msg = isInAppWebview()
      ? "Mic blocked in in-app browser — open this link in Safari or Chrome for Voice Chat."
      : (err?.name === "NotAllowedError"
          ? "Microphone permission denied. Allow mic access in browser settings."
          : "Could not start microphone for Voice Chat.");
    showToast(msg);
  } finally {
    voiceJoining = false;
    updateVoiceUi();
  }
}

function toggleVoiceMute() {
  if (!voiceJoined || !voiceLocalStream) return;
  voiceMuted = !voiceMuted;
  voiceLocalStream.getAudioTracks().forEach((t) => { t.enabled = !voiceMuted; });
  send({ type: "VOICE_MUTE", muted: voiceMuted });
  updateVoiceUi();
}

function closeVoicePeer(remotePlayerId) {
  const pc = voicePCs.get(remotePlayerId);
  if (pc) {
    try { pc.onicecandidate = null; pc.ontrack = null; pc.oniceconnectionstatechange = null; pc.close(); } catch {}
    voicePCs.delete(remotePlayerId);
  }
  voicePendingIce.delete(remotePlayerId);
  const el = voiceAudioEls.get(remotePlayerId);
  if (el) {
    try { el.pause(); el.srcObject = null; el.remove(); } catch {}
    voiceAudioEls.delete(remotePlayerId);
  }
  detachSpeakingAnalyser(remotePlayerId);
}

function leaveVoiceCall(notifyServer = true) {
  const wasJoined = voiceJoined;
  voiceJoined = false;
  voiceJoining = false;
  voiceMuted = false;

  for (const pid of [...voicePCs.keys()]) closeVoicePeer(pid);
  if (state?.youId) detachSpeakingAnalyser(state.youId);
  if (voiceLocalStream) {
    voiceLocalStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
    voiceLocalStream = null;
  }
  if (voiceMeterTimer) {
    clearInterval(voiceMeterTimer);
    voiceMeterTimer = null;
  }
  voiceSpeakingIds.clear();
  if (notifyServer && wasJoined) {
    send({ type: "VOICE_LEAVE" });
    showToast("📵 Left group voice call");
  }
  updateVoiceUi();
}

async function ensureVoicePeerConnection(remotePlayerId) {
  if (voicePCs.has(remotePlayerId)) return voicePCs.get(remotePlayerId);
  const iceServers = await fetchVoiceIceServers();
  const pc = new RTCPeerConnection({ iceServers });
  voicePCs.set(remotePlayerId, pc);
  if (!voicePendingIce.has(remotePlayerId)) voicePendingIce.set(remotePlayerId, []);

  if (voiceLocalStream) {
    voiceLocalStream.getTracks().forEach((track) => pc.addTrack(track, voiceLocalStream));
  }

  pc.onicecandidate = (ev) => {
    if (ev.candidate && voiceJoined) {
      send({
        type: "VOICE_ICE",
        toPlayerId: remotePlayerId,
        candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate,
      });
    }
  };

  pc.ontrack = (ev) => {
    const stream = ev.streams?.[0] || new MediaStream([ev.track]);
    let el = voiceAudioEls.get(remotePlayerId);
    if (!el) {
      el = document.createElement("audio");
      el.autoplay = true;
      el.playsInline = true;
      el.setAttribute("playsinline", "");
      $("voice-audio-rack")?.appendChild(el);
      voiceAudioEls.set(remotePlayerId, el);
    }
    el.srcObject = stream;
    el.play().catch(() => {});
    attachSpeakingAnalyser(remotePlayerId, stream);
  };

  pc.oniceconnectionstatechange = () => {
    if (!voiceJoined) return;
    if (pc.iceConnectionState === "failed") {
      closeVoicePeer(remotePlayerId);
      if (state?.youId && state.youId > remotePlayerId && voicePeersMap.has(remotePlayerId)) {
        initiateVoiceOffer(remotePlayerId);
      }
    }
  };

  return pc;
}

async function initiateVoiceOffer(remotePlayerId) {
  if (!voiceJoined || !voiceLocalStream) return;
  try {
    const pc = await ensureVoicePeerConnection(remotePlayerId);
    if (pc.signalingState !== "stable") return;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({
      type: "VOICE_OFFER",
      toPlayerId: remotePlayerId,
      sdp: pc.localDescription,
    });
  } catch {}
}

function handleVoiceState(peers) {
  voicePeersMap = new Map();
  for (const p of peers) voicePeersMap.set(p.playerId, p);

  // Close connections for peers who left the voice call
  for (const pid of [...voicePCs.keys()]) {
    if (!voicePeersMap.has(pid)) closeVoicePeer(pid);
  }

  // Deterministic offerer (myId > remoteId) prevents simultaneous-join glare
  if (voiceJoined && state?.youId) {
    for (const pid of voicePeersMap.keys()) {
      if (pid === state.youId) continue;
      if (!voicePCs.has(pid) && state.youId > pid) {
        initiateVoiceOffer(pid);
      }
    }
  }

  updateVoiceUi();
  if (state && state.phase !== "LOBBY") {
    // Refresh player cards/chips to show current voice badges
    renderGame();
  }
}

async function handleVoiceOffer(msg) {
  if (!voiceJoined || !voiceLocalStream || !msg.fromPlayerId || !msg.sdp) return;
  try {
    const existing = voicePCs.get(msg.fromPlayerId);
    if (existing && (existing.signalingState !== "stable" || existing.iceConnectionState === "failed" || existing.iceConnectionState === "disconnected")) {
      closeVoicePeer(msg.fromPlayerId);
    }
    const pc = await ensureVoicePeerConnection(msg.fromPlayerId);
    await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
    await flushPendingVoiceIce(msg.fromPlayerId, pc);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    send({
      type: "VOICE_ANSWER",
      toPlayerId: msg.fromPlayerId,
      sdp: pc.localDescription,
    });
  } catch {}
}

async function handleVoiceAnswer(msg) {
  if (!voiceJoined || !msg.fromPlayerId || !msg.sdp) return;
  const pc = voicePCs.get(msg.fromPlayerId);
  if (!pc) return;
  try {
    if (pc.signalingState === "have-local-offer") {
      await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      await flushPendingVoiceIce(msg.fromPlayerId, pc);
    }
  } catch {}
}

async function handleVoiceIce(msg) {
  if (!voiceJoined || !msg.fromPlayerId || !msg.candidate) return;
  const pc = voicePCs.get(msg.fromPlayerId);
  if (!pc || !pc.remoteDescription) {
    const q = voicePendingIce.get(msg.fromPlayerId) || [];
    q.push(msg.candidate);
    voicePendingIce.set(msg.fromPlayerId, q);
    return;
  }
  try {
    await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
  } catch {}
}

async function flushPendingVoiceIce(remotePlayerId, pc) {
  const q = voicePendingIce.get(remotePlayerId);
  if (!q || q.length === 0) return;
  voicePendingIce.set(remotePlayerId, []);
  for (const cand of q) {
    try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
  }
}

window.addEventListener("pagehide", () => {
  if (voiceJoined) leaveVoiceCall(true);
});
