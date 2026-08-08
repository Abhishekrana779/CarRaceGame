import { useCallback, useEffect, useRef, useState } from 'react'
import './CarRaceGame.css'

const CANVAS_WIDTH = 400
const CANVAS_HEIGHT = 600
const LANE_COUNT = 3
const LANE_WIDTH = CANVAS_WIDTH / LANE_COUNT
const ROAD_LINE_HEIGHT = 40
const ROAD_LINE_GAP = 40

const PLAYER = { width: 44, height: 76, y: CANVAS_HEIGHT - 100 }
const ENEMY = { width: 44, height: 76 }
const BASE_SPEED = 4
const SPAWN_INTERVAL = 90

function getLaneCenter(lane) {
  return lane * LANE_WIDTH + LANE_WIDTH / 2
}

function drawCar(ctx, x, y, width, height, color, isPlayer) {
  const left = x - width / 2
  const top = y - height / 2

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(left, top, width, height, 8)
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.beginPath()
  ctx.roundRect(left + 6, top + 10, width - 12, height * 0.28, 4)
  ctx.fill()

  ctx.fillStyle = '#111'
  const wheelW = 8
  const wheelH = 14
  ctx.fillRect(left - 2, top + 12, wheelW, wheelH)
  ctx.fillRect(left + width - 6, top + 12, wheelW, wheelH)
  ctx.fillRect(left - 2, top + height - 26, wheelW, wheelH)
  ctx.fillRect(left + width - 6, top + height - 26, wheelW, wheelH)

  if (isPlayer) {
    ctx.fillStyle = '#ffe066'
    ctx.beginPath()
    ctx.roundRect(left + width / 2 - 6, top + height - 14, 12, 6, 2)
    ctx.fill()
  }
}

function rectsOverlap(a, b) {
  return (
    Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 6 &&
    Math.abs(a.y - b.y) < (a.height + b.height) / 2 - 6
  )
}

function createEnemy(lane) {
  const colors = ['#ef4444', '#f97316', '#eab308', '#a855f7', '#06b6d4']
  return {
    lane,
    x: getLaneCenter(lane),
    y: -ENEMY.height,
    width: ENEMY.width,
    height: ENEMY.height,
    color: colors[Math.floor(Math.random() * colors.length)],
  }
}

