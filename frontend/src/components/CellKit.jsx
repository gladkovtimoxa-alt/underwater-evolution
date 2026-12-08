import { useState, useEffect } from 'react';

const CellKit = ({ onClick, className = '' }) => {
  const [dnaData, setDnaData] = useState(null);
  const [isMutating, setIsMutating] = useState(false);

  // Генерация ДНК при монтировании компонента
  useEffect(() => {
    import('../utils/dna').then(dnaModule => {
      const dna = dnaModule.default;
      const initialDna = dna.generateDna();
      const validation = dna.validateDna(initialDna);

      if (validation.valid) {
        setDnaData({
          genes: initialDna,
          power: dna.calculateCellPower(initialDna),
          stats: dna.getGeneStats(initialDna)
        });
      } else {
        console.error('Валидация ДНК не удалась:', validation.errors);
      }
    }).catch(err => {
      console.error('Ошибка загрузки DNA модуля:', err);
    });
  }, []);

  // Обработчик мутации
  const handleMutate = () => {
    if (!dnaData || isMutating) return;

    setIsMutating(true);

    import('../utils/dna').then(dnaModule => {
      setTimeout(() => {
        const mutatedGenes = dnaData.genes.map(gene => dnaModule.default.mutateGene(gene));
        setDnaData({
          genes: mutatedGenes,
          power: dnaModule.default.calculateCellPower(mutatedGenes),
          stats: dnaModule.default.getGeneStats(mutatedGenes)
        });
        setIsMutating(false);
      }, 600);
    }).catch(err => {
      console.error('Ошибка загрузки DNA модуля:', err);
    });
  };

  // Формирование отображения генов
  const getGeneIcon = (geneId) => {
    switch (geneId) {
      case 'floor': return '🌊';
      case 'plankton': return '💧';
      case 'algae': return '🌿';
      case 'invert': return '🐚';
      case 'fish_small': return '🐟';
      case 'fish_predator': return '🦈';
      case 'octopus': return '🐙';
      case 'shark': return '🐠';
      case 'whale': return '🐋';
      case 'nutrient': return '💎';
      default: return '🦠';
    }
  };

  const renderGenes = () => {
    if (!dnaData) return null;

    return (
      <div className="genes-container">
        {dnaData.genes.slice(0, 5).map((gene, index) => (
          <div key={index} className={`gene gene-${gene.type}`} title={`${gene.name} (сила: ${gene.power})`}>
            <span className="gene-icon">{getGeneIcon(gene.id)}</span>
            <span className="gene-power">{gene.power}</span>
          </div>
        ))}
      </div>
    );
  };

  // Класс для анимации мутации
  const mutationClass = isMutating ? 'mutating' : '';

  return (
    <div className={`cell-kit ${className} ${mutationClass}`} onClick={onClick}>
      <div className="cell-inner">
        {dnaData && (
          <>
            <div className="cell-content">
              <div className="cell-stats">
                <span className="stat-item">Сила: {dnaData.power}</span>
                <button
                  type="button"
                  className="mutate-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMutate();
                  }}
                  disabled={isMutating}
                >
                  {isMutating ? 'Мутация...' : ' mutate '}
                </button>
              </div>

              <div className="genes-display">
                <span className="genes-label">Гены:</span>
                {renderGenes()}
              </div>

              <div className="dna-stats">
                <span>Хищники: {dnaData.stats.predator || 0}</span>
                <span>Пища: {dnaData.stats.food || 0}</span>
                <span>Обитание: {dnaData.stats.habitat || 0}</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CellKit;
