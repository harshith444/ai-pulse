import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import Lenis from 'lenis'
import { LAB_NAMES, SKY_TAGS, TAG_COLORS, ago, compact, loadDays, loadIssue, longDate, type Issue, type Item } from './data'
import { AllNews, Models, Papers, Repos, TagPill, TermChip, TopStories, Videos, WordOfDay } from './components/Sections'

const Sky = lazy(() => import('./components/Sky'))

type Tab = 'pulse' | 'learn' | 'cert' | 'speak' | 'focus'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'pulse', label: 'Pulse', icon: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z' },
  { id: 'learn', label: 'Learn', icon: 'M3 7l9-4 9 4-9 4-9-4zm3 3v5c0 1.5 3 3 6 3s6-1.5 6-3v-5' },
  { id: 'cert', label: 'Cert', icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zm-3 9l2 2 4-4' },
  { id: 'speak', label: 'Speak', icon: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zm-7 9a7 7 0 0014 0M12 19v3' },
  { id: 'focus', label: 'Focus', icon: 'M12 12m-9 0a9 9 0 1018 0 9 9 0 10-18 0M12 12m-4 0a4 4 0 108 0 4 4 0 10-8 0' },
]

const COMING: Record<Exclude<Tab, 'pulse'>, { title: string; line: string; when: string; points: string[] }> = {
  learn: {
    title: 'Learn by building your wardrobe app',
    line: 'Ten-minute lessons. A meme, a simple meaning, a small animation, a quick game, then one real piece of code.',
    when: 'Opens week 3',
    points: ['How AI sees photos', 'Embeddings', 'Vector databases', 'RAG', 'LangGraph agents', 'Your own MCP server'],
  },
  cert: {
    title: 'Claude Certified Architect prep',
    line: 'Study plan by exam area, scenario questions with simple answers, and a readiness score.',
    when: 'Opens week 4',
    points: ['Agent design', 'Tools and MCP', 'Claude Code', 'Prompts and structured output', 'Context and reliability'],
  },
  speak: {
    title: 'Your English coach',
    line: 'Paste a voice-memo transcript. Get scores, a cleaner version of what you said, and one drill for tomorrow.',
    when: 'Opens week 3',
    points: ['Filler hunt', 'Point first', '30-second pitch', 'Progress chart'],
  },
  focus: {
    title: 'Five minutes of focus',
    line: 'Short brain games to train attention. Play one round instead of scrolling.',
    when: 'Later',
    points: ['Schulte grid', 'Memory chain', 'Reading sprint', 'Daily streak'],
  },
}

function usePrefersReducedMotion() {
  const [r, setR] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setR(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return r
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}

/* ---------------------------------------------------------- Story sheet */

function Sheet({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (item && !d.open) d.showModal()
    if (!item && d.open) d.close()
  }, [item])
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {item && (
        <div className="sheet-inner" style={{ '--tag': TAG_COLORS[item.tag] } as React.CSSProperties}>
          <button className="sheet-close" onClick={onClose} aria-label="Close">
            <Icon d="M6 6l12 12M18 6L6 18" />
          </button>
          <div className="row-meta">
            <TagPill tag={item.tag} />
            {item.lab !== 'other' && <span className="sheet-lab">{LAB_NAMES[item.lab]}</span>}
          </div>
          <h2 className="sheet-headline">{item.headline}</h2>
          {item.headline !== item.title && <p className="sheet-original">Original title: {item.title}</p>}
          {item.summary && <p className="sheet-summary">{item.summary}</p>}
          {item.why && (
            <p className="why">
              <span className="why-label">Why you should care</span>
              {item.why}
            </p>
          )}
          <TermChip term={item.term} />
          <dl className="sheet-facts">
            <div><dt>Source</dt><dd>{item.source}</dd></div>
            {item.published && <div><dt>When</dt><dd>{ago(item.published)}</dd></div>}
            {item.points != null && <div><dt>Upvotes</dt><dd>{compact(item.points)}</dd></div>}
            {item.stars != null && <div><dt>Stars</dt><dd>{compact(item.stars)}</dd></div>}
            {item.upvotes != null && <div><dt>Votes</dt><dd>{item.upvotes}</dd></div>}
            {item.likes != null && <div><dt>Likes</dt><dd>{compact(item.likes)}</dd></div>}
          </dl>
          <div className="sheet-actions">
            <a className="btn primary" href={item.url} target="_blank" rel="noreferrer">Read the original</a>
            {item.discussion && <a className="btn" href={item.discussion} target="_blank" rel="noreferrer">See the discussion</a>}
          </div>
          {item.alsoOn && item.alsoOn.length > 0 && (
            <p className="sheet-also">
              Also talked about on{' '}
              {item.alsoOn.map((a, i) => (
                <span key={a.url}>
                  {i > 0 && ', '}
                  <a href={a.url} target="_blank" rel="noreferrer">{a.source}</a>
                </span>
              ))}
            </p>
          )}
        </div>
      )}
    </dialog>
  )
}

