# Underwater Evolution - TON Game

Погрузись в мир океана и развивай свою эволюцию на блокчейне TON.

## Структура проекта

```
Game/
├── frontend/          # React + Vite приложение
│   ├── public/
│   │   ├── index.html
│   │   └── tonconnect-manifest.yml
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   ├── vite.config.js
│   └── .gitignore
└── backend/           # Express сервер
    ├── src/
    │   └── index.js
    ├── package.json
    └── .gitignore
```

## Запуск проекта

### Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Frontend будет доступен по адресу: http://localhost:5173

### Backend (Express.js)

```bash
cd backend
npm install
cp .env.example .env  # Создайте файл переменных окружения
npm run dev
```

Backend будет доступен по адресу: http://localhost:3000

## Функционал

- 🌊 **Морская Эволюция** - Путь от простейшего организма до величественного морского существа
- 💎 **TON Награды** - Зарабатывайте крипто-награды за достижения в игре
- ⚔️ **События и Битвы** - Участвуйте в ежедневных событиях и битвах с другими игроками

## Технологии

### Frontend
- React 18.3
- Vite 5.2
- @tonconnect/ui-react для интеграции с TON кошельками

### Backend
- Express.js - веб-сервер
- CORS для междоменных запросов
- Dotenv для управления переменными окружения

## Интеграция TON Connect

Проект использует TON Connect UI React для подключения кошельков:
- Подключение/отключение кошелька
- Отображение информации о подключенном кошельке
- Интеграция с манифестом TON Connect

## Лицензия

© 2025 Underwater Evolution. Все права защищены.
