/**
 * DNA-генератор для Underwater Evolution (backend, JS-порт frontend/src/utils/dna.ts).
 * Генерирует и проверяет набор генов клетки.
 *
 * ВАЖНО: это зеркало frontend/src/utils/dna.ts — правки логики вносить в оба файла.
 */

// Типы генов: habitat | food | predator | apex | bonus
export const VALIDATION_RULES = {
  MAX_PREDATORS: 2,
  MIN_FOOD_SOURCES: 1,
  MAX_TOTAL_GENES: 8,
  MIN_TOTAL_GENES: 5,
};

// Доступные типы генов с параметрами
export const GENE_TYPES = {
  FLOOR: { id: 'floor', name: 'Дно', power: 1, type: 'habitat' },
  PLANKTON: { id: 'plankton', name: 'Планктон', power: 2, type: 'food' },
  ALGAE: { id: 'algae', name: 'Водоросли', power: 3, type: 'food' },
  INVERT: { id: 'invert', name: 'Беспозвоночные', power: 4, type: 'food' },
  FISH_SMALL: { id: 'fish_small', name: 'Малая рыба', power: 5, type: 'food' },
  FISH_PREDATOR: { id: 'fish_predator', name: 'Хищная рыба', power: 6, type: 'predator' },
  OCTOPUS: { id: 'octopus', name: 'Осьминог', power: 7, type: 'predator' },
  SHARK: { id: 'shark', name: 'Акула', power: 8, type: 'predator' },
  WHALE: { id: 'whale', name: 'Кит', power: 9, type: 'apex' },
  NUTRIENT: { id: 'nutrient', name: 'Нутриент', power: 10, type: 'bonus' },
};

function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Уникальный монотонно возрастающий mutationId.
 * Date.now() сам по себе НЕ годится: при мутации нескольких генов
 * в одном миллисекунде получались одинаковые id -> провал валидации.
 */
let lastMutationId = 0;
function nextMutationId() {
  const id = Math.max(Date.now(), lastMutationId + 1);
  lastMutationId = id;
  return id;
}

/**
 * Генерирует случайный набор генов (от MIN_TOTAL_GENES до MAX_TOTAL_GENES).
 */
export function generateDna() {
  const { MAX_TOTAL_GENES, MIN_TOTAL_GENES, MIN_FOOD_SOURCES, MAX_PREDATORS } = VALIDATION_RULES;
  const geneCount =
    Math.floor(Math.random() * (MAX_TOTAL_GENES - MIN_TOTAL_GENES + 1)) + MIN_TOTAL_GENES;

  const genes = [];
  const predatorCount = Math.min(
    Math.floor(Math.random() * (MAX_PREDATORS + 1)),
    geneCount - MIN_FOOD_SOURCES
  );
  const foodSourcesCount = geneCount - predatorCount;

  // Хищные гены
  const predators = Object.values(GENE_TYPES).filter((g) => g.type === 'predator');
  for (let i = 0; i < predatorCount; i++) {
    const randomPredator = predators[Math.floor(Math.random() * predators.length)];
    genes.push({ ...randomPredator, mutationId: nextMutationId() });
  }

  // Источники пищи
  const foodSources = Object.values(GENE_TYPES).filter((g) => g.type === 'food');
  for (let i = 0; i < foodSourcesCount - 1; i++) {
    const randomFood = foodSources[Math.floor(Math.random() * foodSources.length)];
    genes.push({ ...randomFood, mutationId: nextMutationId() });
  }

  // Базовый ген (обязательно)
  genes.push({ ...GENE_TYPES.FLOOR, mutationId: nextMutationId() });

  return shuffleArray(genes);
}

/**
 * Проверяет валидность набора генов.
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateDna(genes) {
  const errors = [];

  if (!genes || !Array.isArray(genes)) {
    return { valid: false, errors: ['Гены должны быть массивом'] };
  }

  if (genes.length < VALIDATION_RULES.MIN_TOTAL_GENES) {
    errors.push(`Минимум ${VALIDATION_RULES.MIN_TOTAL_GENES} генов`);
  }
  if (genes.length > VALIDATION_RULES.MAX_TOTAL_GENES) {
    errors.push(`Максимум ${VALIDATION_RULES.MAX_TOTAL_GENES} генов`);
  }

  const predatorCount = genes.filter((g) => g.type === 'predator').length;
  if (predatorCount > VALIDATION_RULES.MAX_PREDATORS) {
    errors.push(`Максимум ${VALIDATION_RULES.MAX_PREDATORS} хищных гена(ов)`);
  }

  const foodSourcesCount = genes.filter((g) => g.type === 'food').length;
  if (foodSourcesCount < VALIDATION_RULES.MIN_FOOD_SOURCES) {
    errors.push(`Минимум ${VALIDATION_RULES.MIN_FOOD_SOURCES} источника(ов) пищи`);
  }

  const mutationIds = genes.map((g) => g.mutationId);
  if (new Set(mutationIds).size !== mutationIds.length) {
    errors.push('mutationId должны быть уникальны');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Применяет мутацию к гену (случайное изменение параметра).
 */
export function mutateGene(gene, mutationChance = 0.15) {
  if (Math.random() > mutationChance) {
    return { ...gene, mutationId: nextMutationId() };
  }

  const mutationTypes = ['power_up', 'type_change', 'id_update'];
  const mutationType = mutationTypes[Math.floor(Math.random() * mutationTypes.length)];

  switch (mutationType) {
    case 'power_up':
      return { ...gene, power: Math.min(10, gene.power + 1), mutationId: nextMutationId() };
    case 'type_change': {
      const newType = Object.values(GENE_TYPES).find(
        (g) => g.type === gene.type && g.id !== gene.id
      );
      if (newType) {
        return { ...newType, mutationId: nextMutationId() };
      }
      return { ...gene, mutationId: nextMutationId() };
    }
    default:
      return { ...gene, mutationId: nextMutationId() };
  }
}

/**
 * Смешивает гены двух родителей (кросс-овер).
 */
export function crossoverDna(parent1, parent2) {
  const childGenes = [];

  for (let i = 0; i < Math.floor(VALIDATION_RULES.MIN_TOTAL_GENES / 2); i++) {
    if (i < parent1.length) {
      childGenes.push({ ...parent1[i], mutationId: nextMutationId() });
    }
    if (i < parent2.length && childGenes.length < VALIDATION_RULES.MAX_TOTAL_GENES) {
      childGenes.push({ ...parent2[i], mutationId: nextMutationId() });
    }
  }

  while (childGenes.length < VALIDATION_RULES.MIN_TOTAL_GENES) {
    const randomParent = Math.random() > 0.5 ? parent1 : parent2;
    if (randomParent.length > childGenes.length - Math.floor(VALIDATION_RULES.MIN_TOTAL_GENES / 2)) {
      childGenes.push({
        ...randomParent[childGenes.length % randomParent.length],
        mutationId: nextMutationId(),
      });
    } else {
      break;
    }
  }

  return validateDna(childGenes).valid ? childGenes : generateDna();
}

/** Список всех доступных генов. */
export function getAllGeneTypes() {
  return Object.values(GENE_TYPES);
}

/** Общая сила клетки (сумма power всех генов). */
export function calculateCellPower(genes) {
  return genes.reduce((sum, gene) => sum + (gene.power ?? 0), 0);
}

/** Статистика по типам генов. */
export function getGeneStats(genes) {
  const stats = {};
  for (const gene of genes) {
    if (!stats[gene.type]) stats[gene.type] = 0;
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
  VALIDATION_RULES,
};
