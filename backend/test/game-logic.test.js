import { test } from 'node:test';
import assert from 'node:assert/strict';

import { levelForScore, LEVEL_STEP } from '../src/game/levels.js';
import { applyScoreEvent, scoreDeltaFor, SCORE_EVENTS } from '../src/game/scoring.js';
import { computeQuestProgress, isQuestComplete, QUEST_EVENT_MAP } from '../src/game/questRules.js';
import { determineWinner, BATTLE_POINTS } from '../src/game/battleRules.js';
import { generateDna, validateDna, calculateCellPower, getGeneStats, mutateGene } from '../src/utils/dna.js';
import { isValidTonAddress } from '../src/utils/addresses.js';

test('levels: уровень растёт на LEVEL_STEP очков', () => {
  assert.equal(levelForScore(0), 1);
  assert.equal(levelForScore(LEVEL_STEP - 1), 1);
  assert.equal(levelForScore(LEVEL_STEP), 2);
  assert.equal(levelForScore(LEVEL_STEP * 3), 4);
  assert.equal(levelForScore(-100), 1); // не ниже нуля
});

test('scoring: события дают ожидаемые дельты, счёт не уходит ниже нуля', () => {
  assert.equal(scoreDeltaFor('food', 1), SCORE_EVENTS.food);
  assert.equal(scoreDeltaFor('food', 3), SCORE_EVENTS.food * 3);
  assert.equal(applyScoreEvent(10, 'predator_hit', 1), Math.max(0, 10 + SCORE_EVENTS.predator_hit));
  assert.equal(applyScoreEvent(10, 'predator_hit', 100), 0); // кламп к нулю
  assert.equal(scoreDeltaFor('unknown_event', 1), 0);
});

test('questRules: прогресс и завершение', () => {
  assert.equal(computeQuestProgress(0, 5), 0);
  assert.equal(computeQuestProgress(5, 5), 100);
  assert.equal(computeQuestProgress(10, 5), 100); // не выше 100
  assert.ok(isQuestComplete(100));
  assert.ok(!isQuestComplete(99));
  assert.equal(QUEST_EVENT_MAP.battle_loss, null);
});

test('battleRules: детерминированный победитель, при равенстве — player1', () => {
  assert.equal(determineWinner(10, 5), 'player1');
  assert.equal(determineWinner(5, 10), 'player2');
  assert.equal(determineWinner(7, 7), 'player1');
  assert.equal(BATTLE_POINTS.winner, 100);
});

test('dna: генерация валидна, сила = сумма power', () => {
  const genes = generateDna();
  const v = validateDna(genes);
  assert.ok(v.valid, v.errors.join(', '));
  assert.equal(calculateCellPower(genes), genes.reduce((s, g) => s + g.power, 0));
  const stats = getGeneStats(genes);
  assert.ok(Object.values(stats).reduce((a, b) => a + b, 0) === genes.length);
});

test('dna: валидация отклоняет некорректные наборы', () => {
  assert.ok(!validateDna(null).valid);
  assert.ok(!validateDna([]).valid); // меньше минимума
});

test('addresses: raw и user-friendly TON-адреса валидны, мусор — нет', () => {
  assert.ok(isValidTonAddress('0:' + 'a'.repeat(64)));
  assert.ok(isValidTonAddress('-1:' + '0'.repeat(64)));
  assert.ok(isValidTonAddress('UQ' + 'A'.repeat(46))); // 48 симв. base64url
  assert.ok(!isValidTonAddress('not-an-address'));
  assert.ok(!isValidTonAddress('0:xyz'));
  assert.ok(!isValidTonAddress(''));
});
