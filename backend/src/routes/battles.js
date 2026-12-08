import { Router } from 'express';
import { validateBody, validateParams, addressSchema, addressBodySchema } from '../middleware/validate.js';

/**
 * battles.js — PvP-арена (server-authoritative).
 *
 * Победителя определяет сервер: сила ДНК обоих игроков (game/battleRules.js).
 * Клиентские /start и /complete с выбором победителя удалены (чит-вектор).
 *
 * Матчинг: FIFO-очередь. При enqueue игрок сразу пытается встретиться
 * с первым ожидающим оппонентом; если пара нашлась — битва разрешается
 * мгновенно, обе стороны получают очки (победитель 100, проигравший 25).
 *
 * Примечание: в memory-драйвере матчинг сериализуется мьютексом ниже.
 * Для supabase-драйвера при высокой конкуренции возможна гонка — для
 * прода нужен SELECT ... FOR UPDATE или advisory lock (TODO в RELEASE_PLAN).
 */
export function createBattleRoutes({ store, economy }) {
  const router = Router();

  // Простой мьютекс: одна операция матчинга за раз (в рамках процесса)
  let chain = Promise.resolve();
  function withLock(fn) {
    const result = chain.then(fn, fn);
    chain = result.catch(() => {});
    return result;
  }

  /**
   * Встать в очередь PvP. Если есть оппонент — битва разрешается сразу.
   */
  router.post('/enqueue', validateBody(addressBodySchema), async (req, res, next) => {
    try {
      const { address } = req.validated;
      await store.ensureUser(address);
      const dna = await economy.ensureDna(address);
      const power = dna.power;

      await withLock(async () => {
        await store.enqueue(address, power);

        const waiting = await store.listWaitingQueue();
        // Первый ожидающий оппонент (не я) — FIFO по created_at
        const opponent = waiting.find((e) => e.wallet_address !== address);

        if (opponent) {
          const battle = await economy.resolveBattle(address, opponent.wallet_address);
          await Promise.all([
            store.dequeue(address),
            store.dequeue(opponent.wallet_address),
          ]);
          const iAmWinner = battle.winner === address;
          return res.json({
            success: true,
            matched: true,
            battle,
            iAmWinner,
            yourPower: power,
            opponentPower: iAmWinner ? battle.player2_power : battle.player1_power,
          });
        }

        const position = waiting.length; // я уже в очереди
        return res.json({
          success: true,
          matched: false,
          queuePosition: position,
          yourPower: power,
        });
      });
    } catch (err) {
      next(err);
    }
  });

  // Покинуть очередь
  router.post('/leave', validateBody(addressBodySchema), async (req, res, next) => {
    try {
      const { address } = req.validated;
      await withLock(() => store.dequeue(address));
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // Текущая очередь (для UI)
  router.get('/queue', async (req, res, next) => {
    try {
      const waiting = await store.listWaitingQueue();
      res.json({
        count: waiting.length,
        queue: waiting.map((e) => ({
          wallet_address: e.wallet_address,
          power: e.power,
          created_at: e.created_at,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // История битв игрока
  router.get('/history/:address', validateParams({ address: addressSchema }), async (req, res, next) => {
    try {
      const { address } = req.validatedParams;
      const battles = await store.listBattlesByAddress(address, 20);
      res.json(battles);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export default createBattleRoutes;
