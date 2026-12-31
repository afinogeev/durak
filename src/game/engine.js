// Podkidnoy (throw-in) Durak engine for 2 players: 'player' (human) vs 'bot'.
// Pure game state + actions. No rendering.

import { createDeck, shuffle, canBeat, isTrump, sortHand } from './cards.js';

export function createGame(options = {}) {
  const rng = options.rng || Math.random;
  const deck = shuffle(createDeck(), rng);
  const trumpCard = deck[0]; // bottom card, revealed
  const trumpSuit = trumpCard.suit;

  const state = {
    rng,
    deck, // draw from end (pop). index 0 is bottom trump card.
    trumpCard,
    trumpSuit,
    discardPile: [],
    hands: { player: [], bot: [] },
    attacker: null, // 'player' | 'bot'
    defender: null,
    // Table: array of pairs { attack: card, defend: card|null }
    table: [],
    phase: 'playing', // 'playing' | 'gameOver'
    winner: null,     // 'player' | 'bot' | 'draw'
    loser: null,
    turn: null,       // whose action is expected: 'player' | 'bot'
    // Sub-phase within a bout:
    // 'attacking' - attacker may play an attack card or (if table has beaten cards) be done
    // 'defending' - defender must beat, take, or (if allowed) do nothing
    // 'attackerDone' - attacker chose to stop / can't throw; defender has beaten all -> can confirm bounce
    boutPhase: 'attacking',
    // stats
    stats: { turns: 0, cardsBeatenByPlayer: 0, cardsTakenByPlayer: 0 },
    log: [],
    // first bout restriction
    boutCount: 0,
  };

  dealInitial(state);
  determineFirstAttacker(state);
  state.boutPhase = 'attacking';
  state.turn = state.attacker;
  log(state, `Козырь: ${trumpCard.rank}${trumpCard.suit}. Ходит ${nameOf(state.attacker)}.`);
  return state;
}

function nameOf(who) { return who === 'player' ? 'Игрок' : 'Бот'; }

function log(state, msg) {
  state.log.push(msg);
  if (state.log.length > 80) state.log.shift();
}

function drawFromDeck(state, who, count) {
  const hand = state.hands[who];
  while (hand.length < count && state.deck.length > 0) {
    // draw from top (end of array)
    hand.push(state.deck.pop());
  }
}

function dealInitial(state) {
  state.hands.player = [];
  state.hands.bot = [];
  const d = state.deck;
  // Deal alternating 6 cards each.
  for (let i = 0; i < 6; i++) {
    if (d.length) state.hands.player.push(d.pop());
    if (d.length) state.hands.bot.push(d.pop());
  }
}

function lowestTrump(hand, trumpSuit) {
  let best = null;
  for (const c of hand) {
    if (isTrump(c, trumpSuit)) {
      if (!best || c.value < best.value) best = c;
    }
  }
  return best;
}

function determineFirstAttacker(state) {
  const pt = lowestTrump(state.hands.player, state.trumpSuit);
  const bt = lowestTrump(state.hands.bot, state.trumpSuit);
  let attacker = 'player';
  if (pt && bt) attacker = pt.value <= bt.value ? 'player' : 'bot';
  else if (bt && !pt) attacker = 'bot';
  else attacker = 'player';
  state.attacker = attacker;
  state.defender = attacker === 'player' ? 'bot' : 'player';
}

export function getState(state) { return state; }

export function other(who) { return who === 'player' ? 'bot' : 'player'; }

export function tableAttackCards(state) {
  return state.table.map(p => p.attack);
}
export function tableDefendCards(state) {
  return state.table.filter(p => p.defend).map(p => p.defend);
}
export function tableAllCards(state) {
  const out = [];
  for (const p of state.table) { out.push(p.attack); if (p.defend) out.push(p.defend); }
  return out;
}
export function unbeatenPairs(state) {
  return state.table.filter(p => !p.defend);
}
export function allBeaten(state) {
  return state.table.length > 0 && unbeatenPairs(state).length === 0;
}

export function ranksOnTable(state) {
  const s = new Set();
  for (const p of state.table) { s.add(p.attack.rank); if (p.defend) s.add(p.defend.rank); }
  return s;
}

export function maxAttacksAllowed(state) {
  // Cannot attack more than defender has cards, and max 6 per bout (5 on first bout).
  const defenderHandSize = state.hands[state.defender].length;
  // Number of cards defender can still defend = current hand size minus unbeaten cards already on table
  const unbeaten = unbeatenPairs(state).length;
  const canDefend = defenderHandSize - unbeaten;
  const boutLimit = state.boutCount === 0 ? 5 : 6;
  return Math.min(boutLimit, state.table.length + canDefend);
}

