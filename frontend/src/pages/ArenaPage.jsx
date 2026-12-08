import { useState, useEffect, useCallback, useRef } from 'react';
import api, { ApiError } from '../utils/api';

/**
 * ArenaPage — PvP-очередь и история битв.
 * Победителя определяет сервер (сила ДНК). Матчинг FIFO:
 * встал в очередь -> ждёшь; когда второй встаёт, пара разрешается сразу.
 */
const BattleCard = ({ battle, myAddress }) => {
  const iWon = battle.winner === myAddress;
  return (
    <div className="battle-card">
      <h3 className="battle-title">⚔️ Битва</h3>
      <div className="battle-players">
        <div className="battle-player battle-player-1">
          <span>{battle.player1_address === myAddress ? 'Вы' : 'Противник'}</span>
          <span className="battle-power">Сила: {battle.player1_power}</span>
        </div>
        <div className="battle-vs">VS</div>
        <div className="battle-player battle-player-2">
          <span>{battle.player2_address === myAddress ? 'Вы' : 'Противник'}</span>
          <span className="battle-power">Сила: {battle.player2_power}</span>
        </div>
      </div>
      <div className={`battle-result ${iWon ? 'battle-win' : 'battle-lose'}`}>
        {iWon ? '🏆 Победа! +100 очков' : '💀 Поражение. Утешительные +25 очков'}
      </div>
    </div>
  );
};

const ArenaPage = ({ walletAddress, onProfileChange, onNotice }) => {
  const [queue, setQueue] = useState([]);
  const [inQueue, setInQueue] = useState(false);
  const [battles, setBattles] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => () => { mounted.current = false; }, []);

  const refresh = useCallback(async () => {
    if (!walletAddress) return;
    try {
      const [q, hist] = await Promise.all([
        api.get('/api/battles/queue'),
        api.get(`/api/battles/history/${walletAddress}`),
      ]);
      if (!mounted.current) return;
      setQueue(q.queue || []);
      setBattles(hist || []);
      setInQueue((q.queue || []).some((e) => e.wallet_address === walletAddress));
      setError(null);
    } catch (err) {
      if (mounted.current) setError(err instanceof ApiError ? err.message : 'Арена недоступна');
    }
  }, [walletAddress]);

  // Периодический опрос очереди (матчинг серверный, push-канала нет)
  useEffect(() => {
    refresh();
    if (!walletAddress) return undefined;
    const id = setInterval(refresh, 4000);
    return () => clearInterval(id);
  }, [walletAddress, refresh]);

  const handleJoin = async () => {
    if (!walletAddress || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.post('/api/battles/enqueue', { address: walletAddress });
      if (res.matched) {
        onNotice?.(res.iAmWinner ? '🏆 Победа в битве! +100 очков' : '💀 Поражение. +25 очков');
        const user = await api.get(`/api/users/${walletAddress}`);
        onProfileChange?.(user);
      } else {
        onNotice?.(`⏳ В очереди, позиция: ${res.queuePosition}`);
      }
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось встать в очередь');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!walletAddress || busy) return;
    setBusy(true);
    try {
      await api.post('/api/battles/leave', { address: walletAddress });
      setInQueue(false);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось выйти из очереди');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="arena-page p-6 max-w-4xl mx-auto">
      <h2 className="page-title-red">⚔️ PvP Арена</h2>

      {error && <div className="error-banner" role="alert">⚠️ {error}</div>}
      {!walletAddress && (
        <div className="info-banner">🔑 Подключите кошелёк, чтобы сражаться</div>
      )}

      <div className="queue-section">
        <h3 className="section-title">👥 В очереди: {queue.length} игроков</h3>

        {!inQueue ? (
          <button onClick={handleJoin} disabled={!walletAddress || busy} className="arena-join-button">
            {walletAddress ? (busy ? '⏳...' : '⚡ Встать в очередь') : '🔑 Подключите кошелёк'}
          </button>
        ) : (
          <div className="queue-active">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-green-500" />
            <p className="text-green-400 font-bold animate-pulse">Вы в очереди! Ожидание противника...</p>
            <button onClick={handleLeave} disabled={busy} className="arena-leave-button">
              Покинуть очередь
            </button>
          </div>
        )}

        {queue.length > 0 && (
          <div className="mt-4">
            <h4 className="text-sm text-gray-400 mb-2">Игроки в очереди:</h4>
            <ul className="space-y-1 max-h-32 overflow-y-auto">
              {queue.map((q, i) => (
                <li key={i} className="flex justify-between text-xs text-gray-500">
                  <span>{q.wallet_address.slice(0, 8)}...{q.wallet_address === walletAddress ? ' (вы)' : ''}</span>
                  <span>Сила: {q.power}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <h3 className="section-title mt-8">📜 Последние битвы</h3>
      {battles.length === 0 ? (
        <p className="text-gray-500 italic">Битвы ещё не происходили. Станьте первым!</p>
      ) : (
        <div className="grid gap-4">
          {battles.map((b, i) => (
            <BattleCard key={b.id ?? i} battle={b} myAddress={walletAddress} />
          ))}
        </div>
      )}
    </div>
  );
};

export default ArenaPage;
