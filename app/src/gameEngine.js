// Authoritative 2-4 Player Catan Rules Engine (v12)

export const RESOURCES = ["wood", "brick", "sheep", "wheat", "ore"];
export const PLAYER_COLORS = [
  { name: "Crimson", hex: "#e11d48" },
  { name: "Cobalt", hex: "#2563eb" },
  { name: "Amber", hex: "#d97706" },
  { name: "Emerald", hex: "#059669" },
];

export const COSTS = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  devCard: { sheep: 1, wheat: 1, ore: 1 },
};

export const LIMITS = {
  roads: 15,
  settlements: 5,
  cities: 4,
};

const ALPHABET_CHITS = "ABCDEFGHIJKLMNOPQR".split("");

export function emptyResources() {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

export function totalResources(res) {
  return RESOURCES.reduce((sum, r) => sum + (res[r] || 0), 0);
}

export function canAfford(res, cost) {
  for (const [k, v] of Object.entries(cost)) {
    if ((res[k] || 0) < v) return false;
  }
  return true;
}

export function spendResources(res, cost) {
  for (const [k, v] of Object.entries(cost)) {
    res[k] -= v;
  }
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Generate 19-hex board with anti-clumping, no adjacent 6/8, randomized number tokens + paired random alphabet chits
export function generateBoard() {
  const R = 60;
  const sqrt3 = Math.sqrt(3);

  const coords = [];
  for (let q = -2; q <= 2; q++) {
    const r1 = Math.max(-2, -q - 2);
    const r2 = Math.min(2, -q + 2);
    for (let r = r1; r <= r2; r++) {
      coords.push({ q, r });
    }
  }

  const numberBag = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

  const isHexAdj = (a, b) => {
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)) === 1;
  };

  // Pass 1: Guaranteed zero same-terrain neighbours via randomized backtracking
  const adjList = coords.map((c, i) =>
    coords.reduce((acc, o, j) => {
      if (i !== j && isHexAdj(c, o)) acc.push(j);
      return acc;
    }, [])
  );
  const fillOrder = coords.map((_, i) => i).sort((a, b) => adjList[b].length - adjList[a].length);
  const terrainCounts = { wood: 4, sheep: 4, wheat: 4, brick: 3, ore: 3, desert: 1 };
  const terrainTypes = Object.keys(terrainCounts);
  const assignedTerrains = new Array(coords.length).fill(null);

  function assignTerrainsBacktrack(pos) {
    if (pos === fillOrder.length) return true;
    const idx = fillOrder[pos];
    const usedByNeighbors = new Set();
    for (const nb of adjList[idx]) {
      if (assignedTerrains[nb]) usedByNeighbors.add(assignedTerrains[nb]);
    }
    const choices = shuffle(
      terrainTypes.filter((t) => terrainCounts[t] > 0 && !usedByNeighbors.has(t))
    );
    for (const t of choices) {
      assignedTerrains[idx] = t;
      terrainCounts[t] -= 1;
      if (assignTerrainsBacktrack(pos + 1)) return true;
      terrainCounts[t] += 1;
      assignedTerrains[idx] = null;
    }
    return false;
  }
  assignTerrainsBacktrack(0);

  // Pass 2: Assign numbers with strict no-adjacent 6/8 rule & minimal duplicate-number adjacency
  let bestNums = null;
  let bestNumScore = Infinity;
  for (let attempt = 0; attempt < 400; attempt++) {
    const nums = shuffle(numberBag);
    let ni = 0;
    const assignedNums = coords.map((_, idx) => (assignedTerrains[idx] === "desert" ? null : nums[ni++]));

    let validHot = true;
    for (let i = 0; i < coords.length && validHot; i++) {
      if (assignedNums[i] !== 6 && assignedNums[i] !== 8) continue;
      for (const nb of adjList[i]) {
        if (assignedNums[nb] === 6 || assignedNums[nb] === 8) {
          validHot = false;
          break;
        }
      }
    }
    if (!validHot) continue;

    let numScore = 0;
    for (let i = 0; i < coords.length; i++) {
      if (!assignedNums[i]) continue;
      for (const nb of adjList[i]) {
        if (nb > i && assignedNums[nb] === assignedNums[i]) numScore += 1;
      }
    }
    if (numScore < bestNumScore) {
      bestNumScore = numScore;
      bestNums = assignedNums;
      if (numScore === 0) break;
    }
  }
  if (!bestNums) {
    const fallbackNums = shuffle(numberBag);
    let ni = 0;
    bestNums = coords.map((_, idx) => (assignedTerrains[idx] === "desert" ? null : fallbackNums[ni++]));
  }

  const hexes = coords.map((c, idx) => {
    const terrain = assignedTerrains[idx];
    const x = R * sqrt3 * (c.q + c.r / 2);
    const y = R * 1.5 * c.r;
    return {
      id: idx,
      q: c.q,
      r: c.r,
      terrain,
      number: bestNums[idx],
      chitLetter: null,
      x: +x.toFixed(2),
      y: +y.toFixed(2),
    };
  });

  // Ensure every non-desert hex has a unique random alphabet letter
  const usedLetters = shuffle(ALPHABET_CHITS);
  let li = 0;
  for (const h of hexes) {
    if (h.terrain === "desert") {
      h.chitLetter = null;
      h.number = null;
    } else {
      h.chitLetter = usedLetters[li++];
    }
  }

  const vertexMap = new Map();
  const vertices = [];
  const edgeMap = new Map();
  const edges = [];

  function getOrCreateVertex(x, y) {
    const key = `${Math.round(x)},${Math.round(y)}`;
    if (vertexMap.has(key)) return vertexMap.get(key);
    const id = vertices.length;
    vertices.push({
      id,
      x: +x.toFixed(2),
      y: +y.toFixed(2),
      hexIds: [],
      adjVertices: [],
      adjEdges: [],
      building: null,
      port: null,
    });
    vertexMap.set(key, id);
    return id;
  }

  function getOrCreateEdge(v1, v2, hexId) {
    const a = Math.min(v1, v2);
    const b = Math.max(v1, v2);
    const key = `${a}-${b}`;
    if (edgeMap.has(key)) {
      const eId = edgeMap.get(key);
      if (!edges[eId].hexIds.includes(hexId)) edges[eId].hexIds.push(hexId);
      return eId;
    }
    const id = edges.length;
    edges.push({
      id,
      v1: a,
      v2: b,
      hexIds: [hexId],
      road: null,
    });
    edgeMap.set(key, id);
    vertices[a].adjVertices.push(b);
    vertices[b].adjVertices.push(a);
    vertices[a].adjEdges.push(id);
    vertices[b].adjEdges.push(id);
    return id;
  }

  for (const hex of hexes) {
    const cornerIds = [];
    for (let k = 0; k < 6; k++) {
      const angle = (Math.PI / 180) * (60 * k + 30);
      const vx = hex.x + R * Math.cos(angle);
      const vy = hex.y + R * Math.sin(angle);
      const vid = getOrCreateVertex(vx, vy);
      if (!vertices[vid].hexIds.includes(hex.id)) {
        vertices[vid].hexIds.push(hex.id);
      }
      cornerIds.push(vid);
    }
    for (let k = 0; k < 6; k++) {
      getOrCreateEdge(cornerIds[k], cornerIds[(k + 1) % 6], hex.id);
    }
  }

  const coastalEdges = edges.filter((e) => e.hexIds.length === 1);
  coastalEdges.sort((e1, e2) => {
    const mx1 = (vertices[e1.v1].x + vertices[e1.v2].x) / 2;
    const my1 = (vertices[e1.v1].y + vertices[e1.v2].y) / 2;
    const mx2 = (vertices[e2.v1].x + vertices[e2.v2].x) / 2;
    const my2 = (vertices[e2.v1].y + vertices[e2.v2].y) / 2;
    return Math.atan2(my1, mx1) - Math.atan2(my2, mx2);
  });

  const portTypes = shuffle([
    "3:1", "3:1", "3:1", "3:1",
    "wood", "brick", "sheep", "wheat", "ore",
  ]);
  const portIndices = [0, 3, 7, 10, 13, 17, 20, 23, 27];
  const ports = [];

  portIndices.forEach((cIdx, pIdx) => {
    const edge = coastalEdges[cIdx];
    const type = portTypes[pIdx];
    const v1 = vertices[edge.v1];
    const v2 = vertices[edge.v2];
    const mx = (v1.x + v2.x) / 2;
    const my = (v1.y + v2.y) / 2;

    const ownerHex = hexes[edge.hexIds[0]];
    const nxRaw = ownerHex ? (mx - ownerHex.x) : mx;
    const nyRaw = ownerHex ? (my - ownerHex.y) : my;
    const nLen = Math.hypot(nxRaw, nyRaw) || 1;
    const dist = 31;
    const px = mx + (nxRaw / nLen) * dist;
    const py = my + (nyRaw / nLen) * dist;

    v1.port = type;
    v2.port = type;
    ports.push({
      id: pIdx,
      type,
      v1: edge.v1,
      v2: edge.v2,
      x: +px.toFixed(2),
      y: +py.toFixed(2),
    });
  });

  const desertHex = hexes.find((h) => h.terrain === "desert");
  return {
    hexes,
    vertices,
    edges,
    ports,
    robberHexId: desertHex ? desertHex.id : 0,
  };
}

