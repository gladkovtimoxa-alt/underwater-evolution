import { useState, useEffect, useRef } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import CellKit from './components/CellKit'
import dna from './utils/dna'
import QuestsPage from './pages/QuestsPage'
import ArenaPage from './pages/ArenaPage'
import InventoryPage from './pages/InventoryPage'
import { useGameMovement } from './utils/gameMovement'
import tonConnectModule from './modules/tonConnect'
import './index.css'

function App() {
  const [count, setCount] = useState(0)
  const [score, setScore] = useState(0)
  const [level, setLevel] = useState(1)
  const [coins, setCoins] = useState(0)
  const [isConnected, setIsConnected] = useState(false)
  const [userAddress, setUserAddress] = useState(null)
  const [cellData, setCellData] = useState(null)
  const [page, setPage] = useState('home')
  const [gameStarted, setGameStarted] = useState(false)

  // Canvas ref для отрисовки игры
  const canvasRef = useRef(null)

  // Хук управления клавиатурой
  const { position: playerPosition } = useGameMovement({ x: 300, y: 50 })

  // Инициализация TonConnect при монтировании компонента
  useEffect(() => {
    let tonConnectInstance

    const initTonConnect = async () => {
      try {
        tonConnectInstance = tonConnectModule.initTonConnect()
        console.log('🔧 TonConnect initialized')

        if (tonConnectInstance) {
          // Проверяем, подключен ли уже кошелек
          const wallet = await tonConnectInstance.getWallet()
          if (wallet) {
            setIsConnected(true)
            const address = await tonConnectInstance.getAddress()
            setUserAddress(address)
            console.log('👤 Кошелек уже подключен:', address)

            // Загружаем данные пользователя из API
            try {
              const response = await fetch(`http://localhost:8080/api/users/${address}`)
              if (response.ok) {
                const userData = await response.json()
                setScore(userData.total_score || 0)
                setLevel(userData.level || 1)
              }
            } catch (apiError) {
              console.error('Ошибка загрузки данных пользователя:', apiError)
            }
          }

          // Слушаем изменения статуса подключения
          tonConnectInstance.onStatusChange((wallet) => {
            if (wallet) {
              setIsConnected(true)
              setUserAddress(wallet.account.address)

              fetch(`http://localhost:8080/api/users/${wallet.account.address}`)
                .then(res => res.json())
                .then(data => {
                  setScore(data.total_score || 0)
                  setLevel(data.level || 1)
                })
                .catch(err => console.error('Ошибка загрузки данных:', err))
            } else {
              setIsConnected(false)
              setUserAddress(null)
            }
          })
        }
      } catch (error) {
        console.error('TonConnect init error:', error)
      }
    }

    initTonConnect()

    // Generate initial DNA
    const initialDna = dna.generateDna()
    const validation = dna.validateDna(initialDna)
    console.log('🧬 Сгенерирована ДНК:', validation.valid ? 'успешно' : 'ошибка', '- гены:', initialDna.length)

    if (validation.valid) {
      setCellData({
        genes: initialDna,
        power: dna.calculateCellPower(initialDna),
        stats: dna.getGeneStats(initialDna)
      })
    }

    return () => {
      // Cleanup
    }
  }, [])

  const handleConnectWallet = async () => {
    try {
      tonConnectModule.initTonConnect()
      await tonConnectModule.getTonConnect()?.openModal()
      console.log('🔌 Открыто модальное окно подключения')
    } catch (error) {
      console.error('Ошибка открытия модального окна:', error)
    }
  }

  const handleDisconnectWallet = async () => {
    try {
      await tonConnectModule.getTonConnect()?.logout()
      setIsConnected(false)
      setUserAddress(null)
      console.log('👋 Кошелек отключен')
    } catch (error) {
      console.error('Ошибка отключения:', error)
    }
  }

  const handleLevelUp = () => {
    setCount(prev => prev + 1)
    setScore(prev => prev + 100)

    if (score >= level * 500) {
      setLevel(prev => prev + 1)
    }
  }

  const handleMutateDNA = async () => {
    if (!cellData || !userAddress) return

    const mutatedGenes = cellData.genes.map(gene => dna.mutateGene(gene))
    const validation = dna.validateDna(mutatedGenes)

    if (validation.valid) {
      setCellData({
        genes: mutatedGenes,
        power: dna.calculateCellPower(mutatedGenes),
        stats: dna.getGeneStats(mutatedGenes)
      })

      try {
        await fetch('http://localhost:8080/api/dna/mutate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ walletAddress: userAddress })
        })
        console.log('🧬 ДНК мутировала и сохранена')
      } catch (error) {
        console.error('Ошибка сохранения мутации:', error)
      }
    } else {
      console.error('Ошибка валидации после мутации:', validation.errors)
    }
  }

  const handleSaveStats = async () => {
    if (!userAddress) return

    try {
      const response = await fetch(`http://localhost:8080/api/users/${userAddress}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          balance: coins,
          level,
          totalScore: score
        })
      })

      if (response.ok) {
        console.log('Stats saved successfully')
      }
    } catch (error) {
      console.error('Error saving stats:', error)
    }
  }

  const handleStartGame = () => {
    setGameStarted(true)
    setPage('home')
  }

  // Отрисовка игры на canvas
  useEffect(() => {
    if (!gameStarted || !canvasRef.current) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    const draw = () => {
      // Очистка
      ctx.fillStyle = '#16213e'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // Рисуем игрока (круг)
      ctx.fillStyle = '#4ecca3'
      ctx.beginPath()
      ctx.arc(playerPosition.x, playerPosition.y, 15, 0, Math.PI * 2)
      ctx.fill()

      // Стены лабиринта
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#0f3460'
        ctx.fillRect(50 + i * 100, 100 + Math.random() * 200, 20, 100)
      }

      // Отображение адреса кошелька
      if (userAddress) {
        ctx.fillStyle = '#ffffff'
        ctx.font = '14px Arial'
        ctx.fillText(`Кошелек: ${userAddress.slice(0, 8)}...`, 10, canvas.height - 20)
      }

      requestAnimationFrame(draw)
    }

    draw()
  }, [gameStarted, playerPosition.x, playerPosition.y, userAddress])

  // Контент в зависимости от текущей страницы
  const renderContent = () => {
    switch (page) {
      case 'home':
        return (
          <>
            {/* Game Stats */}
            <section className="stats">
              <div className="stat-item">
                <span>Счёт: {score}</span>
              </div>
              <div className="stat-item">
                <span>Уровень: {level}</span>
              </div>
              <div className="stat-item">
                <span>Жизни: {count}</span>
              </div>
              <div className="stat-item">
                <span>Кошелёк: {userAddress ? '✓' : '✗'}</span>
              </div>
            </section>

            {/* Game Canvas */}
            {gameStarted && (
              <canvas
                id="game-canvas"
                ref={canvasRef}
                width={600}
                height={580}
                style={{
                  display: 'block',
                  margin: '20px auto',
                  border: '2px solid #4ecca3',
                  borderRadius: '8px'
                }}
              />
            )}

            {!gameStarted && (
              <div style={{ textAlign: 'center', marginTop: '20px' }}>
                <button
                  onClick={handleStartGame}
                  style={{
                    padding: '15px 30px',
                    backgroundColor: '#4ecca3',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '18px'
                  }}
                >
                  🎮 Начать игру
                </button>
              </div>
            )}

            {/* Actions */}
            <section className="actions">
              <button onClick={handleMutateDNA} style={{
                padding: '10px 20px',
                backgroundColor: '#FF9800',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                marginRight: '10px'
              }}>
                🧬 Мутация ДНК
              </button>
              <button onClick={handleSaveStats} style={{
                padding: '10px 20px',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}>
                💾 Сохранить
              </button>
            </section>

            {/* Navigation buttons */}
            <div className="page-nav mt-6 grid grid-cols-2 gap-4">
              <button onClick={() => setPage('quests')} style={{
                padding: '15px',
                backgroundColor: '#9C27B0',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}>
                🧬 Квесты
              </button>
              <button onClick={() => setPage('arena')} style={{
                padding: '15px',
                backgroundColor: '#F44336',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}>
                ⚔️ Арена
              </button>
              <button onClick={() => setPage('inventory')} style={{
                padding: '15px',
                backgroundColor: '#673AB7',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}>
                🧬 Инвентарь
              </button>
            </div>

            {/* Game instructions */}
            <div style={{ textAlign: 'center', marginTop: '20px', color: '#aaa' }}>
              <p>Управление: стрелки клавиатуры</p>
              <p>Цель: избегайте стен, наберите больше очков!</p>
            </div>
          </>
        )
      case 'quests':
        return (
          <QuestsPage
            walletAddress={userAddress}
            onAcceptQuest={async (questId) => {
              if (!userAddress) return
              try {
                const response = await fetch('http://localhost:8080/api/quests/accept', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ walletAddress: userAddress, questId })
                })
                if (response.ok) {
                  console.log('Квест принят')
                }
              } catch (error) {
                console.error('Ошибка принятия квеста:', error)
              }
            }}
          />
        )
      case 'arena':
        return (
          <ArenaPage
            walletAddress={userAddress}
            queue={[]}
            onEnqueue={async () => {}}
            onLeaveQueue={async () => {}}
          />
        )
      case 'inventory':
        return (
          <InventoryPage
            dna={cellData}
            onMutate={handleMutateDNA}
          />
        )
      default:
        return null
    }
  }

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <h1>Подводный эволюционный лабиринт</h1>
        {userAddress && <p className="wallet-address">{userAddress.slice(0, 8)}...{userAddress.slice(-6)}</p>}
      </header>

      {/* Main content */}
      <main className="content">
        {!isConnected ? (
          <section className="wallet-section">
            <div className="wallet-connect">
              <button
                id="ton-connect-button"
                onClick={handleConnectWallet}
                style={{
                  padding: '15px 30px',
                  backgroundColor: '#0098EA',
                  color: 'white',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  fontSize: '18px'
                }}
              >
                🔌 Подключить TON‑кошелёк
              </button>
            </div>
          </section>
        ) : (
          <div className="page-content">
            {renderContent()}
            {/* Disconnect button */}
            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <button onClick={handleDisconnectWallet} style={{
                padding: '10px 20px',
                backgroundColor: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}>
                🚪 Отключить кошелёк
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer with navigation - only show when connected and not on home page */}
      {isConnected && gameStarted && (
        <footer className="bottom-nav">
          <button onClick={() => setPage('home')} className={page === 'home' ? 'active' : ''}>
            🏠 Главная
          </button>
          <button onClick={() => setPage('quests')} className={page === 'quests' ? 'active' : ''}>
            🧬 Квесты
          </button>
          <button onClick={() => setPage('arena')} className={page === 'arena' ? 'active' : ''}>
            ⚔️ Арена
          </button>
          <button onClick={() => setPage('inventory')} className={page === 'inventory' ? 'active' : ''}>
            🧬 Инвентарь
          </button>
        </footer>
      )}
    </div>
  )
}

export default App
