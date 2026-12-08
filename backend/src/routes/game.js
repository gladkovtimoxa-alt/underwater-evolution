import { Router } from 'express';
import { validateBody, eventSchema } from '../middleware/validate.js';

/**
 * game.js — игровые события (единственный путь начисления очков).
 *
 * POST /event { address, event, count? }
 *   event: food | predator_hit | mutation | battle_win | battle_loss
 * Сервер сам решает, сколько это даёт (SCORE_EVENTS), и продвигает квесты.
 */
export function createGameRoutes({ economy }) {
  const router = Router();

  router.post('/event', validateBody(eventSchema), async (req, res, next) => {
    try {
      const { address, event, count } = req.validated;
      const result = await economy.applyGameEvent(address, event, count);
      res.json({
        success: true,
        user: result.user,
        questUpdates: result.questUpdates,
        completedQuests: result.completedQuests,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createGameRoutes;
