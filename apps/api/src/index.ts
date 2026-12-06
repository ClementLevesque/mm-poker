import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import {
  BASE_DECK_SIZE,
  CATEGORIES,
  CATEGORY_LABELS,
  computeKFactor,
} from '@mm-poker/game-engine';
import { authRoutes } from './routes/auth.js';
import { gameRoutes } from './routes/game.js';
import { demoRoutes } from './routes/demo.js';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173',
  credentials: true,
});

await app.register(cookie, {
  secret: process.env.SESSION_SECRET ?? 'dev-secret-change-me',
});

app.get('/api/health', async () => {
  return {
    status: 'ok',
    demoMode: process.env.DEMO_MODE === 'true',
    rules: {
      categories: CATEGORIES.map((c) => ({ id: c, label: CATEGORY_LABELS[c] })),
      baseDeckSize: BASE_DECK_SIZE,
      sampleKFor15Players: computeKFactor(15),
    },
  };
});

await app.register(authRoutes);
await app.register(gameRoutes);
await app.register(demoRoutes);

const port = Number(process.env.API_PORT ?? 3001);

try {
  await app.listen({ port, host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
