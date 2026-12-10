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
  id: string;
  category: Category;
  value: number;
}

const makeEval = (
  rank: HandRank,
  tieBreakers: number[],
  contributingCardIds: string[] = [],
  highlightCategory?: Category,
): EvaluatedHand => {
  return {
    rank,
    label: HAND_RANK_LABELS[rank],
    tieBreakers,
    contributingCardIds,
    ...(highlightCategory ? { highlightCategory } : {}),
  };
}

export const compareEvaluatedHands = (a: EvaluatedHand, b: EvaluatedHand): number => {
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

const evaluateResolvedCards = (cards: readonly ResolvedCard[]): EvaluatedHand => {
  if (cards.length === 0) {
    return makeEval(HandRank.HighCard, [], []);
  }

  const byCategory = new Map<Category, ResolvedCard[]>();
  const byValue = new Map<number, ResolvedCard[]>();

  for (const card of cards) {
    const catList = byCategory.get(card.category);
    if (catList) {
      catList.push(card);
    } else {
      byCategory.set(card.category, [card]);
    }
    const valList = byValue.get(card.value);
    if (valList) {
      valList.push(card);
    } else {
      byValue.set(card.value, [card]);
    }
  }

  // Sort value groups by (count desc, value desc)
  const valueGroups = [...byValue.entries()].sort((a, b) => {
    if (b[1].length !== a[1].length) return b[1].length - a[1].length;
    return b[0] - a[0];
  });

  const sortedCardsDesc = [...cards].sort((a, b) => b.value - a.value);
  const allValuesDesc = sortedCardsDesc.map((c) => c.value);

  // 1. 7 cartes de même catégorie
  for (const [cat, catCards] of byCategory.entries()) {
    if (catCards.length >= 7) {
      const top7 = [...catCards].sort((a, b) => b.value - a.value).slice(0, 7);
      return makeEval(
        HandRank.SevenOfCategory,
        top7.map((c) => c.value),
        top7.map((c) => c.id),
        cat,
      );
    }
  }

  const topGroup = valueGroups[0]!;
  const secondGroup = valueGroups[1];

  // 2. 5 cartes (ou plus) de même valeur
  if (topGroup[1].length >= 5) {
    return makeEval(
      HandRank.FiveOfAKind,
      [topGroup[0]],
      topGroup[1].map((c) => c.id),
    );
  }

  // 3. Carré (4 de même valeur + 1 kicker)
  if (topGroup[1].length === 4) {
    const kickers = allValuesDesc.filter((v) => v !== topGroup[0]).slice(0, 1);
    return makeEval(
      HandRank.FourOfAKind,
      [topGroup[0], ...kickers],
      topGroup[1].map((c) => c.id),
    );
  }

  // 4. 5 cartes de même catégorie (inclut 6 cartes de même catégorie -> top 5)
  let bestFlush: { cat: Category; cards: ResolvedCard[]; values: number[] } | null =
    null;
  for (const [cat, catCards] of byCategory.entries()) {
    if (catCards.length >= 5) {
      const top5 = [...catCards].sort((a, b) => b.value - a.value).slice(0, 5);
      const top5Vals = top5.map((c) => c.value);
      if (
        !bestFlush ||
        compareEvaluatedHands(
          makeEval(HandRank.FiveOfCategory, top5Vals),
          makeEval(HandRank.FiveOfCategory, bestFlush.values),
        ) > 0
      ) {
        bestFlush = { cat, cards: top5, values: top5Vals };
      }
    }
  }
  if (bestFlush) {
    return makeEval(
      HandRank.FiveOfCategory,
      bestFlush.values,
      bestFlush.cards.map((c) => c.id),
      bestFlush.cat,
    );
  }

  // 5. Full (brelan + paire)
  if (topGroup[1].length === 3 && secondGroup && secondGroup[1].length >= 2) {
    return makeEval(
      HandRank.FullHouse,
      [topGroup[0], secondGroup[0]],
      [...topGroup[1].map((c) => c.id), ...secondGroup[1].slice(0, 2).map((c) => c.id)],
    );
  }

  // 6. Brelan (3 de même valeur + 2 kickers)
  if (topGroup[1].length === 3) {
    const kickers = allValuesDesc.filter((v) => v !== topGroup[0]).slice(0, 2);
    return makeEval(
      HandRank.ThreeOfAKind,
      [topGroup[0], ...kickers],
      topGroup[1].map((c) => c.id),
    );
  }

  // 7. Double paire (2 paires + 1 kicker)
  if (topGroup[1].length === 2 && secondGroup && secondGroup[1].length === 2) {
    const highPair = Math.max(topGroup[0], secondGroup[0]);
    const lowPair = Math.min(topGroup[0], secondGroup[0]);
    const kickers = allValuesDesc
      .filter((v) => v !== highPair && v !== lowPair)
      .slice(0, 1);
    return makeEval(
      HandRank.TwoPair,
      [highPair, lowPair, ...kickers],
      [...topGroup[1].map((c) => c.id), ...secondGroup[1].map((c) => c.id)],
    );
  }

  // 8. Paire (2 de même valeur + 3 kickers)
  if (topGroup[1].length === 2) {
    const kickers = allValuesDesc.filter((v) => v !== topGroup[0]).slice(0, 3);
    return makeEval(
      HandRank.Pair,
      [topGroup[0], ...kickers],
      topGroup[1].map((c) => c.id),
    );
  }

  // 9. Carte haute (top 5, highlight the highest card)
  return makeEval(
    HandRank.HighCard,
    allValuesDesc.slice(0, 5),
    sortedCardsDesc[0] ? [sortedCardsDesc[0].id] : [],
  );
}

/**
 * Evaluates a hand of up to 7 cards, supporting 0 or 1 joker (or more, bounded).
 * A joker can take any (category, value) pair to maximize the hand rank & tie-breakers.
 */
export const evaluateHand = (cards: readonly Card[]): EvaluatedHand => {
  const fixed: ResolvedCard[] = [];
  const jokerIds: string[] = [];

  for (const card of cards) {
    if (card.isJoker) {
      jokerIds.push(card.id);
    } else {
      fixed.push({ id: card.id, category: card.category, value: card.value });
    }
  }

  if (jokerIds.length === 0) {
    return evaluateResolvedCards(fixed);
  }

  // Per game rules, a player holds at most 1 joker; cap search if more are passed.
  const activeJokers = jokerIds.slice(0, 2);
  let best: EvaluatedHand | null = null;

  const search = (depth: number, current: ResolvedCard[]) => {
    if (depth === activeJokers.length) {
      const candidate = evaluateResolvedCards(current);
      if (!best || compareEvaluatedHands(candidate, best) > 0) {
        best = candidate;
      }
      return;
    }

    const jokerId = activeJokers[depth]!;
    for (const category of CATEGORIES) {
      for (let value = MIN_CARD_VALUE; value <= MAX_CARD_VALUE; value++) {
        current.push({ id: jokerId, category, value });
        search(depth + 1, current);
        current.pop();
      }
    }
  };

  search(0, [...fixed]);
  return best ?? makeEval(HandRank.HighCard, [], []);
}

/**
 * Ranks all players at the end of a cycle and assigns rank-based points:
 * 1st = P points, 2nd = P-1, ..., last = 1 point.
 * Exact ties share the same position and the same points (P - position + 1).
 */
export const rankCyclePlayers = (
  inputs: readonly PlayerCycleInput[],
): PlayerCycleStanding[] => {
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
