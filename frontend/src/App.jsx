import { useState, useEffect, useRef, useCallback } from 'react'
import api, { ApiError } from './utils/api'
import { useGameMovement } from './utils/gameMovement'
import tonConnectModule from './modules/tonConnect'
import QuestsPage from './pages/QuestsPage'
import ArenaPage from './pages/ArenaPage'
import InventoryPage from './pages/InventoryPage'
import './index.css'

// Зеркалирует backend/src/game/scoring.js — только для оптимистичного UI.
// Источник истины по очкам — сервер (ответы на события).
const FOOD_POINTS = 10

function tonErrorMessage(err) {
  // Достаём человекочитаемую причину из ошибок TON Connect
  const code = err?.code ?? err?.data?.code
  const msg = err?.message || String(err)
  if (code === 'unknown-error' || /manifest/i.test(msg)) {
    return 'Кошелёк не может достучаться до манифеста игры. Откройте игру по публичному HTTPS-адресу (не localhost) и повторите.'
  }
  if (/user-rejects|user rejects/i.test(msg)) return 'Вы отклонили подключение в кошельке.'
  if (/wallet-not-connected|connection failed|timeout/i.test(msg)) {
    return 'Не удалось соединиться с кошельком. Проверьте, что кошелёк открыт и разблокирован, и повторите.'
  }
  return msg
}

const CANVAS_W = 600
const CANVAS_H = 580
const PLAYER_R = 15
const FOOD_COUNT = 6
const PREDATOR_COUNT = 3
const PREDATOR_SPEED = 1.6
const MAX_LIVES = 3
const EVENT_FLUSH_MS = 1500

function rand(min, max) {
  return min + Math.random() * (max - min)
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx
  const dy = ay - by
  return dx * dx + dy * dy
}

