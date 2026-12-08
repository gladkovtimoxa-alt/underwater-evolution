import { useState, useEffect, useCallback } from 'react';
import api, { ApiError } from '../utils/api';

/**
 * QuestsPage — каталог квестов + прогресс игрока (всё серверное).
 * Прогресс ведёт сервер при игровых событиях; здесь только отображение
 * и кнопка "принять квест".
 */
const QuestCard = ({ quest, playerQuest, onAccept, accepting }) => {
  const progress = playerQuest?.progress ?? 0;
  const completed = playerQuest?.status === 'completed';
  const active = playerQuest?.status === 'active';

  return (
    <div className="quest-card">
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-xl font-bold text-white">{quest.title}</h3>
        <span className={`difficulty-badge difficulty-${quest.difficulty}`}>
          Сложность: {quest.difficulty}
        </span>
      </div>

      <p className="quest-description">{quest.description}</p>

      <div className="space-y-3">
        <div className="progress-bar h-2 bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${completed ? 'bg-green-400' : 'bg-cyan-500'}`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-300">Прогресс:</span>
          <span className={`font-bold ${completed ? 'text-green-400' : 'text-cyan-400'}`}>
            {progress}%
          </span>
        </div>

        <div className="reward flex items-center gap-2 pt-3 border-t border-gray-700/50 mt-3">
          <span className="text-yellow-400">💰</span>
          <span className="font-bold text-lg text-yellow-400">
            {quest.reward_amount} {quest.reward_currency || 'NUTRI'}
          </span>
        </div>

        <button
          onClick={() => onAccept(quest.id)}
          disabled={completed || active || accepting || !quest.id}
          className="quest-accept-button"
        >
          {completed ? '✅ Квест завершён' : active ? '⏳ В процессе...' : '🚀 Начать квест'}
        </button>
      </div>
    </div>
  );
};

const QuestsPage = ({ walletAddress, onQuestCompleted }) => {
  const [quests, setQuests] = useState([]);
  const [playerQuests, setPlayerQuests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accepting, setAccepting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const catalog = await api.get('/api/quests');
      setQuests(catalog);
      if (walletAddress) {
        const mine = await api.get(`/api/quests/active/${walletAddress}`);
        setPlayerQuests(mine);
      } else {
        setPlayerQuests([]);
      }
    } catch (err) {
      console.error('Ошибка загрузки квестов:', err);
      setError(err instanceof ApiError ? err.message : 'Не удалось загрузить квесты');
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    load();
  }, [load]);

  // Автообновление прогресса, пока страница открыта (события идут с главной)
  useEffect(() => {
    if (!walletAddress) return undefined;
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [walletAddress, load]);

  const handleAccept = async (questId) => {
    if (!walletAddress) return;
    setAccepting(true);
    try {
      const res = await api.post('/api/quests/accept', { address: walletAddress, questId });
      await load();
      if (res?.playerQuest?.status === 'completed') {
        onQuestCompleted?.('Квест уже был выполнен ранее');
      }
    } catch (err) {
      console.error('Ошибка принятия квеста:', err);
      setError(err instanceof ApiError ? err.message : 'Не удалось принять квест');
    } finally {
      setAccepting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-cyan-500" />
      </div>
    );
  }

  const pqByQuestId = new Map(playerQuests.map((pq) => [pq.quest_id, pq]));

  return (
    <div className="quests-page p-6 max-w-4xl mx-auto">
      <h2 className="page-title-cyan">🧬 Квесты</h2>

      {error && (
        <div className="error-banner" role="alert">⚠️ {error}</div>
      )}

      {!walletAddress && (
        <div className="info-banner">🔑 Подключите кошелёк, чтобы принимать квесты</div>
      )}

      <div className="grid gap-6">
        {quests.map((quest) => (
          <QuestCard
            key={quest.id}
            quest={quest}
            playerQuest={pqByQuestId.get(quest.id)}
            onAccept={handleAccept}
            accepting={accepting}
          />
        ))}
        {quests.length === 0 && !error && (
          <p className="text-gray-500 italic text-center py-8">Квестов пока нет</p>
        )}
      </div>
    </div>
  );
};

export default QuestsPage;
