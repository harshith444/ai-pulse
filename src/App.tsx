import { Component, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { LAB_NAMES, TAG_COLORS, TAG_INK, ago, compact, loadDays, loadIssue, longDate, type Issue, type Item } from './data'
import { AllNews, Bites, Builders, Lab, Pips, RepoRace, TermLine, Videos, Voices, WordOfDay } from './components/Sections'

gsap.registerPlugin(ScrollTrigger)

const Deck3D = lazy(() => import('./components/Deck3D'))
import Deck2D from './components/Deck2D'
import { useStored } from './lib/store'

/** If any part of the page throws, show a small note (or a fallback) instead of a blank screen. */
class SafeZone extends Component<{ fallback?: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  componentDidCatch(err: unknown) {
    console.error('Section failed:', err)
  }
  render() {
    if (!this.state.broken) return this.props.children
    return this.props.fallback ?? <p className="safe-note">This part did not load. The rest of the page still works.</p>
  }
}

/** 3D only where it is safe: WebGL works, enough memory, user didn't ask for less data. ?lite forces the flat deck. */
function canUse3D() {
  if (new URLSearchParams(location.search).has('lite')) return false
  if (matchMedia('(pointer: coarse)').matches) return false // phones/tablets: lighter, swipeable flat fan
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return false
  if ((nav.deviceMemory ?? 8) <= 4) return false
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

type Page = 'pulse' | 'learn' | 'cert' | 'speak' | 'focus'

const PAGES: { id: Page; label: string; line: string; bg: string; ink: string }[] = [
  { id: 'pulse', label: 'Pulse', line: "Today's AI news, in simple words", bg: '#E5177A', ink: '#FFF3F8' },
  { id: 'learn', label: 'Learn', line: 'Build your wardrobe app, one lesson at a time', bg: '#B9A4FF', ink: '#3B0A24' },
  { id: 'cert', label: 'Cert', line: 'Get ready for the Claude Architect exam', bg: '#FFB31A', ink: '#3B0A24' },
  { id: 'speak', label: 'Speak', line: 'Your English coach', bg: '#FF4A2E', ink: '#FFF3F8' },
  { id: 'focus', label: 'Focus', line: 'Five minutes of brain games', bg: '#FFC2D9', ink: '#3B0A24' },
]

const PAGE_VIEWS = {
  learn: lazy(() => import('./pages/Learn')),
  cert: lazy(() => import('./pages/Cert')),
  speak: lazy(() => import('./pages/Speak')),
  focus: lazy(() => import('./pages/Focus')),
}

function useReducedMotion() {
  const [r, setR] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setR(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return r
}

/* ---------------------------------------------------------- Cursor */

function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const [label, setLabel] = useState('')
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y, raf = 0
    const move = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      const el = (e.target as HTMLElement | null)?.closest?.('[data-cursor]') as HTMLElement | null
      const onCanvas = (e.target as HTMLElement | null)?.tagName === 'CANVAS'
      setLabel(el?.dataset.cursor ?? (onCanvas ? document.body.dataset.cursor ?? '' : ''))
    }
    const loop = () => {
      cx += (x - cx) * 0.2
      cy += (y - cy) * 0.2
      if (dot.current) dot.current.style.transform = `translate3d(${cx}px, ${cy}px, 0)`
      raf = requestAnimationFrame(loop)
    }
    addEventListener('pointermove', move)
    raf = requestAnimationFrame(loop)
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [])
  return (
    <div ref={dot} className={`cursor ${label ? 'has-label' : ''}`} aria-hidden>
      <span>{label}</span>
    </div>
  )
}

