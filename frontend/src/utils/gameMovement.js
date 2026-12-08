import { useEffect, useRef, useCallback } from 'react';

/**
 * Хук движения игрока стрелками клавиатуры.
 *
 * ВАЖНО для стабильности: position — один и тот же мутабельный объект на
 * всю сессию (resetPosition мутирует .x/.y, а не заменяет объект), а
 * возвращаемые функции стабилизированы через useCallback/useRef. Иначе
 * игровой canvas-effect в App.jsx перезапускался бы на каждый рендер
 * (мерцание/сброс мира при каждом обновлении счёта или жизни).
 */
export const useGameMovement = (initialPosition = { x: 300, y: 50 }) => {
  const stateRef = useRef({
    position: { ...initialPosition },
    dx: 0,
    dy: 0,
    speed: 3,
  });

  // Слушатели нажатия клавиш
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        switch (e.key) {
          case 'ArrowUp': stateRef.current.dy = -stateRef.current.speed; stateRef.current.dx = 0; break;
          case 'ArrowDown': stateRef.current.dy = stateRef.current.speed; stateRef.current.dx = 0; break;
          case 'ArrowLeft': stateRef.current.dx = -stateRef.current.speed; stateRef.current.dy = 0; break;
          case 'ArrowRight': stateRef.current.dx = stateRef.current.speed; stateRef.current.dy = 0; break;
          default: break;
        }
      }
    };

    const handleKeyUp = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        switch (e.key) {
          case 'ArrowUp': case 'ArrowDown': stateRef.current.dy = 0; break;
          case 'ArrowLeft': case 'ArrowRight': stateRef.current.dx = 0; break;
          default: break;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Движение в каждом кадре
  useEffect(() => {
    let animationFrameId;
    const tick = () => {
      stateRef.current.position.x += stateRef.current.dx;
      stateRef.current.position.y += stateRef.current.dy;
      // Ограничение границами canvas (600x580)
      stateRef.current.position.x = Math.max(15, Math.min(585, stateRef.current.position.x));
      stateRef.current.position.y = Math.max(15, Math.min(565, stateRef.current.position.y));
      animationFrameId = requestAnimationFrame(tick);
    };
    animationFrameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  // Стабильная ссылка на мутабельный объект позиции (никогда не меняет identity)
  const position = stateRef.current.position;

  // resetPosition мутирует ТОТ ЖЕ объект — identity position остаётся стабильной
  const resetPosition = useCallback((newPos = { x: 300, y: 50 }) => {
    stateRef.current.position.x = newPos.x;
    stateRef.current.position.y = newPos.y;
    stateRef.current.dx = 0;
    stateRef.current.dy = 0;
  }, []);

  return { position, resetPosition };
};
