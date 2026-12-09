import { useEffect, useMemo, useRef, useState } from 'react'
import { CODE, GLOSSARY, KMEANS_STEPS, LEVELS, MEANING, MEME, QUIZ, TASK_STEPS, type Term } from '../content/learn'
import { daysBetween, today, useMarkDay, useStored } from '../lib/store'
import { loadIssue } from '../data'
import LessonMCP from './LessonMCP'
import './pages.css'

/* ---------------------------------------------------------- k-means on a photo, in the browser */

interface Swatch { rgb: [number, number, number]; share: number; name: string }

const NAMED: [string, [number, number, number]][] = [
  ['black', [20, 20, 22]], ['white', [245, 245, 240]], ['grey', [128, 128, 128]], ['charcoal', [60, 62, 66]],
  ['navy', [22, 34, 90]], ['blue', [40, 90, 200]], ['sky blue', [130, 185, 235]], ['teal', [0, 128, 128]],
  ['olive', [110, 115, 50]], ['green', [40, 140, 70]], ['mint', [160, 225, 200]], ['yellow', [240, 210, 50]],
  ['mustard', [200, 160, 40]], ['orange', [240, 130, 40]], ['red', [200, 30, 40]], ['maroon', [110, 20, 40]],
  ['pink', [240, 150, 180]], ['purple', [110, 60, 160]], ['lavender', [190, 170, 230]], ['beige', [220, 200, 165]],
  ['tan', [190, 150, 105]], ['brown', [110, 70, 40]], ['cream', [245, 235, 210]],
]

function nameColor([r, g, b]: [number, number, number]) {
  let best = NAMED[0][0]
  let bestD = Infinity
  for (const [name, [nr, ng, nb]] of NAMED) {
    const d = (r - nr) ** 2 * 0.3 + (g - ng) ** 2 * 0.59 + (b - nb) ** 2 * 0.11
    if (d < bestD) { bestD = d; best = name }
  }
  return best
}

function kmeans(pixels: number[][], k = 5, rounds = 14): Swatch[] {
  // k-means++ start: spread the first captains apart
  const centers: number[][] = [pixels[Math.floor(Math.random() * pixels.length)]]
  while (centers.length < k) {
    const dists = pixels.map((p) => Math.min(...centers.map((c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2)))
    const total = dists.reduce((a, b) => a + b, 0)
    let r = Math.random() * total
    let i = 0
    while (r > dists[i] && i < dists.length - 1) r -= dists[i++]
    centers.push(pixels[i])
  }
  let labels = new Array(pixels.length).fill(0)
  for (let round = 0; round < rounds; round++) {
    labels = pixels.map((p) => {
      let best = 0
      let bd = Infinity
      centers.forEach((c, j) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2
        if (d < bd) { bd = d; best = j }
      })
      return best
    })
    for (let j = 0; j < k; j++) {
      const team = pixels.filter((_, i) => labels[i] === j)
      if (team.length) centers[j] = [0, 1, 2].map((ch) => team.reduce((s, p) => s + p[ch], 0) / team.length)
    }
  }
  const counts = centers.map((_, j) => labels.filter((l) => l === j).length)
  return centers
    .map((c, j) => {
      const rgb = c.map(Math.round) as [number, number, number]
      return { rgb, share: counts[j] / pixels.length, name: nameColor(rgb) }
    })
    .sort((a, b) => b.share - a.share)
    // two teams with the same color name read as one color to a person: merge them
    .reduce<Swatch[]>((out, sw) => {
      const same = out.find((o) => o.name === sw.name)
      if (same) same.share += sw.share
      else out.push({ ...sw })
      return out
    }, [])
}

const SAMPLES = [
  { label: 'Navy tee on a bed', bg: '#d9c6a5', main: '#1d2b5c', accent: '#f2f2ee', stripe: false },
  { label: 'Olive hoodie', bg: '#e9e6df', main: '#6b6f33', accent: '#2c2c2c', stripe: false },
  { label: 'Striped shirt', bg: '#9fb4c8', main: '#f4f1ea', accent: '#b3242f', stripe: true },
]

