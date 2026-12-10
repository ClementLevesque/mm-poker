import type { FastifyInstance } from 'fastify';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { competitions, cycles, users } from '../db/schema.js';
import { createUserSession, hashPassword } from '../auth.js';
import { advanceCycleDay, startCycle } from '../game-service.js';

const DEMO_HUMANS = [
  {
    email: 'clement@mon-marche.fr',
    displayName: 'Clément',
    role: 'admin' as const,
    cardTheme: 'pokemon' as const,
  },
  {
    email: 'alice@mon-marche.fr',
    displayName: 'Alice',
    role: 'player' as const,
    cardTheme: 'mtg' as const,
  },
  {
    email: 'bob@mon-marche.fr',
    displayName: 'Bob',
    role: 'player' as const,
    cardTheme: 'classic' as const,
  },
];

const BOT_NAMES = [
  'Camille (Bot)',
  'Lucas (Bot)',
  'Emma (Bot)',
  'Hugo (Bot)',
  'Chloé (Bot)',
  'Léo (Bot)',
  'Léa (Bot)',
  'Nathan (Bot)',
  'Manon (Bot)',
  'Enzo (Bot)',
  'Inès (Bot)',
  'Tom (Bot)',
  'Jade (Bot)',
  'Louis (Bot)',
  'Sarah (Bot)',
];

const switchSchema = z.object({
  userId: z.number().int().positive(),
});

export const demoRoutes = async (app: FastifyInstance) => {
  app.addHook('preHandler', async (_request, reply) => {
    if (process.env.DEMO_MODE !== 'true') {
      return reply.code(403).send({ error: 'Mode démo désactivé' });
    }
  });

  app.get('/api/demo/state', async () => {
    const humans = await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        cardTheme: users.cardTheme,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.isBot, false))
      .orderBy(asc(users.id));

    const [botRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.isBot, true));
    const botCount = botRow?.count ?? 0;

    const [activeCycle] = await db
      .select()
      .from(cycles)
      .where(eq(cycles.status, 'active'))
      .orderBy(desc(cycles.id))
      .limit(1);

    return {
      humans,
      botCount: botCount ?? 0,
      activeCycle: activeCycle ?? null,
    };
  });

  /**
   * Initializes (or resets) a complete demo competition with 3 human players + 12 bots,
   * starts Cycle 1 Day 1, and logs in as Clément.
   */
  app.post('/api/demo/init', async (_request, reply) => {
    // Clear previous competitions (cascades cycles, decks, boosters, results)
    await db.delete(competitions);

    const passwordHash = hashPassword('demo1234');

    const createdHumans = [];
    for (const h of DEMO_HUMANS) {
      const [existing] = await db
        .select()
        .from(users)
        .where(eq(users.email, h.email))
        .limit(1);
      if (existing) {
        createdHumans.push(existing);
      } else {
        const [inserted] = await db
          .insert(users)
          .values({
            email: h.email,
            displayName: h.displayName,
            passwordHash,
            role: h.role,
            cardTheme: h.cardTheme,
            isBot: false,
          })
          .returning();
        createdHumans.push(inserted!);
      }
    }

    // Ensure 12 bots exist
    for (let i = 0; i < 12; i++) {
      const email = `bot${i + 1}@demo.local`;
      await db
        .insert(users)
        .values({
          email,
          displayName: BOT_NAMES[i] ?? `Bot ${i + 1}`,
          passwordHash,
          role: 'player',
          cardTheme: 'classic',
          isBot: true,
        })
        .onConflictDoNothing();
    }

    const [comp] = await db
      .insert(competitions)
      .values({
        name: 'Tournoi du Marché #1',
        cyclesCount: 4,
        status: 'draft',
      })
      .returning();

    const cycle = await startCycle(comp!.id, 1);

    // Log in as Clément
    if (createdHumans[0]) {
      await createUserSession(createdHumans[0].id, reply);
    }

    return {
      ok: true,
      competition: comp,
      cycle,
      loggedInAs: createdHumans[0]?.displayName ?? null,
    };
  });

  app.post('/api/demo/switch', async (request, reply) => {
    const parsed = switchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'userId invalide' });
    }
    const [target] = await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        cardTheme: users.cardTheme,
        avatarUrl: users.avatarUrl,
        isBot: users.isBot,
      })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);

    if (!target) {
      return reply.code(404).send({ error: 'Joueur introuvable' });
    }

    await createUserSession(target.id, reply);
    return { user: target };
  });

  app.post('/api/demo/next-day', async (_request, reply) => {
    const [activeCycle] = await db
      .select()
      .from(cycles)
      .where(eq(cycles.status, 'active'))
      .orderBy(desc(cycles.id))
      .limit(1);

    if (!activeCycle) {
      return reply.code(400).send({ error: 'Aucun cycle actif en cours' });
    }

    const result = await advanceCycleDay(activeCycle.id);
    return result;
  });
}
