# Underwater Evolution — Backend API

Express 4 (ESM) сервер игры. Экономика server-authoritative: очки, уровни,
прогресс квестов и победитель битвы вычисляются только на сервере.

## Запуск

```bash
npm install
cp .env.example .env   # заполните (для dev можно оставить пустым -> memory-драйвер)
npm run dev             # nodemon, порт 8080
npm start               # production
npm test                # node:test, 16 тестов
```

## Драйверы хранилища

- `STORAGE_DRIVER=memory` — in-memory (dev/тесты), сброс при рестарте.
- `STORAGE_DRIVER=supabase` — production. Примените `supabase/schema.sql`,
  укажите `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.
- пусто — авто: supabase если настроен, иначе memory.

## API

### Профиль
- `GET /api/users/:address` — профиль (создаётся при первом обращении)

### Игровые события (единственный путь начисления очков)
- `POST /api/game/event` `{address, event, count?}`
  - event: `food` (+10) | `predator_hit` (-25, не ниже 0) | `mutation` (+25) |
    `battle_win` (+100) | `battle_loss` (+25)
  - сервер пересчитывает total_score/balance/level и продвигает квесты

### ДНК
- `GET /api/dna/:address` — ДНК игрока (генерируется при первом запросе)
- `POST /api/dna/mutate` `{address}` — серверная мутация + событие `mutation`

### Квесты
- `GET /api/quests` — каталог
- `GET /api/quests/active/:address` — квесты игрока с прогрессом
- `POST /api/quests/accept` `{address, questId}` — принять квест

### Битвы (победитель серверный: сравнение силы ДНК)
- `POST /api/battles/enqueue` `{address}` — встать в очередь; если есть
  ожидающий оппонент, битва разрешается сразу (FIFO)
- `POST /api/battles/leave` `{address}` — выйти из очереди
- `GET /api/battles/queue` — текущая очередь
- `GET /api/battles/history/:address` — история битв игрока

### Служебные
- `GET /health` — `{status, driver}`
- `GET /ping` — ровно `pong` (требование Telegram WebApp)

## Удалённые эндпоинты (чит-векторы, намеренно)

- `PUT /api/users/:address` — клиент выставлял себе balance/level/total_score
- `POST /api/users/:address/points` — клиент начислял себе любые очки
- `POST /api/battles/start|complete` — клиент выбирал победителя
- `POST /api/quests/progress|complete` — клиент сам завершал квесты

## Окружение (.env)

| Переменная | Описание |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | production-хранилище |
| `STORAGE_DRIVER` | `memory` / `supabase` / пусто (авто) |
| `PORT` | по умолчанию 8080 |
| `CORS_ORIGINS` | разрешённые Origin через запятую |
| `RATE_LIMIT_PER_MIN` | запросов/минуту на IP для /api (по умолчанию 120) |
| `BODY_LIMIT` | лимит тела запроса (по умолчанию 100kb) |

## Тесты

`npm test` — node:test. Юнит-тесты игровой логики (уровни, очки, квесты,
битвы, ДНК, адреса) + HTTP-интеграционные против реального сервера
с memory-драйвером (валидация, экономика, матчинг, rate-limit заголовки).
