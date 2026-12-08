import { useEffect, useRef, useState } from 'react'
import { shuffle, useMarkDay, useStored } from '../lib/store'
import './pages.css'

type Game = 'grid' | 'memory' | 'breathe'

/* ---------------------------------------------------------- Schulte grid: tap 1 → 25 in order */

function Schulte({ onWin }: { onWin: () => void }) {
  const [nums, setNums] = useState(() => shuffle(Array.from({ length: 25 }, (_, i) => i + 1)))
  const [next, setNext] = useState(1)
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const [miss, setMiss] = useState<number | null>(null)
  const [best, setBest] = useStored<number | null>('focus-grid-best', null)
  const done = next > 25

  useEffect(() => {
    if (!start || done) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [start, done])

  const tap = (n: number) => {
    if (done) return
    if (n !== next) { setMiss(n); setTimeout(() => setMiss(null), 300); return }
    if (n === 1) setStart(Date.now())
    if (n === 25) {
      const t = (Date.now() - (start ?? Date.now())) / 1000
      setNow(Date.now())
      if (best === null || t < best) setBest(Math.round(t * 10) / 10)
      onWin()
    }
    setNext(n + 1)
  }
  const reset = () => { setNums(shuffle(nums)); setNext(1); setStart(null); setNow(0) }
  const elapsed = start ? ((done ? now : now || Date.now()) - start) / 1000 : 0

  return (
    <div className="game">
      <div className="game-bar">
        <span>Find <strong>{done ? '✓' : next}</strong></span>
        <span>{elapsed.toFixed(1)}s</span>
        <span>Best {best ?? '—'}s</span>
      </div>
      <div className="schulte" role="grid" aria-label="Tap the numbers from 1 to 25 in order">
        {nums.map((n) => (
          <button key={n} className={`cell ${n < next ? 'hit' : ''} ${miss === n ? 'miss' : ''}`} onClick={() => tap(n)}>{n}</button>
        ))}
      </div>
      <p className="pg-note">Keep your eyes on the center. Find each number with your side vision.</p>
      {done && <button className="pill solid" onClick={reset}>Play again</button>}
    </div>
  )
}

/* ---------------------------------------------------------- memory chain: repeat the growing pattern */

const PADS = ['#E5177A', '#FFB31A', '#00806E', '#B9A4FF']

function Memory({ onWin }: { onWin: () => void }) {
  const [seq, setSeq] = useState<number[]>([])
  const [lit, setLit] = useState<number | null>(null)
  const [pos, setPos] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'show' | 'play' | 'over'>('idle')
  const [best, setBest] = useStored<number>('focus-memory-best', 0)
  const timers = useRef<number[]>([])

  const show = (s: number[]) => {
    setPhase('show')
    timers.current.forEach(clearTimeout)
    s.forEach((p, i) => {
      timers.current.push(window.setTimeout(() => setLit(p), 650 * i + 400))
      timers.current.push(window.setTimeout(() => setLit(null), 650 * i + 850))
    })
    timers.current.push(window.setTimeout(() => { setPhase('play'); setPos(0) }, 650 * s.length + 450))
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const begin = () => { const s = [Math.floor(Math.random() * 4)]; setSeq(s); show(s) }
  const press = (p: number) => {
    if (phase !== 'play') return
    setLit(p)
    setTimeout(() => setLit(null), 180)
    if (p !== seq[pos]) {
      setPhase('over')
      if (seq.length - 1 > best) setBest(seq.length - 1)
      if (seq.length - 1 >= 5) onWin()
      return
    }
    if (pos + 1 === seq.length) {
      const s = [...seq, Math.floor(Math.random() * 4)]
      setSeq(s)
      setTimeout(() => show(s), 500)
    } else setPos(pos + 1)
  }

  return (
    <div className="game">
      <div className="game-bar">
        <span>Length <strong>{Math.max(0, phase === 'over' ? seq.length - 1 : seq.length)}</strong></span>
        <span>{phase === 'show' ? 'Watch…' : phase === 'play' ? 'Your turn' : phase === 'over' ? 'Missed!' : 'Ready'}</span>
        <span>Best {best}</span>
      </div>
      <div className="pads">
        {PADS.map((c, i) => (
          <button key={c} className={`pad ${lit === i ? 'lit' : ''}`} style={{ '--c': c } as React.CSSProperties} onClick={() => press(i)} aria-label={`Pad ${i + 1}`} />
        ))}
      </div>
      {(phase === 'idle' || phase === 'over') && <button className="pill solid" onClick={begin}>{phase === 'over' ? 'Try again' : 'Start'}</button>}
      <p className="pg-note">Watch the pads light up, then repeat the pattern. It grows by one each round. Reach 5 to count today.</p>
    </div>
  )
}

/* ---------------------------------------------------------- box breathing: 4-4-4-4 for one minute */

function Breathe({ onWin }: { onWin: () => void }) {
  const [t, setT] = useState<number | null>(null)
  useEffect(() => {
    if (t === null) return
    if (t >= 64) { onWin(); return }
    const id = setTimeout(() => setT(t + 1), 1000)
    return () => clearTimeout(id)
  }, [t, onWin])
  const step = t === null ? null : ['Breathe in', 'Hold', 'Breathe out', 'Hold'][Math.floor((t % 16) / 4)]
  return (
    <div className="game breathe">
      <div className={`breath-box ${t !== null && t < 64 ? 'go' : ''}`}><span>{t === null ? 'Ready' : t >= 64 ? 'Done' : step}</span></div>
      <p className="pg-note">{t === null ? 'One minute: in for 4, hold 4, out for 4, hold 4. Use it when the urge to scroll hits.' : t >= 64 ? 'Well done. The urge usually passes in about a minute.' : `${64 - t} seconds left`}</p>
      {(t === null || t >= 64) && <button className="pill solid" onClick={() => setT(0)}>{t === null ? 'Start' : 'Again'}</button>}
    </div>
  )
}

/* ---------------------------------------------------------- page */

export default function Focus() {
  const [game, setGame] = useState<Game>('grid')
  const { days, mark, streak } = useMarkDay('focus-days')
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    const key = d.toISOString().slice(0, 10)
    return { key, label: d.toLocaleDateString('en', { weekday: 'narrow' }), on: days.includes(key) }
  })
  const urge = () => {
    setGame((['grid', 'memory', 'breathe'] as Game[])[Math.floor(Math.random() * 3)])
    setTimeout(() => document.getElementById('play')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  return (
    <main className="pg pg-focus">
      <header className="pg-hero focus-hero">
        <div>
          <p className="pg-kicker">Five minutes of focus</p>
          <h1 className="pg-title">Train your<br />attention.</h1>
          <p className="pg-lead">Short games that build focus. When you feel the pull to scroll, play one round instead.</p>
          <button className="pill solid big urge" onClick={urge}>I feel like scrolling → give me one round</button>
        </div>
        <div className="streak">
          <p className="streak-num">{streak}</p>
          <p className="streak-label">day streak</p>
          <ol className="week">
            {week.map((d) => <li key={d.key} className={d.on ? 'on' : ''} title={d.key}>{d.label}</li>)}
          </ol>
        </div>
      </header>

      <section className="pg-section" id="play">
        <div className="chips game-tabs" role="group" aria-label="Choose a game">
          <button aria-pressed={game === 'grid'} onClick={() => setGame('grid')}>Number grid</button>
          <button aria-pressed={game === 'memory'} onClick={() => setGame('memory')}>Memory chain</button>
          <button aria-pressed={game === 'breathe'} onClick={() => setGame('breathe')}>1-minute breathing</button>
        </div>
        {game === 'grid' && <Schulte onWin={mark} />}
        {game === 'memory' && <Memory onWin={mark} />}
        {game === 'breathe' && <Breathe onWin={mark} />}
      </section>
    </main>
  )
}
