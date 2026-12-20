// Rule-following AI Bot for Catan
import {
  RESOURCES,
  COSTS,
  LIMITS,
  canAfford,
  totalResources,
  isVertexAvailableForSettlement,
  isEdgeAvailableForRoad,
  getPlayerTradeRate,
  getPlayer,
  getActivePlayer,
  calculateVP,
} from "./gameEngine.js";

const PIP_WEIGHT = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

function scoreVertex(state, vertexId) {
  const v = state.board.vertices[vertexId];
  let score = 0;
  const seenTerrains = new Set();
  for (const hId of v.hexIds) {
    const h = state.board.hexes[hId];
    if (h.number) score += PIP_WEIGHT[h.number] || 0;
    if (h.terrain !== "desert") seenTerrains.add(h.terrain);
  }
  score += seenTerrains.size * 1.4;
  if (v.port) score += 1.5;
  return score;
}

export function chooseBotDiscard(player) {
  const total = totalResources(player.resources);
  const toDiscard = Math.floor(total / 2);
  const give = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  const copy = { ...player.resources };
  for (let i = 0; i < toDiscard; i++) {
    // Discard whatever we have the most of
    const bestR = RESOURCES.reduce((a, b) => (copy[a] >= copy[b] ? a : b));
    copy[bestR] -= 1;
    give[bestR] += 1;
  }
  return give;
}

export function evaluateBotTradeResponse(state, bot) {
  const trade = state.activeTrade;
  if (!trade || trade.fromPlayerId === bot.id) return null;
  if (trade.declinedBy.includes(bot.id)) return null;

  if (!canAfford(bot.resources, trade.want)) {
    return { type: "RESPOND_TRADE", accept: false };
  }
  // Accept if bot gets at least as many cards as it gives, and gains a resource it is low on
  const giveCount = totalResources(trade.give);
  const wantCount = totalResources(trade.want);
  const gainsNeeded = RESOURCES.some((r) => trade.give[r] > 0 && bot.resources[r] <= 1);
  const accept = giveCount >= wantCount && gainsNeeded && Math.random() < 0.7;
  return { type: "RESPOND_TRADE", accept };
}

