import { Router } from 'express';
import { validateBody, validateParams, addressSchema, acceptQuestBodySchema } from '../middleware/validate.js';

/**
 * quests.js — квесты.
 *
 * Прогресс квестов начисляется сервером автоматически при игровых событиях
 * (см. services/economy.js). Клиентские /progress и /complete удалены —
 * раньше клиент мог сам себе завершить квест и получить награду.
 */
export function createQuestRoutes({ store }) {
  const router = Router();

  // Каталог квестов
  router.get('/', async (req, res, next) => {
    try {
      res.json(await store.listQuests());
    } catch (err) {
      next(err);
    }
  });

  // Квесты игрока (со статусами и прогрессом)
  router.get('/active/:address', validateParams({ address: addressSchema }), async (req, res, next) => {
    try {
      const { address } = req.validatedParams;
      const [playerQuests, catalog] = await Promise.all([
        store.listPlayerQuests(address),
        store.listQuests(),
      ]);
      const byId = new Map(catalog.map((q) => [q.id, q]));
      res.json(playerQuests.map((pq) => ({ ...pq, quest: byId.get(pq.quest_id) ?? null })));
    } catch (err) {
      next(err);
    }
  });

  // Принять квест (начать отслеживание прогресса)
  router.post('/accept', validateBody(acceptQuestBodySchema), async (req, res, next) => {
    try {
      const { address, questId } = req.validated;
      const quest = await store.getQuest(questId);
      if (!quest || quest.active === false) {
        return res.status(404).json({ error: 'Quest not found' });
      }

      const existing = (await store.listPlayerQuests(address))
        .find((pq) => pq.quest_id === questId);
      if (existing?.status === 'completed') {
        return res.json({ success: true, playerQuest: existing, message: 'Quest already completed' });
      }

      const row = await store.upsertPlayerQuest(address, questId, {
        status: 'active',
        events_count: 0,
        progress: 0,
        started_at: new Date().toISOString(),
        completed_at: null,
      });
      res.json({ success: true, playerQuest: row, quest });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createQuestRoutes;
