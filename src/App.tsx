import { useCallback, useEffect, useRef, useState } from 'react'
import { OrbitDrifterGame, type GameStatus } from './game/OrbitDrifterGame'

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<OrbitDrifterGame | null>(null)
  const [status, setStatus] = useState<GameStatus>('playing')
  const [time, setTime] = useState(0)
  const [orbs, setOrbs] = useState({ collected: 0, total: 0 })

  useEffect(() => {
    if (!canvasRef.current) return
    const game = new OrbitDrifterGame(canvasRef.current, {
      onStatusChange: setStatus,
      onTimeUpdate: setTime,
      onOrbsUpdate: (collected, total) => setOrbs({ collected, total }),
    })
    gameRef.current = game
    game.init()
    return () => game.dispose()
  }, [])

  const handleRestart = useCallback(() => {
    gameRef.current?.reset()
  }, [])

  return (
    <div className="game-shell">
      <canvas ref={canvasRef} className="game-canvas" />

      <div className="hud">
        <div className="hud__panel">
          <span className="hud__title">Orbit Drifter</span>
          <span className="hud__stat">⏱ {time.toFixed(1)}s</span>
          <span className="hud__stat">◆ {orbs.collected}/{orbs.total}</span>
        </div>
        <p className="hud__hint">Guide the orb with WASD or the arrow keys. Collect every shard before you drift off the platform.</p>
      </div>

      {status !== 'playing' && (
        <div className="overlay">
          <div className="overlay__card">
            <h1>{status === 'won' ? 'Platform Cleared!' : 'Lost to the Void'}</h1>
            <p>
              {status === 'won'
                ? `You gathered every shard in ${time.toFixed(1)} seconds.`
                : 'The orb drifted off the edge. Try again.'}
            </p>
            <button onClick={handleRestart}>Play Again</button>
          </div>
        </div>
      )}

      <footer className="credits">
        Orbit Drifter — a game by <strong>Anarul Khaled</strong>
      </footer>
    </div>
  )
}

export default App