function CarRaceGame() {
  const canvasRef = useRef(null)
  const animationRef = useRef(null)
  const keysRef = useRef({ left: false, right: false })
  const gameRef = useRef(null)

  const [status, setStatus] = useState('menu')
  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('carRaceHighScore')
    return saved ? Number(saved) : 0
  })

  const initGame = useCallback(() => {
    gameRef.current = {
      playerLane: 1,
      playerX: getLaneCenter(1),
      enemies: [],
      roadOffset: 0,
      speed: BASE_SPEED,
      frame: 0,
      score: 0,
      running: true,
    }
  }, [])

  const startGame = useCallback(() => {
    initGame()
    setScore(0)
    setStatus('playing')
  }, [initGame])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true
        e.preventDefault()
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true
        e.preventDefault()
      }
      if (e.key === ' ' && status !== 'playing') {
        e.preventDefault()
        startGame()
      }
    }

    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = false
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = false
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [startGame, status])

  useEffect(() => {
    if (status !== 'playing') return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    const loop = () => {
      const game = gameRef.current
      if (!game?.running) return

      game.frame += 1
      game.score += 1
      if (game.frame % 10 === 0) {
        setScore(Math.floor(game.score / 10))
      }

      game.speed = BASE_SPEED + Math.floor(game.score / 500) * 0.5

      if (keysRef.current.left && game.playerLane > 0) {
        game.playerLane -= 1
        keysRef.current.left = false
      }
      if (keysRef.current.right && game.playerLane < LANE_COUNT - 1) {
        game.playerLane += 1
        keysRef.current.right = false
      }

      const targetX = getLaneCenter(game.playerLane)
      game.playerX += (targetX - game.playerX) * 0.25

      game.roadOffset = (game.roadOffset + game.speed) % (ROAD_LINE_HEIGHT + ROAD_LINE_GAP)

      if (game.frame % SPAWN_INTERVAL === 0) {
        const lane = Math.floor(Math.random() * LANE_COUNT)
        const tooClose = game.enemies.some(
          (enemy) => enemy.lane === lane && enemy.y < ENEMY.height * 2,
        )
        if (!tooClose) {
          game.enemies.push(createEnemy(lane))
        }
      }

      game.enemies = game.enemies
        .map((enemy) => ({ ...enemy, y: enemy.y + game.speed }))
        .filter((enemy) => enemy.y < CANVAS_HEIGHT + ENEMY.height)

      const player = {
        x: game.playerX,
        y: PLAYER.y,
        width: PLAYER.width,
        height: PLAYER.height,
      }

      for (const enemy of game.enemies) {
        if (rectsOverlap(player, enemy)) {
          game.running = false
          const finalScore = Math.floor(game.score / 10)
          setScore(finalScore)
          setHighScore((prev) => {
            const next = Math.max(prev, finalScore)
            localStorage.setItem('carRaceHighScore', String(next))
            return next
          })
          setStatus('gameover')
          return
        }
      }

      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

      ctx.fillStyle = '#1a1a2e'
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

      ctx.fillStyle = '#16213e'
      ctx.fillRect(LANE_WIDTH, 0, LANE_WIDTH, CANVAS_HEIGHT)

      ctx.strokeStyle = 'rgba(255,255,255,0.15)'
      ctx.lineWidth = 2
      for (let i = 1; i < LANE_COUNT; i += 1) {
        ctx.beginPath()
        ctx.moveTo(i * LANE_WIDTH, 0)
        ctx.lineTo(i * LANE_WIDTH, CANVAS_HEIGHT)
        ctx.stroke()
      }

      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 3
      ctx.setLineDash([ROAD_LINE_HEIGHT, ROAD_LINE_GAP])
      ctx.lineDashOffset = -game.roadOffset
      for (let i = 1; i < LANE_COUNT; i += 1) {
        ctx.beginPath()
        ctx.moveTo(i * LANE_WIDTH, -ROAD_LINE_HEIGHT)
        ctx.lineTo(i * LANE_WIDTH, CANVAS_HEIGHT + ROAD_LINE_HEIGHT)
        ctx.stroke()
      }
      ctx.setLineDash([])

      ctx.fillStyle = '#dc2626'
      ctx.fillRect(0, 0, 8, CANVAS_HEIGHT)
      ctx.fillRect(CANVAS_WIDTH - 8, 0, 8, CANVAS_HEIGHT)

      for (const enemy of game.enemies) {
        drawCar(ctx, enemy.x, enemy.y, enemy.width, enemy.height, enemy.color, false)
      }

      drawCar(ctx, game.playerX, PLAYER.y, PLAYER.width, PLAYER.height, '#22c55e', true)

      animationRef.current = requestAnimationFrame(loop)
    }

    animationRef.current = requestAnimationFrame(loop)
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
    }
  }, [status])

  const handleTouch = (direction) => {
    if (status !== 'playing') return
    const game = gameRef.current
    if (!game) return
    if (direction === 'left' && game.playerLane > 0) game.playerLane -= 1
    if (direction === 'right' && game.playerLane < LANE_COUNT - 1) game.playerLane += 1
  }

  return (
    <div className="game-container">
      <header className="game-header">
        <h1>Car Race</h1>
        <div className="stats">
          <span>Score: {score}</span>
          <span>Best: {highScore}</span>
        </div>
      </header>

      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="game-canvas"
          aria-label="Car race game canvas"
        />

        {status === 'menu' && (
          <div className="overlay">
            <h2>Ready to Race?</h2>
            <p>Dodge oncoming cars and survive as long as you can.</p>
            <button type="button" className="game-btn" onClick={startGame}>
              Start Game
            </button>
            <p className="hint">← → or A D to move · Space to start</p>
          </div>
        )}

        {status === 'gameover' && (
          <div className="overlay">
            <h2>Crash!</h2>
            <p>Final score: {score}</p>
            {score >= highScore && score > 0 && <p className="new-record">New high score!</p>}
            <button type="button" className="game-btn" onClick={startGame}>
              Play Again
            </button>
            <p className="hint">Space to restart</p>
          </div>
        )}
      </div>

      <div className="touch-controls">
        <button type="button" aria-label="Move left" onClick={() => handleTouch('left')}>
          ←
        </button>
        <button type="button" aria-label="Move right" onClick={() => handleTouch('right')}>
          →
        </button>
      </div>
    </div>
  )
}

export default CarRaceGame