/* ---------------------------------------------------------- Story sheet + player */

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
        <article
          className="sheet-inner"
          style={{ '--tag': TAG_COLORS[item.tag], '--tag-ink': TAG_INK[item.tag] } as React.CSSProperties}
        >
          <header className="sheet-band">
            <span className="sheet-tag">{item.tag}</span>
            {item.lab !== 'other' && <span>{LAB_NAMES[item.lab]}</span>}
            <button className="x" onClick={onClose} aria-label="Close">✕</button>
          </header>
          <div className="sheet-body">
            <Pips value={item.importance} />
            <h2 className="sheet-headline">{item.headline}</h2>
            {item.headline !== item.title && <p className="sheet-original">Original title: {item.title}</p>}
            <div className="brief">
              <p className="brief-label">Quick summary</p>
              <p className="sheet-summary">{item.brief ?? item.summary ?? item.raw ?? 'No summary yet. Open the full story below.'}</p>
              {item.bullets && item.bullets.length > 0 && (
                <ul className="bullets">
                  {item.bullets.map((b) => <li key={b}>{b}</li>)}
                </ul>
              )}
            </div>
            {item.why && (
              <div className="why">
                <p className="why-label">Why you should care</p>
                <p>{item.why}</p>
              </div>
            )}
            {item.idea && (
              <div className="why idea">
                <p className="why-label">Use the idea</p>
                <p>{item.idea}</p>
              </div>
            )}
            <TermLine term={item.term} />
            <dl className="facts">
              <div><dt>Source</dt><dd>{item.source}</dd></div>
              {item.published && <div><dt>When</dt><dd>{ago(item.published)}</dd></div>}
              {item.points != null && <div><dt>Upvotes</dt><dd>{compact(item.points)}</dd></div>}
              {item.stars != null && <div><dt>Stars</dt><dd>{compact(item.stars)}</dd></div>}
              {item.upvotes != null && <div><dt>Votes</dt><dd>{item.upvotes}</dd></div>}
              {item.likes != null && <div><dt>Likes</dt><dd>{compact(item.likes)}</dd></div>}
            </dl>
            <div className="sheet-actions">
              <a className="pill solid" href={item.url} target="_blank" rel="noreferrer">Read the full story</a>
              {item.discussion && <a className="pill" href={item.discussion} target="_blank" rel="noreferrer">See the discussion</a>}
            </div>
            {item.alsoOn && item.alsoOn.length > 0 && (
              <p className="also">
                Also talked about on{' '}
                {item.alsoOn.map((a, i) => (
                  <span key={a.url}>{i > 0 && ', '}<a href={a.url} target="_blank" rel="noreferrer">{a.source}</a></span>
                ))}
              </p>
            )}
          </div>
        </article>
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
        <div>
          <button className="x" onClick={onClose} aria-label="Close video">✕</button>
          <div className="player-frame">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0`}
              title={video.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
          <p className="player-title">{video.headline}</p>
          {video.headline !== video.title && video.summary && <p className="player-sub">{video.summary}</p>}
        </div>
      )}
    </dialog>
  )
}

/* ---------------------------------------------------------- Menu */

const GOAL_KEY: Record<Page, string> = { pulse: 'bites-days', learn: 'learn-days', cert: 'cert-days', speak: 'speak-days', focus: 'focus-days' }
const GOAL_TEXT: Record<Page, string> = { pulse: 'Finish the daily bites', learn: 'Do a quiz or revision cards', cert: 'Finish a practice round', speak: 'Play a speaking game', focus: 'Win one focus game' }

function doneToday(page: Page) {
  try {
    const days = JSON.parse(localStorage.getItem(`pulse:${GOAL_KEY[page]}`) || '[]') as string[]
    return days.includes(new Date().toISOString().slice(0, 10))
  } catch {
    return false
  }
}

function Menu({ open, page, onPick, onClose }: { open: boolean; page: Page; onPick: (p: Page) => void; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [open, onClose])
  // re-read on every open so goals finished in other tabs show up
  const done = useMemo(() => (open ? PAGES.map((p) => doneToday(p.id)) : []), [open])
  const count = done.filter(Boolean).length
  return (
    <div className={`menu ${open ? 'open' : ''}`} aria-hidden={!open} inert={!open}>
      <nav aria-label="Sections">
        <p className="goals">
          <span className="goals-num">{count} / {PAGES.length}</span> daily goals done
          {count === PAGES.length && <span> · perfect day 🔥</span>}
        </p>
        <ul>
          {PAGES.map((p, i) => (
            <li key={p.id} style={{ '--i': i, '--bg': p.bg, '--ink': p.ink } as React.CSSProperties}>
              <button onClick={() => onPick(p.id)} aria-current={page === p.id ? 'page' : undefined} data-cursor="Go">
                <span className="menu-label">{p.label}</span>
                <span className="menu-line">
                  {p.line}
                  <span className={`goal ${done[i] ? 'done' : ''}`}>{done[i] ? '✓ Done today' : `Today: ${GOAL_TEXT[p.id].toLowerCase()}`}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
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
  const root = useRef<HTMLElement>(null)
  const { weekday, rest } = longDate(issue.date)
  const [use3D, setUse3D] = useState(canUse3D)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = root.current
    if (!el) return
    let onScreen = true
    const update = () => setVisible(onScreen && document.visibilityState === 'visible')
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update() })
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', update) }
  }, [])
  const dayLabel = (d: string, i: number) =>
    i === 0 ? 'Today' : i === 1 ? 'Yesterday'
      : `${new Date(`${d}T12:00:00`).toLocaleDateString('en', { weekday: 'short' })} ${Number(d.slice(8))}`

  useLayoutEffect(() => {
    if (reduced || !root.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo('.giant span', { '--wd': 62, opacity: 0, yPercent: 30 }, {
        '--wd': 125, opacity: 1, yPercent: 0, duration: 1.4, ease: 'expo.out', stagger: 0.05, delay: 0.1,
      })
      gsap.from('.hero-meta > *', { opacity: 0, y: 18, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 1.1 })
      gsap.to('.giant', {
        yPercent: -35, ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
      })
    }, root)
    return () => ctx.revert()
  }, [issue.date, reduced])

  return (
    <header className="hero" ref={root} data-bg="#E5177A" data-ink="#FFF3F8">
      <p className="giant" aria-hidden style={{ '--len': weekday.length } as React.CSSProperties}>
        {weekday.split('').map((c, i) => <span key={i}>{c}</span>)}
      </p>
      <div className="hero-cards">
        {issue.stories.length === 0 ? (
          <div className="caught-up">
            <span className="bite-big">✓</span>
            <p>You've read every top story in this edition.</p>
            <p className="pg-note">New stories arrive at 6 AM and 6 PM. Meanwhile: daily bites and games below.</p>
          </div>
        ) : use3D ? (
          <SafeZone fallback={<Deck2D items={issue.stories} onSelect={onOpen} />}>
            <Suspense fallback={null}>
              <Deck3D items={issue.stories} onSelect={onOpen} reduced={reduced} active={visible} onLost={() => setUse3D(false)} />
            </Suspense>
          </SafeZone>
        ) : (
          <Deck2D items={issue.stories} onSelect={onOpen} />
        )}
      </div>
      <div className="hero-bottom">
        <h1 className="sr-only">AI news for {weekday}, {rest}</h1>
        <div className="hero-meta">
          <span className="hero-date">{weekday}, {rest}</span>
          {days.length > 1 && (
            <span className="day-pick" role="group" aria-label="Choose a day">
              {days.slice(0, 5).map((d, i) => (
                <button key={d} aria-pressed={d === issue.date} onClick={() => d !== issue.date && onDay(d)} data-cursor="Go">
                  {dayLabel(d, i)}
                </button>
              ))}
            </span>
          )}
          <span className="hero-tip">Hover a card. Tap to read.</span>
        </div>
      </div>
      {issue.trends.length > 0 && (
        <div className="tape" aria-label={`Hot today: ${issue.trends.join(', ')}`}>
          <div className="tape-track" aria-hidden>
            {[...issue.trends, ...issue.trends, ...issue.trends].map((t, i) => <span key={i}>{t}</span>)}
          </div>
        </div>
      )}
    </header>
  )
}

/* ---------------------------------------------------------- QR code: open this page on your phone */

function PhoneQR() {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    import('qrcode-generator').then(({ default: qrcode }) => {
      const qr = qrcode(0, 'M')
      qr.addData(location.origin + location.pathname)
      qr.make()
      setSvg(qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true }))
    })
  }, [])
  if (!svg) return null
  return (
    <div className="qr">
      <span dangerouslySetInnerHTML={{ __html: svg }} aria-label="QR code for this page" role="img" />
      <p>Scan with your phone camera, then Share → Add to Home Screen.</p>
    </div>
  )
}

/* ---------------------------------------------------------- App */

export default function App() {
  const reduced = useReducedMotion()
  const [page, setPage] = useState<Page>(() => (location.hash.slice(1) as Page) || 'pulse')
  const [menu, setMenu] = useState(false)

  // follow #learn / #cert links and the phone's back button
  useEffect(() => {
    const onHash = () => {
      const h = location.hash.slice(1)
      setPage((['learn', 'cert', 'speak', 'focus'].includes(h) ? h : 'pulse') as Page)
      scrollTo(0, 0)
    }
    addEventListener('hashchange', onHash)
    addEventListener('popstate', onHash)
    return () => { removeEventListener('hashchange', onHash); removeEventListener('popstate', onHash) }
  }, [])
  const [issue, setIssue] = useState<Issue | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays] = useState<string[]>([])
  const [open, setOpen] = useState<Item | null>(null)
  const [video, setVideo] = useState<Item | null>(null)

  // stories you opened are remembered (on this phone only) and hidden, so every edition feels fresh
  const [readMap, setReadMap] = useStored<Record<string, string>>('read', {})
  const [showRead, setShowRead] = useState(false)
  const [lastVisit] = useState(() => localStorage.getItem('pulse:last-visit'))
  useEffect(() => {
    localStorage.setItem('pulse:last-visit', new Date().toISOString())
    const cutoff = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10)
    setReadMap((m) => Object.fromEntries(Object.entries(m).filter(([, d]) => d >= cutoff)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const markRead = (id: string) => setReadMap((m) => (m[id] ? m : { ...m, [id]: new Date().toISOString().slice(0, 10) }))
  const view = useMemo<Issue | null>(() => {
    if (!issue) return null
    const fresh = (list: Item[] = []) =>
      list.filter((i) => showRead || !readMap[i.id]).map((i) => ({ ...i, isNew: !!(lastVisit && i.published && i.published > lastVisit) }))
    return { ...issue, stories: fresh(issue.stories), builds: fresh(issue.builds), repos: fresh(issue.repos), papers: fresh(issue.papers), videos: fresh(issue.videos), voices: fresh(issue.voices) }
  }, [issue, readMap, showRead, lastVisit])
  const readToday = issue ? issue.stories.filter((s) => readMap[s.id]).length : 0

  useEffect(() => {
    loadIssue().then(setIssue).catch((e) => setError(String(e.message ?? e)))
    loadDays().then(setDays)
  }, [])

  // smooth scroll, synced with GSAP
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ lerp: 0.1 })
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (t: number) => lenis.raf(t * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => { gsap.ticker.remove(tick); lenis.destroy() }
  }, [reduced])

  // page color changes as each section reaches the middle of the screen
  useEffect(() => {
    const root = document.documentElement
    if (page !== 'pulse') {
      const p = PAGES.find((x) => x.id === page)!
      root.style.setProperty('--bg', p.bg)
      root.style.setProperty('--ink', p.ink)
      return
    }
    const els = document.querySelectorAll<HTMLElement>('[data-bg]')
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const el = e.target as HTMLElement
        root.style.setProperty('--bg', el.dataset.bg!)
        root.style.setProperty('--ink', el.dataset.ink!)
        document.querySelector('meta[name=theme-color]')?.setAttribute('content', el.dataset.bg!)
      }
    }, { rootMargin: '-50% 0px -50% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [page, issue])

  const go = (p: Page) => {
    setPage(p)
    setMenu(false)
    history.pushState(null, '', p === 'pulse' ? location.pathname + location.search : `#${p}`)
    scrollTo(0, 0)
  }

  const openItem = (i: Item) => { markRead(i.id); if (i.kind === 'video' && i.videoId) setVideo(i); else setOpen(i) }
  const pickDay = (d: string) => {
    setIssue(null)
    scrollTo(0, 0)
    loadIssue(d).then(setIssue).catch((e) => setError(String(e.message ?? e)))
  }

  return (
    <>
      <a className="logo" href="#" onClick={(e) => { e.preventDefault(); go('pulse') }} aria-label="Pulse home">
        pulse<span className="logo-dot" />
      </a>
      {issue && page === 'pulse' && (
        <p className="fresh" title={new Date(issue.generatedAt).toString()}>
          Updated {new Date(issue.generatedAt).toLocaleString('en', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}
          <span className="fresh-ago"> · {ago(issue.generatedAt)}</span>
        </p>
      )}

      <button className={`menu-btn ${menu ? 'open' : ''}`} onClick={() => setMenu(!menu)} aria-expanded={menu} data-cursor={menu ? 'Close' : 'Menu'}>
        <span className="menu-btn-icon" aria-hidden><i /><i /></span>
        {menu ? 'Close' : PAGES.find((p) => p.id === page)!.label}
      </button>
      <Menu open={menu} page={page} onPick={go} onClose={() => setMenu(false)} />

      {page !== 'pulse' ? (
        <SafeZone>
          <Suspense fallback={<main className="state" aria-busy="true"><span className="shuffle"><i /><i /><i /></span>Opening</main>}>
            {(() => { const View = PAGE_VIEWS[page]; return <View /> })()}
          </Suspense>
        </SafeZone>
      ) : error ? (
        <main className="state">
          <h1>Today's news did not load</h1>
          <p>{error}. Check your connection, then reload.</p>
          <button className="pill solid" onClick={() => location.reload()}>Reload</button>
        </main>
      ) : !issue || !view ? (
        <main className="state" aria-busy="true"><span className="shuffle"><i /><i /><i /></span>Shuffling today's deck</main>
      ) : (
        <>
          <SafeZone><Hero issue={view} onOpen={openItem} reduced={reduced} days={days} onDay={pickDay} /></SafeZone>
          <main>
            <SafeZone><Bites issue={issue} onOpen={openItem} /></SafeZone>
            <SafeZone><Builders builds={view.builds ?? []} onOpen={openItem} /></SafeZone>
            <SafeZone><Voices posts={view.voices ?? []} onSeen={markRead} /></SafeZone>
            <SafeZone><WordOfDay word={issue.wordOfDay} /></SafeZone>
            <SafeZone><Videos videos={view.videos} onPlay={openItem} /></SafeZone>
            <SafeZone><RepoRace repos={view.repos} onOpen={openItem} /></SafeZone>
            <SafeZone><Lab models={view.models} papers={view.papers} onOpen={openItem} /></SafeZone>
            <SafeZone><AllNews stories={view.stories} onOpen={openItem} readToday={readToday} showRead={showRead} onToggleRead={() => setShowRead(!showRead)} /></SafeZone>
            <footer className="foot" data-bg="#3B0A24" data-ink="#FFF3F8">
              <p className="foot-big">See you<br />tomorrow.</p>
              <p>Collected from lab blogs, Hacker News, Show HN, Product Hunt, GitHub, Hugging Face, dev.to, Lobsters, Bluesky, research papers and YouTube. Explained in simple words by Claude. Edition {issue.date}.</p>
              <PhoneQR />
            </footer>
          </main>
        </>
      )}

      <Sheet item={open} onClose={() => setOpen(null)} />
      <Player video={video} onClose={() => setVideo(null)} />
      <Cursor />
    </>
  )
}
