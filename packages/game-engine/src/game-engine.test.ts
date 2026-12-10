import { describe, expect, it } from 'vitest';
import {
  BASE_DECK_SIZE,
  HandRank,
  buildShoe,
  compareEvaluatedHands,
  computeKFactor,
  evaluateHand,
  rankCyclePlayers,
  type Card,
  type Category,
} from './index.js';

const c = (category: Category, value: number, id = `${category}-${value}`): Card => ({
  id,
  isJoker: false,
  category,
  value,
});

const joker = (id = 'joker-1'): Card => ({
  id,
  isJoker: true,
});

describe('computeKFactor & buildShoe', () => {
  it('scales K automatically for 15, 30 and 50 players', () => {
    expect(computeKFactor(1)).toBe(1);
    expect(computeKFactor(15)).toBe(3); // (5 + 180) / 65 = 2.85 -> 3
    expect(computeKFactor(30)).toBe(6); // (5 + 360) / 65 = 5.61 -> 6
    expect(computeKFactor(50)).toBe(10); // (5 + 600) / 65 = 9.30 -> 10
  });

  it('builds 65*K product cards + K jokers', () => {
    const shoe = buildShoe(3);
    expect(shoe).toHaveLength(BASE_DECK_SIZE * 3 + 3);
    expect(shoe.filter((card) => card.isJoker)).toHaveLength(3);
  });
});

