import { useMemo, useState } from 'react'
import { DOMAINS, QUESTIONS, RESOURCES, type Question } from '../content/cert'
import { shuffle, useStored } from '../lib/store'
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

function Practice({ pool, setResults, onExit }: {
  pool: Question[]
  setResults: (fn: (r: Results) => Results) => void
  onExit: () => void
}) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const q = pool[i]
  if (!q) {
    return (
      <div className="cq done">
        <p className="quiz-big">Round done</p>
        <p>Your readiness score has been updated above.</p>
        <button className="pill solid" onClick={onExit}>Back to study plan</button>
      </div>
    )
  }
  const area = DOMAINS.find((d) => d.id === q.domain)!
  const choose = (n: number) => {
    if (pick !== null) return
    setPick(n)
    setResults((r) => ({ ...r, [q.id]: n === q.answer }))
  }
  return (
    <div className="cq">
      <p className="cq-meta">{area.name} · question {i + 1} of {pool.length}</p>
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
          <button className="pill solid" onClick={() => { setI(i + 1); setPick(null) }}>Next</button>
        </div>
      )}
    </div>
  )
}

export default function Cert() {
  const [results, setResults] = useStored<Results>('cert-results', {})
  const [pool, setPool] = useState<Question[] | null>(null)
  const [openArea, setOpenArea] = useState<string | null>(DOMAINS[0].id)
  const { score, per } = useMemo(() => readiness(results), [results])
  const weakest = [...per].sort((a, b) => a.pct - b.pct)[0]

  const start = (domain?: string) => {
    const qs = domain ? QUESTIONS.filter((q) => q.domain === domain) : QUESTIONS
    setPool(shuffle(qs).slice(0, domain ? qs.length : 8))
    setTimeout(() => document.getElementById('practice')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  return (
    <main className="pg pg-cert">
      <header className="pg-hero cert-hero">
        <div>
          <p className="pg-kicker">Claude Certified Architect · Foundations</p>
          <h1 className="pg-title">Get exam<br />ready.</h1>
          <p className="pg-lead">Five areas, scenario questions with simple explanations, and one score that shows how ready you are.</p>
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
            <button className="pill solid" onClick={() => start()}>Quick round · 8 questions</button>
            {weakest && Object.keys(results).length > 0 && (
              <button className="pill" onClick={() => start(weakest.id)}>Practice my weakest: {weakest.name}</button>
            )}
          </div>
        </div>
        <p className="pg-note warn">Exam facts here come from community guides (about 60 scenario questions, pass mark 720/1000). Area weights are approximate: check Anthropic's official exam guide before you book.</p>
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
          <Practice pool={pool} setResults={setResults} onExit={() => setPool(null)} />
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
