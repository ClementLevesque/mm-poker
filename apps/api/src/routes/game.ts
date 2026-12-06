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

async function buildPlayState(userId: number, competitionId?: number) {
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
  }

  if (!competition) {
    return { competition: null, cycle: null };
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
    return { competition, cycle: null };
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
  };
}

export async function gameRoutes(app: FastifyInstance) {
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

      // While competition is active, hide global leaderboard per game rules
      if (comp.status !== 'completed') {
        const cycleIds = compCycles.map((c) => c.id);
        const myResults =
          cycleIds.length > 0
            ? await db
                .select()
                .from(cycleResults)
                .where(
                  and(
                    inArray(cycleResults.cycleId, cycleIds),
                    eq(cycleResults.userId, user.id),
                  ),
                )
            : [];

        return {
          competition: comp,
          leaderboardUnlocked: false,
          myResults: myResults.map((r) => ({
            cycleNumber:
              compCycles.find((c) => c.id === r.cycleId)?.cycleNumber ?? 0,
            handLabel: r.handLabel,
            points: r.points,
          })),
          leaderboard: [],
        };
      }

      const cycleIds = compCycles.map((c) => c.id);
      const allResults =
        cycleIds.length > 0
          ? await db
              .select({
                cycleId: cycleResults.cycleId,
                userId: cycleResults.userId,
                displayName: users.displayName,
                isBot: users.isBot,
                handLabel: cycleResults.handLabel,
                position: cycleResults.position,
                points: cycleResults.points,
              })
              .from(cycleResults)
              .innerJoin(users, eq(cycleResults.userId, users.id))
              .where(inArray(cycleResults.cycleId, cycleIds))
          : [];

      const byUser = new Map<
        number,
        {
          userId: number;
          displayName: string;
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
          compCycles.find((c) => c.id === r.cycleId)?.cycleNumber ?? 0;
        let entry = byUser.get(r.userId);
        if (!entry) {
          entry = {
            userId: r.userId,
            displayName: r.displayName,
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

      return {
        competition: comp,
        leaderboardUnlocked: true,
        leaderboard,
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

    return {
      user,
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
