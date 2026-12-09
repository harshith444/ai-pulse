import { useEffect, useMemo, useRef, useState } from 'react'
import { loadIssue, type Item } from '../data'
import { shuffle, useMarkDay, useStored } from '../lib/store'
import { CardPairs, MemoryJournal, NBack, WordRecall } from './MemoryGames'
import './pages.css'

type Game = 'grid' | 'stroop' | 'sprint' | 'memory' | 'breathe' | 'journal' | 'pairs' | 'nback' | 'recall'

/* ---------------------------------------------------------- Schulte grid: tap 1 → 25 in order */

function Schulte({ onWin, size }: { onWin: () => void; size: number }) {
  const total = size * size
  const [nums, setNums] = useState(() => shuffle(Array.from({ length: total }, (_, i) => i + 1)))
  const [next, setNext] = useState(1)
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const [miss, setMiss] = useState<number | null>(null)
  const [best, setBest] = useStored<number | null>(`focus-grid-best-${size}`, null)
  const done = next > total

  useEffect(() => {
    if (!start || done) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [start, done])

  const tap = (n: number) => {
    if (done) return
    if (n !== next) { setMiss(n); setTimeout(() => setMiss(null), 300); return }
    if (n === 1) setStart(Date.now())
    if (n === total) {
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
      <div className="schulte" role="grid" aria-label={`Tap the numbers from 1 to ${total} in order`} style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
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

/* ---------------------------------------------------------- Color Trap (Stroop): tap the INK color, not the word */

const INKS = [
  { name: 'PINK', c: '#E5177A' },
  { name: 'YELLOW', c: '#E0A000' },
  { name: 'GREEN', c: '#00806E' },
  { name: 'PURPLE', c: '#6B4FD8' },
]

function ColorTrap({ onWin }: { onWin: () => void }) {
  const ROUNDS = 20
  const make = () => {
    const word = Math.floor(Math.random() * 4)
    let ink = Math.floor(Math.random() * 4)
    if (Math.random() < 0.75) while (ink === word) ink = Math.floor(Math.random() * 4) // mostly tricky
    return { word, ink }
  }
  const [round, setRound] = useState(0)
  const [card, setCard] = useState(make)
  const [right, setRight] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'no' | null>(null)
  const [start, setStart] = useState<number | null>(null)
  const [time, setTime] = useState<number | null>(null)
  const [best, setBest] = useStored<number | null>('focus-stroop-best', null)

  const answer = (i: number) => {
    if (time !== null) return
    const s = start ?? Date.now()
    if (start === null) setStart(s)
    const ok = i === card.ink
    setFlash(ok ? 'ok' : 'no')
    setTimeout(() => setFlash(null), 160)
    const nr = right + (ok ? 1 : 0)
    setRight(nr)
    if (round + 1 >= ROUNDS) {
      const t = Math.round((Date.now() - s) / 100) / 10 + (ROUNDS - nr) * 1.5
      setTime(t)
      if (best === null || t < best) setBest(t)
      if (nr >= 16) onWin()
    } else {
      setRound(round + 1)
      setCard(make())
    }
  }
  const reset = () => { setRound(0); setRight(0); setStart(null); setTime(null); setCard(make()) }

  return (
    <div className="game">
      <div className="game-bar">
        <span>{time === null ? `${round + 1} / ${ROUNDS}` : 'Done'}</span>
        <span>Right {right}</span>
        <span>Best {best ?? '—'}s</span>
      </div>
      {time === null ? (
        <>
          <p className={`stroop-word ${flash ?? ''}`} style={{ color: INKS[card.ink].c }}>{INKS[card.word].name}</p>
          <p className="pg-note">Tap the color of the ink, not the word.</p>
          <div className="stroop-btns">
            {INKS.map((k, i) => <button key={k.name} style={{ '--c': k.c } as React.CSSProperties} onClick={() => answer(i)} aria-label={k.name.toLowerCase()} />)}
          </div>
        </>
      ) : (
        <>
          <p className="stroop-word" style={{ color: 'var(--wine)' }}>{time}s</p>
          <p className="pg-note">{right}/{ROUNDS} right ({ROUNDS - right} mistakes add 1.5s each). Your brain wants to read the word; this trains it to stay on task.</p>
          <button className="pill solid" onClick={reset}>Play again</button>
        </>
      )}
    </div>
  )
}

/* ---------------------------------------------------------- Reading Sprint: one word at a time, then a question */

function ReadingSprint({ onWin }: { onWin: () => void }) {
  const [pool, setPool] = useState<Item[]>([])
  const [wpm, setWpm] = useStored<number>('focus-sprint-wpm', 250)
  const [story, setStory] = useState<Item | null>(null)
  const [idx, setIdx] = useState(-1)
  const [pick, setPick] = useState<number | null>(null)
  useEffect(() => { loadIssue().then((i) => setPool(i.stories.filter((s) => (s.brief || s.summary || '').split(' ').length > 25))).catch(() => {}) }, [])

  const words = useMemo(() => (story ? (story.brief || story.summary || '').split(/\s+/) : []), [story])
  const options = useMemo(() => {
    if (!story) return []
    const others = shuffle(pool.filter((p) => p.id !== story.id)).slice(0, 2)
    return shuffle([story, ...others])
  }, [story, pool])

  useEffect(() => {
    if (idx < 0 || idx >= words.length) return
    const w = words[idx]
    const pause = /[.,!?;:]$/.test(w) ? 1.8 : 1
    const id = setTimeout(() => setIdx(idx + 1), (60000 / wpm) * pause)
    return () => clearTimeout(id)
  }, [idx, words, wpm])

  const go = () => { setStory(shuffle(pool)[0] ?? null); setIdx(0); setPick(null) }
  const reading = idx >= 0 && idx < words.length
  const asked = story && idx >= words.length

  return (
    <div className="game">
      <div className="game-bar">
        <span>{wpm} words/min</span>
        <span>{reading ? `${idx + 1} / ${words.length}` : ''}</span>
      </div>
      {!story && (
        <>
          <div className="chips">
            {[200, 250, 300, 400].map((n) => <button key={n} aria-pressed={wpm === n} onClick={() => setWpm(n)}>{n}</button>)}
          </div>
          <p className="pg-note">A real story from today's news flashes one word at a time. Keep your eyes still in the middle. Then answer one question.</p>
          <button className="pill solid" onClick={go} disabled={!pool.length}>{pool.length ? 'Start' : 'Loading…'}</button>
        </>
      )}
      {reading && <p className="rsvp" aria-live="off">{words[idx]}</p>}
      {asked && (
        <>
          <p className="cq-q">What was it about?</p>
          <div className="bite-opts">
            {options.map((o, n) => {
              const state = pick === null ? '' : o.id === story!.id ? 'right' : n === pick ? 'wrong' : 'dim'
              return (
                <button key={o.id} className={`bite-opt ${state}`} disabled={pick !== null} onClick={() => { setPick(n); if (o.id === story!.id) onWin() }}>
                  {o.headline}
                </button>
              )
            })}
          </div>
          {pick !== null && (
            <div className="row-btns">
              <button className="pill solid" onClick={go}>Next story</button>
              {options[pick]?.id === story!.id && wpm < 400 && <button className="pill" onClick={() => { setWpm(wpm + 50); go() }}>Faster: {wpm + 50}</button>}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* ---------------------------------------------------------- page */

export default function Focus() {
  const [game, setGame] = useState<Game>('grid')
  const [size, setSize] = useStored<number>('focus-grid-size', 5)
  const { days, mark, streak } = useMarkDay('focus-days')
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    const key = d.toISOString().slice(0, 10)
    return { key, label: d.toLocaleDateString('en', { weekday: 'narrow' }), on: days.includes(key) }
  })
  const urge = () => {
    const all: Game[] = ['grid', 'stroop', 'sprint', 'memory', 'breathe', 'pairs', 'nback', 'recall']
    setGame(all[Math.floor(Math.random() * all.length)])
    setTimeout(() => document.getElementById('play')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  return (
    <main className="pg pg-focus">
      <header className="pg-hero focus-hero">
        <div>
          <p className="pg-kicker">Five minutes of focus</p>
          <h1 className="pg-title">Sharpen your<br />mind.</h1>
          <p className="pg-lead">Short games for memory and focus. Stress makes you forget meetings and details; a few minutes a day trains it back. When you feel the pull to scroll, play one round instead.</p>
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
        <p className="game-group">Memory: remember people, times and details</p>
        <div className="chips game-tabs" role="group" aria-label="Memory games">
          <button aria-pressed={game === 'journal'} onClick={() => setGame('journal')}>Memory journal</button>
          <button aria-pressed={game === 'pairs'} onClick={() => setGame('pairs')}>Card pairs</button>
          <button aria-pressed={game === 'nback'} onClick={() => setGame('nback')}>2-back</button>
          <button aria-pressed={game === 'recall'} onClick={() => setGame('recall')}>Word recall</button>
          <button aria-pressed={game === 'memory'} onClick={() => setGame('memory')}>Memory chain</button>
        </div>
        <p className="game-group">Attention: stay focused, stop drifting</p>
        <div className="chips game-tabs" role="group" aria-label="Attention games">
          <button aria-pressed={game === 'grid'} onClick={() => setGame('grid')}>Number grid</button>
          <button aria-pressed={game === 'stroop'} onClick={() => setGame('stroop')}>Color trap</button>
          <button aria-pressed={game === 'sprint'} onClick={() => setGame('sprint')}>Reading sprint</button>
          <button aria-pressed={game === 'breathe'} onClick={() => setGame('breathe')}>1-minute breathing</button>
        </div>
        {game === 'grid' && (
          <>
            <div className="chips size-chips" role="group" aria-label="Grid size">
              {[4, 5, 6].map((n) => <button key={n} aria-pressed={size === n} onClick={() => setSize(n)}>{n}×{n}</button>)}
            </div>
            <Schulte key={size} size={size} onWin={mark} />
          </>
        )}
        {game === 'stroop' && <ColorTrap onWin={mark} />}
        {game === 'journal' && <MemoryJournal onWin={mark} />}
        {game === 'pairs' && <CardPairs onWin={mark} />}
        {game === 'nback' && <NBack onWin={mark} />}
        {game === 'recall' && <WordRecall onWin={mark} />}
        {game === 'sprint' && <ReadingSprint onWin={mark} />}
        {game === 'memory' && <Memory onWin={mark} />}
        {game === 'breathe' && <Breathe onWin={mark} />}
      </section>
    </main>
  )
}
