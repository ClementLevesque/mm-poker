import { and, asc, eq, inArray, lte } from 'drizzle-orm';
import {
  CATEGORIES,
  DAYS_PER_CYCLE,
  HandRank,
  MAX_CARD_VALUE,
  MIN_CARD_VALUE,
  PRIVATE_HAND_SIZE,
  BOOSTER_SIZE,
  COMMUNITY_CARDS_COUNT,
  compareEvaluatedHands,
  computeKFactor,
  evaluateHand,
  rankCyclePlayers,
  shuffleCards,
  type Card,
  type Category,
} from '@mm-poker/game-engine';
import { db } from './db/index.js';
import {
  badges,
  categories,
  competitions,
  cycleParticipants,
  cycleResults,
  cycles,
  dailyBoosters,
  deckCards,
  products,
  userBadges,
  users,
} from './db/schema.js';

export interface HydratedDeckCard {
  deckCardId: number;
  card: Card;
  imageUrl: string | null;
  subcategory: string | null;
  description: string | null;
  labels: string[];
  categoryColor: string | null;
  categoryLogoUrl: string | null;
  revealedDay: number | null;
}

export const toEngineCard = (row: {
  id: number;
  isJoker: boolean;
  categoryId: Category | null;
  value: number | null;
  productName?: string | null;
}): Card => {
  if (row.isJoker) {
    return {
      id: String(row.id),
      isJoker: true,
      productName: 'Joker du Marché',
    };
  }
  return {
    id: String(row.id),
    isJoker: false,
    category: row.categoryId!,
    value: row.value!,
    productName: row.productName ?? 'Produit du marché',
  };
}

export const hydrateDeckCardRows = async (
  rows: Array<typeof deckCards.$inferSelect>,
): Promise<HydratedDeckCard[]> => {
  if (rows.length === 0) return [];

  const productIds = [
    ...new Set(rows.map((r) => r.productId).filter((id): id is number => id !== null)),
  ];
  const productRows =
    productIds.length > 0
      ? await db.select().from(products).where(inArray(products.id, productIds))
      : [];
  const productMap = new Map(productRows.map((p) => [p.id, p]));

  const catRows = await db.select().from(categories);
  const catMap = new Map(catRows.map((c) => [c.id, c]));

  return rows.map((row) => {
    const prod = row.productId ? productMap.get(row.productId) : undefined;
    const cat = row.categoryId ? catMap.get(row.categoryId) : undefined;
    return {
      deckCardId: row.id,
      card: toEngineCard({
        id: row.id,
        isJoker: row.isJoker,
        categoryId: row.categoryId,
        value: row.value,
        productName: prod?.name,
      }),
      imageUrl: prod?.imageUrl ?? null,
      subcategory: prod?.subcategory ?? null,
      description: prod?.description ?? null,
      labels: prod?.labels ?? [],
      categoryColor: cat?.color ?? null,
      categoryLogoUrl: cat?.logoUrl ?? null,
      revealedDay: row.revealedDay,
    };
  });
}

/**
 * Starts a new cycle in a competition:
 * - Enrolls all currently registered users (humans + bots)
 * - Computes K = ceil((5 + 12*P) / 65)
 * - Generates and shuffles 5*13*K product cards + K jokers
 * - Deals 5 community cards (revealedDay 1..5) and 2 private cards per player (max 1 joker in hand)
 */
