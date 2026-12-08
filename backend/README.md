# Underwater Evolution - Backend API

Backend сервер для игры «Подводный эволюционный лабиринт» на TON blockchain.

## 📦 Установка

```bash
cd backend
npm install
```

## 🔧 Настройка

Скопируйте `.env.example` в `.env` и заполните реальными данными Supabase:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=ваш-anon-key
PORT=8080
NODE_ENV=development
```

## 🚀 Запуск

### В режиме разработки:
```bash
npm run dev
```

### Для продакшена:
```bash
npm start
```

## 🌐 API Endpoints

### DNA
- `GET /api/dna/:address` — Получить ДНК игрока
- `POST /api/dna/save` — Сохранить ДНК игрока
- `POST /api/dna/mutate` — Мутация ДНК

### Квесты
- `GET /api/quests` — Список всех квестов
- `GET /api/quests/active/:address` — Активный квест игрока
- `POST /api/quests/accept` — Принять квест
- `POST /api/quests/progress` — Обновить прогресс квеста
- `POST /api/quests/complete` — Завершить квест

### PvP Битвы
- `POST /api/battles/enqueue` — Встать в очередь на бой
- `POST /api/battles/leave` — Покинуть очередь
- `GET /api/battles/queue` — Текущая очередь
- `POST /api/battles/start` — Начать битву между двумя игроками
- `POST /api/battles/complete` — Завершить битву

### Пользователи
- `GET /api/users/:address` — Получить данные пользователя
- `PUT /api/users/:address` — Обновить данные пользователя
- `POST /api/users/:address/points` — Начислить баллы

## 🗄️ База данных (Supabase)

### Таблицы:

#### users
| Поле | Тип | Описание |
|------|-----|----------|
| wallet_address | TEXT | Адрес кошелька TON |
| balance | INTEGER | Виртуальный баланс |
| level | INTEGER | Уровень игрока |
| total_score | INTEGER | Общий счёт |
| created_at | TIMESTAMPTZ | Дата создания |

#### player_dna
| Поле | Тип | Описание |
|------|-----|----------|
| id | UUID | ID записи |
| wallet_address | TEXT | Адрес кошелька |
| genes | JSONB | Гены игрока |
| power | INTEGER | Сила клетки |
| stats | JSONB | Статистика генов |
| mutation_count | INTEGER | Количество мутаций |

#### quests
| Поле | Тип | Описание |
|------|-----|----------|
| id | UUID | ID квеста |
| title | TEXT | Название |
| description | TEXT | Описание |
| difficulty | INTEGER | Сложность (1-5) |
| reward_amount | INTEGER | Награда |
| reward_currency | TEXT | Валюта награды |

#### player_quests
| Поле | Тип | Описание |
|------|-----|----------|
| id | UUID | ID записи |
| wallet_address | TEXT | Адрес кошелька |
| quest_id | UUID | ID квеста |
| status | TEXT | Статус (waiting/active/completed) |
| progress | INTEGER | Прогресс (0-100) |
| started_at | TIMESTAMPTZ | Начало |
| completed_at | TIMESTAMPTZ | Завершение |

#### battle_queue
| Поле | Тип | Описание |
|------|-----|----------|
| id | UUID | ID записи |
| wallet_address | TEXT | Адрес кошелька |
| dna | JSONB | Гены игрока |
| power | INTEGER | Сила клетки |
| status | TEXT | Статус (waiting/active) |
| created_at | TIMESTAMPTZ | Добавлен в очередь |

#### battles
| Поле | Тип | Описание |
|------|-----|----------|
| battle_id | TEXT | ID битвы |
| player1_address | TEXT | Адрес игрока 1 |
| player2_address | TEXT | Адрес игрока 2 |
| player1_dna | JSONB | Гены игрока 1 |
| player2_dna | JSONB | Гены игрока 2 |
| status | TEXT | Статус (waiting/active/completed) |
| winner | TEXT | Победитель |
| loser | TEXT | Проигравший |
| started_at | TIMESTAMPTZ | Начало |
| completed_at | TIMESTAMPTZ | Завершение |

## 🚀 Деплой на Vercel

1. Установите Vercel CLI:
```bash
npm i -g vercel
```

2. Сделайте деплой:
```bash
vercel --prod
```

3. Настройте переменные окружения в Vercel dashboard:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

## 📝 Примечания

- Для работы с TON blockchain используйте `@tonconnect/sdk` на фронтенде
- Сервер не хранит приватные ключи — только публичные адреса кошельков
- Все транзакции с токенами происходят напрямую через TonConnect

## 📄 Лицензия

MIT