export function createDevDeck() {
  return shuffle([
    ...Array(14).fill("knight"),
    ...Array(5).fill("vp"),
    ...Array(2).fill("road_building"),
    ...Array(2).fill("year_of_plenty"),
    ...Array(2).fill("monopoly"),
  ]);
}

export function createInitialRoomState(roomCode, utcDay = "") {
  return {
    roomCode,
    createdUtcDay: utcDay,
    usedForGame: false,
    phase: "LOBBY",
    hostId: null,
    players: [],
    board: generateBoard(),
    devDeck: [],
    turnIndex: 0,
    turnNumber: 0,
    roundId: 0,
    diceRolledThisRound: [],
    dice: null,
    lastProduction: null,
    lastSetupVertexId: null,
    numbersRevealed: false,
    rollOffRolls: {},
    rollOffPending: [],
    rollOffRound: 0,
    setupOrderHighToLow: [],
    setupOrderLowToHigh: [],
    secondSettlementVertices: {},
    pendingDiscards: [],
    stealTargets: [],
    robberReturnPhase: "MAIN",
    robberMinStealCards: 1,
    lastRollWasSeven: false,
    botTradeOfferedThisTurn: false,
    freeRoadsLeft: 0,
    longestRoadPlayerId: null,
    longestRoadLength: 4,
    largestArmyPlayerId: null,
    largestArmyCount: 2,
    activeTrade: null,
    winnerId: null,
    log: [],
    chat: [],
    activityFeed: [],
    activitySeq: 0,
  };
}

export function addLog(state, text) {
  state.log.push({ id: Date.now() + Math.random(), text });
  if (state.log.length > 60) state.log.shift();
}

export function addActivity(state, player, icon, text) {
  if (!Array.isArray(state.activityFeed)) state.activityFeed = [];
  state.activitySeq = (state.activitySeq || 0) + 1;
  state.activityFeed.push({
    id: state.activitySeq,
    playerId: player ? player.id : null,
    name: player ? player.name : "",
    color: player ? player.color : "#f59e0b",
    icon,
    text,
    ts: Date.now(),
  });
  if (state.activityFeed.length > 15) state.activityFeed.shift();
}

export function addChat(state, player, text) {
  if (!state.chat) state.chat = [];
  state.chat.push({
    id: Date.now() + Math.random(),
    playerId: player.id,
    name: player.name,
    color: player.color,
    text: text.trim().slice(0, 220),
    ts: Date.now(),
  });
  if (state.chat.length > 80) state.chat.shift();
}

export function addSystemChat(state, text, color = "#f59e0b") {
  if (!state.chat) state.chat = [];
  state.chat.push({
    id: Date.now() + Math.random(),
    playerId: "system",
    isSystem: true,
    name: "Trade",
    color,
    text: String(text).trim().slice(0, 240),
    ts: Date.now(),
  });
  if (state.chat.length > 80) state.chat.shift();
}

function formatResBundle(bundle) {
  const parts = [];
  for (const r of RESOURCES) {
    const n = bundle?.[r] || 0;
    if (n > 0) parts.push(`${n} [${r}]`);
  }
  return parts.length ? parts.join(" + ") : "Free (0 cards)";
}

export function playerOwnsPort(state, playerId, portType) {
  if (!state.board) return false;
  return state.board.vertices.some((v) => v.building?.playerId === playerId && v.port === portType);
}

export function createPlayer({ id, token, name, isBot, colorIndex }) {
  return {
    id,
    token,
    name,
    isBot: !!isBot,
    connected: !isBot,
    color: PLAYER_COLORS[colorIndex % PLAYER_COLORS.length].hex,
    colorName: PLAYER_COLORS[colorIndex % PLAYER_COLORS.length].name,
    resources: emptyResources(),
    devCards: [],
    devCardPlayedThisTurn: false,
    knightsPlayed: 0,
    sevensRolled: 0,
    roadsBuilt: 0,
    settlementsBuilt: 0,
    citiesBuilt: 0,
  };
}

export function getPlayer(state, playerId) {
  return state.players.find((p) => p.id === playerId);
}

export function getActivePlayer(state) {
  return state.players[state.turnIndex];
}

