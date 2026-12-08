import { useEffect, useMemo, useRef, useState } from 'react'
import { FILLER_HUNT, SAY_IT, WORD_UPGRADE } from '../content/speak'
import { getSR, type SR } from '../lib/speech'
import { shuffle, useStored } from '../lib/store'

/* ---------------------------------------------------------- Filler Hunt: tap every filler word, fast */

export function FillerHunt({ onDone }: { onDone: () => void }) {
  const rounds = useMemo(() => shuffle(FILLER_HUNT).slice(0, 4), [])
  const [r, setR] = useState(0)
  const [hit, setHit] = useState<Set<number>>(new Set())
  const [misses, setMisses] = useState(0)
  const [start] = useState(() => Date.now())
  const [end, setEnd] = useState<number | null>(null)
  const [best, setBest] = useStored<number | null>('speak-hunt-best', null)

  const tokens = useMemo(() => (rounds[r] ?? '').split(' ').map((t) => ({ filler: t.includes('*'), text: t.replace('*', '').replace('_', ' ') })), [rounds, r])
  const need = tokens.filter((t) => t.filler).length

  const tap = (i: number) => {
    if (end) return
    if (!tokens[i].filler) { setMisses((m) => m + 1); return }
    setHit((prev) => new Set(prev).add(i)) // functional update: quick taps all count
  }

  useEffect(() => {
    if (!need || hit.size < need) return
    const t = setTimeout(() => {
      if (r + 1 < rounds.length) { setR(r + 1); setHit(new Set()) }
      else {
        const secs = Math.round((Date.now() - start) / 100) / 10 + misses * 2
        setEnd(secs)
        if (best === null || secs < best) setBest(secs)
        onDone()
      }
    }, 450)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit, need])

  if (end !== null) {
    return (
      <div className="sg-card">
        <p className="sg-big">{end}s</p>
        <p>All fillers found. {misses ? `${misses} wrong taps added ${misses * 2}s.` : 'No wrong taps!'} Best: {best}s.</p>
        <p className="pg-note">Now listen for these words when you speak. A short pause sounds more confident than a filler.</p>
      </div>
    )
  }
  return (
    <div className="sg-card">
      <p className="sg-meta">Round {r + 1} of {rounds.length} · tap the {need} filler word{need > 1 ? 's' : ''}</p>
      <p className="hunt">
        {tokens.map((t, i) => (
          <button key={i} className={`hunt-word ${hit.has(i) ? 'got' : ''}`} onClick={() => tap(i)}>{t.text}</button>
        ))}
      </p>
      <p className="sg-meta">Found {hit.size} / {need} · wrong taps {misses}</p>
    </div>
  )
}

/* ---------------------------------------------------------- Word Upgrade: weak phrase → professional phrase */

export function WordUpgrade({ onDone }: { onDone: () => void }) {
  const items = useMemo(() => shuffle(WORD_UPGRADE).slice(0, 5), [])
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const item = items[i]

  if (!item) {
    return (
      <div className="sg-card">
        <p className="sg-big">{score} / {items.length}</p>
        <p>{score >= 4 ? 'Strong vocabulary. Use one of these words today.' : 'Good start. Play again tomorrow: new words each time.'}</p>
      </div>
    )
  }
  const choose = (n: number) => {
    if (pick !== null) return
    setPick(n)
    if (n === item.best) setScore((s) => s + 1)
  }
  const parts = item.sentence.split(new RegExp(`(${item.weak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'i'))
  return (
    <div className="sg-card">
      <p className="sg-meta">{i + 1} of {items.length} · upgrade the weak words</p>
      <p className="upg-sentence">{parts.map((p, n) => p.toLowerCase() === item.weak.toLowerCase() ? <mark key={n}>{p}</mark> : <span key={n}>{p}</span>)}</p>
      <div className="bite-opts">
        {item.options.map((o, n) => {
          const state = pick === null ? '' : n === item.best ? 'right' : n === pick ? 'wrong' : 'dim'
          return <button key={o} className={`bite-opt ${state}`} disabled={pick !== null} onClick={() => choose(n)}>{o}</button>
        })}
      </div>
      {pick !== null && (
        <>
          <p className="sg-why">{item.why}</p>
          <button className="pill solid" onClick={() => {
            setPick(null)
            if (i + 1 === items.length) onDone()
            setI(i + 1)
          }}>{i + 1 === items.length ? 'See score' : 'Next'}</button>
        </>
      )}
    </div>
  )
}

/* ---------------------------------------------------------- Say It Clearly: read aloud, the mic checks */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean)

/** Share of target words the mic heard, in order (longest common subsequence). */
function clarity(target: string, heard: string) {
  const a = norm(target)
  const b = norm(heard)
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
  const heardSet = new Set(b)
  return { pct: Math.round((dp[a.length][b.length] / a.length) * 100), missed: a.filter((w) => !heardSet.has(w)) }
}

export function SayIt({ onDone }: { onDone: () => void }) {
  const lines = useMemo(() => shuffle(SAY_IT).slice(0, 3), [])
  const [i, setI] = useState(0)
  const [heard, setHeard] = useState('')
  const [on, setOn] = useState(false)
  const [results, setResults] = useState<number[]>([])
  const rec = useRef<SR | null>(null)
  const supported = !!getSR()
  useEffect(() => () => rec.current?.stop(), [])

  if (!supported) return <div className="sg-card"><p>This browser has no speech-to-text. Try Chrome or Safari on your phone.</p></div>
  if (i >= lines.length) {
    const avg = Math.round(results.reduce((a, b) => a + b, 0) / results.length)
    return (
      <div className="sg-card">
        <p className="sg-big">{avg}%</p>
        <p>{avg >= 90 ? 'Very clear. People will understand you easily.' : avg >= 70 ? 'Mostly clear. Slow down a little and finish each word.' : 'Slow down, open your mouth wider, and say the last sound of each word.'}</p>
      </div>
    )
  }
  const target = lines[i]
  const result = heard && !on ? clarity(target, heard) : null

  const listen = () => {
    const Ctor = getSR()
    if (!Ctor) return
    const r = new Ctor()
    r.lang = 'en-IN'
    r.continuous = false
    r.interimResults = true
    r.onresult = (e) => {
      let t = ''
      for (let k = 0; k < e.results.length; k++) t += e.results[k][0].transcript
      setHeard(t)
    }
    r.onend = () => setOn(false)
    r.onerror = () => setOn(false)
    rec.current = r
    setHeard('')
    setOn(true)
    r.start()
  }

  return (
    <div className="sg-card">
      <p className="sg-meta">{i + 1} of {lines.length} · read this aloud, at a calm speed</p>
      <p className="say-target">{target}</p>
      <button className={`mic small ${on ? 'on' : ''}`} onClick={on ? () => rec.current?.stop() : listen}>
        <span className="mic-ring" aria-hidden />
        <span className="mic-label">{on ? 'Listening…' : heard ? 'Try again' : 'Tap and read'}</span>
      </button>
      {heard && <p className="say-heard">Heard: "{heard}"</p>}
      {result && (
        <>
          <p className="sg-big small">{result.pct}% clear</p>
          {result.missed.length > 0 && <p className="sg-why">Not heard: {result.missed.join(', ')}. Say these more slowly.</p>}
          <button className="pill solid" onClick={() => {
            const next = [...results, result.pct]
            setResults(next)
            setHeard('')
            if (i + 1 === lines.length) onDone()
            setI(i + 1)
          }}>{i + 1 === lines.length ? 'See score' : 'Next sentence'}</button>
        </>
      )}
    </div>
  )
}
