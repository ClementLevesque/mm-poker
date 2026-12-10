import type { FastifyInstance } from 'fastify';
import { and, asc, desc, eq, inArray, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { CATEGORIES, evaluateHand } from '@mm-poker/game-engine';
import { db } from '../db/index.js';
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
} from '../db/schema.js';
import { requireAdmin, requireUser } from '../auth.js';
import {
  hydrateDeckCardRows,
  openBooster,
  resolveBooster,
  startCycle,
} from '../game-service.js';

const resolveBoosterSchema = z.object({
  keepBoosterCardId: z.number().int().positive().nullable().optional(),
  discardHandCardId: z.number().int().positive().nullable().optional(),
});

const createCompetitionSchema = z.object({
  name: z.string().min(2).max(80),
  cyclesCount: z.number().int().min(1).max(8).default(4),
  startImmediately: z.boolean().default(true),
});

const updateCategorySchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().max(20).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
});

const buildPlayState = async (userId: number, competitionId?: number) => {
  let competition: typeof competitions.$inferSelect | undefined;
  if (competitionId) {
    const [found] = await db
      .select()
      .from(competitions)
      .where(eq(competitions.id, competitionId))
      .limit(1);
    competition = found;
  } else {
    const [active] = await db
      .select()
      .from(competitions)
      .where(eq(competitions.status, 'active'))
      .orderBy(desc(competitions.id))
      .limit(1);
    competition = active;

    // Fallback to most recently completed competition so we can show the final cycle reveal
    if (!competition) {
      const [completed] = await db
        .select()
        .from(competitions)
        .where(eq(competitions.status, 'completed'))
        .orderBy(desc(competitions.id))
        .limit(1);
      competition = completed;
    }
  }

  if (!competition) {
    return { competition: null, cycle: null, lastCompletedCycle: null };
  }

  // Fetch the user's most recently completed cycle in this competition
  const compCompletedCycles = await db
    .select()
    .from(cycles)
    .where(
      and(
        eq(cycles.competitionId, competition.id),
        eq(cycles.status, 'completed'),
      ),
    )
    .orderBy(desc(cycles.cycleNumber));

  let lastCompletedCycle: {
    cycleId: number;
    cycleNumber: number;
    handLabel: string;
    points: number;
    position: number;
    participantsCount: number;
    myTotalPoints: number;
    competitionCompleted: boolean;
  } | null = null;

  if (compCompletedCycles.length > 0) {
    const latest = compCompletedCycles[0]!;
    const completedIds = compCompletedCycles.map((c) => c.id);
    const myCompResults = await db
      .select()
      .from(cycleResults)
      .where(
        and(
          inArray(cycleResults.cycleId, completedIds),
          eq(cycleResults.userId, userId),
        ),
      );
    const latestRes = myCompResults.find((r) => r.cycleId === latest.id);
    if (latestRes) {
      const [partRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(cycleParticipants)
        .where(eq(cycleParticipants.cycleId, latest.id));
      lastCompletedCycle = {
        cycleId: latest.id,
        cycleNumber: latest.cycleNumber,
        handLabel: latestRes.handLabel,
        points: latestRes.points,
        position: latestRes.position,
        participantsCount: partRow?.count ?? 0,
        myTotalPoints: myCompResults.reduce((sum, r) => sum + r.points, 0),
        competitionCompleted: competition.status === 'completed',
      };
    }
  }

  const [activeCycle] = await db
    .select()
    .from(cycles)
    .where(
      and(
        eq(cycles.competitionId, competition.id),
        eq(cycles.status, 'active'),
      ),
    )
    .orderBy(desc(cycles.cycleNumber))
    .limit(1);

  if (!activeCycle) {
    return { competition, cycle: null, lastCompletedCycle };
  }

  const [participant] = await db
    .select()
    .from(cycleParticipants)
    .where(
      and(
        eq(cycleParticipants.cycleId, activeCycle.id),
        eq(cycleParticipants.userId, userId),
      ),
    )
    .limit(1);

  const [participantsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(cycleParticipants)
    .where(eq(cycleParticipants.cycleId, activeCycle.id));
  const participantsCount = participantsRow?.count ?? 0;

  const [deckRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(deckCards)
    .where(
      and(
        eq(deckCards.cycleId, activeCycle.id),
        eq(deckCards.status, 'in_deck'),
      ),
    );
  const deckRemaining = deckRow?.count ?? 0;

  const communityRows = await db
    .select()
    .from(deckCards)
    .where(
      and(
        eq(deckCards.cycleId, activeCycle.id),
        eq(deckCards.status, 'community'),
        lte(deckCards.revealedDay, activeCycle.currentDay),
      ),
    )
    .orderBy(asc(deckCards.revealedDay));

  const handRows = participant
    ? await db
        .select()
        .from(deckCards)
        .where(
          and(
            eq(deckCards.cycleId, activeCycle.id),
            eq(deckCards.ownerUserId, userId),
            eq(deckCards.status, 'hand'),
          ),
        )
        .orderBy(asc(deckCards.id))
    : [];

  const [todayBooster] = participant
    ? await db
        .select()
        .from(dailyBoosters)
        .where(
          and(
            eq(dailyBoosters.cycleId, activeCycle.id),
            eq(dailyBoosters.userId, userId),
            eq(dailyBoosters.day, activeCycle.currentDay),
          ),
        )
        .limit(1)
    : [];

  const boosterRows =
    todayBooster?.status === 'opened'
      ? await db
          .select()
          .from(deckCards)
          .where(
            and(
              eq(deckCards.cycleId, activeCycle.id),
              eq(deckCards.ownerUserId, userId),
              eq(deckCards.status, 'booster'),
            ),
          )
          .orderBy(asc(deckCards.id))
      : [];

  const [communityCards, handCards, boosterCards] = await Promise.all([
    hydrateDeckCardRows(communityRows),
    hydrateDeckCardRows(handRows),
    hydrateDeckCardRows(boosterRows),
  ]);

  const currentEvaluation =
    handCards.length > 0
      ? evaluateHand([
          ...communityCards.map((c) => c.card),
          ...handCards.map((c) => c.card),
        ])
      : null;

  return {
    competition,
    cycle: {
      ...activeCycle,
      participantsCount: participantsCount ?? 0,
      deckRemaining: deckRemaining ?? 0,
    },
    isParticipating: Boolean(participant),
    communityCards,
    handCards,
    currentEvaluation,
    booster: {
      status: todayBooster ? todayBooster.status : 'available',
      cards: boosterCards,
    },
    lastCompletedCycle,
  };
}

export const gameRoutes = async (app: FastifyInstance) => {
  app.get('/api/play', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    return await buildPlayState(user.id);
  });

  app.get<{ Params: { competitionId: string } }>(
    '/api/play/:competitionId',
    async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return;
      const compId = Number(request.params.competitionId);
      if (!Number.isInteger(compId)) {
        return reply.code(400).send({ error: 'ID de compétition invalide' });
      }
      return await buildPlayState(user.id, compId);
    },
  );

  app.post<{ Params: { cycleId: string } }>(
    '/api/play/:cycleId/booster/open',
    async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return;
      const cycleId = Number(request.params.cycleId);
      if (!Number.isInteger(cycleId)) {
        return reply.code(400).send({ error: 'ID de cycle invalide' });
      }
      try {
        const result = await openBooster(cycleId, user.id);
        const cards = await hydrateDeckCardRows(result.cards);
        return { booster: result.booster, cards };
      } catch (err) {
        return reply.code(400).send({ error: (err as Error).message });
      }
    },
  );

  app.post<{ Params: { cycleId: string } }>(
    '/api/play/:cycleId/booster/resolve',
    async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return;
      const cycleId = Number(request.params.cycleId);
      if (!Number.isInteger(cycleId)) {
        return reply.code(400).send({ error: 'ID de cycle invalide' });
      }
      const parsed = resolveBoosterSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Paramètres invalides' });
      }
      try {
        await resolveBooster(
          cycleId,
          user.id,
          parsed.data.keepBoosterCardId,
          parsed.data.discardHandCardId,
        );
        return { ok: true };
      } catch (err) {
        return reply.code(400).send({ error: (err as Error).message });
      }
    },
  );

  // Competitions list: strict privacy for active competitions (only user's own results)
  app.get('/api/competitions', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;

    const allComps = await db
      .select()
      .from(competitions)
      .orderBy(desc(competitions.id));

    const allCycles = await db
      .select()
      .from(cycles)
      .orderBy(asc(cycles.cycleNumber));

    const myResults = await db
      .select()
      .from(cycleResults)
      .where(eq(cycleResults.userId, user.id));

    const myResultByCycle = new Map(myResults.map((r) => [r.cycleId, r]));

    return {
      competitions: allComps.map((comp) => {
        const compCycles = allCycles.filter((c) => c.competitionId === comp.id);
        const myCycleSummaries = compCycles
          .filter((c) => c.status === 'completed')
          .map((c) => {
            const res = myResultByCycle.get(c.id);
            return {
              cycleId: c.id,
              cycleNumber: c.cycleNumber,
              handLabel: res?.handLabel ?? null,
              points: res?.points ?? null,
            };
          });
        const myTotalPoints = myCycleSummaries.reduce(
          (sum, c) => sum + (c.points ?? 0),
          0,
        );
        const activeCycle = compCycles.find((c) => c.status === 'active');

        return {
          ...comp,
          activeCycleNumber: activeCycle?.cycleNumber ?? null,
          activeCycleDay: activeCycle?.currentDay ?? null,
          completedCyclesCount: compCycles.filter((c) => c.status === 'completed')
            .length,
          myTotalPoints,
          myCycles: myCycleSummaries,
        };
      }),
    };
  });

  app.get<{ Params: { competitionId: string } }>(
    '/api/competitions/:competitionId',
    async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return;

      const compId = Number(request.params.competitionId);
      if (!Number.isInteger(compId)) {
        return reply.code(400).send({ error: 'ID invalide' });
      }

      const [comp] = await db
        .select()
        .from(competitions)
        .where(eq(competitions.id, compId))
        .limit(1);

      if (!comp) {
        return reply.code(404).send({ error: 'Compétition introuvable' });
      }

      const compCycles = await db
        .select()
        .from(cycles)
        .where(eq(cycles.competitionId, comp.id))
        .orderBy(asc(cycles.cycleNumber));

      const completedCycles = compCycles.filter((c) => c.status === 'completed');
      const completedCycleIds = completedCycles.map((c) => c.id);

      if (completedCycleIds.length === 0) {
        return {
          competition: comp,
          leaderboardUnlocked: false,
          leaderboard: [],
          cyclesHistory: [],
        };
      }

      const [allResults, allCards] = await Promise.all([
        db
          .select({
            cycleId: cycleResults.cycleId,
            userId: cycleResults.userId,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
            isBot: users.isBot,
            handLabel: cycleResults.handLabel,
            position: cycleResults.position,
            points: cycleResults.points,
          })
          .from(cycleResults)
          .innerJoin(users, eq(cycleResults.userId, users.id))
          .where(inArray(cycleResults.cycleId, completedCycleIds)),
        db
          .select()
          .from(deckCards)
          .where(
            and(
              inArray(deckCards.cycleId, completedCycleIds),
              inArray(deckCards.status, ['community', 'hand']),
            ),
          )
          .orderBy(asc(deckCards.revealedDay), asc(deckCards.id)),
      ]);

      const hydratedAll = await hydrateDeckCardRows(allCards);
      const hydratedById = new Map(hydratedAll.map((c) => [c.deckCardId, c]));

      // Build overall cumulative leaderboard across completed cycles
      const byUser = new Map<
        number,
        {
          userId: number;
          displayName: string;
          avatarUrl: string | null;
          isBot: boolean;
          totalPoints: number;
          cycles: Array<{
            cycleNumber: number;
            handLabel: string;
            position: number;
            points: number;
          }>;
        }
      >();

      for (const r of allResults) {
        const cycleNumber =
          completedCycles.find((c) => c.id === r.cycleId)?.cycleNumber ?? 0;
        let entry = byUser.get(r.userId);
        if (!entry) {
          entry = {
            userId: r.userId,
            displayName: r.displayName,
            avatarUrl: r.avatarUrl,
            isBot: r.isBot,
            totalPoints: 0,
            cycles: [],
          };
          byUser.set(r.userId, entry);
        }
        entry.totalPoints += r.points;
        entry.cycles.push({
          cycleNumber,
          handLabel: r.handLabel,
          position: r.position,
          points: r.points,
        });
      }

      const leaderboard = [...byUser.values()]
        .sort((a, b) => b.totalPoints - a.totalPoints)
        .map((row, idx) => ({
          rank: idx + 1,
          ...row,
          cycles: row.cycles.sort((a, b) => a.cycleNumber - b.cycleNumber),
        }));

      // Build detailed per-cycle history (community cards + every player's final 2 private cards)
      const cyclesHistory = completedCycles.map((cycle) => {
        const cycleCardRows = allCards.filter((c) => c.cycleId === cycle.id);
        const communityCards = cycleCardRows
          .filter((c) => c.status === 'community')
          .map((c) => hydratedById.get(c.id)!)
          .filter(Boolean);

        const cycleStandings = allResults
          .filter((r) => r.cycleId === cycle.id)
          .sort((a, b) => a.position - b.position || b.points - a.points)
          .map((r) => ({
            userId: r.userId,
            displayName: r.displayName,
            avatarUrl: r.avatarUrl,
            isBot: r.isBot,
            position: r.position,
            handLabel: r.handLabel,
            points: r.points,
            privateCards: cycleCardRows
              .filter((c) => c.status === 'hand' && c.ownerUserId === r.userId)
              .map((c) => hydratedById.get(c.id)!)
              .filter(Boolean),
          }));

        return {
          cycleId: cycle.id,
          cycleNumber: cycle.cycleNumber,
          resolvedAt: cycle.resolvedAt,
          communityCards,
          standings: cycleStandings,
        };
      });

      return {
        competition: comp,
        leaderboardUnlocked: true,
        leaderboard,
        cyclesHistory,
      };
    },
  );

  app.get('/api/profile', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;

    const allBadges = await db.select().from(badges).orderBy(asc(badges.id));
    const earned = await db
      .select()
      .from(userBadges)
      .where(eq(userBadges.userId, user.id));
    const earnedMap = new Map(earned.map((e) => [e.badgeId, e.earnedAt]));

    // Compute real podium trophies (1st / 2nd / 3rd) across all completed competitions
    const completedComps = await db
      .select()
      .from(competitions)
      .where(eq(competitions.status, 'completed'))
      .orderBy(desc(competitions.endedAt));

    const trophies: Array<{
      competitionId: number;
      competitionName: string;
      totalPoints: number;
      endedAt: Date | null;
    }> = [];

    if (completedComps.length > 0) {
      const compIds = completedComps.map((c) => c.id);
      const compCycles = await db
        .select({ id: cycles.id, competitionId: cycles.competitionId })
        .from(cycles)
        .where(inArray(cycles.competitionId, compIds));

      const cycleIds = compCycles.map((c) => c.id);
      const allResults =
        cycleIds.length > 0
          ? await db
              .select({
                cycleId: cycleResults.cycleId,
                userId: cycleResults.userId,
                points: cycleResults.points,
              })
              .from(cycleResults)
              .where(inArray(cycleResults.cycleId, cycleIds))
          : [];

      const cycleToComp = new Map(compCycles.map((c) => [c.id, c.competitionId]));
      const totalsByComp = new Map<number, Map<number, number>>();

      for (const r of allResults) {
        const compId = cycleToComp.get(r.cycleId);
        if (!compId) continue;
        let userMap = totalsByComp.get(compId);
        if (!userMap) {
          userMap = new Map();
          totalsByComp.set(compId, userMap);
        }
        userMap.set(r.userId, (userMap.get(r.userId) ?? 0) + r.points);
      }

      for (const comp of completedComps) {
        const userMap = totalsByComp.get(comp.id);
        if (!userMap || !userMap.has(user.id)) continue;
        const ranked = [...userMap.entries()].sort((a, b) => b[1] - a[1]);
        const myPoints = userMap.get(user.id)!;
        // Standard competition ranking (ties share rank)
        const rank = ranked.findIndex(([, pts]) => pts === myPoints) + 1;
        if (rank === 1) {
          trophies.push({
            competitionId: comp.id,
            competitionName: comp.name,
            totalPoints: myPoints,
            endedAt: comp.endedAt,
          });
        }
      }
    }

    return {
      user,
      trophies,
      badges: allBadges.map((b) => ({
        ...b,
        earnedAt: earnedMap.get(b.id) ?? null,
      })),
    };
  });

  // Admin routes
  app.get('/api/admin/overview', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;

    const [catRows, compRows, productCounts, userCounts] = await Promise.all([
      db.select().from(categories),
      db.select().from(competitions).orderBy(desc(competitions.id)),
      db
        .select({
          categoryId: products.categoryId,
          count: sql<number>`count(*)::int`,
        })
        .from(products)
        .groupBy(products.categoryId),
      db
        .select({
          isBot: users.isBot,
          count: sql<number>`count(*)::int`,
        })
        .from(users)
        .groupBy(users.isBot),
    ]);

    return {
      categories: catRows,
      competitions: compRows,
      productCounts,
      userCounts,
    };
  });

  app.post('/api/admin/competitions', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;

    const parsed = createCompetitionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Données invalides' });
    }

    const [comp] = await db
      .insert(competitions)
      .values({
        name: parsed.data.name.trim(),
        cyclesCount: parsed.data.cyclesCount,
        status: 'draft',
      })
      .returning();

    let firstCycle = null;
    if (parsed.data.startImmediately && comp) {
      firstCycle = await startCycle(comp.id, 1);
    }

    return { competition: comp, firstCycle };
  });

  app.patch<{ Params: { categoryId: string } }>(
    '/api/admin/categories/:categoryId',
    async (request, reply) => {
      const admin = await requireAdmin(request, reply);
      if (!admin) return;

      const catId = request.params.categoryId as (typeof CATEGORIES)[number];
      if (!CATEGORIES.includes(catId)) {
        return reply.code(400).send({ error: 'Catégorie inconnue' });
      }

      const parsed = updateCategorySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Données invalides' });
      }

      const [updated] = await db
        .update(categories)
        .set(parsed.data)
        .where(eq(categories.id, catId))
        .returning();

      return { category: updated };
    },
  );
}
