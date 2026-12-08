-- Underwater Evolution — схема Supabase (Postgres)
-- Применить: Supabase Dashboard -> SQL Editor -> вставить целиком -> Run
-- или локально: psql "$SUPABASE_DB_URL" -f schema.sql

create extension if not exists "pgcrypto";

-- ============ users ============
create table if not exists public.users (
  wallet_address text primary key,
  balance bigint not null default 0,
  level integer not null default 1,
  total_score bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============ player_dna ============
create table if not exists public.player_dna (
  wallet_address text primary key references public.users(wallet_address) on delete cascade,
  genes jsonb not null,
  power integer not null default 0,
  stats jsonb not null default '{}'::jsonb,
  mutation_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- ============ quests (каталог) ============
create table if not exists public.quests (
  id text primary key,
  title text not null,
  description text not null,
  difficulty integer not null default 1,
  reward_amount integer not null default 0,
  reward_currency text not null default 'NUTRI',
  quest_type text not null,
  target_count integer not null default 1,
  active boolean not null default true
);

-- ============ player_quests ============
create table if not exists public.player_quests (
  id bigint generated always as identity primary key,
  wallet_address text not null references public.users(wallet_address) on delete cascade,
  quest_id text not null references public.quests(id) on delete cascade,
  status text not null default 'active',
  events_count integer not null default 0,
  progress integer not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  unique (wallet_address, quest_id)
);

-- ============ battle_queue ============
create table if not exists public.battle_queue (
  wallet_address text primary key references public.users(wallet_address) on delete cascade,
  power integer not null default 0,
  status text not null default 'waiting',
  created_at timestamptz not null default now()
);

-- ============ battles ============
create table if not exists public.battles (
  id bigint generated always as identity primary key,
  player1_address text not null,
  player2_address text not null,
  player1_power integer not null default 0,
  player2_power integer not null default 0,
  winner text not null,
  loser text not null,
  status text not null default 'completed',
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_battles_player1 on public.battles(player1_address);
create index if not exists idx_battles_player2 on public.battles(player2_address);
create index if not exists idx_player_quests_addr on public.player_quests(wallet_address);
create index if not exists idx_battle_queue_status on public.battle_queue(status);

-- ============ RLS ============
-- Backend ходит под service_role (обходит RLS). Anon-ключу закрываем всё,
-- чтобы клиент не писал в базу напрямую (весь ввод — через API).
alter table public.users enable row level security;
alter table public.player_dna enable row level security;
alter table public.quests enable row level security;
alter table public.player_quests enable row level security;
alter table public.battle_queue enable row level security;
alter table public.battles enable row level security;

-- Каталог квестов читается публично (только чтение), остальное — только service_role.
drop policy if exists "quests read public" on public.quests;
create policy "quests read public" on public.quests
  for select using (active = true);

-- Явных policy для anon нет -> anon не может читать/писать эти таблицы.
-- service_role обходит RLS автоматически.

-- ============ seed квестов ============
insert into public.quests (id, title, description, difficulty, reward_amount, reward_currency, quest_type, target_count, active) values
  ('q_plankton',  'Поиск планктона',        'Съешь 5 источников пищи в океане',      1, 20,  'NUTRI', 'food',       5, true),
  ('q_predators', 'Уклонение от хищников', 'Избегай 3 столкновений с хищниками',     2, 50,  'NUTRI', 'predator',   3, true),
  ('q_mutation',  'Эволюция генов',         'Соверши 3 мутации ДНК',                3, 100, 'NUTRI', 'mutation',   3, true),
  ('q_battle',    'Первая кровь арены',     'Победи в 1 PvP-битве',                 4, 150, 'NUTRI', 'battle_win', 1, true)
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  difficulty = excluded.difficulty,
  reward_amount = excluded.reward_amount,
  reward_currency = excluded.reward_currency,
  quest_type = excluded.quest_type,
  target_count = excluded.target_count,
  active = excluded.active;
