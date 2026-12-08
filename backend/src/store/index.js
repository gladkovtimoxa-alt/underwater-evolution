/**
 * Фабрика хранилища: supabase в production (если настроен), иначе memory.
 * STORAGE_DRIVER=memory|supabase принудительно выбирает драйвер.
 */
import { createMemoryStore } from './memory-store.js';
import { createSupabaseStore, isSupabaseConfigured } from './supabase-store.js';

export function createStore(env = process.env) {
  const forced = (env.STORAGE_DRIVER || '').toLowerCase();

  if (forced === 'memory') return createMemoryStore();

  if (forced === 'supabase') return createSupabaseStore(env);

  // Авто-режим: supabase если настроен, иначе memory (dev)
  if (isSupabaseConfigured(env)) return createSupabaseStore(env);

  if (env.NODE_ENV === 'production') {
    console.warn(
      '[store] NODE_ENV=production, но Supabase не настроен — включён memory-драйвер (данные теряются при рестарте!). ' +
      'Заполни SUPABASE_URL и ключ в .env'
    );
  }
  return createMemoryStore();
}

export { createMemoryStore, createSupabaseStore, isSupabaseConfigured };
