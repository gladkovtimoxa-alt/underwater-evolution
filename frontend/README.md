# Underwater Evolution — Frontend

React 19 + Vite. Тонкий клиент: всё игровое состояние (очки, уровень,
квесты, битвы) приходит с бэкенда; фронтенд только отправляет события
и отображает ответы сервера.

## Запуск

```bash
npm install
cp .env.example .env    # VITE_API_BASE_URL
npm run dev              # Vite на :5173
npm run build            # production-сборка в dist/
npm run lint             # oxlint
npm run typecheck        # tsc --noEmit
```

## Архитектура

- `src/utils/api.js` — единственный API-клиент; база URL из
  `VITE_API_BASE_URL`. Никаких захардкоженных адресов в компонентах.
- `src/modules/tonConnect.js` — TonConnect UI v3 из npm-пакета
  (версия закреплена в package.json; CDN-загрузка @latest удалена).
  Манифест: `public/tonconnect-manifest.json` — перед деплоем укажите
  реальные `url`/`icon`.
- `src/App.jsx` — экраны + игровой цикл canvas (еда/хищники/жизни).
  События батчатся и отправляются на `/api/game/event` раз в 1.5s.
- `src/pages/` — QuestsPage, ArenaPage, InventoryPage (только отображение
  серверного состояния + действия через api.js).
- `src/utils/gameMovement.js` — движение стрелками; position — стабильный
  мутабельный объект (иначе canvas-effect перезапускался бы на каждый рендер).

## Production

1. `VITE_API_BASE_URL` — публичный HTTPS-адрес бэкенда.
2. `npm run build`, деплой `dist/` (Vercel/Netlify/Cloudflare Pages).
3. Обновить `public/tonconnect-manifest.json` (url/icon на реальный домен).
