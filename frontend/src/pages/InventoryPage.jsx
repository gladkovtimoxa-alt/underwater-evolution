import { useState, useEffect } from 'react';

const GeneCard = ({ gene, index }) => {
  const geneIcons = {
    habitat: ['🌊', '🌊', ' coral reef'],
    food: ['💧', '🌿', '🐚', '🐟'],
    predator: ['🦈', '🐙', '🐠'],
    apex: ['🐋', '🦈']
  };

  // Получаем иконку для типа гена
  const getGeneIcon = (type) => {
    if (geneIcons[type]) {
      return geneIcons[type][index % geneIcons[type].length];
    }
    return '🧬';
  };

  return (
    <div className="gene-card bg-gradient-to-br from-purple-900/60 to-blue-800/40 rounded-lg p-4 backdrop-blur-md border border-purple-500/30 hover:border-purple-400 transition-all duration-200 transform hover:scale-105 shadow-lg">
      <div className="gene-icon flex justify-center mb-3 text-4xl">
        {getGeneIcon(gene.type)}
      </div>
      <h4 className="text-sm font-bold text-white mb-1 truncate" title={gene.name}>
        {gene.name}
      </h4>
      <p className="text-xs text-gray-400 mb-3">{gene.description}</p>

      {/* Сила гена */}
      <div className="flex justify-between items-center">
        <span className="text-xs text-purple-400 font-semibold">Сила: {gene.power}</span>
        <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
          gene.type === 'apex' ? 'bg-red-500/30 text-red-400 border border-red-500/50' :
          gene.type === 'predator' ? 'bg-orange-500/30 text-orange-400 border border-orange-500/50' :
          gene.type === 'food' ? 'bg-green-500/30 text-green-400 border border-green-500/50' :
          'bg-blue-500/30 text-blue-400 border border-blue-500/50'
        }`}>
          {gene.type}
        </span>
      </div>
    </div>
  );
};

const InventoryPage = ({ dna, onMutate }) => {
  const [genes, setGenes] = useState([]);
  const [stats, setStats] = useState({});
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    if (dna?.genes) {
      setGenes(dna.genes);
      setStats(dna.stats || {});
    }
  }, [dna]);

  const handleMutate = async () => {
    setIsMutating(true);
    try {
      await onMutate();
    } catch (error) {
      console.error('Ошибка мутации:', error);
    } finally {
      setIsMutating(false);
    }
  };

  // Группируем гены по типу
  const genesByType = genes.reduce((acc, gene) => {
    if (!acc[gene.type]) acc[gene.type] = [];
    acc[gene.type].push(gene);
    return acc;
  }, {});

  // Суммируем статистику
  const totalPower = dna?.power || 0;

  return (
    <div className="inventory-page p-6 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold text-center mb-8 bg-gradient-to-r from-purple-500 to-pink-500 text-transparent bg-clip-text">
        🧬 Инвентарь генов
      </h2>

      {/* Статистика ДНК */}
      <div className="dna-stats p-6 bg-gradient-to-br from-gray-900/80 to-black/40 rounded-xl border border-cyan-500/30 mb-8">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-bold text-white">Общая сила клетки</h3>
          <span className="text-4xl font-black text-cyan-400">{totalPower}</span>
        </div>

        {/* Статистика по типам */}
        {Object.keys(stats).length > 0 && (
          <div className="stats-grid grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(stats).map(([type, count]) => (
              <div key={type} className="stat-item p-3 bg-white/5 rounded-lg text-center">
                <span className={`block text-[10px] font-bold mb-1 uppercase ${
                  type === 'apex' ? 'text-red-400' :
                  type === 'predator' ? 'text-orange-400' :
                  type === 'food' ? 'text-green-400' : 'text-blue-400'
                }`}>
                  {type}
                </span>
                <span className="block text-xl font-bold text-white">{count}</span>
              </div>
            ))}
          </div>
        )}

        {/* Кнопка мутации */}
        <button
          onClick={handleMutate}
          disabled={isMutating || !dna?.genes}
          className={`w-full mt-6 py-3 px-6 rounded-lg font-bold transition-all duration-200 flex justify-center items-center gap-2 ${
            isMutating
              ? 'bg-gray-700 text-gray-400 cursor-wait'
              : dna?.genes
                ? 'bg-gradient-to-r from-orange-500 to-yellow-600 hover:from-orange-400 hover:to-yellow-500 text-white shadow-lg shadow-orange-500/30'
                : 'bg-gray-800 text-gray-500 cursor-not-allowed'
          }`}
        >
          {isMutating ? (
            <>
              <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></span>
              Мутирование...
            </>
          ) : (
            <>
              🧬 Мутация ДНК
            </>
          )}
        </button>
      </div>

      {/* Гены по категориям */}
      <div className="genes-by-type space-y-6">
        {Object.entries(genesByType).map(([type, typeGenes]) => (
          <div key={type} className="gene-category">
            <h3 className={`text-lg font-bold mb-4 uppercase ${
              type === 'apex' ? 'text-red-500' :
              type === 'predator' ? 'text-orange-500' :
              type === 'food' ? 'text-green-500' : 'text-blue-500'
            }`}>
              {type} ({typeGenes.length})
            </h3>
            <div className="genes-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {typeGenes.map((gene, index) => (
                <GeneCard key={index} gene={gene} index={index} />
              ))}
            </div>
          </div>
        ))}

        {/* Если генов нет */}
        {genes.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <p>Инвентарь пуст. Генерация начальной ДНК...</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default InventoryPage;