export function startGame(state) {
  if (state.usedForGame) {
    return { error: "This room key has already been used for a game. Create a new room." };
  }
  if (state.players.length < 2 || state.players.length > 4) {
    return { error: "Need 2 to 4 players (humans + AI bots) to start." };
  }
  state.usedForGame = true;
  const hasExistingPieces = state.board && (
    state.board.vertices.some((v) => v.building) ||
    state.board.edges.some((e) => e.road)
  );
  if (!state.board || hasExistingPieces) {
    state.board = generateBoard();
  }
  state.devDeck = createDevDeck();
  state.players.forEach((p, idx) => {
    p.color = PLAYER_COLORS[idx].hex;
    p.colorName = PLAYER_COLORS[idx].name;
    p.resources = emptyResources();
    p.devCards = [];
    p.devCardPlayedThisTurn = false;
    p.knightsPlayed = 0;
    p.sevensRolled = 0;
    p.roadsBuilt = 0;
    p.settlementsBuilt = 0;
    p.citiesBuilt = 0;
  });

  state.phase = "ROLL_OFF";
  state.numbersRevealed = false;
  state.rollOffRolls = {};
  state.rollOffPending = state.players.map((p) => p.id);
  state.rollOffRound = 1;
  state.setupOrderHighToLow = [];
  state.setupOrderLowToHigh = [];
  state.secondSettlementVertices = {};
  state.turnIndex = 0;
  state.turnNumber = 1;
  state.roundId = 1;
  state.diceRolledThisRound = [];
  state.chat = [];
  state.dice = null;
  state.lastProduction = null;
  state.lastSetupVertexId = null;
  state.pendingDiscards = [];
  state.stealTargets = [];
  state.freeRoadsLeft = 0;
  state.robberMinStealCards = 1;
  state.lastRollWasSeven = false;
  state.botTradeOfferedThisTurn = false;
  state.longestRoadPlayerId = null;
  state.longestRoadLength = 4;
  state.largestArmyPlayerId = null;
  state.largestArmyCount = 2;
  state.activeTrade = null;
  state.winnerId = null;
  state.log = [];
  state.activityFeed = [];
  state.activitySeq = 0;
  addLog(state, `Game started! Opening dice roll-off (Round 1): roll to decide setup order. Numbers are hidden behind alphabet chits until all 2nd Houses are placed.`);
  return { ok: true };
}

function finalizeRollOffOrder(state) {
  const entries = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    score: state.rollOffRolls[p.id] ?? 0,
  }));

  // Group by score descending
  const byScore = new Map();
  for (const e of entries) {
    if (!byScore.has(e.score)) byScore.set(e.score, []);
    byScore.get(e.score).push(e);
  }
  const scoresDesc = [...byScore.keys()].sort((a, b) => b - a);

  const ordered = [];
  const tiedIds = [];
  for (const sc of scoresDesc) {
    const group = byScore.get(sc);
    if (group.length > 1 && ordered.length === 0) {
      // Top tie must re-roll first to determine who picks first
      tiedIds.push(...group.map((g) => g.id));
    } else if (group.length > 1) {
      // Resolve any remaining ties with a re-roll round
      for (const g of group) tiedIds.push(g.id);
    } else {
      ordered.push(group[0].id);
    }
  }

  // Simpler, rock-solid tie-breaker: if ANY score has >1 player, all tied players re-roll
  const anyTiedIds = [];
  for (const sc of scoresDesc) {
    const group = byScore.get(sc);
    if (group.length > 1) {
      for (const g of group) anyTiedIds.push(g.id);
    }
  }

  if (anyTiedIds.length > 0) {
    state.rollOffRound += 1;
    state.rollOffPending = anyTiedIds;
    const names = anyTiedIds.map((id) => getPlayer(state, id)?.name).join(", ");
    addLog(state, `🎲 Tie detected! ${names} must re-roll in Roll-Off Round ${state.rollOffRound}.`);
    const nextIdx = state.players.findIndex((p) => p.id === anyTiedIds[0]);
    state.turnIndex = nextIdx >= 0 ? nextIdx : 0;
    return;
  }

  const highToLow = [...entries].sort((a, b) => b.score - a.score).map((e) => e.id);
  const lowToHigh = [...highToLow].reverse();
  state.setupOrderHighToLow = highToLow;
  state.setupOrderLowToHigh = lowToHigh;

  const summary = highToLow.map((id, i) => `${i + 1}. ${getPlayer(state, id).name} (${state.rollOffRolls[id]})`).join(" → ");
  addLog(state, `🏁 Roll-off complete! 1st setup order (highest → lowest): ${summary}.`);

  state.phase = "SETUP_SETTLEMENT_1";
  state.turnIndex = state.players.findIndex((p) => p.id === highToLow[0]);
  state.dice = null;
}

function grantDelayedStartingResources(state) {
  const summaries = [];
  for (const p of state.players) {
    const vId = state.secondSettlementVertices[p.id];
    if (vId === undefined) continue;
    const v = state.board.vertices[vId];
    if (!v) continue;
    const gained = [];
    for (const hId of v.hexIds) {
      const hex = state.board.hexes[hId];
      if (hex && hex.terrain !== "desert") {
        p.resources[hex.terrain] += 1;
        gained.push(hex.terrain);
      }
    }
    if (gained.length > 0) {
      summaries.push(`${p.name} (+${gained.join(", ")})`);
    }
  }
  if (summaries.length > 0) {
    addLog(state, `🎁 Numbers revealed! Starting resources granted: ${summaries.join("; ")}.`);
  } else {
    addLog(state, `🔓 Numbers revealed!`);
  }
}

function hasAdjacentHotNumbers(hexes) {
  const hot = hexes.filter((h) => h.number === 6 || h.number === 8);
  for (let i = 0; i < hot.length; i++) {
    for (let j = i + 1; j < hot.length; j++) {
      const dq = hot[i].q - hot[j].q;
      const dr = hot[i].r - hot[j].r;
      if (Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)) === 1) {
        return true;
      }
    }
  }
  return false;
}

function hasAdjacentSameTerrain(hexes) {
  for (let i = 0; i < hexes.length; i++) {
    for (let j = i + 1; j < hexes.length; j++) {
      if (hexes[i].terrain !== hexes[j].terrain) continue;
      const dq = hexes[i].q - hexes[j].q;
      const dr = hexes[i].r - hexes[j].r;
      if (Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)) === 1) {
        return true;
      }
    }
  }
  return false;
}

export function swapBoardTiles(state, hexIdA, hexIdB) {
  if (state.phase !== "LOBBY" || !state.board) return { error: "Board can only be edited in the lobby." };
  const a = state.board.hexes[hexIdA];
  const b = state.board.hexes[hexIdB];
  if (!a || !b || a.id === b.id) return { error: "Select two different hexes to swap." };

  const tmpTerrain = a.terrain;
  const tmpNumber = a.number;
  const tmpChit = a.chitLetter;
  a.terrain = b.terrain;
  a.number = b.number;
  a.chitLetter = b.chitLetter;
  b.terrain = tmpTerrain;
  b.number = tmpNumber;
  b.chitLetter = tmpChit;

  if (hasAdjacentSameTerrain(state.board.hexes)) {
    b.terrain = a.terrain;
    b.number = a.number;
    b.chitLetter = a.chitLetter;
    a.terrain = tmpTerrain;
    a.number = tmpNumber;
    a.chitLetter = tmpChit;
    return { error: "Invalid swap: identical terrains cannot be placed next to each other." };
  }

  if (hasAdjacentHotNumbers(state.board.hexes)) {
    b.terrain = a.terrain;
    b.number = a.number;
    b.chitLetter = a.chitLetter;
    a.terrain = tmpTerrain;
    a.number = tmpNumber;
    a.chitLetter = tmpChit;
    return { error: "Invalid swap: 6 and 8 cannot be placed next to each other." };
  }

  const desertHex = state.board.hexes.find((h) => h.terrain === "desert");
  if (desertHex) state.board.robberHexId = desertHex.id;
  return { ok: true };
}

