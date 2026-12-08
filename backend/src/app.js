import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { ZodError } from 'zod';

import { createStore } from './store/index.js';
import { createEconomyService } from './services/economy.js';
import { createUserRoutes } from './routes/users.js';
import { createGameRoutes } from './routes/game.js';
import { createDnaRoutes } from './routes/dna.js';
import { createQuestRoutes } from './routes/quests.js';
import { createBattleRoutes } from './routes/battles.js';

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'https://web.telegram.org',
];

function buildCorsOrigin(env) {
  const fromEnv = (env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_DEV_ORIGINS, ...fromEnv]);

  return (origin, callback) => {
    // Без заголовка Origin: curl / сервер-сервер / telegram-бот
    if (!origin) return callback(null, true);
    if (allowed.has(origin)) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} не разрешён`));
  };
}

/**
 * Фабрика express-приложения. env-вставка позволяет тестировать
 * с memory-драйвером и кастомными лимитами.
 */
export function createApp(env = process.env) {
  const store = createStore(env);
  const economy = createEconomyService(store);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: buildCorsOrigin(env) }));
  app.use(express.json({ limit: env.BODY_LIMIT || '100kb' }));

  // Rate limit: по умолчанию 120 запросов/минуту на IP для /api
  const apiLimiter = rateLimit({
    windowMs: 60_000,
    limit: Number(env.RATE_LIMIT_PER_MIN || 120),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, slow down' },
  });
  app.use('/api', apiLimiter);

  // Health / ping (telegram-requirement: ровно "pong")
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', driver: store.driver, timestamp: new Date().toISOString() });
  });
  app.get('/ping', (req, res) => {
    res.type('text/plain').send('pong');
  });

  // API
  app.use('/api/users', createUserRoutes({ store, economy }));
  app.use('/api/game', createGameRoutes({ economy }));
  app.use('/api/dna', createDnaRoutes({ economy }));
  app.use('/api/quests', createQuestRoutes({ store, economy }));
  app.use('/api/battles', createBattleRoutes({ store, economy }));

  // 404
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Единый error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ZodError) {
      return res.status(400).json({
        error: 'Validation failed',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error('[error]', err);
    res.status(status).json({ error: status >= 500 ? 'Server error' : err.message });
  });

  return { app, store, economy };
}

export default createApp;
