import {
  CATEGORIES,
  HAND_RANK_LABELS,
  HandRank,
  MAX_CARD_VALUE,
  MIN_CARD_VALUE,
  type Card,
  type Category,
  type EvaluatedHand,
  type PlayerCycleInput,
  type PlayerCycleStanding,
} from './types.js';

interface ResolvedCard {
  category: Category;
  value: number;
}

function makeEval(rank: HandRank, tieBreakers: number[]): EvaluatedHand {
  return {
    rank,
    label: HAND_RANK_LABELS[rank],
    tieBreakers,
  };
}

export function compareEvaluatedHands(a: EvaluatedHand, b: EvaluatedHand): number {
  if (a.rank !== b.rank) {
    return a.rank - b.rank;
  }
  const len = Math.max(a.tieBreakers.length, b.tieBreakers.length);
  for (let i = 0; i < len; i++) {
    const av = a.tieBreakers[i] ?? 0;
    const bv = b.tieBreakers[i] ?? 0;
    if (av !== bv) {
      return av - bv;
    }
  }
  return 0;
}

function evaluateResolvedCards(cards: readonly ResolvedCard[]): EvaluatedHand {
  if (cards.length === 0) {
    return makeEval(HandRank.HighCard, []);
  }

  const byCategory = new Map<Category, number[]>();
  const byValue = new Map<number, number>();

  for (const card of cards) {
    const catList = byCategory.get(card.category);
    if (catList) {
      catList.push(card.value);
    } else {
      byCategory.set(card.category, [card.value]);
    }
    byValue.set(card.value, (byValue.get(card.value) ?? 0) + 1);
  }

  // Sort value groups by (count desc, value desc)
  const valueGroups = [...byValue.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  const allValuesDesc = cards.map((c) => c.value).sort((a, b) => b - a);

  // 1. 7 cartes de même catégorie
  for (const values of byCategory.values()) {
    if (values.length >= 7) {
      const top7 = [...values].sort((a, b) => b - a).slice(0, 7);
      return makeEval(HandRank.SevenOfCategory, top7);
    }
  }

  const topGroup = valueGroups[0]!;
  const secondGroup = valueGroups[1];

  // 2. 5 cartes (ou plus) de même valeur
  if (topGroup[1] >= 5) {
    return makeEval(HandRank.FiveOfAKind, [topGroup[0]]);
  }

  // 3. Carré (4 de même valeur + 1 kicker)
  if (topGroup[1] === 4) {
    const kickers = allValuesDesc.filter((v) => v !== topGroup[0]).slice(0, 1);
    return makeEval(HandRank.FourOfAKind, [topGroup[0], ...kickers]);
  }

  // 4. 5 cartes de même catégorie (inclut 6 cartes de même catégorie -> top 5)
  let bestFlushValues: number[] | null = null;
  for (const values of byCategory.values()) {
    if (values.length >= 5) {
      const top5 = [...values].sort((a, b) => b - a).slice(0, 5);
      if (
        !bestFlushValues ||
        compareEvaluatedHands(
          makeEval(HandRank.FiveOfCategory, top5),
          makeEval(HandRank.FiveOfCategory, bestFlushValues),
        ) > 0
      ) {
        bestFlushValues = top5;
      }
    }
  }
  if (bestFlushValues) {
    return makeEval(HandRank.FiveOfCategory, bestFlushValues);
  }

  // 5. Full (brelan + paire)
  if (topGroup[1] === 3 && secondGroup && secondGroup[1] >= 2) {
    return makeEval(HandRank.FullHouse, [topGroup[0], secondGroup[0]]);
  }

  // 6. Brelan (3 de même valeur + 2 kickers)
  if (topGroup[1] === 3) {
    const kickers = allValuesDesc.filter((v) => v !== topGroup[0]).slice(0, 2);
    return makeEval(HandRank.ThreeOfAKind, [topGroup[0], ...kickers]);
  }

  // 7. Double paire (2 paires + 1 kicker)
  if (topGroup[1] === 2 && secondGroup && secondGroup[1] === 2) {
    const highPair = Math.max(topGroup[0], secondGroup[0]);
    const lowPair = Math.min(topGroup[0], secondGroup[0]);
    const kickers = allValuesDesc
      .filter((v) => v !== highPair && v !== lowPair)
      .slice(0, 1);
    return makeEval(HandRank.TwoPair, [highPair, lowPair, ...kickers]);
  }

  // 8. Paire (2 de même valeur + 3 kickers)
  if (topGroup[1] === 2) {
    const kickers = allValuesDesc.filter((v) => v !== topGroup[0]).slice(0, 3);
    return makeEval(HandRank.Pair, [topGroup[0], ...kickers]);
  }

  // 9. Carte haute (top 5)
  return makeEval(HandRank.HighCard, allValuesDesc.slice(0, 5));
}

/**
 * Evaluates a hand of up to 7 cards, supporting 0 or 1 joker (or more, bounded).
 * A joker can take any (category, value) pair to maximize the hand rank & tie-breakers.
 */
export function evaluateHand(cards: readonly Card[]): EvaluatedHand {
  const fixed: ResolvedCard[] = [];
  let jokerCount = 0;

  for (const card of cards) {
    if (card.isJoker) {
      jokerCount++;
    } else {
      fixed.push({ category: card.category, value: card.value });
    }
  }

  if (jokerCount === 0) {
    return evaluateResolvedCards(fixed);
  }

  // Per game rules, a player holds at most 1 joker; cap search if more are passed.
  const effectiveJokers = Math.min(jokerCount, 2);
  let best: EvaluatedHand | null = null;

  const search = (depth: number, current: ResolvedCard[]) => {
    if (depth === 0) {
      const candidate = evaluateResolvedCards(current);
      if (!best || compareEvaluatedHands(candidate, best) > 0) {
        best = candidate;
      }
      return;
    }

    for (const category of CATEGORIES) {
      for (let value = MIN_CARD_VALUE; value <= MAX_CARD_VALUE; value++) {
        current.push({ category, value });
        search(depth - 1, current);
        current.pop();
      }
    }
  };

  search(effectiveJokers, [...fixed]);
  return best ?? makeEval(HandRank.HighCard, []);
}

/**
 * Ranks all players at the end of a cycle and assigns rank-based points:
 * 1st = P points, 2nd = P-1, ..., last = 1 point.
 * Exact ties share the same position and the same points (P - position + 1).
 */
export function rankCyclePlayers(
  inputs: readonly PlayerCycleInput[],
): PlayerCycleStanding[] {
  const totalPlayers = inputs.length;
  if (totalPlayers === 0) {
    return [];
  }

  const evaluated = inputs.map((input) => ({
    playerId: input.playerId,
    evaluation: evaluateHand(input.cards),
  }));

  evaluated.sort((a, b) => compareEvaluatedHands(b.evaluation, a.evaluation));

  const standings: PlayerCycleStanding[] = [];
  let currentPosition = 1;

  for (let i = 0; i < evaluated.length; i++) {
    const entry = evaluated[i]!;
    if (i > 0) {
      const prev = evaluated[i - 1]!;
      if (compareEvaluatedHands(entry.evaluation, prev.evaluation) !== 0) {
        currentPosition = i + 1;
      }
    }
    standings.push({
      playerId: entry.playerId,
      evaluation: entry.evaluation,
      position: currentPosition,
      points: totalPlayers - currentPosition + 1,
    });
  }

  return standings;
}
