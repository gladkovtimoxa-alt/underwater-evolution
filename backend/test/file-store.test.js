import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createFileStore } from '../src/store/file-store.js';

test('file-драйвер: данные переживают «перезапуск» (новый store из того же каталога)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ue-file-store-'));
  const ADDR = '0:' + 'f'.repeat(64);

  try {
    // "Первый запуск"
    const store1 = createFileStore(dir);
    assert.equal(store1.driver, 'file');
    await store1.ensureUser(ADDR);
    await store1.setUserScore(ADDR, { balance: 777, total_score: 777, level: 2 });
    await store1.upsertDna(ADDR, { genes: [{ id: 'plankton', name: 'П', power: 2, type: 'food', mutationId: 1 }], power: 2, stats: { food: 1 }, mutation_count: 3 });
    await store1.enqueue(ADDR, 42);
    const battle = await store1.createBattle({
      player1_address: ADDR, player2_address: '0:' + 'e'.repeat(64),
      player1_power: 10, player2_power: 5, winner: ADDR, loser: '0:' + 'e'.repeat(64),
      status: 'completed',
    });
    store1.flushSync();

    // "Второй запуск" — тот же каталог
    const store2 = createFileStore(dir);
    const user = await store2.ensureUser(ADDR);
    assert.equal(user.total_score, 777);
    assert.equal(user.level, 2);
    const dna = await store2.getDna(ADDR);
    assert.equal(dna.mutation_count, 3);
    assert.equal(dna.power, 2);
    const queue = await store2.listWaitingQueue();
    assert.equal(queue.length, 1);
    assert.equal(queue[0].power, 42);
    const history = await store2.listBattlesByAddress(ADDR);
    assert.equal(history.length, 1);
    assert.equal(history[0].id, battle.id);

    // Мутация после «рестарта» сохраняется и дальше
    await store2.setUserScore(ADDR, { balance: 800, total_score: 800, level: 2 });
    store2.flushSync();
    const store3 = createFileStore(dir);
    assert.equal((await store3.ensureUser(ADDR)).total_score, 800);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('file-драйвер: каталог квестов сидируется и доступен через API-слой', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ue-file-quests-'));
  try {
    const store = createFileStore(dir);
    const quests = await store.listQuests();
    assert.ok(quests.length >= 4);
    assert.ok(quests.every((q) => q.id && q.quest_type && q.target_count >= 1));
    const q = await store.getQuest('q_plankton');
    assert.equal(q.quest_type, 'food');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
