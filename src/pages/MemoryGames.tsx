import { useEffect, useMemo, useRef, useState } from 'react'
import { shuffle, today, useStored } from '../lib/store'

/* ---------------------------------------------------------- Memory Journal: write your day, get quizzed tomorrow */

interface Entry { what: string; time: string; who: string }
interface Day { date: string; items: Entry[]; quizzed?: boolean }

const fmtTime = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  if (Number.isNaN(h)) return t
  return new Date(2000, 0, 1, h, m || 0).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })
}
const weekday = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en', { weekday: 'long' })

interface Q { q: string; options: string[]; answer: number }

function buildQuiz(day: Day): Q[] {
  const qs: Q[] = []
  const items = day.items.filter((e) => e.what.trim())
  const times = items.map((e) => fmtTime(e.time)).filter(Boolean)
  const decoyTimes = ['8:30 AM', '10:00 AM', '11:30 AM', '1:00 PM', '3:30 PM', '5:00 PM', '7:30 PM']
  for (const e of items) {
    if (e.time) {
      const right = fmtTime(e.time)
      const opts = shuffle([right, ...shuffle([...new Set([...times, ...decoyTimes])].filter((t) => t !== right)).slice(0, 2)])
      qs.push({ q: `When was "${e.what}"?`, options: opts, answer: opts.indexOf(right) })
    }
    if (e.who.trim()) {
      const others = items.filter((x) => x !== e && x.who.trim()).map((x) => x.who.trim())
      const decoys = ['Nobody, I was alone', 'My manager', 'A recruiter', 'A friend']
      const opts = shuffle([e.who.trim(), ...shuffle([...new Set([...others, ...decoys])].filter((w) => w !== e.who.trim())).slice(0, 2)])
      qs.push({ q: `Who was part of "${e.what}"?`, options: opts, answer: opts.indexOf(e.who.trim()) })
    }
  }
  if (items.length >= 2) {
    const e = items[Math.floor(Math.random() * items.length)]
    if (e.time) {
      const opts = shuffle(items.map((x) => x.what)).slice(0, 3)
      if (!opts.includes(e.what)) opts[0] = e.what
      const sh = shuffle(opts)
      qs.push({ q: `What did you do at ${fmtTime(e.time)} on ${weekday(day.date)}?`, options: sh, answer: sh.indexOf(e.what) })
    }
  }
  return shuffle(qs).slice(0, 5)
}

