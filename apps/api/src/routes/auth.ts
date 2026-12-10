import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { CARD_THEMES } from '@mm-poker/game-engine';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import {
  clearUserSession,
  createUserSession,
  getCurrentUser,
  hashPassword,
  requireUser,
  verifyPassword,
} from '../auth.js';

const registerSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(2).max(40),
  password: z.string().min(6).max(100),
  cardTheme: z.enum(CARD_THEMES).optional().default('classic'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const themeSchema = z.object({
  cardTheme: z.enum(CARD_THEMES),
});

const avatarSchema = z.object({
  avatarUrl: z
    .string()
    .max(350_000, 'Image trop volumineuse')
    .refine(
      (val) => /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
      'Format image invalide (PNG, JPEG ou WebP uniquement)',
    )
    .nullable(),
});

export const authRoutes = async (app: FastifyInstance) => {
  app.get('/api/auth/me', async (request) => {
    const user = await getCurrentUser(request);
    return {
      user,
      demoMode: process.env.DEMO_MODE === 'true',
    };
  });

  app.post('/api/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Données invalides', details: parsed.error.flatten() });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return reply.code(409).send({ error: 'Cet email est déjà inscrit' });
    }

    // First registered user becomes admin automatically
    const existingCount = await db.select({ id: users.id }).from(users).limit(1);
    const role = existingCount.length === 0 ? 'admin' : 'player';

    const [created] = await db
      .insert(users)
      .values({
        email,
        displayName: parsed.data.displayName.trim(),
        passwordHash: hashPassword(parsed.data.password),
        role,
        cardTheme: parsed.data.cardTheme,
        isBot: false,
      })
      .returning({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        cardTheme: users.cardTheme,
        avatarUrl: users.avatarUrl,
        isBot: users.isBot,
      });

    await createUserSession(created!.id, reply);
    return { user: created };
  });

  app.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Identifiants invalides' });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return reply.code(401).send({ error: 'Email ou mot de passe incorrect' });
    }

    await createUserSession(user.id, reply);
    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        cardTheme: user.cardTheme,
        avatarUrl: user.avatarUrl,
        isBot: user.isBot,
      },
    };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    await clearUserSession(request, reply);
    return { ok: true };
  });

  app.patch('/api/profile/theme', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;

    const parsed = themeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Thème invalide' });
    }

    const [updated] = await db
      .update(users)
      .set({ cardTheme: parsed.data.cardTheme })
      .where(eq(users.id, user.id))
      .returning({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        cardTheme: users.cardTheme,
        avatarUrl: users.avatarUrl,
        isBot: users.isBot,
      });

    return { user: updated };
  });

  app.patch('/api/profile/avatar', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;

    const parsed = avatarSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: parsed.error.issues[0]?.message ?? 'Image invalide' });
    }

    const [updated] = await db
      .update(users)
      .set({ avatarUrl: parsed.data.avatarUrl })
      .where(eq(users.id, user.id))
      .returning({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        cardTheme: users.cardTheme,
        avatarUrl: users.avatarUrl,
        isBot: users.isBot,
      });

    return { user: updated };
  });
}
