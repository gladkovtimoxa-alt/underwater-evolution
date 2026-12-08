/**
 * DNA-генератор для Underwater Evolution
 * Генерирует и проверяет набор генов клетки
 */

// Типы генов
export type GeneType = 'habitat' | 'food' | 'predator' | 'apex' | 'bonus';

// Информация о гене
export interface GeneInfo {
  id: string;
  name: string;
  power: number;
  type: GeneType;
  mutationId?: number;
}

// Статистика по типам генов
export interface GeneStats {
  predator?: number;
  food?: number;
  habitat?: number;
  apex?: number;
  bonus?: number;
}

// Правила валидации
export const VALIDATION_RULES = {
  MAX_PREDATORS: 2,
  MIN_FOOD_SOURCES: 1,
  MAX_TOTAL_GENES: 8,
  MIN_TOTAL_GENES: 5
} as const;

// Доступные типы генов с параметрами
export const GENE_TYPES: Record<string, GeneInfo> = {
  FLOOR: { id: 'floor', name: 'Дно', power: 1, type: 'habitat' },
  PLANKTON: { id: 'plankton', name: 'Планктон', power: 2, type: 'food' },
  ALGAE: { id: 'algae', name: 'Водоросли', power: 3, type: 'food' },
  INVERT: { id: 'invert', name: 'Беспозвоночные', power: 4, type: 'food' },
  FISH_SMALL: { id: 'fish_small', name: 'Малая рыба', power: 5, type: 'food' },
  FISH_PREDATOR: { id: 'fish_predator', name: 'Хищная рыба', power: 6, type: 'predator' },
  OCTOPUS: { id: 'octopus', name: 'Осьминог', power: 7, type: 'predator' },
  SHARK: { id: 'shark', name: 'Акула', power: 8, type: 'predator' },
  WHALE: { id: 'whale', name: 'Кит', power: 9, type: 'apex' },
  NUTRIENT: { id: 'nutrient', name: 'Нутриент', power: 10, type: 'bonus' }
};

/**
 * Генерирует случайный набор генов (от 5 до 8 штук)
 */
export function generateDna(): GeneInfo[] {
  const geneCount = Math.floor(Math.random() * (VALIDATION_RULES.MAX_TOTAL_GENES - VALIDATION_RULES.MIN_TOTAL_GENES + 1)) + VALIDATION_RULES.MIN_TOTAL_GENES;

  const genes: GeneInfo[] = [];
  const predatorCount = Math.min(
    Math.floor(Math.random() * (VALIDATION_RULES.MAX_PREDATORS + 1)),
    geneCount - VALIDATION_RULES.MIN_FOOD_SOURCES
  );
  const foodSourcesCount = geneCount - predatorCount;

  // Добавляем хищные гены
  const predators = Object.values(GENE_TYPES).filter(g => g.type === 'predator');
  for (let i = 0; i < predatorCount; i++) {
    const randomPredator = predators[Math.floor(Math.random() * predators.length)];
    genes.push({ ...randomPredator, mutationId: Date.now() + i });
  }

  // Добавляем источники пищи
  const foodSources = Object.values(GENE_TYPES).filter(g => g.type === 'food');
  for (let i = 0; i < foodSourcesCount - 1; i++) {
    const randomFood = foodSources[Math.floor(Math.random() * foodSources.length)];
    genes.push({ ...randomFood, mutationId: Date.now() + geneCount + i });
  }

  // Добавляем базовый ген (обязательно)
  const baseGene = GENE_TYPES.FLOOR;
  genes.push({ ...baseGene, mutationId: Date.now() + geneCount + foodSourcesCount });

  return shuffleArray(genes);
}

/**
 * Проверяет валидность набора генов
 */