export function MemoryJournal({ onWin }: { onWin: () => void }) {
  const [days, setDays] = useStored<Day[]>('memory-journal', [])
  const todayEntry = days.find((d) => d.date === today())
  const [draft, setDraft] = useState<Entry[]>(() => todayEntry?.items ?? [{ what: '', time: '', who: '' }, { what: '', time: '', who: '' }, { what: '', time: '', who: '' }])
  const quizDay = [...days].reverse().find((d) => d.date < today() && !d.quizzed && d.items.some((e) => e.what.trim()))
  const quiz = useMemo(() => (quizDay ? buildQuiz(quizDay) : []), [quizDay])
  const [qi, setQi] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [saved, setSaved] = useState(false)

  const save = () => {
    const items = draft.filter((e) => e.what.trim())
    if (!items.length) return
    setDays((ds) => [...ds.filter((d) => d.date !== today()), { date: today(), items }].slice(-60))
    setSaved(true)
  }
  const finishQuiz = () => {
    setDays((ds) => ds.map((d) => (d.date === quizDay!.date ? { ...d, quizzed: true } : d)))
    if (score >= Math.ceil(quiz.length / 2)) onWin()
  }
  const set = (i: number, k: keyof Entry, v: string) => setDraft((d) => d.map((e, n) => (n === i ? { ...e, [k]: v } : e)))

  return (
    <div className="game journal">
      {quizDay && quiz.length > 0 && qi < quiz.length && (
        <div className="jq">
          <p className="sg-meta">Recall {weekday(quizDay.date)} · {qi + 1} of {quiz.length}</p>
          <p className="cq-q">{quiz[qi].q}</p>
          <div className="bite-opts">
            {quiz[qi].options.map((o, n) => {
              const state = pick === null ? '' : n === quiz[qi].answer ? 'right' : n === pick ? 'wrong' : 'dim'
              return <button key={o + n} className={`bite-opt ${state}`} disabled={pick !== null} onClick={() => { setPick(n); if (n === quiz[qi].answer) setScore((s) => s + 1) }}>{o}</button>
            })}
          </div>
          {pick !== null && (
            <button className="pill solid" onClick={() => { const n = qi + 1; setQi(n); setPick(null); if (n >= quiz.length) finishQuiz() }}>
              {qi + 1 < quiz.length ? 'Next' : 'Finish'}
            </button>
          )}
        </div>
      )}
      {quizDay && qi >= quiz.length && quiz.length > 0 && (
        <p className="jq-done"><strong>{score} / {quiz.length}</strong> remembered from {weekday(quizDay.date)}. Recalling your own day like this strengthens everyday memory.</p>
      )}

      <div className="jw">
        <p className="cq-q">Today: 3 things you did</p>
        <p className="pg-note">Write them tonight. Tomorrow this page asks you when and with whom. Short is fine: "Standup", "Call with Ravi".</p>
        {draft.map((e, i) => (
          <div key={i} className="jrow">
            <input placeholder={['Meeting about…', 'Lunch with…', 'Worked on…'][i] ?? 'What happened'} value={e.what} onChange={(ev) => set(i, 'what', ev.target.value)} aria-label={`Thing ${i + 1}: what`} />
            <input type="time" value={e.time} onChange={(ev) => set(i, 'time', ev.target.value)} aria-label={`Thing ${i + 1}: time`} />
            <input placeholder="With who (optional)" value={e.who} onChange={(ev) => set(i, 'who', ev.target.value)} aria-label={`Thing ${i + 1}: with who`} />
          </div>
        ))}
        <div className="row-btns">
          {draft.length < 6 && <button className="pill" onClick={() => setDraft((d) => [...d, { what: '', time: '', who: '' }])}>+ Add one</button>}
          <button className="pill solid" onClick={save}>{saved || todayEntry ? 'Saved ✓ · update' : 'Save today'}</button>
        </div>
        <p className="pg-note">Saved only on this phone.</p>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------- Card Pairs: flip two at a time, find all pairs */

const SYMBOLS = ['🧠', '🤖', '⚡', '🔍', '📦', '🧩', '🎯', '🔗']

export function CardPairs({ onWin }: { onWin: () => void }) {
  const [deck, setDeck] = useState(() => shuffle([...SYMBOLS, ...SYMBOLS]).map((s, i) => ({ s, i })))
  const [open, setOpen] = useState<number[]>([])
  const [found, setFound] = useState<Set<string>>(new Set())
  const [moves, setMoves] = useState(0)
  const [best, setBest] = useStored<number | null>('focus-pairs-best', null)
  const done = found.size === SYMBOLS.length

  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || found.has(deck[i].s)) return
    const next = [...open, i]
    setOpen(next)
    if (next.length === 2) {
      setMoves((m) => m + 1)
      const [a, b] = next
      if (deck[a].s === deck[b].s) {
        const f = new Set(found).add(deck[a].s)
        setFound(f)
        setOpen([])
        if (f.size === SYMBOLS.length) {
          const m = moves + 1
          if (best === null || m < best) setBest(m)
          onWin()
        }
      } else setTimeout(() => setOpen([]), 750)
    }
  }
  const reset = () => { setDeck(shuffle([...SYMBOLS, ...SYMBOLS]).map((s, i) => ({ s, i }))); setOpen([]); setFound(new Set()); setMoves(0) }

  return (
    <div className="game">
      <div className="game-bar"><span>Pairs {found.size} / {SYMBOLS.length}</span><span>Moves {moves}</span><span>Best {best ?? '—'}</span></div>
      <div className="pairs">
        {deck.map((c, i) => {
          const up = open.includes(i) || found.has(c.s)
          return <button key={c.i} className={`pair ${up ? 'up' : ''} ${found.has(c.s) ? 'found' : ''}`} onClick={() => flip(i)} aria-label={up ? c.s : 'Hidden card'}>{up ? c.s : ''}</button>
        })}
      </div>
      <p className="pg-note">Remember where each symbol is. Fewer moves = stronger short-term memory. Perfect is 8.</p>
      {done && <button className="pill solid" onClick={reset}>Play again</button>}
    </div>
  )
}

/* ---------------------------------------------------------- 2-Back: is this letter the same as 2 steps ago? */

