/**
 * Economy service — server-authoritative ядро игры.
 *
 * Единственное место, где меняются очки/уровни/квесты. Клиент НЕ может
 * выставить свой баланс, уровень, счёт или победителя в битве — он может
 * только сообщить о игровом событии ('food', 'predator_hit', 'mutation',
 * 'battle_win'), а сервер сам решает, сколько это даёт.
 */
import { applyScoreEvent, SCORE_EVENTS } from '../game/scoring.js';
import { levelForScore } from '../game/levels.js';
import { QUEST_EVENT_MAP, computeQuestProgress, isQuestComplete } from '../game/questRules.js';
import { BATTLE_POINTS, determineWinner } from '../game/battleRules.js';

export function createEconomyService(store) {
  /** Валидные имена событий (allowlist). */
  const validEvents = Object.keys(SCORE_EVENTS);

  /**
   * Прогресс квестов игрока по игровому событию.
   * @returns {Promise<Array>} обновления player_quests (только затронутые)
   */
  async function advanceQuests(address, event, count) {
    const questType = QUEST_EVENT_MAP[event];
    if (!questType) return [];

    const [catalog, playerQuests] = await Promise.all([
      store.listQuests(),
      store.listPlayerQuests(address),
    ]);
    const byId = new Map(catalog.map((q) => [q.id, q]));

    const updates = [];
    for (const pq of playerQuests) {
      if (pq.status !== 'active') continue;
      const quest = byId.get(pq.quest_id);
      if (!quest || quest.quest_type !== questType) continue;

      const eventsCount = (pq.events_count ?? 0) + count;
      const progress = computeQuestProgress(eventsCount, quest.target_count);
      const completed = isQuestComplete(progress);

      const row = await store.upsertPlayerQuest(address, pq.quest_id, {
        status: completed ? 'completed' : 'active',
        events_count: eventsCount,
        progress,
        ...(completed ? { completed_at: new Date().toISOString() } : {}),
      });
      updates.push(row);

      if (completed) {
        // Награда за квест — прибавка к счёту (без повторного продвижения квестов)
        await addScore(address, quest.reward_amount ?? 0);
      }
    }
    return updates;
  }

  /**
   * Начислить очки игроку: total_score/balance/level пересчитываются сервером.
   * Квесты НЕ продвигаются (используется для наград за выполненные квесты).
   * @param {string} address
   * @param {number} points
   */
  async function addScore(address, points) {
    const user = await store.ensureUser(address);
    const total = Math.max(0, (user.total_score ?? 0) + Math.floor(points));
    const level = levelForScore(total);
    return store.setUserScore(address, {
      balance: total,
      total_score: total,
      level,
    });
  }

  /**
   * Главное событие игры: очков + уровень + прогресс квестов.
   * @returns {Promise<{user, questUpdates, completedQuests}>}
   */
  async function applyGameEvent(address, event, count = 1) {
    if (!validEvents.includes(event)) {
      const err = new Error(`Unknown event: ${event}`);
      err.status = 400;
      throw err;
    }
    const n = Math.max(1, Math.min(100, Math.floor(Number(count) || 1)));

    const user = await store.ensureUser(address);
    const total = applyScoreEvent(user.total_score, event, n);
    const level = levelForScore(total);
    const updatedUser = await store.setUserScore(address, {
      balance: total,
      total_score: total,
      level,
    });

    const questUpdates = await advanceQuests(address, event, n);
    const completedQuests = questUpdates.filter((q) => q.status === 'completed');

    return { user: updatedUser, questUpdates, completedQuests };
  }

  /**
   * Серверный исход PvP: сила ДНК обоих игроков решает всё.
   * Победитель получает BATTLE_POINTS.winner, проигравший BATTLE_POINTS.loser.
   * @returns {Promise<object>} запись битвы
   */
  async function resolveBattle(address1, address2) {
    const [dna1, dna2] = await Promise.all([
      ensureDna(address1),
      ensureDna(address2),
    ]);
    const p1 = dna1.power;
    const p2 = dna2.power;
    const winnerSide = determineWinner(p1, p2);
    const winnerAddress = winnerSide === 'player1' ? address1 : address2;
    const loserAddress = winnerSide === 'player1' ? address2 : address1;

    const battle = await store.createBattle({
      player1_address: address1,
      player2_address: address2,
      player1_power: p1,
      player2_power: p2,
      winner: winnerAddress,
      loser: loserAddress,
      status: 'completed',
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    });

    await Promise.all([
      applyGameEvent(winnerAddress, 'battle_win', 1),
      applyGameEvent(loserAddress, 'battle_loss', 1),
    ]);

    return battle;
  }

  /** ДНК игрока; если нет — сервер генерирует и сохраняет (сила серверная). */
  async function ensureDna(address) {
    const existing = await store.getDna(address);
    if (existing) return existing;

    const { generateDna, validateDna, calculateCellPower, getGeneStats } = await import('../utils/dna.js');
    const genes = generateDna();
    const validation = validateDna(genes);
    if (!validation.valid) {
      const err = new Error(`DNA generation failed: ${validation.errors.join('; ')}`);
      err.status = 500;
      throw err;
    }
    return store.upsertDna(address, {
      genes,
      power: calculateCellPower(genes),
      stats: getGeneStats(genes),
      mutation_count: 0,
    });
  }

  /** Мутация сохранённой ДНК + начисление очков за мутацию (серверно). */
  async function mutateDna(address) {
    const current = await ensureDna(address);
    const { mutateGene, validateDna, calculateCellPower, getGeneStats } = await import('../utils/dna.js');

    const mutated = (current.genes ?? []).map((gene) => mutateGene(gene));
    const validation = validateDna(mutated);
    if (!validation.valid) {
      const err = new Error(`Invalid DNA after mutation: ${validation.errors.join('; ')}`);
      err.status = 400;
      throw err;
    }

    const mutationCount = (current.mutation_count ?? 0) + 1;
    const saved = await store.upsertDna(address, {
      genes: mutated,
      power: calculateCellPower(mutated),
      stats: getGeneStats(mutated),
      mutation_count: mutationCount,
    });

    const eventResult = await applyGameEvent(address, 'mutation', 1);
    return { dna: saved, ...eventResult };
  }

  return {
    validEvents,
    applyGameEvent,
    addScore,
    resolveBattle,
    ensureDna,
    mutateDna,
    advanceQuests,
  };
}

export { BATTLE_POINTS, determineWinner };