export function validateDna(genes: GeneInfo[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!genes || !Array.isArray(genes)) {
    return { valid: false, errors: ['Гены должны быть массивом'] };
  }

  // Проверка количества генов
  if (genes.length < VALIDATION_RULES.MIN_TOTAL_GENES) {
    errors.push(`Минимум ${VALIDATION_RULES.MIN_TOTAL_GENES} генов`);
  }

  if (genes.length > VALIDATION_RULES.MAX_TOTAL_GENES) {
    errors.push(`Максимум ${VALIDATION_RULES.MAX_TOTAL_GENES} генов`);
  }

  // Подсчёт типов генов
  const predatorCount = genes.filter(g => g.type === 'predator').length;
  if (predatorCount > VALIDATION_RULES.MAX_PREDATORS) {
    errors.push(`Максимум ${VALIDATION_RULES.MAX_PREDATORS} хищных гена(ов)`);
  }

  const foodSourcesCount = genes.filter(g => g.type === 'food').length;
  if (foodSourcesCount < VALIDATION_RULES.MIN_FOOD_SOURCES) {
    errors.push(`Минимум ${VALIDATION_RULES.MIN_FOOD_SOURCES} источника(ов) пищи`);
  }

  // Проверка уникальности mutationId
  const mutationIds = genes.map(g => g.mutationId);
  if (new Set(mutationIds).size !== mutationIds.length) {
    errors.push('mutationId должны быть уникальны');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Применяет мутацию к гену (случайное изменение параметра)
 */
export function mutateGene(gene: GeneInfo, mutationChance: number = 0.15): GeneInfo {
  if (Math.random() > mutationChance) {
    return { ...gene, mutationId: Date.now() };
  }

  const mutationTypes: ('power_up' | 'type_change' | 'id_update')[] = ['power_up', 'type_change', 'id_update'];
  const mutationType = mutationTypes[Math.floor(Math.random() * mutationTypes.length)];

  switch (mutationType) {
    case 'power_up':
      return {
        ...gene,
        power: Math.min(10, gene.power + 1),
        mutationId: Date.now()
      };
    case 'type_change': {
      const newType = Object.values(GENE_TYPES).find(g => g.type === gene.type && g.id !== gene.id);
      if (newType) {
        return { ...newType, mutationId: Date.now() };
      }
      return { ...gene, mutationId: Date.now() };
    }
    default:
      return { ...gene, mutationId: Date.now() };
  }
}

/**
 * Смешивает гены двух родителей (кросс-овер)
 */
export function crossoverDna(parent1: GeneInfo[], parent2: GeneInfo[]): GeneInfo[] {
  const childGenes: GeneInfo[] = [];

  // Берём по половине генов от каждого родителя
  for (let i = 0; i < Math.floor(VALIDATION_RULES.MIN_TOTAL_GENES / 2); i++) {
    if (i < parent1.length) {
      childGenes.push({ ...parent1[i], mutationId: Date.now() });
    }
    if (i < parent2.length && childGenes.length < VALIDATION_RULES.MAX_TOTAL_GENES) {
      childGenes.push({ ...parent2[i], mutationId: Date.now() });
    }
  }

  // Заполняем до минимального количества, если нужно
  while (childGenes.length < VALIDATION_RULES.MIN_TOTAL_GENES) {
    const randomParent = Math.random() > 0.5 ? parent1 : parent2;
    if (randomParent.length > childGenes.length - Math.floor(VALIDATION_RULES.MIN_TOTAL_GENES / 2)) {
      childGenes.push({
        ...randomParent[childGenes.length % randomParent.length],
        mutationId: Date.now()
      });
    } else {
      break;
    }
  }

  return validateDna(childGenes).valid ? childGenes : generateDna();
}

/**
 * Перемешивает массив (алгоритм Фишера-Йейтса)
 */
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Получить список всех доступных генов
 */
export function getAllGeneTypes(): GeneInfo[] {
  return Object.values(GENE_TYPES);
}

/**
 * Вычисляет общую силу клетки (сумма power всех генов)
 */
export function calculateCellPower(genes: GeneInfo[]): number {
  return genes.reduce((sum, gene) => sum + (gene.power ?? 0), 0);
}

/**
 * Получить статистику по типам генов
 */
export function getGeneStats(genes: GeneInfo[]): GeneStats {
  const stats: GeneStats = {};

  for (const gene of genes) {
    if (!stats[gene.type]) {
      stats[gene.type] = 0;
    }
    stats[gene.type] = (stats[gene.type] ?? 0) + 1;
  }

  return stats;
}

export default {
  generateDna,
  validateDna,
  mutateGene,
  crossoverDna,
  getAllGeneTypes,
  calculateCellPower,
  getGeneStats,
  GENE_TYPES,
  VALIDATION_RULES
};
