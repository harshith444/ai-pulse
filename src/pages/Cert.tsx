import { useEffect, useMemo, useState } from 'react'
import { DOMAINS, EXAM_FACTS, QUESTIONS, RESOURCES, type Question } from '../content/cert'
import { shuffle, useMarkDay, useStored } from '../lib/store'
import './pages.css'

type Results = Record<string, boolean> // question id -> last answer was right

function readiness(results: Results) {
  // each area scores by its share of right answers, weighted by exam weight
  let total = 0
  const per = DOMAINS.map((d) => {
    const qs = QUESTIONS.filter((q) => q.domain === d.id)
    const right = qs.filter((q) => results[q.id]).length
    const tried = qs.filter((q) => q.id in results).length
    const pct = qs.length ? right / qs.length : 0
    total += pct * d.weight
    return { ...d, right, tried, count: qs.length, pct }
  })
  return { score: Math.round(total), per }
}

function Practice({ pool, setResults, onExit, exam, onFinish }: {
  pool: Question[]
  exam: boolean
  onFinish: () => void
  setResults: (fn: (r: Results) => Results) => void
  onExit: () => void
}) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const q = pool[i]
  useEffect(() => {
    if (!exam || !q) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [exam, q])
  const mins = Math.floor((now - start) / 60000)
  const secs = Math.floor(((now - start) % 60000) / 1000)
  if (!q) {
    const pct = Math.round((right / pool.length) * 100)
    return (
      <div className="cq done">
        {exam ? (
          <>
            <p className="quiz-big">{pct}%</p>
            <p className={`exam-verdict ${pct >= 72 ? 'pass' : 'fail'}`}>{pct >= 72 ? 'Pass' : 'Not yet'} · pass mark 72%</p>
            <p>{right} of {pool.length} right in {mins} min {secs} s. {pct >= 72 ? 'Keep practicing your weakest area to stay sharp.' : 'Practice your weakest area, then try the mock exam again.'}</p>
          </>
        ) : (
          <>
            <p className="quiz-big">{right} / {pool.length}</p>
            <p>Round done. Your readiness score has been updated above.</p>
          </>
        )}
        <button className="pill solid" onClick={onExit}>Back to study plan</button>
      </div>
    )
  }
  const area = DOMAINS.find((d) => d.id === q.domain)!
  const choose = (n: number) => {
    if (pick !== null) return
    setPick(n)
    if (n === q.answer) setRight((r) => r + 1)
    setResults((r) => ({ ...r, [q.id]: n === q.answer }))
  }
  return (
    <div className="cq">
      <p className="cq-meta">{exam ? `Mock exam · ${mins}:${String(secs).padStart(2, '0')} · ` : ''}{area.name} · question {i + 1} of {pool.length}</p>
      <p className="cq-q">{q.q}</p>
      <ol className="cq-opts">
        {q.options.map((o, n) => {
          const state = pick === null ? '' : n === q.answer ? 'right' : n === pick ? 'wrong' : 'dim'
          return (
            <li key={o}>
              <button className={`cq-opt ${state}`} onClick={() => choose(n)} disabled={pick !== null}>
                <span className="cq-letter">{'ABCD'[n]}</span>{o}
              </button>
            </li>
          )
        })}
      </ol>
      {pick !== null && (
        <div className="cq-why">
          <p><strong>{pick === q.answer ? 'Correct.' : 'Not quite.'}</strong> {q.why}</p>
          <button className="pill solid" onClick={() => { if (i + 1 === pool.length) onFinish(); setI(i + 1); setPick(null) }}>{i + 1 === pool.length ? 'See result' : 'Next'}</button>
        </div>
      )}
    </div>
  )
}

