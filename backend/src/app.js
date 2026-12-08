import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { ZodError } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createStore } from './store/index.js';
import { createEconomyService } from './services/economy.js';
import { createUserRoutes } from './routes/users.js';
import { createGameRoutes } from './routes/game.js';
import { createDnaRoutes } from './routes/dna.js';
import { createQuestRoutes } from './routes/quests.js';
import { createBattleRoutes } from './routes/battles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Собранный фронтенд (frontend/dist) раздаётся тем же процессом в production.
const DEFAULT_STATIC_DIR = path.resolve(__dirname, '../../frontend/dist');

/**
 * CORS: разрешён own-origin сервера (same-origin production: браузер шлёт
 * Origin даже на same-origin POST) + явный allowlist (dev-порты, telegram).
 * Пакет cors не даёт доступа к req в callback — своё middleware точнее и без 500.
 */
function corsMiddleware(allowlist) {
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (!origin) return next(); // нет Origin — same-origin/curl/сервер-сервер
    let originHost = null;
    try { originHost = new URL(origin).host; } catch { /* кривой Origin */ }
    const selfOrigin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.get('host')}`;
    const allowed = origin === selfOrigin || (originHost && allowlist.has(originHost));
    if (!allowed) {
      return res.status(403).json({ error: `CORS: origin ${origin} не разрешён` });
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  };
}

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'https://web.telegram.org',
];

function buildCorsAllowlist(env) {
  const fromEnv = (env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  // Хранится только host:port — сравнение с Origin/Host надёжнее строк
  const allowed = new Set(DEFAULT_DEV_ORIGINS.map((o) => {
    try { return new URL(o).host; } catch { return null; }
  }).filter(Boolean));
  for (const o of fromEnv) {
    try { allowed.add(new URL(o).host); } catch { allowed.add(o); }
  }
  return allowed;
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
  app.use(corsMiddleware(buildCorsAllowlist(env)));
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

  // Текущий публичный URL туннеля (если поднят) — игра показывает баннер-ссылку,
  // когда открыта на localhost, чтобы кошельки могли достучаться до манифеста.
  app.get('/api/public-url', (req, res) => {
    try {
      const file = path.resolve(__dirname, '../data/public-url.txt');
      const url = fs.readFileSync(file, 'utf8').trim();
      res.json({ url: url || null });
    } catch {
      res.json({ url: null });
    }
  });

  // TON-манифест: генерируется динамически, url всегда = фактический origin
  // (работает и на localhost, и на боевом домене, без правки файла).
  // Icon — PNG: кошельки (Telegram Wallet и др.) надёжнее принимают PNG, чем SVG.
  app.get('/tonconnect-manifest.json', (req, res) => {
    const origin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.get('host')}`;
    res.type('application/json').json({
      url: origin,
      iconUrl: `${origin}/icon.png`,
      icon: `${origin}/icon.png`,
      name: 'Underwater Evolution',
      description: 'Подводный эволюционный лабиринт: развивай клетку, выполняй квесты, сражайся на PvP-арене.',
      termsOfUseUrl: `${origin}/terms-of-use.md`,
      privacyPolicyUrl: `${origin}/privacy-policy.md`,
    });
  });

  // API
  app.use('/api/users', createUserRoutes({ store, economy }));
  app.use('/api/game', createGameRoutes({ economy }));
  app.use('/api/dna', createDnaRoutes({ economy }));
  app.use('/api/quests', createQuestRoutes({ store, economy }));
  app.use('/api/battles', createBattleRoutes({ store, economy }));

  // Статика фронтенда (single-process production): frontend/dist.
  // В test-режиме каталога нет — middleware пропускается.
  const staticDir = env.STATIC_DIR || DEFAULT_STATIC_DIR;
  if (fs.existsSync(path.join(staticDir, 'index.html'))) {
    // index.html — всегда свежий (иначе браузер кэширует старый бандл и
    // пользователь продолжает сломанный старый код); assets с хэшами — кэш год.
    app.use((req, res, next) => {
      if (req.path === '/' || req.path === '/index.html') {
        res.setHeader('Cache-Control', 'no-store, must-revalidate');
      }
      next();
    });
    app.use(express.static(staticDir, { maxAge: env.NODE_ENV === 'production' ? '1d' : 0 }));
    // SPA fallback: любой GET без API-префикса отдаёт index.html
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path === '/health' || req.path === '/ping') return next();
      res.setHeader('Cache-Control', 'no-store, must-revalidate');
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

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