export function NBack({ onWin }: { onWin: () => void }) {
  const TRIALS = 24
  const N = 2
  const make = () => {
    const letters = 'BCDFGHKLMPRT'
    const seq: string[] = []
    for (let k = 0; k < TRIALS; k++) {
      if (k >= N && Math.random() < 0.33) seq.push(seq[k - N])
      else seq.push(letters[Math.floor(Math.random() * letters.length)])
    }
    return seq
  }
  const [seq, setSeq] = useState<string[]>(make)
  const [k, setK] = useState(-1)
  const [pressed, setPressed] = useState<boolean[]>([])
  const [best, setBest] = useStored<number | null>('focus-nback-best', null)
  const timer = useRef<number | null>(null)
  const running = k >= 0 && k < TRIALS
  const finished = k >= TRIALS

  useEffect(() => {
    if (!running) return
    timer.current = window.setTimeout(() => setK(k + 1), 2200)
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [k, running])

  const isMatch = (n: number) => n >= N && seq[n] === seq[n - N]
  const score = useMemo(() => {
    if (!finished) return 0
    let right = 0
    for (let n = 0; n < TRIALS; n++) if (!!pressed[n] === isMatch(n)) right++
    return Math.round((right / TRIALS) * 100)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  useEffect(() => {
    if (!finished) return
    if (best === null || score > best) setBest(score)
    if (score >= 80) onWin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  const press = () => running && setPressed((p) => { const c = [...p]; c[k] = true; return c })
  const start = () => { setSeq(make()); setPressed([]); setK(0) }

  return (
    <div className="game">
      <div className="game-bar"><span>{running ? `${k + 1} / ${TRIALS}` : finished ? 'Done' : 'Ready'}</span><span>2-back</span><span>Best {best ?? '—'}%</span></div>
      {running && <p key={k} className="nback-letter">{seq[k]}</p>}
      {running && <button className={`pill solid big nback-btn ${pressed[k] ? 'hit' : ''}`} onClick={press}>Same as 2 ago</button>}
      {!running && (
        <>
          {finished && <p className="sg-big">{score}%</p>}
          <p className="pg-note">A letter appears every 2 seconds. Tap the button when it is the same letter as <strong>two letters before</strong>. This trains working memory: holding things in mind while new things arrive, like in a meeting.</p>
          <button className="pill solid" onClick={start}>{finished ? 'Play again' : 'Start'}</button>
        </>
      )}
    </div>
  )
}

/* ---------------------------------------------------------- Word Recall: study, distraction, then recall */

const WORDS = ['river', 'ladder', 'candle', 'jacket', 'orange', 'garden', 'piano', 'button', 'mirror', 'rocket', 'pillow', 'ticket', 'violin', 'camera', 'bridge', 'wallet', 'lemon', 'anchor', 'helmet', 'carpet', 'tunnel', 'magnet', 'basket', 'marble']

export function WordRecall({ onWin }: { onWin: () => void }) {
  const [phase, setPhase] = useState<'idle' | 'study' | 'distract' | 'recall' | 'done'>('idle')
  const [set, setSet] = useState<{ target: string[]; grid: string[] }>({ target: [], grid: [] })
  const [t, setT] = useState(0)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [mathQ, setMathQ] = useState(50)
  const [best, setBest] = useStored<number | null>('focus-recall-best', null)

  useEffect(() => {
    if (phase !== 'study' && phase !== 'distract') return
    if (t <= 0) { setPhase(phase === 'study' ? 'distract' : 'recall'); setT(phase === 'study' ? 20 : 0); return }
    const id = setTimeout(() => setT(t - 1), 1000)
    return () => clearTimeout(id)
  }, [phase, t])

  const start = () => {
    const pool = shuffle(WORDS)
    const target = pool.slice(0, 8)
    setSet({ target, grid: shuffle([...target, ...pool.slice(8, 16)]) })
    setChosen(new Set())
    setMathQ(50 + Math.floor(Math.random() * 30))
    setPhase('study')
    setT(25)
  }
  const check = () => {
    const right = [...chosen].filter((w) => set.target.includes(w)).length
    const wrong = chosen.size - right
    const pts = Math.max(0, right - wrong)
    if (best === null || pts > best) setBest(pts)
    if (pts >= 6) onWin()
    setPhase('done')
  }
  const right = [...chosen].filter((w) => set.target.includes(w)).length

  return (
    <div className="game">
      <div className="game-bar"><span>Word recall</span><span>{phase === 'study' || phase === 'distract' ? `${t}s` : ''}</span><span>Best {best ?? '—'}/8</span></div>
      {phase === 'idle' && (
        <>
          <p className="pg-note">Study 8 words for 25 seconds. Then a short distraction. Then pick the 8 words out of 16. Tip: link them into a silly story ("a rocket carried a piano across the river…").</p>
          <button className="pill solid" onClick={start}>Start</button>
        </>
      )}
      {phase === 'study' && <div className="word-study">{set.target.map((w) => <span key={w}>{w}</span>)}</div>}
      {phase === 'distract' && (
        <div className="distract">
          <p className="cq-q">Count back by 3 from {mathQ}, out loud.</p>
          <p className="pg-note">{mathQ}, {mathQ - 3}, {mathQ - 6}… keep going until the timer ends.</p>
        </div>
      )}
      {(phase === 'recall' || phase === 'done') && (
        <>
          <p className="cq-q">{phase === 'done' ? `${right} of 8 remembered${chosen.size - right ? `, ${chosen.size - right} wrong` : ''}` : 'Tap the 8 words you studied'}</p>
          <div className="word-grid">
            {set.grid.map((w) => {
              const on = chosen.has(w)
              const state = phase !== 'done' ? (on ? 'on' : '') : set.target.includes(w) ? (on ? 'right' : 'missed') : on ? 'wrong' : 'dim'
              return (
                <button key={w} className={`wg ${state}`} disabled={phase === 'done'} onClick={() => setChosen((c) => { const n = new Set(c); if (n.has(w)) n.delete(w); else n.add(w); return n })}>{w}</button>
              )
            })}
          </div>
          {phase === 'recall' ? <button className="pill solid" onClick={check} disabled={chosen.size === 0}>Check ({chosen.size}/8)</button> : <button className="pill solid" onClick={start}>New words</button>}
        </>
      )}
    </div>
  )
}
