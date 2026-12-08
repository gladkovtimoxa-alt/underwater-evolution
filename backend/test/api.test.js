import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';

const ADDR_A = '0:' + 'a'.repeat(64);
const ADDR_B = '0:' + 'b'.repeat(64);

let server, base;

before(async () => {
  const { app } = createApp({
    NODE_ENV: 'test',
    STORAGE_DRIVER: 'memory',
    RATE_LIMIT_PER_MIN: '100000',
    // Изоляция от frontend/dist (тесты не должны зависеть от собранного фронта)
    STATIC_DIR: path.join(os.tmpdir(), 'ue-no-static-' + process.pid),
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server?.close());

const get = (p) => fetch(base + p).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
const post = (p, body) => fetch(base + p, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body ?? {}),
}).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));

test('health и ping', async () => {
  const h = await get('/health');
  assert.equal(h.status, 200);
  assert.equal(h.body.status, 'ok');
  assert.equal(h.body.driver, 'memory');

  const r = await fetch(base + '/ping');
  assert.equal(await r.text(), 'pong');
});

test('создание пользователя и профиля', async () => {
  const r = await get(`/api/users/${ADDR_A}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.wallet_address, ADDR_A);
  assert.equal(r.body.total_score, 0);
  assert.equal(r.body.level, 1);
});

test('невалидный адрес -> 400 с деталями', async () => {
  const r = await get('/api/users/not-an-address');
  assert.equal(r.status, 400);
  assert.ok(r.body.details?.length > 0);
});

test('игровое событие: очки и уровень серверные', async () => {
  const r = await post('/api/game/event', { address: ADDR_A, event: 'food', count: 10 });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.total_score, 100); // food = +10 * 10
  assert.equal(r.body.user.level, 1); // 100 < 500
  const r2 = await post('/api/game/event', { address: ADDR_A, event: 'food', count: 41 });
  assert.equal(r2.body.user.total_score, 510);
  assert.equal(r2.body.user.level, 2); // 510 >= 500
});

test('неизвестное событие -> 400', async () => {
  const r = await post('/api/game/event', { address: ADDR_A, event: 'hack' });
  assert.equal(r.status, 400);
});

test('квест: принять, прогресс от событий, награда начислена', async () => {
  // Каталог
  const catalog = await get('/api/quests');
  assert.equal(catalog.status, 200);
  const foodQuest = catalog.body.find((q) => q.quest_type === 'food');
  assert.ok(foodQuest, 'квест на еду есть в каталоге');

  // Принять
  const acc = await post('/api/quests/accept', { address: ADDR_B, questId: foodQuest.id });
  assert.equal(acc.status, 200);
  assert.equal(acc.body.playerQuest.status, 'active');

  // События продвигают квест (target=5)
  for (let i = 0; i < 5; i++) {
    await post('/api/game/event', { address: ADDR_B, event: 'food', count: 1 });
  }
  const active = await get(`/api/quests/active/${ADDR_B}`);
  const pq = active.body.find((q) => q.quest_id === foodQuest.id);
  assert.equal(pq.status, 'completed');
  assert.equal(pq.progress, 100);

  // Награда квеста начислена в счёт (5 food * 10 + reward)
  const user = await get(`/api/users/${ADDR_B}`);
  assert.ok(user.body.total_score >= foodQuest.reward_amount + 50);
});

test('ДНК: генерация, мутация серверная, мутация даёт очки', async () => {
  const dna = await get(`/api/dna/${ADDR_A}`);
  assert.equal(dna.status, 200);
  assert.ok(Array.isArray(dna.body.genes));
  assert.ok(dna.body.genes.length >= 5);

  const before = dna.body.mutation_count ?? 0;
  const mut = await post('/api/dna/mutate', { address: ADDR_A });
  assert.equal(mut.status, 200);
  assert.equal(mut.body.dna.mutation_count, before + 1);
  assert.ok(mut.body.user.total_score >= 25); // mutation = +25
});

test('битвы: матчинг в очереди, победитель серверный', async () => {
  // Очередь пуста: первый вставший НЕ находит оппонента
  const q1 = await post('/api/battles/enqueue', { address: ADDR_A });
  assert.equal(q1.status, 200);
  assert.equal(q1.body.matched, false);
  assert.ok(q1.body.queuePosition >= 1);

  // Убираем A из очереди, чтобы тест C/D был детерминированным
  await post('/api/battles/leave', { address: ADDR_A });

  const ADDR_C = '0:' + 'c'.repeat(64);
  const ADDR_D = '0:' + 'd'.repeat(64);
  const c1 = await post('/api/battles/enqueue', { address: ADDR_C });
  assert.equal(c1.body.matched, false); // очередь была пуста
  const d1 = await post('/api/battles/enqueue', { address: ADDR_D });
  assert.equal(d1.body.matched, true); // нашёл ожидающего C
  assert.ok(typeof d1.body.iAmWinner === 'boolean');

  // История доступна обоим
  const histC = await get(`/api/battles/history/${ADDR_C}`);
  assert.equal(histC.status, 200);
  assert.ok(histC.body.length >= 1);
  const battle = histC.body[0];
  assert.ok([ADDR_C, ADDR_D].includes(battle.winner));
  assert.notEqual(battle.winner, battle.loser);

  // Проигравший получил утешительные очки, победитель — 100+
  const loserAddr = battle.winner === ADDR_C ? ADDR_D : ADDR_C;
  const winnerAddr = battle.winner;
  const [winnerUser, loserUser] = await Promise.all([
    get(`/api/users/${winnerAddr}`),
    get(`/api/users/${loserAddr}`),
  ]);
  assert.ok(winnerUser.body.total_score >= 100);
  assert.ok(loserUser.body.total_score >= 25);

  // leave после матча не ломает
  const leave = await post('/api/battles/leave', { address: ADDR_C });
  assert.equal(leave.status, 200);
});

test('rate limit включён (заголовки)', async () => {
  const r = await fetch(base + '/api/quests');
  assert.ok(r.headers.get('ratelimit') || r.headers.get('x-ratelimit-limit'), 'rate limit headers present');
});
