// Simple heuristic AI for Durak bot.
// Returns an action object: { type: 'attack'|'defend'|'done'|'take', cardId? }

import { canBeat, isTrump, cardSortValue } from './cards.js';
import {
  legalAttacks, legalDefenses, currentDefendTarget, unbeatenPairs,
  allBeaten, ranksOnTable, other
} from './engine.js';

function pickRandom(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function sortByValue(cards, trumpSuit) {
  return cards.slice().sort((a, b) => cardSortValue(a, trumpSuit) - cardSortValue(b, trumpSuit));
}

function nonTrump(cards, trumpSuit) { return cards.filter(c => !isTrump(c, trumpSuit)); }
function trumps(cards, trumpSuit) { return cards.filter(c => isTrump(c, trumpSuit)); }

// How "costly" is it to use this card? Lower = cheaper to spend.
function defendCost(card, attackCard, trumpSuit) {
  let cost = card.value;
  if (isTrump(card, trumpSuit)) cost += 100 + card.value * 5; // trumps are precious
  // overkill penalty: wasting a high card on a low one
  if (attackCard && card.suit === attackCard.suit) cost += (card.value - attackCard.value) * 2;
  return cost;
}

function attackCost(card, trumpSuit) {
  let cost = card.value;
  if (isTrump(card, trumpSuit)) cost += 100 + card.value * 5;
  return cost;
}

export function chooseBotAction(state, difficulty = 'normal') {
  const who = 'bot';
  if (state.phase !== 'playing' || state.turn !== who) return null;
  const rng = state.rng || Math.random;
  const trumpSuit = state.trumpSuit;
  const randomness = { easy: 0.35, normal: 0.12, hard: 0.0 }[difficulty] ?? 0.12;

  if (who === state.attacker) {
    return chooseAttack(state, difficulty, rng, randomness);
  } else {
    return chooseDefend(state, difficulty, rng, randomness);
  }
}

function chooseAttack(state, difficulty, rng, randomness) {
  const who = 'bot';
  const trumpSuit = state.trumpSuit;
  const legal = legalAttacks(state, who);
  const tableEmpty = state.table.length === 0;

  if (legal.length === 0) {
    // Nothing to throw in; if all beaten, end bout
    if (state.table.length > 0 && allBeaten(state)) return { type: 'done' };
    return null;
  }

  // Must attack if table is empty
  if (tableEmpty) {
    return { type: 'attack', cardId: pickAttackCard(state, legal, difficulty, rng, randomness, true) };
  }

  // Table has beaten cards - decide whether to throw in more
  if (!allBeaten(state)) return null; // should not happen

  const shouldThrow = shouldThrowIn(state, legal, difficulty, rng, randomness);
  if (!shouldThrow) return { type: 'done' };

  const cardId = pickAttackCard(state, legal, difficulty, rng, randomness, false);
  if (!cardId) return { type: 'done' };
  return { type: 'attack', cardId };
}

function pickAttackCard(state, legal, difficulty, rng, randomness, isFirst) {
  const trumpSuit = state.trumpSuit;
  if (legal.length === 0) return null;

  // Easy: mostly random, prefer non-trumps slightly
  if (difficulty === 'easy') {
    if (rng() < randomness) return pickRandom(legal, rng).id;
    const nonT = nonTrump(legal, trumpSuit);
    const pool = nonT.length ? nonT : legal;
    return sortByValue(pool, trumpSuit)[0].id; // lowest
  }

  // Normal/Hard: pick lowest-cost non-trump; avoid throwing in trumps unless necessary
  const sorted = sortByValue(legal, trumpSuit).slice().sort((a, b) => attackCost(a, trumpSuit) - attackCost(b, trumpSuit));

  if (difficulty === 'normal') {
    if (rng() < randomness) return pickRandom(legal, rng).id;
    // prefer lowest non-trump
    const nonT = sorted.filter(c => !isTrump(c, trumpSuit));
    if (nonT.length) return nonT[0].id;
    // only trumps left - if first attack, play lowest trump; if throw-in, maybe skip (handled above)
    return sorted[0].id;
  }

  // Hard
  if (rng() < randomness) return pickRandom(legal, rng).id;
  const nonT = sorted.filter(c => !isTrump(c, trumpSuit));
  if (nonT.length) {
    // Prefer cards whose rank we have duplicates of (gives future throw-in synergy) when attacking first
    if (isFirst) {
      const rankCounts = {};
      for (const c of state.hands.bot) rankCounts[c.rank] = (rankCounts[c.rank] || 0) + 1;
      const pair = nonT.find(c => rankCounts[c.rank] >= 2 && c.value <= 4);
      if (pair) return pair.id;
    }
    // Avoid giving away Aces unless late game
    const safe = nonT.filter(c => c.value < 8); // below K
    if (safe.length) return safe[0].id;
    // late game or only high cards
    return nonT[0].id;
  }
  // Only trumps available to throw in - don't throw trumps in as extra
  if (!isFirst) return null;
  return sorted[0].id;
}

function shouldThrowIn(state, legal, difficulty, rng, randomness) {
  const trumpSuit = state.trumpSuit;
  // Filter to cards we'd actually want to throw in
  const nonT = legal.filter(c => !isTrump(c, trumpSuit));
  const trumpThrows = legal.filter(c => isTrump(c, trumpSuit));

  if (difficulty === 'easy') {
    // throw in randomly about 40% of the time
    if (nonT.length === 0) return false;
    return rng() < 0.4;
  }

  if (difficulty === 'normal') {
    if (nonT.length === 0) return false;
    // throw in low non-trumps
    const low = nonT.filter(c => c.value <= 4); // 6-10
    if (low.length) return rng() > 0.1;
    // medium cards sometimes
    const mid = nonT.filter(c => c.value <= 6); // up to Q
    if (mid.length) return rng() < 0.35;
    return false;
  }

  // Hard: throw in only cheap cards, and consider if it helps us get rid of cards
  if (nonT.length === 0) return false;
  const deckEmpty = state.deck.length === 0;
  const botHand = state.hands.bot.length;
  const playerHand = state.hands.player.length;

  const low = nonT.filter(c => c.value <= 3); // 6-9
  if (low.length) return true;
  const mid = nonT.filter(c => c.value <= 5); // 6-J
  if (mid.length) {
    // throw if player is struggling (took cards before / has many cards) or endgame
    if (playerHand >= 5) return rng() < 0.7;
    if (deckEmpty) return rng() < 0.5;
    return rng() < 0.25;
  }
  // high non-trump (Q,K,A) - only throw if it sets up win
  if (deckEmpty && botHand <= 2 && nonT.length > 0) return rng() < 0.3;
  return false;
}

function chooseDefend(state, difficulty, rng, randomness) {
  const who = 'bot';
  const trumpSuit = state.trumpSuit;
  const legal = legalDefenses(state, who);
  const target = currentDefendTarget(state);

  if (legal.length === 0) {
    // Can't beat - must take
    return { type: 'take' };
  }

  if (difficulty === 'easy') {
    // Sometimes take even if can defend
    if (rng() < 0.15 && state.hands.bot.length > 3) return { type: 'take' };
    if (rng() < randomness) return { type: 'defend', cardId: pickRandom(legal, rng).id };
    // pick cheapest
    const sorted = legal.slice().sort((a, b) => defendCost(a, target, trumpSuit) - defendCost(b, target, trumpSuit));
    return { type: 'defend', cardId: sorted[0].id };
  }

  // Normal/Hard: evaluate take vs defend
  const sorted = legal.slice().sort((a, b) => defendCost(a, target, trumpSuit) - defendCost(b, target, trumpSuit));
  const best = sorted[0];
  const bestCost = defendCost(best, target, trumpSuit);

  if (difficulty === 'normal') {
    if (rng() < randomness) return { type: 'defend', cardId: pickRandom(legal, rng).id };
    // Take if only option is a valuable trump and hand is not tiny
    if (isTrump(best, trumpSuit) && best.value >= 4 && state.hands.bot.length > 2 && unbeatenPairs(state).length === 1) {
      // taking 1 small card might be better than spending high trump
      const tableCards = state.table.length;
      if (tableCards === 1 && target.value <= 3 && rng() < 0.35) return { type: 'take' };
    }
    return { type: 'defend', cardId: best.id };
  }

  // Hard: more nuanced take decision
  const unbeaten = unbeatenPairs(state);
  const tableCount = state.table.length;
  const deckEmpty = state.deck.length === 0;

  // If we'd have to spend a high trump against a low card and table is small, consider taking
  if (isTrump(best, trumpSuit)) {
    const trumpCostHigh = best.value >= 5; // Q+ trump
    const attackIsLow = target && target.value <= 4;
    const onlyOneCard = unbeaten.length === 1 && tableCount <= 1;
    if (trumpCostHigh && attackIsLow && onlyOneCard && !deckEmpty && rng() < 0.5) {
      return { type: 'take' };
    }
    // Very expensive trump defense
    if (best.value >= 7 && tableCount <= 1 && !deckEmpty && state.hands.bot.length > 2) {
      return { type: 'take' };
    }
  }

  // If taking means taking many cards, prefer to defend if possible
  // (already can defend here)
  return { type: 'defend', cardId: best.id };
}
