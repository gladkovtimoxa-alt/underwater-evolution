/**
 * Единая формула уровней (server-authoritative).
 * Уровень = floor(total_score / LEVEL_STEP) + 1.
 * Один источник истины и для бэкенда, и для комментариев/документации.
 */
export const LEVEL_STEP = 500;

export function levelForScore(totalScore) {
  const score = Math.max(0, Math.floor(Number(totalScore) || 0));
  return Math.floor(score / LEVEL_STEP) + 1;
}