export function canAttackWith(state, who, card) {
  if (state.phase !== 'playing') return false;
  if (who !== state.attacker) return false;
  if (state.turn !== who) return false;
  if (!state.hands[who].some(c => c.id === card.id)) return false;
  if (state.table.length === 0) {
    // first card of bout: any card
    return state.hands[state.defender].length > 0;
  }
  // must match rank on table and respect limits
  if (!ranksOnTable(state).has(card.rank)) return false;
  if (state.table.length >= maxAttacksAllowed(state)) return false;
  return true;
}

export function canDefendWith(state, who, card) {
  if (state.phase !== 'playing') return false;
  if (who !== state.defender) return false;
  if (state.turn !== who) return false;
  if (!state.hands[who].some(c => c.id === card.id)) return false;
  const unbeaten = unbeatenPairs(state);
  if (unbeaten.length === 0) return false;
  // defend the first unbeaten pair (standard UI: defend in order)
  const target = unbeaten[0].attack;
  return canBeat(target, card, state.trumpSuit);
}

// Which unbeaten card a defend targets (first unbeaten)
export function currentDefendTarget(state) {
  const u = unbeatenPairs(state);
  return u.length ? u[0].attack : null;
}

export function legalAttacks(state, who) {
  if (who !== state.attacker || state.turn !== who) return [];
  return state.hands[who].filter(c => canAttackWith(state, who, c));
}

export function legalDefenses(state, who) {
  if (who !== state.defender || state.turn !== who) return [];
  return state.hands[who].filter(c => canDefendWith(state, who, c));
}

function removeFromHand(state, who, cardId) {
  const hand = state.hands[who];
  const idx = hand.findIndex(c => c.id === cardId);
  if (idx < 0) return null;
  return hand.splice(idx, 1)[0];
}

export function playAttack(state, who, cardId) {
  const card = state.hands[who].find(c => c.id === cardId);
  if (!card || !canAttackWith(state, who, card)) {
    return { ok: false, error: 'Нельзя подкинуть эту карту.' };
  }
  removeFromHand(state, who, cardId);
  state.table.push({ attack: card, defend: null });
  state.boutPhase = 'defending';
  state.turn = state.defender;
  state.stats.turns++;
  log(state, `${nameOf(who)} подкинул ${card.rank}${card.suit}.`);
  return { ok: true, card };
}

export function playDefend(state, who, cardId) {
  const card = state.hands[who].find(c => c.id === cardId);
  if (!card || !canDefendWith(state, who, card)) {
    return { ok: false, error: 'Этой картой нельзя отбиться.' };
  }
  const unbeaten = unbeatenPairs(state);
  if (unbeaten.length === 0) return { ok: false, error: 'Нечего отбивать.' };
  removeFromHand(state, who, cardId);
  unbeaten[0].defend = card;
  if (who === 'player') state.stats.cardsBeatenByPlayer++;
  log(state, `${nameOf(who)} отбился ${card.rank}${card.suit}.`);

  if (allBeaten(state)) {
    // Defender beat everything on table. Attacker may throw more or stop.
    state.boutPhase = 'attacking';
    state.turn = state.attacker;
    // If attacker cannot throw anything, or defender has no cards left to defend further throws,
    // auto-end bout as successful defense.
    if (legalAttacks(state, state.attacker).length === 0 || state.hands[state.defender].length === 0) {
      const end = endBoutDefended(state);
      return { ok: true, card, autoEnded: end.result };
    }
  } else {
    // still more unbeaten cards (shouldn't happen in 1v1 normal flow, but safe)
    state.boutPhase = 'defending';
    state.turn = state.defender;
  }
  return { ok: true, card };
}

/**
 * Attacker declares "Бито" (done throwing). Only valid when all cards on table are beaten.
 */
export function attackerDone(state, who) {
  if (state.phase !== 'playing') return { ok: false, error: 'Игра окончена.' };
  if (who !== state.attacker) return { ok: false, error: 'Не ваш ход.' };
  if (state.turn !== who) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (state.table.length === 0) return { ok: false, error: 'Нечего завершать.' };
  if (!allBeaten(state)) return { ok: false, error: 'Не все карты отбиты.' };
  return endBoutDefended(state);
}

/**
 * Defender takes all cards from table.
 */
