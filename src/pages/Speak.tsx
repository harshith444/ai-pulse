import { useEffect, useMemo, useRef, useState } from 'react'
import { COACH, FILLERS, HEDGES, PITCH_TOPICS, POINT_FIRST } from '../content/speak'
import { loadIssue } from '../data'
import { today, useMarkDay, useStored } from '../lib/store'
import { getSR, type SR } from '../lib/speech'
import { SayIt, FillerHunt, WordUpgrade } from './SpeakGames'
import './pages.css'

/* ---------------------------------------------------------- analysis (runs in the browser) */

interface Analysis {
  words: number
  sentences: number
  avgLen: number
  fillers: { phrase: string; count: number }[]
  fillerCount: number
  hedgeCount: number
  firstLen: number
  scores: { clarity: number; structure: number; fillers: number; confidence: number }
  tips: string[]
}

const clamp = (n: number) => Math.max(1, Math.min(10, Math.round(n)))
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function countPhrase(text: string, phrase: string) {
  return (text.match(new RegExp(`\\b${esc(phrase)}\\b`, 'gi')) || []).length
}

function analyse(raw: string): Analysis | null {
  const text = raw.replace(/\s+/g, ' ').trim()
  const words = text ? text.split(' ').length : 0
  if (words < 15) return null
  // voice transcripts often lack full stops: treat "and so", "and then" runs as one long sentence
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0)
  const avgLen = words / Math.max(1, sentences.length)
  const fillers = FILLERS.map((p) => ({ phrase: p, count: countPhrase(text, p) })).filter((f) => f.count > 0).sort((a, b) => b.count - a.count)
  const fillerCount = fillers.reduce((s, f) => s + f.count, 0)
  const hedgeCount = HEDGES.reduce((s, p) => s + countPhrase(text, p), 0)
  const firstLen = sentences[0]?.split(' ').length ?? words
  const per100 = (n: number) => (n / words) * 100

  const scores = {
    clarity: clamp(11 - Math.max(0, avgLen - 12) / 3),
    structure: clamp((firstLen <= 18 ? 8 : firstLen <= 30 ? 6 : 3) + (sentences.length >= 3 ? 2 : 0) - (avgLen > 30 ? 2 : 0)),
    fillers: clamp(10 - per100(fillerCount) * 1.2),
    confidence: clamp(10 - per100(hedgeCount) * 2.5),
  }
  const tips: string[] = []
  if (fillers[0]) tips.push(`Your top filler is "${fillers[0].phrase}" (${fillers[0].count}×). Replace it with a short pause.`)
  if (avgLen > 22) tips.push(`Your sentences average ${Math.round(avgLen)} words. Aim for under 15: stop, then start a new sentence.`)
  if (firstLen > 18) tips.push('Your first sentence is long. Say your main point first, in one short sentence.')
  if (hedgeCount > 2) tips.push(`You hedged ${hedgeCount} times ("maybe", "I think"…). Say it directly; it sounds more confident.`)
  if (!tips.length) tips.push('Clear and direct. Next: add one concrete example or number to each point.')
  return { words, sentences: sentences.length, avgLen, fillers, fillerCount, hedgeCount, firstLen, scores, tips }
}

function Highlighted({ text }: { text: string }) {
  const parts = useMemo(() => {
    const phrases = [...new Set([...FILLERS, ...HEDGES])].sort((a, b) => b.length - a.length)
    const re = new RegExp(`\\b(${phrases.map(esc).join('|')})\\b`, 'gi')
    return text.split(re).map((p, i) => {
      const low = p.toLowerCase()
      if (HEDGES.includes(low)) return <mark key={i} className="hl-hedge">{p}</mark>
      if (FILLERS.includes(low)) return <mark key={i} className="hl-filler">{p}</mark>
      return <span key={i}>{p}</span>
    })
  }, [text])
  return <p className="hl-text">{parts}</p>
}

/* ---------------------------------------------------------- microphone (browser speech-to-text) */

function useMic(onText: (t: string) => void) {
  const [on, setOn] = useState(false)
  const [err, setErr] = useState('')
  const rec = useRef<SR | null>(null)
  const finalText = useRef('')
  const supported = !!getSR()

  const start = () => {
    const Ctor = getSR()
    if (!Ctor) return
    const r = new Ctor()
    r.lang = 'en-IN'
    r.continuous = true
    r.interimResults = true
    finalText.current = ''
    r.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) finalText.current += res[0].transcript + ' '
        else interim += res[0].transcript
      }
      onText((finalText.current + interim).trim())
    }
    r.onerror = (e) => setErr(e.error === 'not-allowed' ? 'Microphone blocked. Allow it in your browser settings.' : `Mic error: ${e.error}`)
    r.onend = () => setOn(false)
    rec.current = r
    setErr('')
    r.start()
    setOn(true)
  }
  const stop = () => { rec.current?.stop(); setOn(false) }
  return { on, err, supported, start, stop }
}

