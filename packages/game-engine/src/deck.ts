import {
  BASE_DECK_SIZE,
  CATEGORIES,
  MAX_CARD_VALUE,
  MIN_CARD_VALUE,
  type Card,
  type Category,
} from './types.js';

export const COMMUNITY_CARDS_COUNT = 5;
export const PRIVATE_HAND_SIZE = 2;
export const BOOSTER_SIZE = 2;
export const DAYS_PER_CYCLE = 5;

/**
 * Computes the shoe multiplier K for P players with permanent discard:
 * 5 community cards + P * (2 private + 5 days * 2 booster cards) = 5 + 12*P cards.
 */
export const computeKFactor = (playerCount: number): number => {
  const safePlayers = Math.max(1, Math.floor(playerCount));
  const cardsNeeded =
    COMMUNITY_CARDS_COUNT +
    safePlayers * (PRIVATE_HAND_SIZE + DAYS_PER_CYCLE * BOOSTER_SIZE);
  return Math.max(1, Math.ceil(cardsNeeded / BASE_DECK_SIZE));
}

export interface DeckProductPool {
  [category: string]: ReadonlyArray<{ id: string; name: string }>;
}

/**
 * Builds a shoe of (5 categories x 13 values x K) product cards + K jokers.
 */
export const buildShoe = (
  kFactor: number,
  productPool?: Partial<Record<Category, ReadonlyArray<{ id: string; name: string }>>>,
): Card[] => {
  const k = Math.max(1, Math.floor(kFactor));
  const cards: Card[] = [];

  for (const category of CATEGORIES) {
    const pool = productPool?.[category] ?? [];
    let poolIndex = 0;

    for (let value = MIN_CARD_VALUE; value <= MAX_CARD_VALUE; value++) {
      for (let copy = 1; copy <= k; copy++) {
        const product = pool.length > 0 ? pool[poolIndex % pool.length] : undefined;
        poolIndex++;
        cards.push({
          id: `${category}-${value}-${copy}`,
          isJoker: false,
          category,
          value,
          productName: product?.name,
        });
      }
    }
  }

  for (let j = 1; j <= k; j++) {
    cards.push({
      id: `joker-${j}`,
      isJoker: true,
      productName: 'Joker du Marché',
    });
  }

  return cards;
}

/**
 * Fisher-Yates shuffle returning a new array.
 */
export const shuffleCards = <T,>(
  cards: readonly T[],
  rng: () => number = Math.random,
): T[] => {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}
