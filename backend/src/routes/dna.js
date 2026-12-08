import { Router } from 'express';
import { validateBody, validateParams, addressSchema, addressOnlyBodySchema } from '../middleware/validate.js';

/**
 * dna.js — ДНК игрока.
 *
 * ДНК создаётся и мутирует ТОЛЬКО на сервере (server-authoritative):
 * клиентский POST /save удалён — раньше клиент мог сохранить себе ДНК
 * с любой силой и выиграть любую битву (чит-вектор).
 */
export function createDnaRoutes({ economy }) {
  const router = Router();

  // Текущая ДНК игрока (генерируется при первом запросе)
  router.get('/:address', validateParams({ address: addressSchema }), async (req, res, next) => {
    try {
      const { address } = req.validatedParams;
      const dna = await economy.ensureDna(address);
      res.json(dna);
    } catch (err) {
      next(err);
    }
  });

  // Мутация ДНК (серверная) + начисление очков и прогресс квестов
  router.post('/mutate', validateBody(addressOnlyBodySchema), async (req, res, next) => {
    try {
      const result = await economy.mutateDna(req.body.address);
      res.json({
        success: true,
        dna: result.dna,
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

export default createDnaRoutes;
