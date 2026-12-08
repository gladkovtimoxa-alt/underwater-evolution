# Underwater Evolution — Чек-лист готовности к релизу

Аудит: 2026-12-04. Статус от 2026-12-08: **код готов к релизу (Scope A)**.
Осталось только действия владельца: Supabase-проект, домен, деплой, GitHub.

## 1. Критические блокеры — статус

| # | Проблема | Статус |
|---|----------|---------|
| 1 | Supabase — заглушки в backend/.env | ✅ Код готов: fail-safe (placeholder -> memory-драйвер + warning), `supabase/schema.sql` (таблицы+RLS+seed), `.env.example`. ⏳ Действие владельца: создать проект, применить схему, вписать keys |
| 2 | @supabase/supabase-js не в зависимостях | ✅ Добавлен прямой зависимостью backend |
| 3 | Импортивался несуществующий frontend dna.js | ✅ Создан backend/src/utils/dna.js (JS-порт), импорт починен; frontend dna.ts удалён как мёртвый код |
| 4 | API захардкожен на localhost:8080 | ✅ frontend/src/utils/api.js + VITE_API_BASE_URL; все fetch только через него |
| 5 | Экономика управлялась клиентом (чит-векторы) | ✅ Экономика server-authoritative (services/economy.js): клиентские PUT/points/complete удалены; победитель битвы — серверный (сила ДНК); квест-награды начисляет сервер. ⏳ Подпись кошельком (tonProof) — roadmap |
| 6 | TonConnect-манифест на несуществующий репозиторий | ✅ Локальный public/tonconnect-manifest.json; CDN @latest удалён (npm-пакет, версия закреплена). ⏳ Действие владельца: реальные url/icon + публичный репозиторий |
| 7 | Нет он-чейн наград, а README обещал | ✅ Scope A: обещание «крипто-наград» убрано из README; в игре внутренние очки. Он-чейн выплаты = Scope B (roadmap) |
| 8 | Нет системы контроля версий | ✅ git init, baseline-коммит + коммиты релиза |

## 2. Крупные проблемы — статус

- ✅ **Арена работает**: enqueue/leave/queue/history подключены в ArenaPage;
  матчинг FIFO серверный; битва разрешается сразу при встрече пары
- ✅ **Квесты дают награды**: при прогрессе 100% сервер начисляет reward_amount
  в total_score/balance + level (economy.advanceQuests)
- ✅ **Базовая безопасность**: helmet, CORS-allowlist (CORS_ORIGINS),
  express-rate-limit (RATE_LIMIT_PER_MIN), лимит тела (BODY_LIMIT),
  zod-валидация всех входов, проверка формата TON-адресов
- ✅ **TonConnect закреплён**: npm @tonconnect/ui ^3.0.0 + lockfile; CDN удалён
- ✅ **Логика уровней согласована**: единая формула game/levels.js
  (level = floor(score/500)+1), рассогласование комментария и кода устранено
- ✅ **Мусор удалён**: корневые src/, index.html, package.json, vite.config.js,
  dist/, дубли tonConnect.jsx/.tsx, CellKit, App.css, ps1-скрипты, test-server.js
- ✅ **Тесты**: backend 16 тестов (node:test): юнит игровой логики +
  HTTP-интеграция (валидация 400, экономика, матчинг битв, rate-limit)
- ✅ **Битвы**: победитель серверный; клиент не выбирает winner

## 3. Сильная сторона (сохранено)

- Фронтенд: React 19 + Vite, 4 экрана, canvas-игра теперь с реальным циклом
  (еда респавнится, хищники преследуют, жизни/GameOver, стабильный world gen)
- Бэкенд: фабрика приложения (тестируемость), store-абстракция (memory/supabase)
- DNA: generate/mutate/validate/crossover/power — зеркало frontend/backend
- production build проходит; oxlint чисто; tsc typecheck чисто

## 4. Осталось (только действия владельца)

1. **Supabase**: создать проект -> SQL Editor -> `backend/supabase/schema.sql`
   -> Settings/API -> service_role key -> `backend/.env`
2. **GitHub**: `gh repo create` (публичный) -> push (нужен для манифеста/доверия)
3. **Деплой бэкенда**: Render/Railway/VPS, `npm start`, PORT из окружения,
   CORS_ORIGINS=https://фронтенд-домен
4. **Деплой фронтенда**: Vercel/Netlify, `VITE_API_BASE_URL=https://api-домен`,
   build, деплой dist/
5. **Манифест**: url/icon -> реальные HTTPS-адреса; проверить кошельком
   TON Keeper + Telegram WebApp
6. **Смоук-тест прода**: кошелёк -> ДНК -> мутация -> квест -> арена ->
   сохранение после рестарта (supabase-драйвер)

## 5. Roadmap после релиза

- tonProof/signData: криптографическая привязка адреса к действия игрока
- Realtime-матчинг (WebSocket/SSE) + advisory lock для supabase-очереди
- Scope B: смарт-контракт TON-наград (2-4 недели: контракт, аудит, testnet)
- Античит: серверная верификация частоты событий на адрес (сейчас только per-IP rate limit)