export function swapBoardNumbers(state, hexIdA, hexIdB) {
  if (state.phase !== "LOBBY" || !state.board) return { error: "Board can only be edited in the lobby." };
  const a = state.board.hexes[hexIdA];
  const b = state.board.hexes[hexIdB];
  if (!a || !b || a.id === b.id) return { error: "Select two different hexes to swap." };
  if (a.terrain === "desert" || b.terrain === "desert") {
    return { error: "Desert has no number token — use Swap Tiles to move Desert." };
  }
  const tmp = a.number;
  a.number = b.number;
  b.number = tmp;

  if (hasAdjacentHotNumbers(state.board.hexes)) {
    b.number = a.number;
    a.number = tmp;
    return { error: "Invalid swap: 6 and 8 cannot be placed next to each other." };
  }
  return { ok: true };
}

export function isVertexAvailableForSettlement(state, vertexId, playerId, isSetup) {
  const v = state.board.vertices[vertexId];
  if (!v || v.building) return false;
  for (const adjId of v.adjVertices) {
    if (state.board.vertices[adjId].building) return false;
  }
  if (isSetup) return true;
  return v.adjEdges.some((eId) => state.board.edges[eId].road?.playerId === playerId);
}

export function isEdgeAvailableForRoad(state, edgeId, playerId, setupVertexId = null) {
  const e = state.board.edges[edgeId];
  if (!e || e.road) return false;
  if (setupVertexId !== null) {
    return e.v1 === setupVertexId || e.v2 === setupVertexId;
  }
  for (const vId of [e.v1, e.v2]) {
    const v = state.board.vertices[vId];
    if (v.building?.playerId === playerId) return true;
    if (v.building && v.building.playerId !== playerId) continue;
    if (v.adjEdges.some((adjE) => adjE !== edgeId && state.board.edges[adjE].road?.playerId === playerId)) {
      return true;
    }
  }
  return false;
}

export function getPlayerTradeRate(state, playerId, resource) {
  let best = 4;
  for (const v of state.board.vertices) {
    if (v.building?.playerId === playerId && v.port) {
      if (v.port === resource) return 2;
      if (v.port === "3:1") best = Math.min(best, 3);
    }
  }
  return best;
}

export function computeLongestRoadForPlayer(state, playerId) {
  const playerEdges = state.board.edges.filter((e) => e.road?.playerId === playerId);
  if (playerEdges.length === 0) return 0;

  const adj = new Map();
  for (const e of playerEdges) {
    if (!adj.has(e.v1)) adj.set(e.v1, []);
    if (!adj.has(e.v2)) adj.set(e.v2, []);
    adj.get(e.v1).push({ edgeId: e.id, to: e.v2 });
    adj.get(e.v2).push({ edgeId: e.id, to: e.v1 });
  }

  let maxLen = 0;
  const visitedEdges = new Set();

  function dfs(vId, depth) {
    if (depth > maxLen) maxLen = depth;
    const v = state.board.vertices[vId];
    if (depth > 0 && v.building && v.building.playerId !== playerId) return;
    for (const { edgeId, to } of adj.get(vId) || []) {
      if (visitedEdges.has(edgeId)) continue;
      visitedEdges.add(edgeId);
      dfs(to, depth + 1);
      visitedEdges.delete(edgeId);
    }
  }

  for (const startV of adj.keys()) dfs(startV, 0);
  return maxLen;
}

export function updateLongestRoad(state) {
  const lengths = new Map();
  for (const p of state.players) {
    lengths.set(p.id, computeLongestRoadForPlayer(state, p.id));
  }

  const currentHolder = state.longestRoadPlayerId;
  const currentHolderLen = currentHolder ? lengths.get(currentHolder) || 0 : 0;

  let maxPlayerLen = 0;
  for (const len of lengths.values()) if (len > maxPlayerLen) maxPlayerLen = len;

  if (maxPlayerLen < 5) {
    state.longestRoadPlayerId = null;
    state.longestRoadLength = 4;
    return;
  }

  if (currentHolder && currentHolderLen >= 5 && currentHolderLen === maxPlayerLen) {
    state.longestRoadLength = currentHolderLen;
    return;
  }

  const topPlayers = state.players.filter((p) => lengths.get(p.id) === maxPlayerLen);
  if (topPlayers.length === 1) {
    const newHolder = topPlayers[0];
    if (state.longestRoadPlayerId !== newHolder.id) {
      state.longestRoadPlayerId = newHolder.id;
      addLog(state, `${newHolder.name} claimed Longest Road (${maxPlayerLen})!`);
      addActivity(state, newHolder, "🛤️", `${newHolder.name} got Longest Road!`);
    }
    state.longestRoadLength = maxPlayerLen;
  } else if (!currentHolder || currentHolderLen < maxPlayerLen) {
    state.longestRoadPlayerId = null;
    state.longestRoadLength = 4;
  }
}

export function updateLargestArmy(state, player) {
  if (player.knightsPlayed >= 3 && player.knightsPlayed > state.largestArmyCount) {
    state.largestArmyCount = player.knightsPlayed;
    if (state.largestArmyPlayerId !== player.id) {
      state.largestArmyPlayerId = player.id;
      addLog(state, `${player.name} claimed Largest Army (${player.knightsPlayed} Knights)!`);
      addActivity(state, player, "⚔️", `${player.name} got Largest Army!`);
    }
  }
}

export function calculateVP(state, player, includeSecret = true) {
  let vp = player.settlementsBuilt + player.citiesBuilt * 2;
  if (state.longestRoadPlayerId === player.id) vp += 2;
  if (state.largestArmyPlayerId === player.id) vp += 2;
  if (includeSecret) {
    vp += player.devCards.filter((c) => c.type === "vp").length;
  }
  return vp;
}

export function checkVictory(state) {
  const active = getActivePlayer(state);
  if (!active) return false;
  if (calculateVP(state, active, true) >= 10) {
    state.winnerId = active.id;
    state.phase = "GAME_OVER";
    state.activeTrade = null;
    addLog(state, `🏆 ${active.name} wins with ${calculateVP(state, active, true)} Victory Points!`);
    return true;
  }
  return false;
}