/* ---------------------------------------------------------- progress chart */

interface Saved { date: string; topic: string; scores: Analysis['scores']; words: number }

function Progress({ saved }: { saved: Saved[] }) {
  const series = [
    ...COACH.map((c) => ({ date: c.date, avg: (c.scores.clarity + c.scores.structure + c.scores.fillers + c.scores.confidence) / 4, coach: true })),
    ...saved.map((s) => ({ date: s.date, avg: (s.scores.clarity + s.scores.structure + s.scores.fillers + s.scores.confidence) / 4, coach: false })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const W = 320
  const H = 120
  const x = (i: number) => (series.length < 2 ? W / 2 : 16 + (i / (series.length - 1)) * (W - 32))
  const y = (v: number) => H - 14 - (v / 10) * (H - 28)
  return (
    <div className="progress">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Average score over ${series.length} sessions`}>
        {[2.5, 5, 7.5].map((g) => <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} className="pr-grid" />)}
        <polyline points={series.map((s, i) => `${x(i)},${y(s.avg)}`).join(' ')} className="pr-line" />
        {series.map((s, i) => <circle key={i} cx={x(i)} cy={y(s.avg)} r={s.coach ? 6 : 4.5} className={s.coach ? 'pr-dot coach' : 'pr-dot'} />)}
      </svg>
      <p className="pg-note">Average of 4 scores (out of 10). Big dots are sessions reviewed by Claude in chat.</p>
    </div>
  )
}

/* ---------------------------------------------------------- page */

export default function Speak() {
  const [text, setText] = useState('')
  const [topic, setTopic] = useState(PITCH_TOPICS[0])
  const [saved, setSaved] = useStored<Saved[]>('speak-sessions', [])
  const { mark, streak } = useMarkDay('speak-days')
  const [game, setGame] = useState<'hunt' | 'upgrade' | 'say'>('hunt')
  const [gameKey, setGameKey] = useState(0)
  const [pf, setPf] = useState(0)
  const [pfPick, setPfPick] = useState<number | null>(null)
  const [secs, setSecs] = useState(0)
  const timer = useRef<number | null>(null)
  const mic = useMic(setText)
  const a = useMemo(() => analyse(text), [text])
  const coach = COACH[COACH.length - 1]

  useEffect(() => {
    loadIssue().then((i) => {
      const top = i.stories[0]?.headline
      if (top) setTopic(`Explain today's top AI story in 30 seconds: "${top}"`)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (mic.on) {
      setSecs(0)
      timer.current = window.setInterval(() => setSecs((s) => s + 1), 1000)
    } else if (timer.current) {
      clearInterval(timer.current)
    }
    return () => { if (timer.current) clearInterval(timer.current) }
  }, [mic.on])

  const save = () => { if (!a) return; setSaved((s) => [...s, { date: today(), topic, scores: a.scores, words: a.words }].slice(-120)); mark() }
  const drill = POINT_FIRST[pf]

  return (
    <main className="pg pg-speak">
      <header className="pg-hero">
        <p className="pg-kicker">Your English coach</p>
        <h1 className="pg-title">Say it<br />clearly.</h1>
        <p className="pg-lead">Speak for 30 seconds. You get scores, your filler words highlighted, and one tip to fix next time. Your text and scores stay on your phone. The mic uses your browser's speech-to-text, which may send the audio to the browser maker (Chrome uses Google).</p>
      </header>

      <section className="pg-section speak-main">
        <div className="speak-topic">
          <span className="pg-kicker">Today's topic</span>
          <p>{topic}</p>
          <div className="chips">
            {PITCH_TOPICS.map((t) => <button key={t} aria-pressed={topic === t} onClick={() => setTopic(t)}>{t}</button>)}
          </div>
        </div>

        <div className="mic-row">
          {mic.supported ? (
            <button className={`mic ${mic.on ? 'on' : ''}`} onClick={mic.on ? mic.stop : mic.start} aria-pressed={mic.on}>
              <span className="mic-ring" aria-hidden />
              <span className="mic-label">{mic.on ? `Stop · ${secs}s` : 'Tap and speak'}</span>
            </button>
          ) : (
            <p className="pg-note">Your browser has no speech-to-text. Record in Apple Voice Memos, then paste the transcript below.</p>
          )}
          {mic.err && <p className="pg-note warn">{mic.err}</p>}
        </div>

        <textarea
          className="speak-box"
          placeholder="Or paste a transcript here (Apple Voice Memos → Transcript → Copy)."
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
        />

        {a ? (
          <div className="speak-result">
            <ul className="scores">
              {(['clarity', 'structure', 'fillers', 'confidence'] as const).map((k) => (
                <li key={k} style={{ '--v': a.scores[k] } as React.CSSProperties}>
                  <span className="sc-num">{a.scores[k]}</span>
                  <span className="sc-name">{k === 'fillers' ? 'few fillers' : k}</span>
                  <span className="sc-bar"><span /></span>
                </li>
              ))}
            </ul>
            <div className="speak-tips">
              <h3>Fix this next time</h3>
              <ul>{a.tips.map((t) => <li key={t}>{t}</li>)}</ul>
              <p className="pg-note">{a.words} words · {a.sentences} sentences · {a.fillerCount} fillers · {a.hedgeCount} hedges</p>
              <button className="pill solid" onClick={save}>Save to my progress</button>
            </div>
            <div className="speak-hl">
              <h3>Your words <span className="legend-inline"><mark className="hl-filler">filler</mark> <mark className="hl-hedge">unsure</mark></span></h3>
              <Highlighted text={text} />
            </div>
          </div>
        ) : (
          <p className="pg-note">Speak or paste at least 15 words to see your scores.</p>
        )}
      </section>

      <section className="pg-section">
        <div className="section-row">
          <div>
            <h2 className="pg-h2">Speaking games</h2>
            <p className="pg-note">Two minutes a day. {streak > 0 ? `🔥 ${streak}-day speaking streak.` : 'Finish one game to start your streak.'}</p>
          </div>
          <div className="chips" role="group" aria-label="Choose a game">
            <button aria-pressed={game === 'hunt'} onClick={() => { setGame('hunt'); setGameKey((k) => k + 1) }}>Filler hunt</button>
            <button aria-pressed={game === 'upgrade'} onClick={() => { setGame('upgrade'); setGameKey((k) => k + 1) }}>Word upgrade</button>
            <button aria-pressed={game === 'say'} onClick={() => { setGame('say'); setGameKey((k) => k + 1) }}>Say it clearly</button>
          </div>
        </div>
        <div className="sg-wrap">
          {game === 'hunt' && <FillerHunt key={gameKey} onDone={mark} />}
          {game === 'upgrade' && <WordUpgrade key={gameKey} onDone={mark} />}
          {game === 'say' && <SayIt key={gameKey} onDone={mark} />}
          <button className="link-btn" onClick={() => setGameKey((k) => k + 1)}>New round</button>
        </div>
      </section>

      <section className="pg-split">
        <div className="pg-panel">
          <h2 className="pg-h2">Coach notes from Claude</h2>
          <p className="pg-note">Paste a transcript to Claude in chat for a deeper review; it gets added here.</p>
          <div className="coach">
            <p className="coach-date">{coach.date} · {coach.topic}</p>
            <p><strong>Good:</strong> {coach.strengths.join(' · ')}</p>
            <ul>{coach.fix.map((f) => <li key={f}>{f}</li>)}</ul>
            <div className="rewrite">
              <p className="rw-before">{coach.rewrite.before}</p>
              <p className="rw-after">{coach.rewrite.after}</p>
            </div>
            <p className="coach-drill"><strong>Drill:</strong> {coach.drill}</p>
          </div>
        </div>
        <div className="pg-panel">
          <h2 className="pg-h2">Progress</h2>
          <Progress saved={saved} />
          <h2 className="pg-h2 gap">Drill: point first</h2>
          <p className="pg-note">Which version says the main point first, clearly?</p>
          <p className="ramble">"{drill.ramble}"</p>
          <ol className="cq-opts">
            {drill.options.map((o, n) => {
              const state = pfPick === null ? '' : n === drill.best ? 'right' : n === pfPick ? 'wrong' : 'dim'
              return (
                <li key={o}>
                  <button className={`cq-opt ${state}`} disabled={pfPick !== null} onClick={() => setPfPick(n)}>
                    <span className="cq-letter">{'ABC'[n]}</span>{o}
                  </button>
                </li>
              )
            })}
          </ol>
          {pfPick !== null && (
            <button className="pill solid" onClick={() => { setPf((pf + 1) % POINT_FIRST.length); setPfPick(null) }}>Next drill</button>
          )}
        </div>
      </section>
    </main>
  )
}