function drawSample(canvas: HTMLCanvasElement, s: (typeof SAMPLES)[number]) {
  const g = canvas.getContext('2d')!
  canvas.width = canvas.height = 240
  g.fillStyle = s.bg
  g.fillRect(0, 0, 240, 240)
  // a simple T-shirt shape
  g.fillStyle = s.main
  g.beginPath()
  g.moveTo(80, 40); g.lineTo(160, 40); g.lineTo(210, 80); g.lineTo(185, 110); g.lineTo(165, 95)
  g.lineTo(165, 210); g.lineTo(75, 210); g.lineTo(75, 95); g.lineTo(55, 110); g.lineTo(30, 80); g.closePath()
  g.fill()
  g.fillStyle = s.accent
  if (s.stripe) for (let y = 55; y < 210; y += 22) g.fillRect(75, y, 90, 8)
  else { g.beginPath(); g.arc(120, 44, 18, 0, Math.PI); g.fill() }
  // fabric noise, like a real photo
  const img = g.getImageData(0, 0, 240, 240)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 26
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n
  }
  g.putImageData(img, 0, 0)
}

function readPixels(canvas: HTMLCanvasElement) {
  const small = document.createElement('canvas')
  small.width = small.height = 72
  const g = small.getContext('2d', { willReadFrequently: true })!
  g.drawImage(canvas, 0, 0, 72, 72)
  const d = g.getImageData(0, 0, 72, 72).data
  const px: number[][] = []
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]])
  return px
}

