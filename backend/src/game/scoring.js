/**
 * Игровая экономика: сколько очков даёт событие.
 * Значения зеркалируются во frontend/src/utils/scoring.js — держите в.sync.
 */
export const SCORE_EVENTS = {
  food: 10,          // съел планктон/корм
  predator_hit: -25, // столкновение с хищником (штраф, не ниже 0)
  mutation: 25,       // успешная мутация ДНК
  battle_win: 100,
  battle_loss: 25,    // утешительные очки проигравшему
};

export function scoreDeltaFor(event, count = 1) {
  const delta = SCORE_EVENTS[event];
  if (delta === undefined) return 0;
  const n = Math.max(1, Math.floor(Number(count) || 1));
  return delta * n;
}

/** Новый total_score после применения события (не ниже нуля). */
export function applyScoreEvent(currentTotalScore, event, count = 1) {
  const current = Math.max(0, Math.floor(Number(currentTotalScore) || 0));
  return Math.max(0, current + scoreDeltaFor(event, count));
}
