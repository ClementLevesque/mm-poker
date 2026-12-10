export const CARD_THEMES = ['pokemon', 'mtg', 'classic'] as const;

export type CardTheme = (typeof CARD_THEMES)[number];

export const CARD_THEME_LABELS: Record<CardTheme, string> = {
  pokemon: 'Style Pokémon',
  mtg: 'Style Magic',
  classic: 'Style 52 cartes',
};

export const CATEGORIES = [
  'fruits',
  'legumes',
  'boissons',
  'boucherie',
  'maree',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  fruits: 'Fruits',
  legumes: 'Légumes',
  boissons: 'Boissons',
  boucherie: 'Boucherie',
  maree: 'Marée',
};

export const MIN_CARD_VALUE = 1;
export const MAX_CARD_VALUE = 13;
export const VALUES_PER_CATEGORY = MAX_CARD_VALUE - MIN_CARD_VALUE + 1;
export const BASE_DECK_SIZE = CATEGORIES.length * VALUES_PER_CATEGORY; // 65

export interface ProductCard {
  id: string;
  isJoker: false;
  category: Category;
  value: number; // 1..13
  productName?: string;
}

export interface JokerCard {
  id: string;
  isJoker: true;
  category?: undefined;
  value?: undefined;
  productName?: string;
}

export type Card = ProductCard | JokerCard;

export enum HandRank {
  HighCard = 0,
  Pair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  FullHouse = 4,
  FiveOfCategory = 5,
  FourOfAKind = 6,
  FiveOfAKind = 7,
  SevenOfCategory = 8,
}

export const HAND_RANK_LABELS: Record<HandRank, string> = {
  [HandRank.HighCard]: 'Carte haute',
  [HandRank.Pair]: 'Paire',
  [HandRank.TwoPair]: 'Double paire',
  [HandRank.ThreeOfAKind]: 'Brelan',
  [HandRank.FullHouse]: 'Full',
  [HandRank.FiveOfCategory]: '5 même catégorie',
  [HandRank.FourOfAKind]: 'Carré',
  [HandRank.FiveOfAKind]: '5+ même valeur',
  [HandRank.SevenOfCategory]: '7 même catégorie',
};

export interface EvaluatedHand {
  rank: HandRank;
  label: string;
  /** Lexicographical tie-breaker values, descending priority. */
  tieBreakers: number[];
  /** IDs of the cards forming the core combination (for UI highlighting). */
  contributingCardIds: string[];
  /** Category when the hand is a category flush (5 or 7 of same category). */
  highlightCategory?: Category;
}

export interface PlayerCycleInput {
  playerId: string;
  cards: Card[];
}

export interface PlayerCycleStanding {
  playerId: string;
  evaluation: EvaluatedHand;
  /** 1-based rank; tied players share the same rank. */
  position: number;
  points: number;
}