export const startCycle = async (
  competitionId: number,
  cycleNumber: number,
): Promise<typeof cycles.$inferSelect> => {
  const allUsers = await db.select().from(users).orderBy(asc(users.id));
  if (allUsers.length === 0) {
    throw new Error('Aucun joueur inscrit pour lancer un cycle');
  }

  const allProducts = await db
    .select()
    .from(products)
    .where(eq(products.active, true));

  const byCat = new Map<Category, Array<typeof products.$inferSelect>>();
  for (const cat of CATEGORIES) {
    byCat.set(
      cat,
      shuffleCards(allProducts.filter((p) => p.categoryId === cat)),
    );
  }

  const kFactor = computeKFactor(allUsers.length);

  // Build physical shoe: 5 * 13 * K product cards + K jokers
  const shoe: Array<{
    productId: number | null;
    categoryId: Category | null;
    value: number | null;
    isJoker: boolean;
  }> = [];

  for (const cat of CATEGORIES) {
    const pool = byCat.get(cat) ?? [];
    let poolIdx = 0;
    for (let value = MIN_CARD_VALUE; value <= MAX_CARD_VALUE; value++) {
      for (let copy = 0; copy < kFactor; copy++) {
        const prod = pool.length > 0 ? pool[poolIdx % pool.length] : undefined;
        poolIdx++;
        shoe.push({
          productId: prod?.id ?? null,
          categoryId: cat,
          value,
          isJoker: false,
        });
      }
    }
  }
  for (let j = 0; j < kFactor; j++) {
    shoe.push({
      productId: null,
      categoryId: null,
      value: null,
      isJoker: true,
    });
  }

  const shuffled = shuffleCards(shoe);

  return await db.transaction(async (tx) => {
    await tx
      .update(competitions)
      .set({ status: 'active', startedAt: new Date() })
      .where(eq(competitions.id, competitionId));

    const [cycle] = await tx
      .insert(cycles)
      .values({
        competitionId,
        cycleNumber,
        kFactor,
        currentDay: 1,
        status: 'active',
        startedAt: new Date(),
      })
      .returning();

    if (!cycle) throw new Error('Échec création du cycle');

    await tx.insert(cycleParticipants).values(
      allUsers.map((u) => ({
        cycleId: cycle.id,
        userId: u.id,
      })),
    );

    // Assign statuses directly before bulk insert
    type DeckInsert = typeof deckCards.$inferInsert;
    const deckInserts: DeckInsert[] = shuffled.map((c, idx) => ({
      cycleId: cycle.id,
      productId: c.productId,
      categoryId: c.categoryId,
      value: c.value,
      isJoker: c.isJoker,
      position: idx,
      status: 'in_deck',
      ownerUserId: null,
      revealedDay: null,
    }));

    // 1. Deal 5 community cards (non-jokers so the shared board is pure products)
    let communityDealt = 0;
    for (const card of deckInserts) {
      if (communityDealt >= COMMUNITY_CARDS_COUNT) break;
      if (!card.isJoker && card.status === 'in_deck') {
        communityDealt++;
        card.status = 'community';
        card.revealedDay = communityDealt;
      }
    }

    // 2. Deal 2 private cards per player, ensuring max 1 joker per player
    for (const u of allUsers) {
      let dealt = 0;
      let hasJoker = false;
      for (const card of deckInserts) {
        if (dealt >= PRIVATE_HAND_SIZE) break;
        if (card.status !== 'in_deck') continue;
        if (card.isJoker && hasJoker) continue;
        card.status = 'hand';
        card.ownerUserId = u.id;
        if (card.isJoker) hasJoker = true;
        dealt++;
      }
    }

    // Bulk insert in chunks
    for (let i = 0; i < deckInserts.length; i += 200) {
      await tx.insert(deckCards).values(deckInserts.slice(i, i + 200));
    }

    return cycle;
  });
}

/**
 * Opens today's booster (2 cards drawn permanently from the shared shoe).
 */
export const openBooster = async (cycleId: number, userId: number) => {
  return await db.transaction(async (tx) => {
    const [cycle] = await tx
      .select()
      .from(cycles)
      .where(eq(cycles.id, cycleId))
      .limit(1);

    if (!cycle || cycle.status !== 'active') {
      throw new Error('Aucun cycle actif');
    }

    const [participant] = await tx
      .select()
      .from(cycleParticipants)
      .where(
        and(
          eq(cycleParticipants.cycleId, cycleId),
          eq(cycleParticipants.userId, userId),
        ),
      )
      .limit(1);

    if (!participant) {
      throw new Error('Tu ne participes pas à ce cycle (prochain cycle lundi)');
    }

    const [existing] = await tx
      .select()
      .from(dailyBoosters)
      .where(
        and(
          eq(dailyBoosters.cycleId, cycleId),
          eq(dailyBoosters.userId, userId),
          eq(dailyBoosters.day, cycle.currentDay),
        ),
      )
      .limit(1);

    if (existing) {
      if (existing.status === 'resolved') {
        throw new Error('Tu as déjà utilisé ton booster du jour');
      }
      const existingCards = await tx
        .select()
        .from(deckCards)
        .where(
          and(
            eq(deckCards.cycleId, cycleId),
            eq(deckCards.ownerUserId, userId),
            eq(deckCards.status, 'booster'),
          ),
        );
      return { booster: existing, cards: existingCards };
    }

    // Check if player already holds a joker
    const handCards = await tx
      .select()
      .from(deckCards)
      .where(
        and(
          eq(deckCards.cycleId, cycleId),
          eq(deckCards.ownerUserId, userId),
          eq(deckCards.status, 'hand'),
        ),
      );
    const alreadyHasJoker = handCards.some((c) => c.isJoker);

    // Draw 2 cards from the top of the shared shoe
    const available = await tx
      .select()
      .from(deckCards)
      .where(and(eq(deckCards.cycleId, cycleId), eq(deckCards.status, 'in_deck')))
      .orderBy(asc(deckCards.position))
      .limit(20);

    const drawn: Array<typeof deckCards.$inferSelect> = [];
    let jokerInBooster = false;
    for (const c of available) {
      if (drawn.length >= BOOSTER_SIZE) break;
      if (c.isJoker && (alreadyHasJoker || jokerInBooster)) continue;
      if (c.isJoker) jokerInBooster = true;
      drawn.push(c);
    }

    if (drawn.length < BOOSTER_SIZE) {
      throw new Error('Plus assez de cartes dans la pioche commune');
    }

    const [booster] = await tx
      .insert(dailyBoosters)
      .values({
        cycleId,
        userId,
        day: cycle.currentDay,
        status: 'opened',
      })
      .returning();

    await tx
      .update(deckCards)
      .set({ status: 'booster', ownerUserId: userId })
      .where(
        inArray(
          deckCards.id,
          drawn.map((c) => c.id),
        ),
      );

    return { booster: booster!, cards: drawn };
  });
}

