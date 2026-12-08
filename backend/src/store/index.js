/**
 * Фабрика хранилища.
 *
 * STORAGE_DRIVER=memory   — in-memory (dev/тесты), сброс при рестарте
 * STORAGE_DRIVER=file     — JSON-файлы в backend/data (production по умолчанию)
 * STORAGE_DRIVER=supabase — Supabase (если настроен ключи)
 * пусто — авто: supabase если настроен, иначе file
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMemoryStore } from './memory-store.js';
import { createFileStore } from './file-store.js';
import { createSupabaseStore, isSupabaseConfigured } from './supabase-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = path.resolve(__dirname, '../../data');

export function createStore(env = process.env) {
  const forced = (env.STORAGE_DRIVER || '').toLowerCase();

  if (forced === 'memory') return createMemoryStore();
  if (forced === 'file') return createFileStore(env.DATA_DIR || DEFAULT_DATA_DIR);
  if (forced === 'supabase') return createSupabaseStore(env);

  // Авто-режим
  if (isSupabaseConfigured(env)) return createSupabaseStore(env);
  return createFileStore(env.DATA_DIR || DEFAULT_DATA_DIR);
}

export { createMemoryStore, createFileStore, createSupabaseStore, isSupabaseConfigured };
