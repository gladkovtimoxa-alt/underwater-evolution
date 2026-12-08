import React, { useState, useEffect, useRef } from 'react';
import { useTonConnect } from '@tonconnect/ui-react';
import './style.css';

function App() {
  const canvasRef = useRef(null);
  const [gameStarted, setGameStarted] = useState(false);

  // Хук TON Connect
  const { connected, accountAddress, ton } = useTonConnect();

  // Объект движения (используем ref для доступа внутри эффектов)
  const movementStateRef = useRef({
    x: 300,
    y: 50,
    dx: 0,
    dy: 0,
    speed: 3
  });

  // Слушатели клавиатуры
  useEffect(() => {
    if (!gameStarted) return;

    const handleKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();

        switch (e.key) {
          case 'ArrowUp':
            movementStateRef.current.dy = -movementStateRef.current.speed;
            movementStateRef.current.dx = 0;
            break;
          case 'ArrowDown':
            movementStateRef.current.dy = movementStateRef.current.speed;
            movementStateRef.current.dx = 0;
            break;
          case 'ArrowLeft':
            movementStateRef.current.dx = -movementStateRef.current.speed;
            movementStateRef.current.dy = 0;
            break;
          case 'ArrowRight':
            movementStateRef.current.dx = movementStateRef.current.speed;
            movementStateRef.current.dy = 0;
            break;
        }
      }
    };

    const handleKeyUp = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        switch (e.key) {
          case 'ArrowUp':
          case 'ArrowDown':
            movementStateRef.current.dy = 0;
            break;
          case 'ArrowLeft':
          case 'ArrowRight':
            movementStateRef.current.dx = 0;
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
  }, [gameStarted]);

  // Игровой цикл (движение)
  useEffect(() => {
    if (!gameStarted) return;

    let animationFrameId;

    const tick = () => {
      movementStateRef.current.x += movementStateRef.current.dx;
      movementStateRef.current.y += movementStateRef.current.dy;

      // Ограничение границами canvas
      movementStateRef.current.x = Math.max(15, Math.min(585, movementStateRef.current.x));
      movementStateRef.current.y = Math.max(15, Math.min(565, movementStateRef.current.y));

      animationFrameId = requestAnimationFrame(tick);
    };

    tick();

    return () => cancelAnimationFrame(animationFrameId);
  }, [gameStarted]);

  // Отрисовка на canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    // Очистка
    ctx.fillStyle = '#16213e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (gameStarted) {
      // Рисуем игрока (круг)
      ctx.fillStyle = '#4ecca3';
      ctx.beginPath();
      ctx.arc(movementStateRef.current.x, movementStateRef.current.y, 15, 0, Math.PI * 2);
      ctx.fill();

      // Стены лабиринта
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#0f3460';
        ctx.fillRect(50 + i * 100, 100 + Math.random() * 200, 20, 100);
      }

      // Отображение адреса кошелька (если подключен)
      if (connected && accountAddress) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px Arial';
        ctx.fillText(`Wallet: ${accountAddress.slice(0, 8)}...${accountAddress.slice(-6)}`, 10, canvas.height - 20);
      }
    }

  }, [gameStarted, connected, accountAddress]);

  const handleStartGame = () => {
    setGameStarted(true);
    movementStateRef.current.x = 300;
    movementStateRef.current.y = 50;
    movementStateRef.current.dx = 0;
    movementStateRef.current.dy = 0;
  };

  const handleNewGame = () => {
    setGameStarted(false);
    movementStateRef.current.x = 300;
    movementStateRef.current.y = 50;
    movementStateRef.current.dx = 0;
    movementStateRef.current.dy = 0;
  };

  return (
    <div className="app-container">
      {!gameStarted ? (
        <div className="start-screen">
          <h1>Подводный эволюционный лабиринт</h1>

          {/* TON Connect UI */}
          <div className="tonconnect-container">
            {connected && accountAddress ? (
              <p className="wallet-info">Кошелек подключен: {accountAddress.slice(0, 8)}...{accountAddress.slice(-6)}</p>
            ) : (
              <button onClick={() => ton?.openModal()} className="btn ton-btn">
                🔌 Подключить TON-кошелёк
              </button>
            )}
          </div>

          <button onClick={handleStartGame} className="btn">Начать игру</button>
          <p className="instructions">Используйте стрелки для управления подводным корабликом!</p>
        </div>
      ) : (
        <>
          <canvas id="gameCanvas" ref={canvasRef} width="600" height="580"></canvas>
          <div className="controls">
            <button onClick={handleNewGame} className="btn">Новая игра</button>
          </div>
        </>
      )}
    </div>
  );
}

export default App;
