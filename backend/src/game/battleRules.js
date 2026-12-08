/**
 * Правила PvP-битв. Победителя определяет сервер (сила ДНК), а не клиент.
 * При равной силе побеждает player1 (детерминированно, чтобы тесты и
 * повторные матчи были предсказуемы).
 */
export const BATTLE_POINTS = {
  winner: 100,
  loser: 25,
};

/**
 * @returns {'player1'|'player2'} победа первого или второго игрока
 */
export function determineWinner(player1Power, player2Power) {
  const p1 = Math.max(0, Math.floor(Number(player1Power) || 0));
  const p2 = Math.max(0, Math.floor(Number(player2Power) || 0));
  return p1 >= p2 ? 'player1' : 'player2';
}
