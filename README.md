# Underwater Evolution — подводный эволюционный лабиринт

Телеграм/Web-игра на TON: развивай клетку (ДНК), выполняй квесты, сражайся на
PvP-арене. Кошелёк TON — это identity игрока; очки и уровень считает **сервер**
(server-authoritative), клиент не может выставить себе баланс или победителя.

## Как запустить (для игрока)

**Windows:** двойной клик по `start-game.bat` → откроется браузер с игрой на
http://localhost:8080. Данные сохраняются в `backend/data/` и **переживают
рестарт**.

Или из терминала (любая ОС с Node.js ≥ 20):

```bash
npm start        # один раз ставит зависимости, собирает фронт, поднимает игру
```

Остановка — Ctrl+C в окне терминала.

### Публичный адрес (для кошельков и Telegram)

```bash
npm run tunnel   # или двойной клик по tunnel-game.bat
```

Печатает случайный URL вида `https://<...>.trycloudflare.com` — игра доступна
из интернета по HTTPS: кошельки могут получить TON-манифест
(`/tonconnect-manifest.json`, генерируется динамически под факт. origin),
играть можно с любого устройства. **Важно:** URL quick-туннеля меняется при
каждом перезапуске; для постоянного адреса нужен свой домен (см. ROADMAP).

## Как разработать

```bash
npm run setup    # установка зависимостей backend + frontend
npm run dev      # backend :8080 + frontend (vite HMR) :5173
npm test         # 18 тестов бэкенда (юнит + HTTP-интеграция)
npm run lint     # oxlint фронтенда
```

## Структура

```
Game/
├── package.json          # корневые скрипты (start/dev/test) — точка входа
├── scripts/              # start.js (prod, один порт), dev.js (HMR)
├── start-game.bat        # запуск двойным кликом (Windows)
├── backend/              # Node.js (Express 4, ESM) API
│   ├── src/
│   │   ├── app.js          # фабрика express-приложения (тестируется)
│   │   ├── index.js        # точка входа (dotenv + listen + flush при стопе)
│   │   ├── game/           # чистая игровая логика: уровни, очки, квесты, битвы
│   │   ├── middleware/     # zod-валидация запросов
│   │   ├── routes/         # users, game, dna, quests, battles
│   │   ├── services/       # economy.js — server-authoritative экономика
│   │   ├── store/          # драйверы: memory (тесты) + file (prod-дефолт) + supabase
│   │   └── utils/          # dna.js, валидация TON-адресов
│   ├── data/               # JSON-хранилище файлового драйвера (в git не входит)
│   ├── supabase/schema.sql # полная схема БД + RLS + seed квестов
│   └── test/               # node:test — 18 тестов
└── frontend/           # React 19 + Vite
    ├── src/
    │   ├── App.jsx         # экраны, игровой цикл canvas, TonConnect v3
    │   ├── pages/          # QuestsPage, ArenaPage, InventoryPage
    │   ├── utils/api.js    # API-клиент (база из VITE_API_BASE_URL)
    │   └── modules/        # tonConnect.js (npm @tonconnect/ui, версия закреплена)
    └── public/             # terms-of-use.md, privacy-policy.md, favicon
```

## Хранилище (STORAGE_DRIVER)

| Драйвер | Когда | Данные |
|---|---|---|
| `file` (дефолт) | локальный прод без Supabase | `backend/data/*.json`, переживает рестарт |
| `memory` | тесты | в памяти процесса, сброс при рестарте |
| `supabase` | боевой прод | облачная БД (схема в `backend/supabase/schema.sql`) |

Пусто = авто: Supabase, если задан `SUPABASE_URL`+`SUPABASE_SERVICE_ROLE_KEY`,
иначе file.

## Production: Supabase (масштабирование)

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

## Production: раздельный хостинг фронтенда

Если фронт живёт отдельно от API (Vercel/Netlify):
`frontend/.env.production` → `VITE_API_BASE_URL=https://api.ваш-домен`, затем
`npm run build` и деплой `dist/`. Тон-манифест раздаётся бэкендом динамически
(`GET /tonconnect-manifest.json`, url = фактический origin) — править файл не нужно.

## Безопасность (что закрыто в релизе)

- Экономика server-authoritative: очки/уровень/победитель битвы считает только
  сервер (`services/economy.js`). Клиентские эндпоинты установки баланса
  удалены (были чит-вектором).
- Zod-валидация всех входов; TON-адреса проверяются по формату.
- helmet, CORS-allowlist (own-origin + `CORS_ORIGINS`), rate-limit
  (`RATE_LIMIT_PER_MIN`), лимит тела запроса (`BODY_LIMIT`).
- RLS в Supabase: anon-ключу закрыто всё, бэкенд ходит под service_role.

## Дорожная карта (после релиза)

- Подпись кошельком (tonProof/signData) для криптографической привязки адреса.
- Realtime-матчинг битв (сейчас — опрос очереди, для supabase нужен advisory lock).
- TON-награды (scope B): смарт-контракт выплат. Сейчас в игре только внутренние
  очки — обещание «крипто-наград» убрано намеренно.

## Лицензия

MIT (см. [LICENSE](LICENSE)).