/**
 * Resolves an opened booster: either keep 1 booster card to replace 1 hand card,
 * or pass (discard both booster cards). All unkept/replaced cards are permanently discarded.
 */
export const resolveBooster = async (
  cycleId: number,
  userId: number,
  keepBoosterCardId?: number | null,
  discardHandCardId?: number | null,
) => {
  return await db.transaction(async (tx) => {
    const [cycle] = await tx
      .select()
      .from(cycles)
      .where(eq(cycles.id, cycleId))
      .limit(1);

    if (!cycle || cycle.status !== 'active') {
      throw new Error('Aucun cycle actif');
    }

    const [booster] = await tx
      .select()
      .from(dailyBoosters)
      .where(
        and(
          eq(dailyBoosters.cycleId, cycleId),
          eq(dailyBoosters.userId, userId),
          eq(dailyBoosters.day, cycle.currentDay),
        ),
      )
      .limit(1);

    if (!booster || booster.status !== 'opened') {
      throw new Error('Aucun booster ouvert à résoudre');
    }

    const boosterCards = await tx
      .select()
      .from(deckCards)
      .where(
        and(
          eq(deckCards.cycleId, cycleId),
          eq(deckCards.ownerUserId, userId),
          eq(deckCards.status, 'booster'),
        ),
      );

    const handCards = await tx
      .select()
      .from(deckCards)
      .where(
        and(
          eq(deckCards.cycleId, cycleId),
          eq(deckCards.ownerUserId, userId),
          eq(deckCards.status, 'hand'),
        ),
      );

    if (keepBoosterCardId && discardHandCardId) {
      const toKeep = boosterCards.find((c) => c.id === keepBoosterCardId);
      const toDiscard = handCards.find((c) => c.id === discardHandCardId);
      if (!toKeep || !toDiscard) {
        throw new Error('Sélection de cartes invalide');
      }

      const remainingHand = handCards.filter((c) => c.id !== toDiscard.id);
      if (toKeep.isJoker && remainingHand.some((c) => c.isJoker)) {
        throw new Error('Tu ne peux détenir qu’un seul joker en main');
      }

      // Move kept booster card to hand
      await tx
        .update(deckCards)
        .set({ status: 'hand', ownerUserId: userId })
        .where(eq(deckCards.id, toKeep.id));

      // Permanently discard replaced hand card + other booster cards
      const discardedIds = [
        toDiscard.id,
        ...boosterCards.filter((c) => c.id !== toKeep.id).map((c) => c.id),
      ];
      await tx
        .update(deckCards)
        .set({ status: 'discarded', ownerUserId: null })
        .where(inArray(deckCards.id, discardedIds));
    } else {
      // Pass: discard all booster cards
      if (boosterCards.length > 0) {
        await tx
          .update(deckCards)
          .set({ status: 'discarded', ownerUserId: null })
          .where(
            inArray(
              deckCards.id,
              boosterCards.map((c) => c.id),
            ),
          );
      }
    }

    await tx
      .update(dailyBoosters)
      .set({ status: 'resolved', resolvedAt: new Date() })
      .where(eq(dailyBoosters.id, booster.id));
  });
}

/**
 * Lets all bots enrolled in the cycle play their booster for the current day
 * using a simple greedy strategy (evaluates each possible swap with revealed community cards).
 */
