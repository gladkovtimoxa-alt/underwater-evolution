import { useEffect, useRef } from 'react';

export const useGameMovement = (initialPosition = { x: 300, y: 50 }) => {
  const stateRef = useRef({
    position: { ...initialPosition },
    dx: 0,
    dy: 0,
    speed: 3
  });

  // Слушатели нажатия клавиш
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();

        switch (e.key) {
          case 'ArrowUp':
            stateRef.current.dy = -stateRef.current.speed;
            stateRef.current.dx = 0;
            break;
          case 'ArrowDown':
            stateRef.current.dy = stateRef.current.speed;
            stateRef.current.dx = 0;
            break;
          case 'ArrowLeft':
            stateRef.current.dx = -stateRef.current.speed;
            stateRef.current.dy = 0;
            break;
          case 'ArrowRight':
            stateRef.current.dx = stateRef.current.speed;
            stateRef.current.dy = 0;
            break;
        }
      }
    };

    const handleKeyUp = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        switch (e.key) {
          case 'ArrowUp':
          case 'ArrowDown':
            stateRef.current.dy = 0;
            break;
          case 'ArrowLeft':
          case 'ArrowRight':
            stateRef.current.dx = 0;
            break;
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

  const getPosition = () => stateRef.current.position;

  const resetPosition = (newPos = { x: 300, y: 50 }) => {
    stateRef.current.position = { ...newPos };
    stateRef.current.dx = 0;
    stateRef.current.dy = 0;
  };

  return { position: getPosition(), resetPosition };
};
