/**
 * File-backed storage driver (production без Supabase).
 * Данные переживают рестарты: каждая мутация атомарно пишется в JSON-файлы.
 *
 * Реиспользует всю логику memory-store через persist/loadSnapshot —
 * никакого дублирования бизнес-логики.
 *
 * Структура: <dataDir>/users.json, player_dna.json, player_quests.json,
 *            battle_queue.json, battles.json, quests.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { createMemoryStore } from './memory-store.js';

const TABLES = ['users', 'player_dna', 'player_quests', 'battle_queue', 'battles', 'quests'];

function readTable(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    console.error(`[file-store] повреждён ${path.basename(file)}: ${err.message}`);
    // Бэкап битого файла, чтобы не терять всё при случайной порче
    try { fs.copyFileSync(file, `${file}.corrupt-${Date.now()}`); } catch { /* ignore */ }
    return [];
  }
}

function writeTableAtomic(file, rows) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2));
  fs.renameSync(tmp, file);
}

/**
 * @param {string} dataDir каталог для JSON-файлов (создаётся при необходимости)
 */
export function createFileStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });

  const files = {};
  for (const table of TABLES) {
    files[table] = path.join(dataDir, `${table}.json`);
  }

  // Загрузка при старте
  let state = {};
  for (const table of TABLES) {
    state[table] = readTable(files[table]);
  }

  let writeQueue = Promise.resolve();
  function persist(snapshot) {
    // Сериализация мутаций: не параллелим записи, порядок сохраняется
    writeQueue = writeQueue.then(() => {
      for (const table of TABLES) {
        writeTableAtomic(files[table], snapshot[table] ?? []);
      }
    }).catch((err) => {
      console.error('[file-store] ошибка записи:', err.message);
    });
  }

  const inner = createMemoryStore({
    persist,
    loadSnapshot: () => state,
  });

  return {
    ...inner,
    driver: 'file',
    /** Синхронно сбросить все записи на диск (для graceful shutdown). */
    flushSync() {
      const snap = inner.snapshot();
      for (const table of TABLES) {
        writeTableAtomic(files[table], snap[table] ?? []);
      }
    },
  };
}