function Player({ video, onClose }: { video: Item | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (video && !d.open) d.showModal()
    if (!video && d.open) d.close()
  }, [video])
  return (
    <dialog ref={ref} className="player" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {video && (
        <div className="player-inner">
          <button className="sheet-close" onClick={onClose} aria-label="Close video">
            <Icon d="M6 6l12 12M18 6L6 18" />
          </button>
          <div className="player-frame">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0`}
              title={video.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
          <p className="player-title">{video.headline}</p>
          {video.summary && video.headline !== video.title && <p className="player-why">{video.summary}</p>}
        </div>
      )}
    </dialog>
  )
}

/* ---------------------------------------------------------- Hero */

function Hero({ issue, onOpen, reduced, days, onDay }: {
  issue: Issue
  onOpen: (i: Item) => void
  reduced: boolean
  days: string[]
  onDay: (d: string) => void
}) {
  const skyItems = useMemo(
    () => [...issue.stories, ...issue.repos.slice(0, 6), ...issue.models.slice(0, 4), ...issue.papers.slice(0, 5)]
      .filter((i) => SKY_TAGS.includes(i.tag)),
    [issue],
  )
  const presentTags = SKY_TAGS.filter((t) => skyItems.some((i) => i.tag === t))
  const { weekday, rest } = longDate(issue.date)
  const idx = days.indexOf(issue.date)
  const older = idx >= 0 ? days[idx + 1] : undefined
  const newer = idx > 0 ? days[idx - 1] : undefined
  const cut = issue.lede.search(/[.!?]\s/)
  const main = cut > 0 ? issue.lede.slice(0, cut + 1) : issue.lede
  const more = cut > 0 ? issue.lede.slice(cut + 2) : ''
  const words = main.split(' ')
  const root = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (reduced || !root.current) return
    const ctx = gsap.context(() => {
      gsap.from('.hero-day', { opacity: 0, y: 16, duration: 0.8, ease: 'power3.out', delay: 0.2 })
      gsap.from('.lede-word', { opacity: 0, y: '0.6em', rotateX: -50, duration: 0.9, ease: 'power3.out', stagger: 0.035, delay: 0.45 })
      gsap.from('.lede-more', { opacity: 0, y: 12, duration: 0.8, ease: 'power2.out', delay: 1.05 })
      gsap.from('.hero-foot > *', { opacity: 0, y: 12, duration: 0.7, ease: 'power2.out', stagger: 0.08, delay: 1.3 })
    }, root)
    return () => ctx.revert()
  }, [issue.date, reduced])

  return (
    <header className="hero" ref={root}>
      <div className="hero-sky">
        <Suspense fallback={null}>
          <Sky items={skyItems} onSelect={onOpen} reduced={reduced} />
        </Suspense>
      </div>
      <div className="hero-copy">
        <div className="hero-day">
          <span className="hero-weekday">{weekday}</span>
          <span className="hero-date">{rest}</span>
          <span className="hero-days" aria-label="Change day">
            <button disabled={!older} onClick={() => older && onDay(older)} aria-label="Previous day">
              <Icon d="M15 6l-6 6 6 6" />
            </button>
            <button disabled={!newer} onClick={() => newer && onDay(newer)} aria-label="Next day">
              <Icon d="M9 6l6 6-6 6" />
            </button>
          </span>
        </div>
        <h1 className="lede" aria-label={main}>
          {words.map((w, i) => (
            <span className="lede-word" key={i} aria-hidden>{w} </span>
          ))}
        </h1>
        {more && <p className="lede-more">{more}</p>}
        <div className="hero-foot">
          <p className="hero-hint">Every star is a story. Bigger and brighter means more important. Tap one to read it.</p>
          <ul className="legend" aria-label="Star colors">
            {presentTags.map((t) => (
              <li key={t} style={{ '--tag': TAG_COLORS[t] } as React.CSSProperties}>
                <span className="tag-dot" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {issue.trends.length > 0 && (
        <div className="trend-strip" aria-label="Hot topics today">
          <div className="trend-track">
            {[...issue.trends, ...issue.trends].map((t, i) => (
              <span key={i} aria-hidden={i >= issue.trends.length}>{t}</span>
            ))}
          </div>
        </div>
      )}
    </header>
  )
}

/* ---------------------------------------------------------- Coming tabs */

function Coming({ tab }: { tab: Exclude<Tab, 'pulse'> }) {
  const c = COMING[tab]
  return (
    <main className="coming">
      <p className="coming-when">{c.when}</p>
      <h1 className="coming-title">{c.title}</h1>
      <p className="coming-line">{c.line}</p>
      <ul className="coming-points">
        {c.points.map((p, i) => (
          <li key={p} style={{ '--i': i } as React.CSSProperties}>{p}</li>
        ))}
      </ul>
    </main>
  )
}

/* ---------------------------------------------------------- App */

export default function App() {
  const reduced = usePrefersReducedMotion()
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'pulse')
  const [issue, setIssue] = useState<Issue | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays] = useState<string[]>([])
  const [open, setOpen] = useState<Item | null>(null)
  const [video, setVideo] = useState<Item | null>(null)

  useEffect(() => {
    loadIssue().then(setIssue).catch((e) => setError(String(e.message ?? e)))
    loadDays().then(setDays)
  }, [])

  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ lerp: 0.11 })
    let raf = 0
    const loop = (t: number) => { lenis.raf(t); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); lenis.destroy() }
  }, [reduced])

  useEffect(() => {
    history.replaceState(null, '', tab === 'pulse' ? location.pathname : `#${tab}`)
    window.scrollTo(0, 0)
  }, [tab])

  const openItem = (i: Item) => (i.kind === 'video' && i.videoId ? setVideo(i) : setOpen(i))
  const pickDay = (d: string) => {
    setIssue(null)
    loadIssue(d).then(setIssue).catch((e) => setError(String(e.message ?? e)))
  }

  return (
    <>
      <nav className="topbar" aria-label="Main">
        <a className="brand" href="#" onClick={(e) => { e.preventDefault(); setTab('pulse') }}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" fill="#FFC94D" /></svg>
          pulse
        </a>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              <Icon d={t.icon} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        {issue && <span className="updated">Updated {ago(issue.generatedAt)}</span>}
      </nav>

      {tab === 'pulse' ? (
        error ? (
          <main className="state">
            <h1>Today's news did not load</h1>
            <p>{error}. Check your connection, then reload the page.</p>
            <button className="btn primary" onClick={() => location.reload()}>Reload</button>
          </main>
        ) : !issue ? (
          <main className="state loading" aria-busy="true"><span className="loader" />Lighting up today's sky</main>
        ) : (
          <>
            <Hero issue={issue} onOpen={openItem} reduced={reduced} days={days} onDay={pickDay} />
            <main className="page">
              <TopStories stories={issue.stories} onOpen={openItem} />
              <WordOfDay word={issue.wordOfDay} />
              <Videos videos={issue.videos} onPlay={openItem} />
              <Repos repos={issue.repos} onOpen={openItem} />
              <Models models={issue.models} onOpen={openItem} />
              <Papers papers={issue.papers} onOpen={openItem} />
              <AllNews stories={issue.stories} onOpen={openItem} />
              <footer className="foot">
                <p>Collected from lab blogs, Hacker News, GitHub, Hugging Face, arXiv papers and YouTube. Explained in simple words by Claude.</p>
                <p>Edition {issue.date} · updated {new Date(issue.generatedAt).toLocaleString('en', { hour: 'numeric', minute: '2-digit', weekday: 'short' })}</p>
              </footer>
            </main>
          </>
        )
      ) : (
        <Coming tab={tab} />
      )}

      <Sheet item={open} onClose={() => setOpen(null)} />
      <Player video={video} onClose={() => setVideo(null)} />
    </>
  )
}