export function chooseBotAction(state) {
  const bot = getActivePlayer(state);
  if (!bot || !bot.isBot) return null;

  switch (state.phase) {
    case "SETUP_SETTLEMENT_1":
    case "SETUP_SETTLEMENT_2": {
      const legal = state.board.vertices.filter((v) =>
        isVertexAvailableForSettlement(state, v.id, bot.id, true)
      );
      legal.sort((a, b) => scoreVertex(state, b.id) - scoreVertex(state, a.id));
      return { type: "PLACE_SETTLEMENT", vertexId: legal[0].id };
    }

    case "SETUP_ROAD_1":
    case "SETUP_ROAD_2": {
      const legal = state.board.edges.filter((e) =>
        isEdgeAvailableForRoad(state, e.id, bot.id, state.lastSetupVertexId)
      );
      return { type: "PLACE_ROAD", edgeId: legal[Math.floor(Math.random() * legal.length)].id };
    }

    case "PRE_ROLL": {
      // Play knight before rolling if robber is blocking one of our high-value hexes
      const hasKnight = !bot.devCardPlayedThisTurn &&
        bot.devCards.some((c) => c.type === "knight" && c.boughtTurn < state.turnNumber);
      const blockedUs = state.board.vertices.some(
        (v) => v.building?.playerId === bot.id && v.hexIds.includes(state.board.robberHexId)
      );
      if (hasKnight && blockedUs) {
        return { type: "PLAY_DEV_CARD", cardType: "knight" };
      }
      return { type: "ROLL_DICE" };
    }

    case "MOVE_ROBBER": {
      let bestHex = null;
      let bestScore = -999;
      for (const h of state.board.hexes) {
        if (h.id === state.board.robberHexId) continue;
        let s = 0;
        for (const v of state.board.vertices) {
          if (!v.building || !v.hexIds.includes(h.id)) continue;
          const weight = (PIP_WEIGHT[h.number] || 0) * (v.building.type === "city" ? 2 : 1);
          if (v.building.playerId === bot.id) {
            s -= weight * 3;
          } else {
            const opp = getPlayer(state, v.building.playerId);
            s += weight + calculateVP(state, opp, false) * 2;
          }
        }
        if (s > bestScore) {
          bestScore = s;
          bestHex = h;
        }
      }
      return { type: "MOVE_ROBBER", hexId: bestHex ? bestHex.id : 0 };
    }

    case "STEAL": {
      const sorted = [...state.stealTargets].sort((a, b) => {
        const pa = getPlayer(state, a);
        const pb = getPlayer(state, b);
        return calculateVP(state, pb, false) - calculateVP(state, pa, false);
      });
      return { type: "STEAL", targetPlayerId: sorted[0] };
    }

    case "ROAD_BUILDING": {
      const legal = state.board.edges.filter((e) => isEdgeAvailableForRoad(state, e.id, bot.id));
      if (legal.length === 0) return { type: "END_TURN" };
      return { type: "PLACE_ROAD", edgeId: legal[Math.floor(Math.random() * legal.length)].id };
    }

    case "MAIN": {
      // 1. Upgrade city
      if (bot.citiesBuilt < LIMITS.cities && canAfford(bot.resources, COSTS.city)) {
        const mySettlements = state.board.vertices.filter(
          (v) => v.building?.playerId === bot.id && v.building.type === "settlement"
        );
        if (mySettlements.length > 0) {
          mySettlements.sort((a, b) => scoreVertex(state, b.id) - scoreVertex(state, a.id));
          return { type: "UPGRADE_CITY", vertexId: mySettlements[0].id };
        }
      }

      // 2. Build settlement
      if (bot.settlementsBuilt < LIMITS.settlements && canAfford(bot.resources, COSTS.settlement)) {
        const legalV = state.board.vertices.filter((v) =>
          isVertexAvailableForSettlement(state, v.id, bot.id, false)
        );
        if (legalV.length > 0) {
          legalV.sort((a, b) => scoreVertex(state, b.id) - scoreVertex(state, a.id));
          return { type: "PLACE_SETTLEMENT", vertexId: legalV[0].id };
        }
      }

      // 3. Play helpful dev card
      if (!bot.devCardPlayedThisTurn) {
        const playable = bot.devCards.find((c) => c.type !== "vp" && c.boughtTurn < state.turnNumber);
        if (playable) {
          if (playable.type === "knight") {
            return { type: "PLAY_DEV_CARD", cardType: "knight" };
          }
          if (playable.type === "road_building" && bot.roadsBuilt < LIMITS.roads) {
            return { type: "PLAY_DEV_CARD", cardType: "road_building" };
          }
          if (playable.type === "year_of_plenty") {
            const need = [...RESOURCES].sort((a, b) => bot.resources[a] - bot.resources[b]);
            return { type: "PLAY_DEV_CARD", cardType: "year_of_plenty", res1: need[0], res2: need[1] };
          }
          if (playable.type === "monopoly") {
            const target = [...RESOURCES].sort((a, b) => bot.resources[a] - bot.resources[b])[0];
            return { type: "PLAY_DEV_CARD", cardType: "monopoly", resource: target };
          }
        }
      }

      // 4. Build road if it helps expand or we have spare wood+brick
      if (bot.roadsBuilt < LIMITS.roads && canAfford(bot.resources, COSTS.road)) {
        const legalE = state.board.edges.filter((e) => isEdgeAvailableForRoad(state, e.id, bot.id));
        if (legalE.length > 0 && (bot.roadsBuilt < 8 || totalResources(bot.resources) > 5)) {
          // Prefer edge leading toward a buildable vertex
          legalE.sort((e1, e2) => {
            const s1 = Math.max(scoreVertex(state, e1.v1), scoreVertex(state, e1.v2));
            const s2 = Math.max(scoreVertex(state, e2.v1), scoreVertex(state, e2.v2));
            return s2 - s1;
          });
          return { type: "PLACE_ROAD", edgeId: legalE[0].id };
        }
      }

      // 5. Buy development card
      if (state.devDeck.length > 0 && canAfford(bot.resources, COSTS.devCard)) {
        return { type: "BUY_DEV_CARD" };
      }

      // 6. Bank trade excess resources (if >= rate and low on another resource)
      for (const give of RESOURCES) {
        const rate = getPlayerTradeRate(state, bot.id, give);
        if (bot.resources[give] >= rate + (totalResources(bot.resources) > 7 ? 0 : 1)) {
          const receive = [...RESOURCES]
            .filter((r) => r !== give)
            .sort((a, b) => bot.resources[a] - bot.resources[b])[0];
          return { type: "BANK_TRADE", give, receive };
        }
      }

      return { type: "END_TURN" };
    }

    default:
      return null;
  }
}
