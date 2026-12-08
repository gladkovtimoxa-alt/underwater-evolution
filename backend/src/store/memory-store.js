/**
 * In-memory storage driver (dev/test).
 * Реализует тот же интерфейс, что supabase-store.js и file-store.js.
 *
 * Поддерживает персистентность через опции:
 *  - persist(snapshot)  — вызывается после каждой мутации
 *  - loadSnapshot()     — состояние, применяемое при создании (hydratation)
 * Так file-store переиспользует всю логику без дублирования.
 */

function nowISO() {
  return new Date().toISOString();
}

function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

const MAX_BATTLES = 1000;

export function createMemoryStore(options = {}) {
  const { persist = null, loadSnapshot = null } = options;

  /** @type {Map<string, object>} wallet_address -> user */
  const users = new Map();
  /** @type {Map<string, object>} wallet_address -> dna */
  const dna = new Map();
  /** @type {Map<string, object>} `${address}:${questId}` -> player quest */
  const playerQuests = new Map();
  /** @type {Map<string, object>} wallet_address -> queue entry */
  const queue = new Map();
  /** @type {object[]} battles */
  const battles = [];

  /** Каталог квестов (seed). quest_type совпадает с ключами QUEST_EVENT_MAP. */
  const quests = new Map([
    ['q_plankton', {
      id: 'q_plankton', title: 'Поиск планктона',
      description: 'Съешь 5 источников пищи в океане',
      difficulty: 1, reward_amount: 20, reward_currency: 'NUTRI',
      quest_type: 'food', target_count: 5, active: true,
    }],
    ['q_predators', {
      id: 'q_predators', title: 'Уклонение от хищников',
      description: 'Избегай 3 столкновений с хищными рыбами',
      difficulty: 2, reward_amount: 50, reward_currency: 'NUTRI',
      quest_type: 'predator', target_count: 3, active: true,
    }],
    ['q_mutation', {
      id: 'q_mutation', title: 'Эволюция генов',
      description: 'Соверши 3 мутации ДНК',
      difficulty: 3, reward_amount: 100, reward_currency: 'NUTRI',
      quest_type: 'mutation', target_count: 3, active: true,
    }],
    ['q_battle', {
      id: 'q_battle', title: 'Первая кровь арены',
      description: 'Победи в 1 PvP-битве',
      difficulty: 4, reward_amount: 150, reward_currency: 'NUTRI',
      quest_type: 'battle_win', target_count: 1, active: true,
    }],
  ]);

  // ---------- persistence hooks ----------

  /** Полное сериализуемое состояние всех таблиц. */
  function snapshot() {
    return {
      users: [...users.values()].map((r) => ({ ...r })),
      player_dna: [...dna.values()].map((r) => ({ ...r })),
      player_quests: [...playerQuests.values()].map((r) => ({ ...r })),
      battle_queue: [...queue.values()].map((r) => ({ ...r })),
      battles: battles.map((r) => ({ ...r })),
      quests: [...quests.values()].map((r) => ({ ...r })),
    };
  }

  /** Заменить состояние (используется при hydrate из файла/БД). */
  function applySnapshot(state = {}) {
    const rehydrate = (map, rows, key) => {
      map.clear();
      for (const row of rows ?? []) map.set(row[key], row);
    };
    rehydrate(users, state.users, 'wallet_address');
    rehydrate(dna, state.player_dna, 'wallet_address');
    // player_quests ключован составным ключом address:quest_id
    playerQuests.clear();
    for (const row of state.player_quests ?? []) {
      playerQuests.set(`${row.wallet_address}:${row.quest_id}`, row);
    }
    rehydrate(queue, state.battle_queue, 'wallet_address');
    battles.length = 0;
    for (const row of state.battles ?? []) battles.push(row);
    // Каталог квестов: заменяем только непустым снапшотом — иначе пустой
    // файл при первом запуске затрёт seed-квесты.
    if (state.quests?.length) {
      quests.clear();
      for (const row of state.quests) quests.set(row.id, row);
    }
  }

  function save() {
    if (persist) persist(snapshot());
  }

  if (loadSnapshot) applySnapshot(loadSnapshot());

  return {
    driver: 'memory',
    snapshot,
    applySnapshot,
    save,

    // ---------- users ----------
    async ensureUser(address) {
      let user = users.get(address);
      if (!user) {
        user = {
          wallet_address: address,
          balance: 0,
          level: 1,
          total_score: 0,
          created_at: nowISO(),
          updated_at: nowISO(),
        };
        users.set(address, user);
        save();
      }
      return { ...user };
    },

    async setUserScore(address, { balance, total_score, level }) {
      const user = users.get(address);
      if (!user) throw new Error(`User not found: ${address}`);
      if (balance !== undefined) user.balance = balance;
      if (total_score !== undefined) user.total_score = total_score;
      if (level !== undefined) user.level = level;
      user.updated_at = nowISO();
      save();
      return { ...user };
    },

    // ---------- player_dna ----------
    async getDna(address) {
      const row = dna.get(address);
      return row ? { ...row, genes: [...row.genes], stats: { ...row.stats } } : null;
    },

    async upsertDna(address, { genes, power, stats, mutation_count }) {
      const prev = dna.get(address);
      const row = {
        wallet_address: address,
        genes,
        power,
        stats,
        mutation_count: mutation_count ?? prev?.mutation_count ?? 0,
        updated_at: nowISO(),
      };
      dna.set(address, row);
      save();
      return { ...row };
    },

    // ---------- quests ----------
    async listQuests() {
      return [...quests.values()].filter((q) => q.active).map((q) => ({ ...q }));
    },

    async getQuest(questId) {
      const q = quests.get(questId);
      return q ? { ...q } : null;
    },

    async listPlayerQuests(address) {
      return [...playerQuests.values()]
        .filter((pq) => pq.wallet_address === address)
        .map((pq) => ({ ...pq }));
    },

    async upsertPlayerQuest(address, questId, patch) {
      const key = `${address}:${questId}`;
      const prev = playerQuests.get(key);
      const row = { ...(prev ?? {}), ...patch, wallet_address: address, quest_id: questId };
      playerQuests.set(key, row);
      save();
      return { ...row };
    },

    // ---------- battle_queue ----------
    async enqueue(address, power) {
      const entry = {
        id: uid('q'),
        wallet_address: address,
        power,
        status: 'waiting',
        created_at: nowISO(),
      };
      queue.set(address, entry);
      save();
      return { ...entry };
    },

    async dequeue(address) {
      if (queue.delete(address)) save();
    },

    async listWaitingQueue() {
      return [...queue.values()]
        .filter((e) => e.status === 'waiting')
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((e) => ({ ...e }));
    },

    // ---------- battles ----------
    async createBattle(record) {
      const row = { id: uid('battle'), ...record, created_at: nowISO() };
      battles.push(row);
      if (battles.length > MAX_BATTLES) battles.splice(0, battles.length - MAX_BATTLES);
      save();
      return { ...row };
    },

    async listBattlesByAddress(address, limit = 20) {
      return battles
        .filter((b) => b.player1_address === address || b.player2_address === address)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, limit)
        .map((b) => ({ ...b }));
    },
  };
}
