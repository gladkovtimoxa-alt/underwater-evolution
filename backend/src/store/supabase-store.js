/**
 * Supabase storage driver (production).
 * Реализует тот же интерфейс, что memory-store.js.
 *
 * Таблицы создаются через backend/supabase/schema.sql.
 * Рекомендуется service_role ключ (обходит RLS, хранится только на сервере).
 */
import { createClient } from '@supabase/supabase-js';

const PLACEHOLDER_RE = /your-project|your-anon-key|your-service-role/i;

export function isSupabaseConfigured(env = process.env) {
  const url = env.SUPABASE_URL || '';
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY || '';
  return Boolean(url) && !PLACEHOLDER_RE.test(url) && Boolean(key) && !PLACEHOLDER_RE.test(key);
}

export function createSupabaseStore(env = process.env) {
  if (!isSupabaseConfigured(env)) {
    throw new Error(
      'Supabase не настроен: заполни SUPABASE_URL и ключ в backend/.env (см. .env.example и supabase/schema.sql)'
    );
  }

  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY;
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  function fail(context, error) {
    console.error(`[supabase] ${context}:`, error?.message || error);
    const err = new Error('Database error');
    err.status = 500;
    throw err;
  }

  return {
    driver: 'supabase',

    // ---------- users ----------
    async ensureUser(address) {
      const { data, error } = await client
        .from('users')
        .select('*')
        .eq('wallet_address', address)
        .maybeSingle();
      if (error) fail('ensureUser select', error);
      if (data) return data;

      const { data: created, error: insError } = await client
        .from('users')
        .insert({ wallet_address: address, balance: 0, level: 1, total_score: 0 })
        .select()
        .maybeSingle();
      if (insError) {
        // Гонка двух параллельных запросов: unique-конфликт -> перечитаем
        if (insError.code === '23505') {
          const { data: retry, error: retryError } = await client
            .from('users')
            .select('*')
            .eq('wallet_address', address)
            .maybeSingle();
          if (retryError) fail('ensureUser retry', retryError);
          if (retry) return retry;
        }
        fail('ensureUser insert', insError);
      }
      return created;
    },

    async setUserScore(address, { balance, total_score, level }) {
      const patch = { updated_at: new Date().toISOString() };
      if (balance !== undefined) patch.balance = balance;
      if (total_score !== undefined) patch.total_score = total_score;
      if (level !== undefined) patch.level = level;

      const { data, error } = await client
        .from('users')
        .update(patch)
        .eq('wallet_address', address)
        .select()
        .maybeSingle();
      if (error) fail('setUserScore', error);
      if (!data) {
        const err = new Error('User not found');
        err.status = 404;
        throw err;
      }
      return data;
    },

    // ---------- player_dna ----------
    async getDna(address) {
      const { data, error } = await client
        .from('player_dna')
        .select('*')
        .eq('wallet_address', address)
        .maybeSingle();
      if (error) fail('getDna', error);
      return data;
    },

    async upsertDna(address, { genes, power, stats, mutation_count }) {
      const { data, error } = await client
        .from('player_dna')
        .upsert(
          {
            wallet_address: address,
            genes,
            power,
            stats,
            mutation_count,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'wallet_address' }
        )
        .select()
        .maybeSingle();
      if (error) fail('upsertDna', error);
      return data;
    },

    // ---------- quests ----------
    async listQuests() {
      const { data, error } = await client
        .from('quests')
        .select('*')
        .eq('active', true)
        .order('difficulty', { ascending: true });
      if (error) fail('listQuests', error);
      return data ?? [];
    },

    async getQuest(questId) {
      const { data, error } = await client
        .from('quests')
        .select('*')
        .eq('id', questId)
        .maybeSingle();
      if (error) fail('getQuest', error);
      return data;
    },

    async listPlayerQuests(address) {
      const { data, error } = await client
        .from('player_quests')
        .select('*')
        .eq('wallet_address', address);
      if (error) fail('listPlayerQuests', error);
      return data ?? [];
    },

    async upsertPlayerQuest(address, questId, patch) {
      const { data, error } = await client
        .from('player_quests')
        .upsert(
          { wallet_address: address, quest_id: questId, ...patch },
          { onConflict: 'wallet_address,quest_id' }
        )
        .select()
        .maybeSingle();
      if (error) fail('upsertPlayerQuest', error);
      return data;
    },

    // ---------- battle_queue ----------
    async enqueue(address, power) {
      const { data, error } = await client
        .from('battle_queue')
        .upsert(
          { wallet_address: address, power, status: 'waiting', created_at: new Date().toISOString() },
          { onConflict: 'wallet_address' }
        )
        .select()
        .maybeSingle();
      if (error) fail('enqueue', error);
      return data;
    },

    async dequeue(address) {
      const { error } = await client
        .from('battle_queue')
        .delete()
        .eq('wallet_address', address)
        .eq('status', 'waiting');
      if (error) fail('dequeue', error);
    },

    async listWaitingQueue() {
      const { data, error } = await client
        .from('battle_queue')
        .select('*')
        .eq('status', 'waiting')
        .order('created_at', { ascending: true });
      if (error) fail('listWaitingQueue', error);
      return data ?? [];
    },

    // ---------- battles ----------
    async createBattle(record) {
      const { data, error } = await client
        .from('battles')
        .insert(record)
        .select()
        .maybeSingle();
      if (error) fail('createBattle', error);
      return data;
    },

    async listBattlesByAddress(address, limit = 20) {
      const { data, error } = await client
        .from('battles')
        .select('*')
        .or(`player1_address.eq.${address},player2_address.eq.${address}`)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) fail('listBattlesByAddress', error);
      return data ?? [];
    },
  };
}
