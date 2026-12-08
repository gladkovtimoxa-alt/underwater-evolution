import { useState, useEffect } from 'react';
import dna from '../utils/dna';

const QuestCard = ({ quest, onAccept }) => {
  const [progress, setProgress] = useState(0);

  // Прогресс-бар отрисовки
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => prev < 100 ? prev + 1 : 100);
    }, 100);
    return () => clearInterval(interval);
  }, []);

  const difficultyColors = {
    1: 'bg-green-500',
    2: 'bg-emerald-500',
    3: 'bg-yellow-500',
    4: 'bg-orange-500',
    5: 'bg-red-500'
  };

  return (
    <div className="quest-card bg-gradient-to-br from-blue-900/80 to-purple-900/60 rounded-xl p-6 backdrop-blur-md border border-cyan-500/30 hover:border-cyan-400 transition-all duration-300 transform hover:scale-102 shadow-lg">
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-xl font-bold text-white">{quest.title}</h3>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${difficultyColors[quest.difficulty]}`}>
          Сложность: {quest.difficulty}
        </span>
      </div>

      <p className="text-cyan-100/80 mb-4 text-sm leading-relaxed">
        {quest.description}
      </p>

      <div className="space-y-3">
        {/* Прогресс бар */}
        <div className="progress-bar h-2 bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${progress === 100 ? 'bg-green-400' : 'bg-cyan-500'}`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-300">Прогресс:</span>
          <span className={`font-bold ${progress === 100 ? 'text-green-400' : 'text-cyan-400'}`}>
            {progress}%
          </span>
        </div>

        {/* Награда */}
        <div className="reward flex items-center gap-2 pt-3 border-t border-gray-700/50 mt-3">
          <span className="text-yellow-400">💰</span>
          <span className="font-bold text-lg text-yellow-400">
            {quest.reward_amount} {quest.reward_currency || 'NUTRI'}
          </span>
        </div>

        {/* Кнопка принятия */}
        <button
          onClick={() => onAccept(quest.id)}
          disabled={progress > 0 && progress < 100}
          className="w-full mt-4 py-3 px-6 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-white font-bold rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-cyan-500/20"
        >
          {progress === 100 ? '✅ Квест завершён' : progress > 0 ? '⏳ В процессе...' : '🚀 Начать квест'}
        </button>
      </div>
    </div>
  );
};

const QuestsPage = ({ onAcceptQuest, activeQuest }) => {
  const [quests, setQuests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Заглушка для получения квестов
    const fetchQuests = async () => {
      try {
        const response = await fetch('http://localhost:8080/api/quests');
        if (response.ok) {
          const data = await await response.json();
          setQuests(data);
        }
      } catch (error) {
        console.error('Ошибка загрузки квестов:', error);
        // Фолбэк данные
        setQuests([
          { id: 1, title: 'Поиск планктона', description: 'Найди 5 источников пищи в океане', difficulty: 1, reward_amount: 20 },
          { id: 2, title: 'Уклонение от хищников', description: 'Избегай 3 атак хищных рыб', difficulty: 2, reward_amount: 50 },
          { id: 3, title: 'Эволюция генов', description: 'Соверши мутацию ДНК 3 раза', difficulty: 3, reward_amount: 100 }
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchQuests();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-cyan-500"></div>
      </div>
    );
  }

  const handleAccept = async (questId) => {
    if (onAcceptQuest) {
      await onAcceptQuest(questId);
    }
  };

  return (
    <div className="quests-page p-6 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold text-center mb-8 bg-gradient-to-r from-cyan-400 to-blue-500 text-transparent bg-clip-text">
        🧬 Квесты
      </h2>

      {/* Активный квест */}
      {activeQuest && (
        <div className="active-quest mb-8 p-6 bg-gradient-to-r from-green-900/80 to-emerald-900/60 rounded-xl border border-green-500/40">
          <h3 className="text-2xl font-bold text-white mb-3">⚡ Активный квест</h3>
          <p className="text-green-100">{activeQuest.quest?.description || activeQuest.description}</p>

          {activeQuest.progress && (
            <div className="mt-4">
              <div className="flex justify-between mb-2">
                <span className="text-gray-300">Прогресс:</span>
                <span className="text-green-400 font-bold">{activeQuest.progress}%</span>
              </div>
              <div className="h-3 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-green-500 transition-all duration-500"
                  style={{ width: `${activeQuest.progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Список квестов */}
      <div className="grid gap-6">
        {quests.map(quest => (
          <QuestCard
            key={quest.id}
            quest={quest}
            onAccept={handleAccept}
          />
        ))}
      </div>
    </div>
  );
};

export default QuestsPage;