function App() {
  const [userAddress, setUserAddress] = useState(null)
  const [profile, setProfile] = useState(null) // { balance, level, total_score }
  const [cellData, setCellData] = useState(null) // { genes, power, stats, mutation_count }
  const [page, setPage] = useState('home')
  const [gameStarted, setGameStarted] = useState(false)
  const [lives, setLives] = useState(MAX_LIVES)
  const [gameOver, setGameOver] = useState(false)
  const [notice, setNotice] = useState(null) // текст всплывающего сообщения
  const [error, setError] = useState(null)
  const [publicUrl, setPublicUrl] = useState(null) // публичный адрес туннеля, если поднят
  const [diag, setDiag] = useState('') // строка диагностики для панели

  const canvasRef = useRef(null)
  const { position: playerPosition, resetPosition } = useGameMovement({ x: CANVAS_W / 2, y: 50 })

  // Батчер игровых событий: накапливаем счётчики, сбрасываем раз в EVENT_FLUSH_MS
  const eventBuffer = useRef({ food: 0, predator_hit: 0 })
  const flushTimer = useRef(null)
  const aliveRef = useRef(true)

  const showNotice = useCallback((text) => {
    setNotice(text)
    setTimeout(() => setNotice((cur) => (cur === text ? null : cur)), 4000)
  }, [])

  // ---------- Публичный адрес (туннель): подсказка, когда открыты на localhost ----------
  // Облачные кошельки (Wallet в Telegram и т.п.) не могут достучаться до localhost,
  // поэтому при открытии на локальном адресе показываем ссылку на публичный URL.
  useEffect(() => {
    const onLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    if (!onLocalhost) return
    let cancelled = false
    api.get('/api/public-url')
      .then((r) => { if (!cancelled && r?.url) setPublicUrl(r.url) })
      .catch(() => { /* туннель не поднят — баннер не нужен */ })
    return () => { cancelled = true }
  }, [])

  // ---------- TonConnect ----------
  useEffect(() => {
    let disposed = false
    const init = async () => {
      try {
        // Когда страница на localhost — облачные кошельки не могут получить манифест
        // по локальному адресу. Подставляем абсолютный публичный URL туннеля,
        // если он поднят (иначе — относительный, как раньше).
        if (['localhost', '127.0.0.1'].includes(window.location.hostname)) {
          try {
            const r = await api.get('/api/public-url')
            if (r?.url) {
              tonConnectModule.setManifestUrlOverride(`${r.url}/tonconnect-manifest.json`)
              setDiag(`манифест → ${r.url}`)
            }
          } catch { /* туннель не поднят — используем относительный URL */ }
        }
        const tonConnect = tonConnectModule.initTonConnect()
        if (!tonConnect || disposed) return

        const applyWallet = (wallet) => {
          if (disposed) return
          const address = wallet?.account?.address
          setDiag((d) => `${d}\nstatus: ${address ? 'подключен ' + address.slice(0, 10) + '…' : 'null (отключен)'} @ ${new Date().toLocaleTimeString()}`)
          setUserAddress(address || null)
          if (address) setError(null)
        }

        // errorsHandler: показываем реальные ошибки подключения вместо "тихого" закрытия окна
        tonConnect.onStatusChange(applyWallet, (err) => {
          console.error('TonConnect error:', err)
          setDiag((d) => `${d}\nerror: ${err?.code ?? ''} ${err?.message ?? err}`)
          if (!disposed) setError(tonErrorMessage(err))
        })

        // Восстановление предыдущей сессии
        try {
          const restored = await tonConnect.connectionRestored
          if (restored && !disposed) applyWallet(tonConnect.wallet)
        } catch { /* кошелёк не подключён */ }
      } catch (err) {
        console.error('TonConnect init error:', err)
        setError('Не удалось инициализировать TON Connect')
      }
    }
    init()
    return () => { disposed = true }
  }, [])

  // ---------- Загрузка профиля и ДНК при подключении кошелька ----------
  const loadPlayerData = useCallback(async (address) => {
    setError(null)
    try {
      const [user, dna] = await Promise.all([
        api.get(`/api/users/${address}`),
        api.get(`/api/dna/${address}`),
      ])
      setProfile(user)
      setCellData(dna)
    } catch (err) {
      console.error('Ошибка загрузки данных игрока:', err)
      setError(err instanceof ApiError ? err.message : 'Бэкенд недоступен')
    }
  }, [])

  useEffect(() => {
    if (userAddress) loadPlayerData(userAddress)
    else {
      setProfile(null)
      setCellData(null)
    }
  }, [userAddress, loadPlayerData])

  // ---------- Отправка игровых событий (батчинг) ----------
  const flushEvents = useCallback(async () => {
    const buf = eventBuffer.current
    const pending = { ...buf }
    eventBuffer.current = { food: 0, predator_hit: 0 }
    if (!userAddress || (!pending.food && !pending.predator_hit)) return

    try {
      if (pending.food) {
        const res = await api.post('/api/game/event', {
          address: userAddress, event: 'food', count: pending.food,
        })
        setProfile(res.user)
        if (res.completedQuests?.length) {
          showNotice(`🎉 Квест выполнен: ${res.completedQuests.map((q) => q.quest_id).join(', ')}`)
        }
      }
      if (pending.predator_hit) {
        const res = await api.post('/api/game/event', {
          address: userAddress, event: 'predator_hit', count: pending.predator_hit,
        })
        setProfile(res.user)
      }
    } catch (err) {
      console.error('Не удалось отправить события:', err)
      // Возвращаем в буфер, чтобы не потерять очки
      eventBuffer.current.food += pending.food
      eventBuffer.current.predator_hit += pending.predator_hit
    }
  }, [userAddress, showNotice])

  useEffect(() => {
    if (!userAddress) return undefined
    flushTimer.current = setInterval(flushEvents, EVENT_FLUSH_MS)
    return () => clearInterval(flushTimer.current)
  }, [userAddress, flushEvents])

  // ---------- Управление кошельком ----------
  const handleConnectWallet = async () => {
    try {
      const tonConnect = tonConnectModule.initTonConnect()
      await tonConnect.openModal()
    } catch (err) {
      console.error('Ошибка подключения кошелька:', err)
      setError(tonErrorMessage(err))
    }
  }

  const handleDisconnectWallet = async () => {
    try {
      await tonConnectModule.getTonConnect()?.disconnect()
      setUserAddress(null)
      setGameStarted(false)
    } catch (err) {
      console.error('Ошибка отключения:', err)
    }
  }

  // ---------- Мутация ДНК (серверная) ----------
  const handleMutateDNA = async () => {
    if (!userAddress) return
    try {
      const res = await api.post('/api/dna/mutate', { address: userAddress })
      setCellData(res.dna)
      setProfile(res.user)
      showNotice('🧬 ДНК мутировала (+25 очков)')
      if (res.completedQuests?.length) {
        showNotice(`🎉 Квест выполнен: ${res.completedQuests.map((q) => q.quest_id).join(', ')}`)
      }
    } catch (err) {
      console.error('Ошибка мутации:', err)
      setError(err instanceof ApiError ? err.message : 'Мутация не удалась')
    }
  }

  // ---------- Игровой цикл ----------
  const startGame = () => {
    setLives(MAX_LIVES)
    setGameOver(false)
    setGameStarted(true)
    resetPosition({ x: CANVAS_W / 2, y: 50 })
  }

  useEffect(() => {
    if (!gameStarted || !canvasRef.current) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    aliveRef.current = true

    // Стены генерируются один раз на сессию (ранее — случайные каждый кадр, мерцали)
    const walls = Array.from({ length: 5 }, (_, i) => ({
      x: 60 + i * 100,
      y: rand(80, CANVAS_H - 180),
      w: 20,
      h: 100,
    }))

    const foods = Array.from({ length: FOOD_COUNT }, () => ({
      x: rand(30, CANVAS_W - 30),
      y: rand(30, CANVAS_H - 30),
      r: 6,
    }))

    const predators = Array.from({ length: PREDATOR_COUNT }, () => ({
      x: rand(0, CANVAS_W),
      y: rand(0, CANVAS_H),
      r: 12,
      vx: rand(-PREDATOR_SPEED, PREDATOR_SPEED) || PREDATOR_SPEED,
      vy: rand(-PREDATOR_SPEED, PREDATOR_SPEED) || PREDATOR_SPEED,
    }))

    let invincibleUntil = 0
    let rafId

    const tick = (now) => {
      if (!aliveRef.current) return
      const px = playerPosition.x
      const py = playerPosition.y

      // === Логика ===
      // Еда: столкновение -> +событие, респавн
      for (const f of foods) {
        if (dist2(px, py, f.x, f.y) < (PLAYER_R + f.r) ** 2) {
          eventBuffer.current.food += 1
          f.x = rand(30, CANVAS_W - 30)
          f.y = rand(30, CANVAS_H - 30)
        }
      }

      // Хищники: движение + столкновение -> -жизнь, откат игрока
      for (const p of predators) {
        p.x += p.vx
        p.y += p.vy
        if (p.x < p.r || p.x > CANVAS_W - p.r) p.vx *= -1
        if (p.y < p.r || p.y > CANVAS_H - p.r) p.vy *= -1

        if (now > invincibleUntil && dist2(px, py, p.x, p.y) < (PLAYER_R + p.r) ** 2) {
          eventBuffer.current.predator_hit += 1
          invincibleUntil = now + 1500
          resetPosition({ x: CANVAS_W / 2, y: 50 })
          setLives((prev) => {
            const next = prev - 1
            if (next <= 0) {
              aliveRef.current = false
              setGameOver(true)
              setGameStarted(false)
            }
            return Math.max(0, next)
          })
        }
      }

      // === Отрисовка ===
      ctx.fillStyle = '#16213e'
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

      // Стены (статичные)
      ctx.fillStyle = '#0f3460'
      for (const w of walls) ctx.fillRect(w.x, w.y, w.w, w.h)

      // Еда
      ctx.fillStyle = '#4ecca3'
      for (const f of foods) {
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Хищники (мигают при неуязвимости игрока)
      const vulnerable = now > invincibleUntil
      ctx.fillStyle = vulnerable ? '#e94560' : '#7a1f2b'
      for (const p of predators) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Игрок
      ctx.fillStyle = '#4ecca3'
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(px, py, PLAYER_R, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      // HUD
      ctx.fillStyle = '#ffffff'
      ctx.font = '14px Arial'
      if (userAddress) {
        ctx.fillText(`Кошелёк: ${userAddress.slice(0, 8)}...`, 10, CANVAS_H - 12)
      }

      if (aliveRef.current) rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      aliveRef.current = false
      cancelAnimationFrame(rafId)
    }
  }, [gameStarted, playerPosition, userAddress, resetPosition])

  // ---------- Экраны ----------
  const renderContent = () => {
    switch (page) {
      case 'home':
        return (
          <>
            <section className="stats">
              <div className="stat-item"><span>Счёт: {profile?.total_score ?? 0}</span></div>
              <div className="stat-item"><span>Уровень: {profile?.level ?? 1}</span></div>
              <div className="stat-item"><span>Баланс: {profile?.balance ?? 0}</span></div>
              <div className="stat-item"><span>Жизни: {lives}</span></div>
              <div className="stat-item"><span>Сила ДНК: {cellData?.power ?? 0}</span></div>
            </section>

            {gameStarted && (
              <canvas
                id="game-canvas"
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                style={{ display: 'block', margin: '20px auto', border: '2px solid #4ecca3', borderRadius: '8px' }}
              />
            )}

            {gameOver && (
              <div style={{ textAlign: 'center', margin: '10px 0', color: '#e94560', fontWeight: 'bold' }}>
                Игра окончена! Итоговый счёт: {profile?.total_score ?? 0}
              </div>
            )}

            {!gameStarted && (
              <div style={{ textAlign: 'center', marginTop: '20px' }}>
                <button onClick={startGame} style={primaryButton('#4ecca3')}>
                  🎮 {gameOver ? 'Играть снова' : 'Начать игру'}
                </button>
              </div>
            )}

            <section className="actions">
              <button onClick={handleMutateDNA} disabled={!userAddress} style={primaryButton('#FF9800')}>
                🧬 Мутация ДНК (+25)
              </button>
            </section>

            <div className="page-nav mt-6 grid grid-cols-2 gap-4">
              <button onClick={() => setPage('quests')} style={primaryButton('#9C27B0')}>🧬 Квесты</button>
              <button onClick={() => setPage('arena')} style={primaryButton('#F44336')}>⚔️ Арена</button>
              <button onClick={() => setPage('inventory')} style={primaryButton('#673AB7')}>🧬 Инвентарь</button>
            </div>

            <div style={{ textAlign: 'center', marginTop: '20px', color: '#aaa' }}>
              <p>Управление: стрелки клавиатуры</p>
              <p>Ешьте планктон (+{FOOD_POINTS} очков), избегайте хищников (-25 и жизнь)</p>
            </div>
          </>
        )
      case 'quests':
        return <QuestsPage walletAddress={userAddress} onQuestCompleted={showNotice} />
      case 'arena':
        return <ArenaPage walletAddress={userAddress} onProfileChange={setProfile} onNotice={showNotice} />
      case 'inventory':
        return <InventoryPage dna={cellData} onMutate={handleMutateDNA} />
      default:
        return null
    }
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Подводный эволюционный лабиринт</h1>
        {userAddress && (
          <p className="wallet-address">{userAddress.slice(0, 8)}...{userAddress.slice(-6)}</p>
        )}
      </header>

      <main className="content">
        {publicUrl && (
          <div style={{ textAlign: 'center', margin: '10px 0', padding: '10px', background: '#1b3a5c', borderRadius: '8px', fontSize: '14px' }} role="note">
            🌐 Облачные кошельки (Wallet в Telegram) не видят localhost.
            {' '}Открывайте игру по публичному адресу:{' '}
            <a href={publicUrl} style={{ color: '#4ecca3', fontWeight: 'bold' }}>{publicUrl}</a>
          </div>
        )}
        {error && (
          <div style={{ textAlign: 'center', color: '#e94560', margin: '10px 0' }} role="alert">
            ⚠️ {error}
          </div>
        )}
        {notice && (
          <div style={{ textAlign: 'center', color: '#4ecca3', margin: '10px 0', fontWeight: 'bold' }} role="status">
            {notice}
          </div>
        )}

        {!userAddress ? (
          <section className="wallet-section">
            <div className="wallet-connect">
              <button id="ton-connect-button" onClick={handleConnectWallet} style={primaryButton('#0098EA')}>
                🔌 Подключить TON‑кошелёк
              </button>
            </div>
          </section>
        ) : (
          <div className="page-content">
            {renderContent()}
            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <button onClick={handleDisconnectWallet} style={primaryButton('#f44336')}>
                🚪 Отключить кошелёк
              </button>
            </div>
          </div>
        )}
      </main>

      {userAddress && gameStarted && (
        <footer className="bottom-nav">
          <button onClick={() => setPage('home')} className={page === 'home' ? 'active' : ''}>🏠 Главная</button>
          <button onClick={() => setPage('quests')} className={page === 'quests' ? 'active' : ''}>🧬 Квесты</button>
          <button onClick={() => setPage('arena')} className={page === 'arena' ? 'active' : ''}>⚔️ Арена</button>
          <button onClick={() => setPage('inventory')} className={page === 'inventory' ? 'active' : ''}>🧬 Инвентарь</button>
        </footer>
      )}

      {/* Панель диагностики подключения кошелька (всегда видна, компактна) */}
      <div style={{
        position: 'fixed', bottom: 8, right: 8, maxWidth: 340, maxHeight: 220, overflow: 'auto',
        background: 'rgba(10,20,35,0.92)', color: '#9fd3c7', border: '1px solid #2a4a6a',
        borderRadius: 8, padding: '6px 10px', fontSize: 11, fontFamily: 'monospace', zIndex: 9999,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <b style={{ color: '#4ecca3' }}>🔧 диагностика</b>
          <span>
            <button
              onClick={() => {
                const text = [
                  `origin: ${window.location.origin}`,
                  `манифест: ${tonConnectModule.getManifestUrlInUse()}`,
                  `публичный URL: ${publicUrl || 'нет'}`,
                  `кошелёк: ${userAddress || 'нет'}`,
                  diag || '(событий пока нет)',
                ].join('\n')
                navigator.clipboard?.writeText(text).catch(() => {})
                setDiag((d) => `${d}\n[скопировано в буфер]`)
              }}
              style={{ background: '#1b3a5c', color: '#9fd3c7', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 11 }}
            >📋 копировать</button>
          </span>
        </div>
        <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {`origin: ${window.location.origin}\nманифест: ${tonConnectModule.getManifestUrlInUse()}\nкошелёк: ${userAddress ? userAddress.slice(0, 12) + '…' : 'нет'}`}
          {diag ? `\n${diag}` : ''}
        </div>
      </div>
    </div>
  )
}

function primaryButton(color) {
  return {
    padding: '12px 24px',
    backgroundColor: color,
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '16px',
    marginRight: '10px',
    marginTop: '10px',
  }
}

export default App