export function applyAction(state, playerId, action) {
  if (state.phase === "GAME_OVER" || state.phase === "LOBBY") {
    return { error: "Game is not currently in progress." };
  }

  const player = getPlayer(state, playerId);
  if (!player) return { error: "Unknown player." };

  const active = getActivePlayer(state);

  if (action.type === "ROLL_OFF") {
    if (state.phase !== "ROLL_OFF") return { error: "Not in opening roll-off." };
    if (!state.rollOffPending.includes(playerId)) return { error: "You already rolled in this round." };
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    const sum = d1 + d2;
    state.dice = [d1, d2];
    state.rollOffRolls[playerId] = sum;
    state.rollOffPending = state.rollOffPending.filter((id) => id !== playerId);
    addLog(state, `🎲 ${player.name} rolled ${d1} + ${d2} = ${sum} for setup order.`);

    if (state.rollOffPending.length > 0) {
      const nextIdx = state.players.findIndex((p) => p.id === state.rollOffPending[0]);
      state.turnIndex = nextIdx >= 0 ? nextIdx : 0;
    } else {
      finalizeRollOffOrder(state);
    }
    return { ok: true };
  }

  if (action.type === "DISCARD") {
    if (state.phase !== "DISCARD") return { error: "Not in discard phase." };
    if (!state.pendingDiscards.includes(playerId)) return { error: "You do not need to discard." };
    const total = totalResources(player.resources);
    const required = Math.floor(total / 2);
    const give = action.resources || {};
    let sum = 0;
    for (const r of RESOURCES) {
      const amt = Number(give[r] || 0);
      if (!Number.isInteger(amt) || amt < 0 || amt > player.resources[r]) {
        return { error: "Invalid discard selection." };
      }
      sum += amt;
    }
    if (sum !== required) return { error: `You must discard exactly ${required} cards.` };
    for (const r of RESOURCES) player.resources[r] -= Number(give[r] || 0);
    state.pendingDiscards = state.pendingDiscards.filter((id) => id !== playerId);
    addLog(state, `${player.name} discarded ${required} cards.`);
    if (state.pendingDiscards.length === 0) state.phase = "MOVE_ROBBER";
    return { ok: true };
  }

  if (action.type === "RESPOND_TRADE") {
    if (!state.activeTrade) return { error: "No active trade offer." };
    if (state.activeTrade.fromPlayerId === playerId) return { error: "Cannot respond to your own trade." };

    if (state.activeTrade.kind === "port") {
      if (state.activeTrade.portOwnerId !== playerId) {
        return { error: "Only the port owner can respond to this port request." };
      }
      const tr = state.activeTrade;
      const proposer = getPlayer(state, tr.fromPlayerId);
      const portLabel = tr.portType === "3:1" ? "3:1 Any" : `2:1 ${tr.portType.toUpperCase()}`;
      const feeText = formatResBundle(tr.fee);
      if (action.accept) {
        const totalCost = emptyResources();
        for (const r of RESOURCES) totalCost[r] = tr.fee[r] || 0;
        totalCost[tr.bankGive] += tr.rate;
        if (!canAfford(proposer.resources, totalCost)) {
          state.activeTrade = null;
          return { error: `${proposer.name} no longer has enough cards for that port trade.` };
        }
        proposer.resources[tr.bankGive] -= tr.rate;
        for (const r of RESOURCES) {
          const fAmt = tr.fee[r] || 0;
          if (fAmt > 0) {
            proposer.resources[r] -= fAmt;
            player.resources[r] += fAmt;
          }
        }
        proposer.resources[tr.receive] += 1;
        addLog(state, `${player.name} accepted! ${proposer.name} used ${player.name}'s ${portLabel} port (${tr.rate} ${tr.bankGive} → 1 ${tr.receive}; fee: ${feeText}).`);
        addSystemChat(state, `⚓ ${player.name} accepted! ${proposer.name} used ${player.name}'s ${portLabel} Port (${tr.rate} [${tr.bankGive}] → 1 [${tr.receive}], Fee: ${feeText}).`, player.color);
        addActivity(state, proposer, "⚓", `${proposer.name} used ${player.name}'s ${portLabel} Port`);
        state.activeTrade = null;
        return { ok: true };
      } else {
        addLog(state, `${player.name} declined ${proposer.name}'s ${portLabel} port request.`);
        addSystemChat(state, `❌ ${player.name} declined ${proposer.name}'s ${portLabel} Port request.`, player.color);
        addActivity(state, player, "❌", `${player.name} declined ${proposer.name}'s port request`);
        state.activeTrade = null;
        return { ok: true };
      }
    }

    if (action.accept) {
      const proposer = getPlayer(state, state.activeTrade.fromPlayerId);
      if (!canAfford(proposer.resources, state.activeTrade.give)) {
        state.activeTrade = null;
        return { error: "Proposer no longer has those resources." };
      }
      if (!canAfford(player.resources, state.activeTrade.want)) {
        return { error: "You don't have the requested resources." };
      }
      const giveText = formatResBundle(state.activeTrade.give);
      const wantText = formatResBundle(state.activeTrade.want);
      for (const r of RESOURCES) {
        const g = state.activeTrade.give[r] || 0;
        const w = state.activeTrade.want[r] || 0;
        proposer.resources[r] += w - g;
        player.resources[r] += g - w;
      }
      addLog(state, `${player.name} accepted ${proposer.name}'s trade offer!`);
      addSystemChat(state, `🤝 ${player.name} accepted ${proposer.name}'s trade (${giveText} ⇄ ${wantText}).`, player.color);
      addActivity(state, player, "🤝", `${player.name} traded with ${proposer.name}`);
      state.activeTrade = null;
      return { ok: true };
    } else {
      const proposer = getPlayer(state, state.activeTrade.fromPlayerId);
      if (!state.activeTrade.declinedBy.includes(playerId)) {
        state.activeTrade.declinedBy.push(playerId);
      }
      addLog(state, `${player.name} declined the trade.`);
      addSystemChat(state, `❌ ${player.name} declined ${proposer.name}'s trade.`, player.color);
      if (state.activeTrade.declinedBy.length >= state.players.length - 1) {
        state.activeTrade = null;
      }
      return { ok: true };
    }
  }

  if (active.id !== playerId) return { error: "It is not your turn." };

  switch (action.type) {
    case "PLACE_SETTLEMENT": {
      const { vertexId } = action;
      const isSetup = state.phase === "SETUP_SETTLEMENT_1" || state.phase === "SETUP_SETTLEMENT_2";
      if (!isSetup && state.phase !== "MAIN") return { error: "Cannot build House now." };
      if (player.settlementsBuilt >= LIMITS.settlements) return { error: "No Houses remaining." };
      if (!isVertexAvailableForSettlement(state, vertexId, playerId, isSetup)) {
        return { error: "Invalid House location." };
      }
      if (!isSetup) {
        if (!canAfford(player.resources, COSTS.settlement)) return { error: "Not enough resources." };
        spendResources(player.resources, COSTS.settlement);
      }
      state.board.vertices[vertexId].building = { playerId, type: "settlement" };
      player.settlementsBuilt += 1;
      addLog(state, `${player.name} built a House.`);
      addActivity(state, player, "🏠", `${player.name} built a House`);

      if (state.phase === "SETUP_SETTLEMENT_1") {
        state.lastSetupVertexId = vertexId;
        state.phase = "SETUP_ROAD_1";
      } else if (state.phase === "SETUP_SETTLEMENT_2") {
        state.lastSetupVertexId = vertexId;
        state.secondSettlementVertices[playerId] = vertexId;
        state.phase = "SETUP_ROAD_2";
      } else {
        updateLongestRoad(state);
        checkVictory(state);
      }
      return { ok: true };
    }

    case "PLACE_ROAD": {
      const { edgeId } = action;
      const isSetup = state.phase === "SETUP_ROAD_1" || state.phase === "SETUP_ROAD_2";
      const isFree = state.phase === "ROAD_BUILDING";
      if (!isSetup && !isFree && state.phase !== "MAIN") return { error: "Cannot build road now." };
      if (player.roadsBuilt >= LIMITS.roads) return { error: "No roads remaining." };
      if (!isEdgeAvailableForRoad(state, edgeId, playerId, isSetup ? state.lastSetupVertexId : null)) {
        return { error: "Invalid road location." };
      }
      if (!isSetup && !isFree) {
        if (!canAfford(player.resources, COSTS.road)) return { error: "Not enough resources." };
        spendResources(player.resources, COSTS.road);
      }
      state.board.edges[edgeId].road = { playerId };
      player.roadsBuilt += 1;
      addLog(state, `${player.name} built a road.`);
      addActivity(state, player, "🛤️", `${player.name} built a Road`);

      if (state.phase === "SETUP_ROAD_1") {
        const order = state.setupOrderHighToLow;
        const pos = order.indexOf(playerId);
        if (pos < order.length - 1) {
          const nextId = order[pos + 1];
          state.turnIndex = state.players.findIndex((p) => p.id === nextId);
          state.phase = "SETUP_SETTLEMENT_1";
        } else {
          // Reverse order (lowest -> highest) for 2nd settlement & road
          const firstLowId = state.setupOrderLowToHigh[0];
          state.turnIndex = state.players.findIndex((p) => p.id === firstLowId);
          state.phase = "SETUP_SETTLEMENT_2";
          addLog(state, `2nd setup round (lowest roll → highest roll): ${getActivePlayer(state).name} places first.`);
        }
      } else if (state.phase === "SETUP_ROAD_2") {
        const order = state.setupOrderLowToHigh;
        const pos = order.indexOf(playerId);
        if (pos < order.length - 1) {
          const nextId = order[pos + 1];
          state.turnIndex = state.players.findIndex((p) => p.id === nextId);
          state.phase = "SETUP_SETTLEMENT_2";
        } else {
          state.numbersRevealed = true;
          grantDelayedStartingResources(state);
          const firstHighId = state.setupOrderHighToLow[0];
          state.turnIndex = state.players.findIndex((p) => p.id === firstHighId);
          state.phase = "PRE_ROLL";
          state.turnNumber = 1;
          addLog(state, `Setup complete! ${getActivePlayer(state).name}'s turn to roll.`);
        }
      } else if (state.phase === "ROAD_BUILDING") {
        updateLongestRoad(state);
        state.freeRoadsLeft -= 1;
        const anyLegal = state.board.edges.some((e) => isEdgeAvailableForRoad(state, e.id, playerId));
        if (state.freeRoadsLeft <= 0 || player.roadsBuilt >= LIMITS.roads || !anyLegal) {
          state.freeRoadsLeft = 0;
          state.phase = "MAIN";
        }
        checkVictory(state);
      } else {
        updateLongestRoad(state);
        checkVictory(state);
      }
      return { ok: true };
    }

    case "UPGRADE_CITY": {
      if (state.phase !== "MAIN") return { error: "Can only upgrade during main phase." };
      const v = state.board.vertices[action.vertexId];
      if (!v || !v.building || v.building.playerId !== playerId || v.building.type !== "settlement") {
        return { error: "Select one of your Houses to upgrade." };
      }
      if (player.citiesBuilt >= LIMITS.cities) return { error: "No cities remaining." };
      if (!canAfford(player.resources, COSTS.city)) return { error: "Not enough resources." };
      spendResources(player.resources, COSTS.city);
      v.building.type = "city";
      player.settlementsBuilt -= 1;
      player.citiesBuilt += 1;
      addLog(state, `${player.name} upgraded a House to a City.`);
      addActivity(state, player, "🏰", `${player.name} built a City`);
      checkVictory(state);
      return { ok: true };
    }

    case "ROLL_DICE": {
      if (state.phase !== "PRE_ROLL") return { error: "Cannot roll dice now." };
      let d1 = 1 + Math.floor(Math.random() * 6);
      let d2 = 1 + Math.floor(Math.random() * 6);
      // Natural 2d6 distribution with a 7-only exception: block back-to-back 7s and halve 7 frequency (~8%)
      if (d1 + d2 === 7 && (state.lastRollWasSeven || Math.random() < 0.5)) {
        while (d1 + d2 === 7) {
          d1 = 1 + Math.floor(Math.random() * 6);
          d2 = 1 + Math.floor(Math.random() * 6);
        }
      }
      const sum = d1 + d2;
      state.lastRollWasSeven = sum === 7;
      state.dice = [d1, d2];
      addLog(state, `${player.name} rolled ${d1} + ${d2} = ${sum}.`);

      if (sum === 7) {
        state.lastProduction = null;
        player.sevensRolled = (player.sevensRolled || 0) + 1;
        if (player.sevensRolled === 1) {
          addLog(state, `🕊️ First-7 grace! ${player.name} rolled 7 for the first time — no robber or steal.`);
          state.phase = "MAIN";
        } else {
          // Option 2: No half-hand bank discard; move robber and steal ONLY from adjacent opponents with >= 7 cards
          state.robberReturnPhase = "MAIN";
          state.robberMinStealCards = 7;
          state.pendingDiscards = [];
          state.phase = "MOVE_ROBBER";
          addLog(state, `A 7 was rolled! ${player.name} moves the robber (can only steal from opponents with 7+ cards).`);
        }
      } else {
        const gains = new Map();
        const blockedHexes = [];
        const prodHexIds = [];
        const prodPopups = [];
        for (const hex of state.board.hexes) {
          if (hex.number !== sum) continue;
          if (hex.id === state.board.robberHexId) {
            blockedHexes.push(`${hex.terrain} (${hex.number})`);
            continue;
          }
          prodHexIds.push(hex.id);
          for (const v of state.board.vertices) {
            if (v.building && v.hexIds.includes(hex.id)) {
              const amt = v.building.type === "city" ? 2 : 1;
              const owner = getPlayer(state, v.building.playerId);
              owner.resources[hex.terrain] += amt;
              if (!gains.has(owner.name)) gains.set(owner.name, []);
              gains.get(owner.name).push(`${amt} ${hex.terrain}`);
              prodPopups.push({
                hexId: hex.id,
                playerId: owner.id,
                color: owner.color,
                terrain: hex.terrain,
                amount: amt,
              });
            }
          }
        }
        state.lastProduction = {
          id: `${state.turnNumber}:${d1},${d2}`,
          sum,
          hexIds: prodHexIds,
          popups: prodPopups,
        };
        if (blockedHexes.length > 0) {
          addLog(state, `🚫 Robber blocked ${blockedHexes.join(", ")} — no resources produced there!`);
        }
        if (gains.size > 0) {
          const summary = [...gains.entries()].map(([n, list]) => `${n} (+${list.join(", ")})`).join("; ");
          addLog(state, `Production: ${summary}`);
        } else if (blockedHexes.length === 0) {
          addLog(state, `No resources produced.`);
        }
        state.phase = "MAIN";
      }

      if (!Array.isArray(state.diceRolledThisRound)) state.diceRolledThisRound = [];
      if (!state.diceRolledThisRound.includes(playerId)) {
        state.diceRolledThisRound.push(playerId);
      }
      const allRolled = state.players.length > 0 &&
        state.players.every((p) => state.diceRolledThisRound.includes(p.id));
      if (allRolled) {
        state.roundId = (state.roundId || 1) + 1;
        state.diceRolledThisRound = [];
      }
      return { ok: true };
    }

    case "MOVE_ROBBER": {
      if (state.phase !== "MOVE_ROBBER") return { error: "Not in move robber phase." };
      const hex = state.board.hexes[action.hexId];
      if (!hex) return { error: "Invalid hex." };
      if (hex.id === state.board.robberHexId) return { error: "Must move robber to a different hex." };
      state.board.robberHexId = hex.id;
      addLog(state, `${player.name} moved the robber to a ${hex.terrain} hex.`);

      const minCards = state.robberMinStealCards || 1;
      const targetIds = new Set();
      for (const v of state.board.vertices) {
        if (v.building && v.building.playerId !== playerId && v.hexIds.includes(hex.id)) {
          const opp = getPlayer(state, v.building.playerId);
          if (totalResources(opp.resources) >= minCards) targetIds.add(opp.id);
        }
      }
      const targets = [...targetIds];
      if (targets.length === 0) {
        if (minCards >= 7) {
          addLog(state, `No opponent on that hex has 7+ cards — hex blocked, no card stolen.`);
        }
        state.robberMinStealCards = 1;
        state.phase = state.robberReturnPhase || "MAIN";
      } else if (targets.length === 1) {
        stealRandomCard(state, player, getPlayer(state, targets[0]));
        state.robberMinStealCards = 1;
        state.phase = state.robberReturnPhase || "MAIN";
      } else {
        state.stealTargets = targets;
        state.phase = "STEAL";
      }
      return { ok: true };
    }

    case "STEAL": {
      if (state.phase !== "STEAL") return { error: "Not in steal phase." };
      if (!state.stealTargets.includes(action.targetPlayerId)) return { error: "Invalid steal target." };
      stealRandomCard(state, player, getPlayer(state, action.targetPlayerId));
      state.stealTargets = [];
      state.robberMinStealCards = 1;
      state.phase = state.robberReturnPhase || "MAIN";
      return { ok: true };
    }

    case "BUY_DEV_CARD": {
      if (state.phase !== "MAIN") return { error: "Can only buy dev cards during main phase." };
      if (state.devDeck.length === 0) return { error: "Development card deck is empty." };
      if (!canAfford(player.resources, COSTS.devCard)) return { error: "Not enough resources." };
      spendResources(player.resources, COSTS.devCard);
      const type = state.devDeck.pop();
      player.devCards.push({
        id: `dc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        boughtTurn: state.turnNumber,
      });
      addLog(state, `${player.name} bought a Development Card.`);
      addActivity(state, player, "🃏", `${player.name} got a Development Card`);
      checkVictory(state);
      return { ok: true };
    }

    case "PLAY_DEV_CARD": {
      if (state.phase !== "MAIN" && state.phase !== "PRE_ROLL") {
        return { error: "Cannot play a development card right now." };
      }
      if (player.devCardPlayedThisTurn) return { error: "Only one development card per turn." };
      const idx = player.devCards.findIndex((c) => c.type === action.cardType && c.boughtTurn < state.turnNumber);
      if (idx === -1) return { error: "Cannot play a card bought this turn." };
      if (action.cardType === "vp") return { error: "Victory Point cards count automatically." };
      if (state.phase === "PRE_ROLL" && action.cardType !== "knight") {
        return { error: "Only a Knight can be played before rolling." };
      }

      if (action.cardType === "road_building") {
        const remaining = LIMITS.roads - player.roadsBuilt;
        const anyLegal = state.board.edges.some((e) => isEdgeAvailableForRoad(state, e.id, playerId));
        if (remaining <= 0 || !anyLegal) {
          return { error: "No legal road spots or roads remaining — card not used." };
        }
      } else if (action.cardType === "year_of_plenty") {
        if (!RESOURCES.includes(action.res1) || !RESOURCES.includes(action.res2)) {
          return { error: "Pick 2 valid resources." };
        }
      } else if (action.cardType === "monopoly") {
        if (!RESOURCES.includes(action.resource)) {
          return { error: "Pick a valid resource." };
        }
      }

      player.devCards.splice(idx, 1);
      player.devCardPlayedThisTurn = true;

      if (action.cardType === "knight") {
        player.knightsPlayed += 1;
        addLog(state, `${player.name} played a Knight! (Total: ${player.knightsPlayed})`);
        addActivity(state, player, "⚔️", `${player.name} played a Knight`);
        updateLargestArmy(state, player);
        if (checkVictory(state)) return { ok: true };
        state.robberReturnPhase = state.phase;
        state.robberMinStealCards = 1;
        state.phase = "MOVE_ROBBER";
      } else if (action.cardType === "road_building") {
        const remaining = LIMITS.roads - player.roadsBuilt;
        state.freeRoadsLeft = Math.min(2, remaining);
        state.phase = "ROAD_BUILDING";
        addLog(state, `${player.name} played Road Building (${state.freeRoadsLeft} free roads).`);
        addActivity(state, player, "🛤️", `${player.name} played Road Building`);
      } else if (action.cardType === "year_of_plenty") {
        const { res1, res2 } = action;
        if (!RESOURCES.includes(res1) || !RESOURCES.includes(res2)) return { error: "Pick 2 valid resources." };
        player.resources[res1] += 1;
        player.resources[res2] += 1;
        addLog(state, `${player.name} played Year of Plenty (+1 ${res1}, +1 ${res2}).`);
        addActivity(state, player, "🌾", `${player.name} played Year of Plenty`);
      } else if (action.cardType === "monopoly") {
        const { resource } = action;
        if (!RESOURCES.includes(resource)) return { error: "Pick a valid resource." };
        let stolen = 0;
        for (const opp of state.players) {
          if (opp.id === playerId) continue;
          const amt = opp.resources[resource];
          if (amt > 0) {
            opp.resources[resource] = 0;
            player.resources[resource] += amt;
            stolen += amt;
          }
        }
        addLog(state, `${player.name} played Monopoly on ${resource} and took ${stolen} cards!`);
        addActivity(state, player, "💰", `${player.name} played Monopoly`);
      }
      return { ok: true };
    }

    case "BANK_TRADE": {
      if (state.phase !== "MAIN") return { error: "Can only trade during main phase." };
      const { give, receive } = action;
      if (!RESOURCES.includes(give) || !RESOURCES.includes(receive) || give === receive) {
        return { error: "Invalid bank trade resources." };
      }
      const rate = getPlayerTradeRate(state, playerId, give);
      if (player.resources[give] < rate) return { error: `Need ${rate} ${give} for this trade.` };
      player.resources[give] -= rate;
      player.resources[receive] += 1;
      const viaLabel = rate < 4 ? "via Port" : "with Bank";
      addLog(state, `${player.name} traded ${rate} ${give} for 1 ${receive} (${viaLabel}).`);
      addSystemChat(state, `🏦 ${player.name} traded ${rate} [${give}] → 1 [${receive}] (${viaLabel}).`, player.color);
      addActivity(state, player, "🏦", `${player.name} traded ${rate} ${give} → 1 ${receive}`);
      return { ok: true };
    }

    case "OFFER_TRADE": {
      if (state.phase !== "MAIN") return { error: "Can only offer trades during main phase." };
      if (state.activeTrade) return { error: "Cancel your current trade offer first." };
      const give = emptyResources();
      const want = emptyResources();
      let gSum = 0;
      let wSum = 0;
      for (const r of RESOURCES) {
        give[r] = Math.max(0, Math.floor(Number(action.give?.[r] || 0)));
        want[r] = Math.max(0, Math.floor(Number(action.want?.[r] || 0)));
        gSum += give[r];
        wSum += want[r];
      }
      if (gSum === 0 || wSum === 0) return { error: "Tap at least 1 card to give and 1 card to receive." };
      if (!canAfford(player.resources, give)) return { error: "You don't have the offered resources." };
      if (player.isBot) state.botTradeOfferedThisTurn = true;
      state.activeTrade = {
        id: Date.now(),
        createdAt: Date.now(),
        kind: "player",
        fromPlayerId: playerId,
        give,
        want,
        declinedBy: [],
      };
      addLog(state, `${player.name} proposed a player trade.`);
      addSystemChat(state, `🤝 ${player.name} offered ${formatResBundle(give)} for ${formatResBundle(want)}.`, player.color);
      addActivity(state, player, "🤝", `${player.name} offered a player trade`);
      return { ok: true };
    }

    case "OFFER_PORT_TRADE": {
      if (state.phase !== "MAIN") return { error: "Can only request a port deal during your main turn." };
      if (state.activeTrade) return { error: "Cancel your current trade offer first." };
      const { portOwnerId, portType, bankGive, receive } = action;
      const owner = getPlayer(state, portOwnerId);
      if (!owner || owner.id === playerId) return { error: "Choose another player's port." };
      if (!playerOwnsPort(state, owner.id, portType)) {
        return { error: `${owner.name} does not own that port.` };
      }
      const rate = portType === "3:1" ? 3 : 2;
      if (portType !== "3:1" && bankGive !== portType) {
        return { error: `That 2:1 port only accepts ${portType}.` };
      }
      if (!RESOURCES.includes(bankGive) || !RESOURCES.includes(receive) || bankGive === receive) {
        return { error: "Pick valid Give and Get resources." };
      }
      const fee = emptyResources();
      for (const r of RESOURCES) {
        fee[r] = Math.max(0, Math.floor(Number(action.fee?.[r] || 0)));
      }
      const totalCost = emptyResources();
      for (const r of RESOURCES) totalCost[r] = fee[r];
      totalCost[bankGive] += rate;
      if (!canAfford(player.resources, totalCost)) {
        return { error: "You don't have enough cards for the port rate plus fee." };
      }
      state.activeTrade = {
        id: Date.now(),
        createdAt: Date.now(),
        kind: "port",
        fromPlayerId: playerId,
        portOwnerId: owner.id,
        portType,
        rate,
        bankGive,
        receive,
        fee,
        declinedBy: [],
      };
      const portLabel = portType === "3:1" ? "3:1 Any" : `2:1 ${portType.toUpperCase()}`;
      const feeText = formatResBundle(fee);
      addLog(state, `${player.name} requested ${owner.name}'s ${portLabel} port (${rate} ${bankGive} → 1 ${receive}; fee: ${feeText}).`);
      addSystemChat(state, `⚓ ${player.name} asked ${owner.name} to use ${portLabel} Port (${rate} [${bankGive}] → 1 [${receive}], Fee: ${feeText}).`, player.color);
      addActivity(state, player, "⚓", `${player.name} requested ${owner.name}'s port`);
      return { ok: true };
    }

    case "CANCEL_TRADE": {
      if (state.activeTrade && state.activeTrade.fromPlayerId === playerId) {
        const wasPort = state.activeTrade.kind === "port";
        state.activeTrade = null;
        addLog(state, `${player.name} cancelled the ${wasPort ? "port request" : "trade offer"}.`);
        addSystemChat(state, `🚫 ${player.name} cancelled their ${wasPort ? "port request" : "trade offer"}.`, player.color);
      }
      return { ok: true };
    }

    case "END_TURN": {
      if (state.phase !== "MAIN") return { error: "Cannot end turn right now." };
      state.activeTrade = null;
      state.botTradeOfferedThisTurn = false;
      player.devCardPlayedThisTurn = false;
      state.turnIndex = (state.turnIndex + 1) % state.players.length;
      state.turnNumber += 1;
      state.phase = "PRE_ROLL";
      state.dice = null;
      state.lastProduction = null;
      addLog(state, `--- ${getActivePlayer(state).name}'s turn ---`);
      return { ok: true };
    }

    default:
      return { error: `Unknown action: ${action.type}` };
  }
}

function stealRandomCard(state, thief, victim) {
  const pool = [];
  for (const r of RESOURCES) {
    for (let i = 0; i < victim.resources[r]; i++) pool.push(r);
  }
  if (pool.length === 0) return;
  const stolen = pool[Math.floor(Math.random() * pool.length)];
  victim.resources[stolen] -= 1;
  thief.resources[stolen] += 1;
  addLog(state, `${thief.name} stole 1 card from ${victim.name}.`);
  addActivity(state, thief, "🕵️", `${thief.name} stole a card from ${victim.name}`);
}

export function serializeStateForPlayer(state, viewerId) {
  const revealAll = state.phase === "GAME_OVER";
  const showNumbers = state.numbersRevealed || revealAll;
  const safeBoard = state.board ? {
    ...state.board,
    hexes: state.board.hexes.map((h) => ({
      ...h,
      number: showNumbers ? h.number : null,
    })),
  } : null;

  return {
    roomCode: state.roomCode,
    createdUtcDay: state.createdUtcDay || "",
    usedForGame: !!state.usedForGame,
    phase: state.phase,
    hostId: state.hostId,
    turnIndex: state.turnIndex,
    turnNumber: state.turnNumber,
    roundId: state.roundId || 0,
    diceRolledCount: (state.diceRolledThisRound || []).length,
    numbersRevealed: showNumbers,
    rollOffRolls: state.rollOffRolls || {},
    rollOffPending: state.rollOffPending || [],
    rollOffRound: state.rollOffRound || 0,
    dice: state.dice,
    lastProduction: state.lastProduction || null,
    lastSetupVertexId: state.lastSetupVertexId,
    pendingDiscards: state.pendingDiscards,
    stealTargets: state.stealTargets,
    freeRoadsLeft: state.freeRoadsLeft,
    longestRoadPlayerId: state.longestRoadPlayerId,
    longestRoadLength: state.longestRoadLength,
    largestArmyPlayerId: state.largestArmyPlayerId,
    largestArmyCount: state.largestArmyCount,
    activeTrade: state.activeTrade,
    winnerId: state.winnerId,
    devDeckCount: state.devDeck.length,
    board: safeBoard,
    log: state.log || [],
    chat: state.chat || [],
    activityFeed: state.activityFeed || [],
    youId: viewerId,
    players: state.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        connected: p.connected,
        color: p.color,
        colorName: p.colorName,
        knightsPlayed: p.knightsPlayed,
        sevensRolled: p.sevensRolled || 0,
        roadsBuilt: p.roadsBuilt,
        settlementsBuilt: p.settlementsBuilt,
        citiesBuilt: p.citiesBuilt,
        resourceCount: totalResources(p.resources),
        devCardCount: p.devCards.length,
        vpVisible: calculateVP(state, p, revealAll || isSelf),
        resources: isSelf || revealAll ? p.resources : null,
        devCards: isSelf || revealAll ? p.devCards : null,
        devCardPlayedThisTurn: isSelf ? p.devCardPlayedThisTurn : false,
      };
    }),
  };
}