export default function Cert() {
  const [results, setResults] = useStored<Results>('cert-results', {})
  const [pool, setPool] = useState<Question[] | null>(null)
  const [exam, setExam] = useState(false)
  const [runId, setRunId] = useState(0)
  const { mark, streak } = useMarkDay('cert-days')
  const [openArea, setOpenArea] = useState<string | null>(DOMAINS[0].id)
  const { score, per } = useMemo(() => readiness(results), [results])
  const weakest = [...per].sort((a, b) => a.pct - b.pct)[0]

  const start = (domain?: string, mock = false, diagnostic = false) => {
    const qs = domain ? QUESTIONS.filter((q) => q.domain === domain) : QUESTIONS
    setExam(mock)
    setRunId((n) => n + 1)
    if (diagnostic) {
      // 2 questions from each area, like a real diagnostic: shows where to study first
      setPool(DOMAINS.flatMap((d) => shuffle(QUESTIONS.filter((q) => q.domain === d.id)).slice(0, 2)))
    } else {
      setPool(shuffle(qs).slice(0, domain || mock ? qs.length : 8))
    }
    setTimeout(() => document.getElementById('practice')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  return (
    <main className="pg pg-cert">
      <header className="pg-hero cert-hero">
        <div>
          <p className="pg-kicker">Claude Certified Architect · Foundations (CCAR-F)</p>
          <h1 className="pg-title">Get exam<br />ready.</h1>
          <p className="pg-lead">Five areas, scenario questions with simple explanations, and one score that shows how ready you are.</p>
          {streak > 0 && <p className="pg-kicker">🔥 {streak}-day study streak</p>}
        </div>
        <div className="gauge" role="img" aria-label={`Readiness ${score} out of 100`}>
          <svg viewBox="0 0 120 70" aria-hidden>
            <path d="M10 62 A50 50 0 0 1 110 62" className="g-track" />
            <path d="M10 62 A50 50 0 0 1 110 62" className="g-fill" style={{ strokeDasharray: `${(score / 100) * 157} 157` }} />
          </svg>
          <p className="g-num">{score}</p>
          <p className="g-label">readiness · aim for 75+</p>
        </div>
      </header>

      <section className="pg-section">
        <div className="section-row">
          <h2 className="pg-h2">The five areas</h2>
          <div className="row-btns">
            {Object.keys(results).length === 0 && <button className="pill solid" onClick={() => start(undefined, false, true)}>Start here: 10-question diagnostic</button>}
            <button className={Object.keys(results).length ? 'pill solid' : 'pill'} onClick={() => start()}>Quick round · 8 questions</button>
            <button className="pill" onClick={() => start(undefined, true)}>Mock exam · all {QUESTIONS.length}, timed</button>
            {weakest && Object.keys(results).length > 0 && (
              <button className="pill" onClick={() => start(weakest.id)}>Practice my weakest: {weakest.name}</button>
            )}
          </div>
        </div>
        <dl className="facts-grid">
          {EXAM_FACTS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <p className="pg-note warn">Facts and area weights as listed by aicertguides.com (a community site your senior recommended), which cites Anthropic's Exam Guide v1.0, July 2026. Booking is currently through Anthropic's Partner Academy for partner companies: confirm on the official page before you plan. This tab's pass line (72%) is a simple stand-in for the real 720 scaled score.</p>
        <ul className="areas">
          {per.map((d) => (
            <li key={d.id} className={`area ${openArea === d.id ? 'open' : ''}`}>
              <button className="area-head" onClick={() => setOpenArea(openArea === d.id ? null : d.id)} aria-expanded={openArea === d.id}>
                <span className="area-weight">{d.weight}%</span>
                <span className="area-name">{d.name}</span>
                <span className="area-bar"><span style={{ width: `${d.pct * 100}%` }} /></span>
                <span className="area-score">{d.right}/{d.count}</span>
              </button>
              {openArea === d.id && (
                <div className="area-body">
                  <p className="area-simple">{d.simple}</p>
                  <ul className="area-learn">{d.learn.map((l) => <li key={l}>{l}</li>)}</ul>
                  <p className="area-practice"><strong>Hands-on:</strong> {d.practice}</p>
                  <button className="pill solid" onClick={() => start(d.id)}>Practice this area</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {pool && (
        <section className="pg-section" id="practice">
          <h2 className="pg-h2">Practice</h2>
          <Practice key={runId} pool={pool} exam={exam} setResults={setResults} onExit={() => setPool(null)} onFinish={mark} />
        </section>
      )}

      <section className="pg-section">
        <h2 className="pg-h2">Official sources</h2>
        <ul className="res">
          {RESOURCES.map((r) => <li key={r.url}><a className="pill" href={r.url} target="_blank" rel="noreferrer">{r.label}</a></li>)}
        </ul>
        {Object.keys(results).length > 0 && (
          <button className="link-btn" onClick={() => setResults(() => ({}))}>Reset my scores</button>
        )}
      </section>
    </main>
  )
}