export const playBotsForCurrentDay = async (cycleId: number): Promise<void> => {
  const [cycle] = await db
    .select()
    .from(cycles)
    .where(eq(cycles.id, cycleId))
    .limit(1);
  if (!cycle || cycle.status !== 'active') return;

  const botParticipants = await db
    .select({ userId: users.id })
    .from(cycleParticipants)
    .innerJoin(users, eq(cycleParticipants.userId, users.id))
    .where(and(eq(cycleParticipants.cycleId, cycleId), eq(users.isBot, true)));

  const revealedCommunity = await db
    .select()
    .from(deckCards)
    .where(
      and(
        eq(deckCards.cycleId, cycleId),
        eq(deckCards.status, 'community'),
        lte(deckCards.revealedDay, cycle.currentDay),
      ),
    );
  const communityEngineCards = revealedCommunity.map((r) => toEngineCard(r));

  for (const { userId } of botParticipants) {
    // 15% chance a bot skips a day (simulating casual colleagues)
    if (Math.random() < 0.15) continue;

    try {
      const { cards: boosterCards } = await openBooster(cycleId, userId);
      const handRows = await db
        .select()
        .from(deckCards)
        .where(
          and(
            eq(deckCards.cycleId, cycleId),
            eq(deckCards.ownerUserId, userId),
            eq(deckCards.status, 'hand'),
          ),
        );

      let bestEval = evaluateHand([
        ...communityEngineCards,
        ...handRows.map((h) => toEngineCard(h)),
      ]);
      let bestSwap: { keepId: number; discardId: number } | null = null;

      for (const bCard of boosterCards) {
        for (const hCard of handRows) {
          const otherHand = handRows.filter((h) => h.id !== hCard.id);
          if (bCard.isJoker && otherHand.some((h) => h.isJoker)) continue;
          const candidateCards = [
            ...communityEngineCards,
            ...otherHand.map((h) => toEngineCard(h)),
            toEngineCard(bCard),
          ];
          const candidateEval = evaluateHand(candidateCards);
          if (compareEvaluatedHands(candidateEval, bestEval) > 0) {
            bestEval = candidateEval;
            bestSwap = { keepId: bCard.id, discardId: hCard.id };
          }
        }
      }

      if (bestSwap) {
        await resolveBooster(cycleId, userId, bestSwap.keepId, bestSwap.discardId);
      } else {
        await resolveBooster(cycleId, userId);
      }
    } catch {
      // Bot already played or deck edge case; ignore
    }
  }
}

const awardBadge = async (userId: number, badgeCode: string) => {
  const [badge] = await db
    .select()
    .from(badges)
    .where(eq(badges.code, badgeCode))
    .limit(1);
  if (!badge) return;
  await db
    .insert(userBadges)
    .values({ userId, badgeId: badge.id })
    .onConflictDoNothing();
}

/**
 * Resolves a cycle after day 5:
 * - Discards any unresolved open boosters
 * - Evaluates every participant's 7-card hand
 * - Stores rank-based points (P..1 with exact ties)
 * - Awards badges
 * - Starts the next cycle OR completes the competition
 */