describe('evaluateHand', () => {
  it('identifies every hand rank in the exact hierarchy', () => {
    const highCard = evaluateHand([
      c('fruits', 13),
      c('legumes', 11),
      c('boissons', 9),
      c('boucherie', 7),
      c('maree', 5),
      c('fruits', 3),
      c('legumes', 2),
    ]);
    expect(highCard.rank).toBe(HandRank.HighCard);
    expect(highCard.tieBreakers).toEqual([13, 11, 9, 7, 5]);

    // Pair with 2 cards in the SAME category (allowed by shoe method)
    const sameCatPair = evaluateHand([
      c('fruits', 8, 'f8-1'),
      c('fruits', 8, 'f8-2'),
      c('legumes', 12),
      c('boissons', 9),
      c('boucherie', 6),
      c('maree', 4),
      c('legumes', 2),
    ]);
    expect(sameCatPair.rank).toBe(HandRank.Pair);
    expect(sameCatPair.tieBreakers).toEqual([8, 12, 9, 6]);

    const twoPair = evaluateHand([
      c('fruits', 10),
      c('legumes', 10),
      c('boissons', 4),
      c('boucherie', 4),
      c('maree', 13),
      c('fruits', 2),
      c('legumes', 1),
    ]);
    expect(twoPair.rank).toBe(HandRank.TwoPair);
    expect(twoPair.tieBreakers).toEqual([10, 4, 13]);

    const brelan = evaluateHand([
      c('fruits', 7),
      c('legumes', 7),
      c('boissons', 7),
      c('boucherie', 12),
      c('maree', 9),
      c('fruits', 3),
      c('legumes', 1),
    ]);
    expect(brelan.rank).toBe(HandRank.ThreeOfAKind);
    expect(brelan.tieBreakers).toEqual([7, 12, 9]);

    const fullHouse = evaluateHand([
      c('fruits', 6),
      c('legumes', 6),
      c('boissons', 6),
      c('boucherie', 11),
      c('maree', 11),
      c('fruits', 2),
      c('legumes', 1),
    ]);
    expect(fullHouse.rank).toBe(HandRank.FullHouse);
    expect(fullHouse.tieBreakers).toEqual([6, 11]);

    // 6 of same category counts as FiveOfCategory with top 5 values
    const sixOfCat = evaluateHand([
      c('fruits', 13),
      c('fruits', 10),
      c('fruits', 8),
      c('fruits', 6),
      c('fruits', 4),
      c('fruits', 2),
      c('legumes', 12),
    ]);
    expect(sixOfCat.rank).toBe(HandRank.FiveOfCategory);
    expect(sixOfCat.tieBreakers).toEqual([13, 10, 8, 6, 4]);

    const fourOfAKind = evaluateHand([
      c('fruits', 9),
      c('legumes', 9),
      c('boissons', 9),
      c('boucherie', 9),
      c('maree', 13),
      c('fruits', 4),
      c('legumes', 2),
    ]);
    expect(fourOfAKind.rank).toBe(HandRank.FourOfAKind);
    expect(fourOfAKind.tieBreakers).toEqual([9, 13]);

    const fiveOfAKind = evaluateHand([
      c('fruits', 5),
      c('legumes', 5),
      c('boissons', 5),
      c('boucherie', 5),
      c('maree', 5),
      c('fruits', 12),
      c('legumes', 1),
    ]);
    expect(fiveOfAKind.rank).toBe(HandRank.FiveOfAKind);
    expect(fiveOfAKind.tieBreakers).toEqual([5]);

    const sevenOfCat = evaluateHand([
      c('maree', 13),
      c('maree', 11),
      c('maree', 9),
      c('maree', 7),
      c('maree', 5),
      c('maree', 3),
      c('maree', 1),
    ]);
    expect(sevenOfCat.rank).toBe(HandRank.SevenOfCategory);
    expect(sevenOfCat.tieBreakers).toEqual([13, 11, 9, 7, 5, 3, 1]);

    // Verify strict ordering: FiveOfCategory beats FullHouse, FourOfAKind beats FiveOfCategory
    expect(compareEvaluatedHands(sixOfCat, fullHouse)).toBeGreaterThan(0);
    expect(compareEvaluatedHands(fourOfAKind, sixOfCat)).toBeGreaterThan(0);
    expect(compareEvaluatedHands(fiveOfAKind, fourOfAKind)).toBeGreaterThan(0);
    expect(compareEvaluatedHands(sevenOfCat, fiveOfAKind)).toBeGreaterThan(0);
  });

  it('uses a joker optimally for both rank and tie-breakers', () => {
    const withJokerFlush = evaluateHand([
      c('boissons', 12),
      c('boissons', 9),
      c('boissons', 6),
      c('boissons', 3),
      c('fruits', 10),
      c('legumes', 4),
      joker(),
    ]);
    expect(withJokerFlush.rank).toBe(HandRank.FiveOfCategory);
    // Joker becomes boissons-13 to maximize tie-breaker
    expect(withJokerFlush.tieBreakers).toEqual([13, 12, 9, 6, 3]);
    expect(withJokerFlush.highlightCategory).toBe('boissons');
    expect(withJokerFlush.contributingCardIds).toContain('joker-1');
    expect(withJokerFlush.contributingCardIds).toHaveLength(5);

    const withJokerFiveOfAKind = evaluateHand([
      c('fruits', 11),
      c('legumes', 11),
      c('boissons', 11),
      c('boucherie', 11),
      c('maree', 2),
      c('fruits', 4),
      joker(),
    ]);
    expect(withJokerFiveOfAKind.rank).toBe(HandRank.FiveOfAKind);
    expect(withJokerFiveOfAKind.tieBreakers).toEqual([11]);
  });
});

describe('rankCyclePlayers', () => {
  it('assigns P..1 points and handles exact ties properly', () => {
    const board = [
      c('fruits', 10),
      c('legumes', 7),
      c('boissons', 4),
      c('boucherie', 2),
      c('maree', 1),
    ];

    const standings = rankCyclePlayers([
      { playerId: 'alice', cards: [...board, c('fruits', 13), c('legumes', 13)] }, // Pair of 13
      { playerId: 'bob', cards: [...board, c('boissons', 10), c('boucherie', 10)] }, // Brelan of 10
      { playerId: 'charlie', cards: [...board, c('maree', 13), c('boissons', 13)] }, // Exact tie with Alice
      { playerId: 'dave', cards: [...board, c('fruits', 6), c('legumes', 5)] }, // High card 10
    ]);

    expect(standings.map((s) => [s.playerId, s.position, s.points])).toEqual([
      ['bob', 1, 4],
      ['alice', 2, 3],
      ['charlie', 2, 3],
      ['dave', 4, 1],
    ]);
  });
});
