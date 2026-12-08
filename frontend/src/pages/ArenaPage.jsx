import { useState, useEffect } from 'react';

const BattleCard = ({ battle }) => {
  return (
    <div className="battle-card bg-gradient-to-br from-red-900/80 to-gray-900/60 rounded-xl p-6 backdrop-blur-md border border-red-500/30 shadow-lg">
      <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
        ⚔️ Битва # {battle.battle_id}
      </h3>

      <div className="space-y-3">
        {/* Игрок 1 */}
        <div className="player-1 flex justify-between items-center p-3 bg-white/5 rounded-lg border-l-4 border-cyan-500">
          <div className="flex items-center gap-3">
            <span className="text-xl">Player 1</span>
          </div>
          <div className="text-right">
            <span className="block text-xs text-gray-400">Сила:</span>
            <span className="font-bold text-cyan-400">{battle.player1_power}</span>
          </div>
        </div>

        {/* VS */}
        <div className="vs flex justify-center items-center py-2">
          <span className="text-red-500 font-black text-3xl">VS</span>
        </div>

        {/* Игрок 2 */}
        <div className="player-2 flex justify-between items-center p-3 bg-white/5 rounded-lg border-l-4 border-green-500">
          <div className="flex items-center gap-3">
            <span className="text-xl">Player 2</span>
          </div>
          <div className="text-right">
            <span className="block text-xs text-gray-400">Сила:</span>
            <span className="font-bold text-green-400">{battle.player2_power}</span>
          </div>
        </div>
      </div>

      {/* Статус */}
      <div className="mt-4 p-3 bg-black/30 rounded-lg text-center">
        {battle.status === 'waiting' && (
          <span className="text-yellow-500 animate-pulse">⏳ Ожидание противника...</span>
        )}
        {battle.status === 'active' && (
          <div>
            <span className="text-red-500 font-bold animate-pulse">⚔️ Битва идёт!</span>
            <div className="timer mt-2 text-3xl font-mono text-white">
              00:30
            </div>
          </div>
        )}
        {battle.status === 'completed' && (
          <div className="text-green-500">
            <span className="font-bold">🏆 Победитель:</span> {battle.winner || battle.player1_address}
          </div>
        )}
      </div>
    </div>
  );
};

const ArenaPage = ({ walletAddress, onEnqueue, onLeaveQueue, queue }) => {
  const [isInQueue, setIsInQueue] = useState(false);

  useEffect(() => {
    // Проверяем, есть ли игрок в очереди
    if (walletAddress && queue) {
      const inQueue = queue.some(q => q.wallet_address === walletAddress);
      setIsInQueue(inQueue);
    }
  }, [queue, walletAddress]);

  const handleJoin = async () => {
    if (!walletAddress) return;

    try {
      await onEnqueue(walletAddress);
      setIsInQueue(true);
    } catch (error) {
      console.error('Ошибка добавления в очередь:', error);
    }
  };

  const handleLeave = async () => {
    if (!walletAddress) return;

    try {
      await onLeaveQueue(walletAddress);
      setIsInQueue(false);
    } catch (error) {
      console.error('Ошибка удаления из очереди:', error);
    }
  };

  return (
    <div className="arena-page p-6 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold text-center mb-8 bg-gradient-to-r from-red-500 to-orange-500 text-transparent bg-clip-text">
        ⚔️ PvP Арена
      </h2>

      {/* Очередь */}
      <div className="queue-section mb-8 p-6 bg-gradient-to-br from-gray-900/80 to-black/40 rounded-xl border border-gray-700">
        <h3 className="text-xl font-bold text-white mb-4">👥 В очереди: {queue?.length || 0} игроков</h3>

        {!isInQueue ? (
          <button
            onClick={handleJoin}
            disabled={!walletAddress}
            className="w-full py-4 px-6 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 text-white font-bold rounded-lg transition-all duration-200 shadow-lg shadow-green-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {walletAddress ? '⚡ Встать в очередь' : '🔑 Подключите кошелек'}
          </button>
        ) : (
          <div className="queue-active flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-green-500"></div>
            <p className="text-green-400 font-bold animate-pulse">Вы в очереди! Ожидание противника...</p>
            <button
              onClick={handleLeave}
              className="px-6 py-3 bg-red-500/80 hover:bg-red-500 text-white font-semibold rounded-lg transition-colors"
            >
              Покинуть очередь
            </button>
          </div>
        )}

        {/* Текущая очередь (для отладки) */}
        {queue?.length > 0 && (
          <div className="mt-4">
            <h4 className="text-sm text-gray-400 mb-2">Топ игроков в очереди:</h4>
            <ul className="space-y-1 max-h-32 overflow-y-auto">
              {queue.map((q, i) => (
                <li key={i} className="flex justify-between text-xs text-gray-500">
                  <span>{q.wallet_address.slice(0, 8)}...</span>
                  <span>Сила: {q.power}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* История битв (заглушка) */}
      <h3 className="text-xl font-bold text-white mb-4">📜 Последние битвы</h3>
      <p className="text-gray-500 italic">Битва с вами ещё не происходила. Станьте первым!</p>
    </div>
  );
};

export default ArenaPage;