export function defenderTake(state, who) {
  if (state.phase !== 'playing') return { ok: false, error: 'Игра окончена.' };
  if (who !== state.defender) return { ok: false, error: 'Это не вам брать.' };
  // Defender can take when there are unbeaten cards (or anytime during defense phase)
  if (state.table.length === 0) return { ok: false, error: 'На столе ничего нет.' };
  // Take is allowed when it's defender's turn (they see unbeaten) OR when attacker threw in after beat.
  // Simpler: allow when there is at least one unbeaten card and it's defender's turn,
  // OR when attacker just threw in and it's defender's turn.
  if (state.turn !== who) return { ok: false, error: 'Сейчас нельзя взять.' };
  return endBoutTaken(state);
}

function endBoutDefended(state) {
  // Move table cards to discard
  for (const p of state.table) {
    state.discardPile.push(p.attack);
    if (p.defend) state.discardPile.push(p.defend);
  }
  state.table = [];
  state.boutCount++;
  log(state, `${nameOf(state.defender)} отбился. Бито.`);
  // Refill hands: attacker first, then defender
  refillHands(state, state.attacker);
  // Defender becomes attacker
  const newAttacker = state.defender;
  state.defender = state.attacker;
  state.attacker = newAttacker;
  state.boutPhase = 'attacking';
  state.turn = state.attacker;
  checkGameOver(state);
  return { ok: true, result: 'defended' };
}

function endBoutTaken(state) {
  const taken = tableAllCards(state);
  state.hands[state.defender].push(...taken);
  if (state.defender === 'player') state.stats.cardsTakenByPlayer += taken.length;
  log(state, `${nameOf(state.defender)} забирает ${taken.length} карт(ы).`);
  state.table = [];
  state.boutCount++;
  // Refill hands: attacker first, then defender
  refillHands(state, state.attacker);
  // Attacker stays the same (defender loses turn)
  state.boutPhase = 'attacking';
  state.turn = state.attacker;
  checkGameOver(state);
  return { ok: true, result: 'taken' };
}

function refillHands(state, firstWho) {
  const second = other(firstWho);
  drawUpTo6(state, firstWho);
  drawUpTo6(state, second);
}

function drawUpTo6(state, who) {
  const hand = state.hands[who];
  while (hand.length < 6 && state.deck.length > 0) {
    hand.push(state.deck.pop());
  }
}

function checkGameOver(state) {
  const deckEmpty = state.deck.length === 0;
  if (!deckEmpty) return;
  const pEmpty = state.hands.player.length === 0;
  const bEmpty = state.hands.bot.length === 0;
  if (pEmpty && bEmpty) {
    state.phase = 'gameOver';
    state.winner = 'draw';
    state.loser = null;
    log(state, 'Ничья! Оба вышли без карт.');
  } else if (pEmpty) {
    state.phase = 'gameOver';
    state.winner = 'player';
    state.loser = 'bot';
    log(state, 'Вы победили! Бот остался в дураках.');
  } else if (bEmpty) {
    state.phase = 'gameOver';
    state.winner = 'bot';
    state.loser = 'player';
    log(state, 'Бот победил. Вы — дурак.');
  }
}

// Utility: can the attacker throw in any more cards right now?
export function canThrowIn(state, who) {
  if (state.phase !== 'playing') return false;
  if (who !== state.attacker) return false;
  if (state.turn !== who) return false;
  if (state.table.length === 0) return true; // must attack
  if (!allBeaten(state)) return false; // wait for defense
  return legalAttacks(state, who).length > 0;
}

export function mustAttack(state, who) {
  return state.phase === 'playing' && who === state.attacker && state.turn === who && state.table.length === 0;
}

// For UI: summarize what actions are available to player
export function availableActions(state, who) {
  const actions = [];
  if (state.phase !== 'playing' || state.turn !== who) return actions;
  if (who === state.attacker) {
    const attacks = legalAttacks(state, who);
    if (attacks.length > 0) actions.push('attack');
    if (state.table.length > 0 && allBeaten(state)) actions.push('done'); // Бито
  } else {
    const defs = legalDefenses(state, who);
    if (defs.length > 0) actions.push('defend');
    if (state.table.length > 0 && unbeatenPairs(state).length > 0) actions.push('take');
    // Also allow take even if some beaten? In podkidnoy defender can take anytime there are cards,
    // but usually when facing an unbeaten card. We'll allow take when it's defender's turn.
    // (covered above)
  }
  return actions;
}

export function sortHands(state, trumpSuit) {
  state.hands.player = sortHand(state.hands.player, trumpSuit);
  // don't sort bot hand (hidden) but doesn't hurt
}