export const resolveCycle = async (cycleId: number) => {
  const [cycle] = await db
    .select()
    .from(cycles)
    .where(eq(cycles.id, cycleId))
    .limit(1);
  if (!cycle || cycle.status !== 'active') {
    throw new Error('Cycle introuvable ou déjà terminé');
  }

  // Discard any still-opened booster cards
  await db
    .update(deckCards)
    .set({ status: 'discarded', ownerUserId: null })
    .where(and(eq(deckCards.cycleId, cycleId), eq(deckCards.status, 'booster')));
  await db
    .update(dailyBoosters)
    .set({ status: 'resolved', resolvedAt: new Date() })
    .where(
      and(
        eq(dailyBoosters.cycleId, cycleId),
        eq(dailyBoosters.status, 'opened'),
      ),
    );

  const communityRows = await db
    .select()
    .from(deckCards)
    .where(and(eq(deckCards.cycleId, cycleId), eq(deckCards.status, 'community')));
  const communityCards = communityRows.map((r) => toEngineCard(r));

  const participants = await db
    .select()
    .from(cycleParticipants)
    .where(eq(cycleParticipants.cycleId, cycleId));

  const handRows = await db
    .select()
    .from(deckCards)
    .where(and(eq(deckCards.cycleId, cycleId), eq(deckCards.status, 'hand')));

  const handsByUser = new Map<number, Array<typeof deckCards.$inferSelect>>();
  for (const h of handRows) {
    if (!h.ownerUserId) continue;
    const list = handsByUser.get(h.ownerUserId) ?? [];
    list.push(h);
    handsByUser.set(h.ownerUserId, list);
  }

  const standings = rankCyclePlayers(
    participants.map((p) => ({
      playerId: String(p.userId),
      cards: [
        ...communityCards,
        ...(handsByUser.get(p.userId) ?? []).map((h) => toEngineCard(h)),
      ],
    })),
  );

  await db.insert(cycleResults).values(
    standings.map((s) => ({
      cycleId,
      userId: Number(s.playerId),
      handRank: s.evaluation.rank,
      handLabel: s.evaluation.label,
      tieBreakers: s.evaluation.tieBreakers,
      position: s.position,
      points: s.points,
    })),
  );

  await db
    .update(cycles)
    .set({ status: 'completed', resolvedAt: new Date() })
    .where(eq(cycles.id, cycleId));

  // Award badges
  for (const s of standings) {
    const uid = Number(s.playerId);
    await awardBadge(uid, 'first_cycle');
    if (s.evaluation.rank >= HandRank.FullHouse) {
      await awardBadge(uid, 'full_house');
    }
    if (
      s.evaluation.rank === HandRank.FiveOfCategory ||
      s.evaluation.rank === HandRank.SevenOfCategory
    ) {
      await awardBadge(uid, 'five_of_category');
    }
    if ((handsByUser.get(uid) ?? []).some((c) => c.isJoker)) {
      await awardBadge(uid, 'joker_holder');
    }
  }

  const [comp] = await db
    .select()
    .from(competitions)
    .where(eq(competitions.id, cycle.competitionId))
    .limit(1);

  if (comp && cycle.cycleNumber < comp.cyclesCount) {
    const nextCycle = await startCycle(comp.id, cycle.cycleNumber + 1);
    return { resolved: true, competitionCompleted: false, nextCycle };
  }

  if (comp) {
    await db
      .update(competitions)
      .set({ status: 'completed', endedAt: new Date() })
      .where(eq(competitions.id, comp.id));

    // Award champion badge to overall #1
    const allCompCycles = await db
      .select({ id: cycles.id })
      .from(cycles)
      .where(eq(cycles.competitionId, comp.id));
    const allResults = await db
      .select()
      .from(cycleResults)
      .where(
        inArray(
          cycleResults.cycleId,
          allCompCycles.map((c) => c.id),
        ),
      );
    const totals = new Map<number, number>();
    for (const r of allResults) {
      totals.set(r.userId, (totals.get(r.userId) ?? 0) + r.points);
    }
    let maxPts = -1;
    for (const pts of totals.values()) {
      if (pts > maxPts) maxPts = pts;
    }
    for (const [uid, pts] of totals.entries()) {
      if (pts === maxPts && maxPts > 0) {
        await awardBadge(uid, 'competition_champion');
      }
    }
  }

  return { resolved: true, competitionCompleted: true, nextCycle: null };
}

/**
 * Advances the active cycle by 1 day (bots play, open boosters are discarded,
 * day increments 1..5, or cycle resolves after day 5).
 */
export const advanceCycleDay = async (cycleId: number) => {
  const [cycle] = await db
    .select()
    .from(cycles)
    .where(eq(cycles.id, cycleId))
    .limit(1);
  if (!cycle || cycle.status !== 'active') {
    throw new Error('Aucun cycle actif à faire avancer');
  }

  await playBotsForCurrentDay(cycleId);

  // Any human booster left open from this day is permanently discarded at end of day
  await db
    .update(deckCards)
    .set({ status: 'discarded', ownerUserId: null })
    .where(and(eq(deckCards.cycleId, cycleId), eq(deckCards.status, 'booster')));
  await db
    .update(dailyBoosters)
    .set({ status: 'resolved', resolvedAt: new Date() })
    .where(
      and(
        eq(dailyBoosters.cycleId, cycleId),
        eq(dailyBoosters.day, cycle.currentDay),
        eq(dailyBoosters.status, 'opened'),
      ),
    );

  if (cycle.currentDay < DAYS_PER_CYCLE) {
    const [updated] = await db
      .update(cycles)
      .set({ currentDay: cycle.currentDay + 1 })
      .where(eq(cycles.id, cycleId))
      .returning();
    return { action: 'next_day' as const, cycle: updated! };
  }

  const resolution = await resolveCycle(cycleId);
  return { action: 'cycle_resolved' as const, ...resolution };
}
