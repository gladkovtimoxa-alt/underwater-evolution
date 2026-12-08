# Underwater Evolution — подводный эволюционный лабиринт

Телеграм/Web-игра на TON: развивай клетку (ДНК), выполняй квесты, сражайся на
PvP-арене. Кошелёк TON — это identity игрока; очки и уровень считает **сервер**
(server-authoritative), клиент не может выставить себе баланс или победителя.

## Структура

```
Game/
├── backend/            # Node.js (Express 4, ESM) API
│   ├── src/
│   │   ├── app.js          # фабрика express-приложения (тестируется)
│   │   ├── index.js        # точка входа (dotenv + listen)
│   │   ├── game/           # чистая игровая логика: уровни, очки, квесты, битвы
│   │   ├── middleware/     # zod-валидация запросов
│   │   ├── routes/         # users, game, dna, quests, battles
│   │   ├── services/       # economy.js — server-authoritative экономика
│   │   ├── store/          # драйверы хранилища: memory (dev/test) + supabase (prod)
│   │   └── utils/          # dna.js (порт frontend dna.ts), адреса TON
│   ├── supabase/schema.sql # полная схема БД + RLS + seed квестов
│   └── test/               # node:test — 16 тестов (юнит + HTTP-интеграционные)
└── frontend/           # React 19 + Vite
    ├── src/
    │   ├── App.jsx         # экраны, игровой цикл canvas, TonConnect v3
    │   ├── pages/          # QuestsPage, ArenaPage, InventoryPage
    │   ├── utils/api.js    # API-клиент (база из VITE_API_BASE_URL)
    │   └── modules/        # tonConnect.js (npm @tonconnect/ui, версия закреплена)
    └── public/             # tonconnect-manifest.json, favicon
```

## Быстрый старт (dev, без Supabase)

```bash
cd backend  && npm install && npm run dev     # API на :8080, memory-драйвер
cd frontend && npm install && npm run dev     # Vite на :5173
```

Memory-драйвер хранит данные в памяти процесса (сброс при рестарте) — удобно для
разработки и тестов. Для прода подключите Supabase (ниже).

## Тесты

```bash
cd backend && npm test    # 16 тестов: игровая логика + HTTP-интеграция
```

## Production: Supabase

1. Создайте проект на [supabase.com](https://supabase.com).
2. SQL Editor → выполните `backend/supabase/schema.sql` (таблицы, RLS, seed квестов).
3. Settings → API: скопируйте **service_role** ключ (секрет, только сервер!).
4. `backend/.env`:
   ```
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=***
   NODE_ENV=production
   CORS_ORIGINS=https://ваш-домен
   ```
5. Деплой бэкенда (Render/Railway/VPS): `npm start`, PORT из окружения.
   Health-check: `GET /health`.

## Production: фронтенд

1. `frontend/.env` (или переменные окружения хостинга):
   ```
   VITE_API_BASE_URL=https://api.ваш-домен
   ```
2. `npm run build` → деплой `dist/` на Vercel/Netlify/Cloudflare Pages (HTTPS).
3. Обновите `frontend/public/tonconnect-manifest.json`: `url` и `icon` — реальные
   HTTPS-адреса. Манифест раздаётся тем же доменом (`/tonconnect-manifest.json`).
4. Тон-кошелёк в проде: TON Connect UI v3 (npm-пакет, версия закреплена в
   package.json; CDN-загрузка удалена).

## Безопасность (что закрыто в релизе)

- Экономика server-authoritative: очки/уровень/победитель битвы считает только
  сервер (`services/economy.js`). Клиентские эндпоинты установки баланса
  удалены (были чит-вектором).
- Zod-валидация всех входов; TON-адреса проверяются по формату.
- helmet, CORS-allowlist (`CORS_ORIGINS`), rate-limit (`RATE_LIMIT_PER_MIN`),
  лимит тела запроса (`BODY_LIMIT`).
- RLS в Supabase: anon-ключу закрыто всё, бэкенд ходит под service_role.

## Дорожная карта (после релиза)

- Подпись кошельком (tonProof/signData) для криптографической привязки адреса.
- Realtime-матчинг битв (сейчас — опрос очереди, для supabase нужен advisory lock).
- TON-награды (scope B): смарт-контракт выплат. Сейчас в игре только внутренние
  очки — обещание «крипто-наград» из README убрано намеренно.

## Лицензия

MIT (см. LICENSE при наличии).
