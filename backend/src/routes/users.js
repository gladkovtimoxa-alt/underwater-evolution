import { Router } from 'express';
import { validateParams, addressSchema } from '../middleware/validate.js';

/**
 * users.js — профиль игрока.
 *
 * Баланс/уровень/счёт меняются ТОЛЬКО через economy-сервис (игровые события).
 * Клиентские PUT/points-эндпоинты удалены намеренно: раньше любой адрес
 * мог выставить себе любые очки (чит-вектор из RELEASE_PLAN, блокер #5).
 */
export function createUserRoutes({ store }) {
  const router = Router();

  // Профиль игрока (создаётся при первом обращении)
  router.get('/:address', validateParams({ address: addressSchema }), async (req, res, next) => {
    try {
      const { address } = req.validatedParams;
      const user = await store.ensureUser(address);
      res.json(user);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createUserRoutes;