function ColorLab({ onRun }: { onRun: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [sample, setSample] = useState(0)
  const [swatches, setSwatches] = useState<Swatch[]>([])
  const [hover, setHover] = useState<{ x: number; y: number; rgb: number[] } | null>(null)
  const [busy, setBusy] = useState(false)

  const analyse = () => {
    if (!canvas.current) return
    setBusy(true)
    requestAnimationFrame(() => {
      setSwatches(kmeans(readPixels(canvas.current!)))
      setBusy(false)
      onRun()
    })
  }

  useEffect(() => {
    if (!canvas.current) return
    drawSample(canvas.current, SAMPLES[sample])
    analyse()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample])

  const onFile = (f?: File) => {
    if (!f || !canvas.current) return
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const c = canvas.current!
      const size = 240
      c.width = c.height = size
      const g = c.getContext('2d')!
      const s = Math.max(size / img.width, size / img.height)
      g.drawImage(img, (size - img.width * s) / 2, (size - img.height * s) / 2, img.width * s, img.height * s)
      URL.revokeObjectURL(url)
      analyse()
    }
    img.src = url
  }

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current
    if (!c) return
    const r = c.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) / r.width) * c.width)
    const y = Math.floor(((e.clientY - r.top) / r.height) * c.height)
    const d = c.getContext('2d')!.getImageData(x, y, 1, 1).data
    setHover({ x: e.clientX - r.left, y: e.clientY - r.top, rgb: [d[0], d[1], d[2]] })
  }

  return (
    <div className="lab-demo">
      <div className="lab-photo">
        <canvas ref={canvas} onPointerMove={onMove} onPointerLeave={() => setHover(null)} aria-label="Clothing photo" />
        {hover && (
          <span className="pixel-tip" style={{ left: hover.x, top: hover.y }}>
            <i style={{ background: `rgb(${hover.rgb.join(',')})` }} />({hover.rgb.join(', ')})
          </span>
        )}
        <p className="lab-hint">Move your finger or mouse over the photo: every pixel is three numbers.</p>
      </div>
      <div className="lab-controls">
        <div className="chips" role="group" aria-label="Sample photos">
          {SAMPLES.map((s, i) => (
            <button key={s.label} aria-pressed={sample === i} onClick={() => setSample(i)}>{s.label}</button>
          ))}
        </div>
        <label className="pill solid file-btn">
          Use my own photo
          <input type="file" accept="image/*" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <p className="lab-private">Your photo stays on your phone. Nothing is uploaded.</p>
        <h4 className="lab-result-title">{busy ? 'Finding color teams…' : 'Main colors the AI found'}</h4>
        <ul className="swatches">
          {swatches.map((s) => (
            <li key={s.rgb.join()} style={{ '--c': `rgb(${s.rgb.join(',')})`, '--w': s.share } as React.CSSProperties}>
              <span className="sw-chip" />
              <span className="sw-name">{s.name}</span>
              <span className="sw-bar"><span /></span>
              <span className="sw-pct">{Math.round(s.share * 100)}%</span>
            </li>
          ))}
        </ul>
        <button className="pill" onClick={analyse}>Run again</button>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------- quiz */

function Quiz({ onDone }: { onDone: (score: number) => void }) {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<boolean | null>(null)
  const [score, setScore] = useState(0)
  const done = i >= QUIZ.length
  const item = QUIZ[i]

  const answer = (v: boolean) => {
    if (picked !== null) return
    setPicked(v)
    if (v === item.a) setScore((s) => s + 1)
  }
  const next = () => {
    const n = i + 1
    setI(n)
    setPicked(null)
    if (n >= QUIZ.length) onDone(score)
  }

  if (done) {
    return (
      <div className="quiz-card done">
        <p className="quiz-big">{score} / {QUIZ.length}</p>
        <p>{score === QUIZ.length ? 'Perfect. You understand how AI sees photos.' : 'Good. Read the red ones again, then try once more.'}</p>
        <button className="pill solid" onClick={() => { setI(0); setScore(0) }}>Try again</button>
      </div>
    )
  }
  const right = picked !== null && picked === item.a
  return (
    <div className={`quiz-card ${picked === null ? '' : right ? 'right' : 'wrong'}`}>
      <p className="quiz-count">{i + 1} / {QUIZ.length}</p>
      <p className="quiz-q">{item.q}</p>
      {picked === null ? (
        <div className="quiz-btns">
          <button className="pill" onClick={() => answer(false)}>✗ False</button>
          <button className="pill solid" onClick={() => answer(true)}>✓ True</button>
        </div>
      ) : (
        <>
          <p className="quiz-why"><strong>{right ? 'Correct. ' : 'Not quite. '}</strong>{item.why}</p>
          <button className="pill solid" onClick={next}>{i + 1 < QUIZ.length ? 'Next' : 'See score'}</button>
        </>
      )}
    </div>
  )
}

/* ---------------------------------------------------------- revision cards (spaced repetition) */

const GAPS = [1, 3, 7, 14, 30] // days until a card comes back, by box

function Revision({ unlocked, onGrade }: { unlocked: number; onGrade: () => void }) {
  const [boxes, setBoxes] = useStored<Record<string, { box: number; last: string }>>('learn-boxes', {})
  const [flip, setFlip] = useState(false)
  const due = GLOSSARY.filter((t) => t.level <= unlocked).filter((t) => {
    const s = boxes[t.word]
    return !s || daysBetween(s.last, today()) >= GAPS[s.box]
  })
  const card = due[0]
  const grade = (knew: boolean) => {
    onGrade()
    setBoxes((b) => ({ ...b, [card.word]: { box: knew ? Math.min(4, (b[card.word]?.box ?? -1) + 1) : 0, last: today() } }))
    setFlip(false)
  }
  if (!card) return <p className="rev-empty">All revision done for today. Come back tomorrow.</p>
  return (
    <div className="rev">
      <p className="rev-count">{due.length} card{due.length > 1 ? 's' : ''} to revise today</p>
      <button className={`rev-card ${flip ? 'is-flipped' : ''}`} onClick={() => setFlip(true)} aria-live="polite">
        <span className="rev-word">{card.word}</span>
        {flip ? (
          <span className="rev-back"><strong>{card.meaning}</strong><br />{card.example}</span>
        ) : (
          <span className="rev-hint">Say the meaning out loud, then tap to check.</span>
        )}
      </button>
      {flip && (
        <div className="quiz-btns">
          <button className="pill" onClick={() => grade(false)}>I forgot</button>
          <button className="pill solid" onClick={() => grade(true)}>I knew it</button>
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------- dictionary */

function Dictionary() {
  const [q, setQ] = useState('')
  const list = useMemo(() => GLOSSARY.filter((t: Term) => (t.word + t.meaning).toLowerCase().includes(q.toLowerCase())), [q])
  return (
    <div className="dict">
      <input className="dict-search" placeholder="Search a word, like RAG" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the dictionary" />
      <dl>
        {list.map((t) => (
          <div key={t.word} className="dict-row">
            <dt>{t.word} <span className="dict-lv">Level {t.level}</span></dt>
            <dd>{t.meaning} <em>{t.example}</em></dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/* ---------------------------------------------------------- page */

export default function Learn() {
  const [done, setDone] = useStored<number[]>('learn-done', [])
  const { mark } = useMarkDay('learn-days')
  const [open, setOpen] = useState<number | null>(null)
  const [ranDemo, setRanDemo] = useState(false)
  const [trends, setTrends] = useState<string[]>([])
  const unlocked = Math.max(1, ...done.map((n) => n + 1))
  const [copied, setCopied] = useState(false)

  useEffect(() => { loadIssue().then((i) => setTrends(i.trends)).catch(() => {}) }, [])

  const level = open ? LEVELS[open - 1] : null

  return (
    <main className="pg pg-learn">
      <header className="pg-hero">
        <p className="pg-kicker">Learn by building</p>
        <h1 className="pg-title">One app.<br />Ten stops.</h1>
        <p className="pg-lead">Every level teaches one AI idea in simple words, then adds one real piece to your wardrobe app. Ten minutes a day.</p>
        {trends.length > 0 && (
          <p className="hot">
            <span className="hot-label">Hot in AI today</span>
            {trends.map((t) => <span key={t} className="hot-chip">{t}</span>)}
          </p>
        )}
      </header>

      <section className="metro" aria-label="Your learning path">
        <ol className="metro-line">
          {LEVELS.map((l) => {
            const state = done.includes(l.n) ? 'done' : l.open ? 'now' : 'soon'
            return (
              <li key={l.n} className={`stop ${state}`} style={{ '--i': l.n } as React.CSSProperties}>
                <button onClick={() => l.open && setOpen(l.n)} disabled={!l.open} data-cursor={l.open ? 'Open' : undefined}>
                  <span className="stop-dot">{state === 'done' ? '✓' : l.n}</span>
                  <span className="stop-text">
                    <span className="stop-title">{l.title}</span>
                    <span className="stop-piece">{l.open ? l.piece : `Coming soon · ${l.piece}`}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>

      {level && level.n === 1 && (
        <article className="lesson" id="lesson">
          <div className="lesson-head">
            <p className="pg-kicker">Level 1 · about 10 minutes</p>
            <h2 className="pg-title small">{level.title}</h2>
            <button className="pill" onClick={() => setOpen(null)}>Close lesson</button>
          </div>

          <div className="step">
            <span className="step-n">1 · Meme</span>
            <figure className="meme">
              <p className="meme-top">{MEME.top}</p>
              <p className="meme-bottom">{MEME.bottom}</p>
              <figcaption>{MEME.caption}</figcaption>
            </figure>
          </div>

          <div className="step">
            <span className="step-n">2 · In simple words</span>
            <div className="meaning">
              {MEANING.map((m) => (
                <div key={m.title} className="meaning-card">
                  <h3>{m.title}</h3>
                  <p>{m.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="step">
            <span className="step-n">3 · Try it: AI finds the colors</span>
            <ColorLab onRun={() => setRanDemo(true)} />
            <ol className="kmeans-steps">
              {KMEANS_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </div>

          <div className="step">
            <span className="step-n">4 · Quick game: true or false?</span>
            <Quiz onDone={mark} />
          </div>

          <div className="step">
            <span className="step-n">5 · Build it yourself</span>
            <div className="code-wrap">
              <button className="pill code-copy" onClick={() => { navigator.clipboard?.writeText(CODE); setCopied(true) }}>{copied ? 'Copied' : 'Copy code'}</button>
              <pre className="code"><code>{CODE}</code></pre>
            </div>
            <ol className="task">
              {TASK_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </div>

          <div className="lesson-end">
            {done.includes(1) ? (
              <p className="done-msg">Level 1 done. Your new words are in the revision cards below.</p>
            ) : (
              <button className="pill solid big" disabled={!ranDemo} onClick={() => setDone((d) => [...new Set([...d, 1])])}>
                {ranDemo ? 'Mark Level 1 as done' : 'Try the demo first'}
              </button>
            )}
          </div>
        </article>
      )}

      {open === 9 && (
        <LessonMCP
          onClose={() => setOpen(null)}
          done={done.includes(9)}
          onDone={() => { mark(); setDone((d) => [...new Set([...d, 9])]) }}
        />
      )}

      <section className="pg-split">
        <div className="pg-panel">
          <h2 className="pg-h2">Revision cards</h2>
          <p className="pg-note">Words come back after 1, 3, 7, 14 and 30 days, so you never forget them.</p>
          <Revision unlocked={unlocked} onGrade={mark} />
        </div>
        <div className="pg-panel">
          <h2 className="pg-h2">Jargon buster</h2>
          <p className="pg-note">Every hard AI word, in simple English.</p>
          <Dictionary />
        </div>
      </section>
    </main>
  )
}
