/**
 * Правила квестов: какое игровое событие продвигает какой квест.
 */
export const QUEST_EVENT_MAP = {
  food: 'food',
  predator_hit: 'predator',
  mutation: 'mutation',
  battle_win: 'battle_win',
  battle_loss: null, // проигрыш не продвигает квесты
};

/** Процент прогресса квеста (0..100) по количеству засчитанных событий. */
export function computeQuestProgress(eventsCount, targetCount) {
  const target = Math.max(1, Math.floor(Number(targetCount) || 1));
  const events = Math.max(0, Math.floor(Number(eventsCount) || 0));
  return Math.min(100, Math.round((events / target) * 100));
}

export function isQuestComplete(progressPercent) {
  return progressPercent >= 100;
}
