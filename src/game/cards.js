// Card model and helpers for 36-card Durak deck.

export const SUITS = ['♠', '♥', '♦', '♣'];
export const SUIT_NAMES = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };
export const SUIT_COLORS = { '♠': 'black', '♣': 'black', '♥': 'red', '♦': 'red' };
export const RANKS = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const RANK_VALUES = Object.fromEntries(RANKS.map((r, i) => [r, i]));

export function createDeck() {
  const deck = [];
  let id = 0;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: id++, suit, rank, value: RANK_VALUES[rank] });
    }
  }
  return deck;
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function cardLabel(card) {
  return `${card.rank}${card.suit}`;
}

export function isTrump(card, trumpSuit) {
  return card.suit === trumpSuit;
}

/**
 * Can `attack` card beat `defend` card given trump suit?
 * Defend must be same suit and higher, OR a trump beating a non-trump.
 * Trump can only be beaten by higher trump.
 */
export function canBeat(attackCard, defendCard, trumpSuit) {
  if (attackCard.suit === defendCard.suit) {
    return defendCard.value > attackCard.value;
  }
  return isTrump(defendCard, trumpSuit) && !isTrump(attackCard, trumpSuit);
}

export function cardSortValue(card, trumpSuit) {
  // Non-trumps by suit then value; trumps at end by value.
  const suitOrder = { '♣': 0, '♦': 1, '♥': 2, '♠': 3 };
  const trumpBonus = isTrump(card, trumpSuit) ? 100 : 0;
  return trumpBonus + (suitOrder[card.suit] ?? 0) * 10 + card.value;
}

export function sortHand(hand, trumpSuit) {
  return hand.slice().sort((a, b) => cardSortValue(a, trumpSuit) - cardSortValue(b, trumpSuit));
}

export function rankName(rank) {
  const names = { J: 'Валет', Q: 'Дама', K: 'Король', A: 'Туз' };
  return names[rank] || rank;
}

export function suitNameRu(suit) {
  return { '♠': 'пики', '♥': 'червы', '♦': 'бубны', '♣': 'трефы' }[suit] || suit;
}
