import { useEffect, useMemo, useRef, useState } from 'react'
import { TAG_COLORS, TAG_INK, ago, compact, type Issue, type Item, type Tag } from '../data'

const tagVars = (tag: Tag) =>
  ({ '--tag': TAG_COLORS[tag] ?? '#fff', '--tag-ink': TAG_INK[tag] ?? '#3B0A24' }) as React.CSSProperties

function useInView<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold })
    io.observe(el)
    return () => io.disconnect()
  }, [threshold])
  return [ref, seen] as const
}

export function Pips({ value }: { value: number }) {
  return (
    <span className="pips" role="img" aria-label={`Importance ${value} out of 10`}>
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < value ? 'on' : ''} />)}
    </span>
  )
}

export function TermLine({ term }: { term: Item['term'] }) {
  if (!term) return null
  return (
    <p className="term">
      <span className="term-word">{term.word}</span> means {term.meaning.charAt(0).toLowerCase() + term.meaning.slice(1)}
    </p>
  )
}

/* ---------------------------------------------------------- Swipe deck */

function DeckCard({ item, rank, onOpen }: { item: Item; rank: number; onOpen: (i: Item) => void }) {
  const [flipped, setFlipped] = useState(false)
  return (
    <li className="deck-slot" style={tagVars(item.tag)}>
      <div className={`flip ${flipped ? 'is-flipped' : ''}`}>
        <div className="face front" aria-hidden={flipped}>
          <button className="front-hit" onClick={() => onOpen(item)} data-cursor="Read" tabIndex={flipped ? -1 : 0}>
            <span className="sr-only">Read summary: {item.headline}</span>
          </button>
          <span className="face-top">
            <span className="face-rank">{rank}</span>
            <span className="face-meta">
              <span className="face-tag">{item.tag}</span>
              <Pips value={item.importance} />
            </span>
          </span>
          <span className="face-body">
            <span className="face-headline">{item.headline}</span>
            <span className="face-summary">{item.summary}</span>
          </span>
          <span className="face-foot">
            <span>{item.source} · {ago(item.published)}</span>
            <button className="flip-btn" onClick={() => setFlipped(true)} tabIndex={flipped ? -1 : 0} data-cursor="Flip">
              Why care? ↻
            </button>
          </span>
        </div>
        <div className="face back" aria-hidden={!flipped}>
          <p className="back-label">Why you should care</p>
          <p className="back-why">{item.why ?? 'Good to know. Not urgent.'}</p>
          <TermLine term={item.term} />
          <div className="back-actions">
            <button className="pill solid" onClick={() => onOpen(item)} tabIndex={flipped ? 0 : -1}>Read summary</button>
            <button className="pill" onClick={() => setFlipped(false)} tabIndex={flipped ? 0 : -1}>Flip back</button>
          </div>
        </div>
      </div>
    </li>
  )
}

export function Deck({ stories, lede, onOpen }: { stories: Item[]; lede: string; onOpen: (i: Item) => void }) {
  const top = stories.slice(0, 12)
  const track = useRef<HTMLOListElement>(null)
  const drag = useRef({ down: false, x: 0, left: 0, moved: false })
  const [pos, setPos] = useState({ index: 0, progress: 0 })
  const [dragging, setDragging] = useState(false)

  const step = () => {
    const el = track.current
    const card = el?.querySelector<HTMLElement>('.deck-slot')
    return card ? card.offsetWidth + parseFloat(getComputedStyle(el!).columnGap || '0') : 300
  }

  const onScroll = () => {
    const el = track.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setPos({ index: Math.min(top.length - 1, Math.round(el.scrollLeft / step())), progress: max ? el.scrollLeft / max : 0 })
  }

  const go = (dir: number) => track.current?.scrollBy({ left: dir * step(), behavior: 'smooth' })

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !track.current) return
    drag.current = { down: true, x: e.clientX, left: track.current.scrollLeft, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d.down || !track.current) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 6 && !d.moved) { d.moved = true; setDragging(true) }
    if (d.moved) track.current.scrollLeft = d.left - dx
  }
  const endDrag = () => {
    if (!drag.current.down) return
    drag.current.down = false
    setDragging(false)
    // let snapping settle on the nearest card
    const el = track.current
    if (el && drag.current.moved) el.scrollTo({ left: Math.round(el.scrollLeft / step()) * step(), behavior: 'smooth' })
  }
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current.moved) { e.stopPropagation(); e.preventDefault(); drag.current.moved = false }
  }

  return (
    <section className="deck" data-bg="#FFF3F8" data-ink="#3B0A24" aria-labelledby="deck-h">
      <div className="deck-intro">
        <div>
          <p className="deck-lede">{lede}</p>
          <h2 id="deck-h" className="chapter">Today's deck</h2>
        </div>
        <div className="deck-controls">
          <p className="chapter-note">Swipe or drag the cards. Tap one to read its summary.</p>
          <div className="deck-nav">
            <button onClick={() => go(-1)} disabled={pos.index === 0} aria-label="Previous story" data-cursor="Back">←</button>
            <span className="deck-count" aria-live="polite">{pos.index + 1} / {top.length}</span>
            <button onClick={() => go(1)} disabled={pos.index >= top.length - 1} aria-label="Next story" data-cursor="Next">→</button>
          </div>
        </div>
      </div>
      <ol
        ref={track}
        className={`deck-track ${dragging ? 'dragging' : ''}`}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={onClickCapture}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}
        aria-label="Top stories"
      >
        {top.map((s, i) => <DeckCard key={s.id} item={s} rank={i + 1} onOpen={onOpen} />)}
      </ol>
      <div className="deck-progress" aria-hidden><span style={{ transform: `scaleX(${0.08 + pos.progress * 0.92})` }} /></div>
    </section>
  )
}

/* ---------------------------------------------------------- People are building */

const SOURCE_STYLE: Record<string, { bg: string; ink: string; label: string }> = {
  'Show HN': { bg: '#FFB31A', ink: '#3B0A24', label: 'Show HN' },
  'Product Hunt': { bg: '#FFF3F8', ink: '#3B0A24', label: 'Product Hunt' },
  'HF Spaces': { bg: '#B9A4FF', ink: '#3B0A24', label: 'Try it live' },
  'dev.to': { bg: '#8FE3C8', ink: '#3B0A24', label: 'How I built it' },
}

export function Builders({ builds, onOpen }: { builds: Item[]; onOpen: (i: Item) => void }) {
  const sources = useMemo(() => [...new Set(builds.map((b) => b.source))], [builds])
  const [only, setOnly] = useState<string | null>(null)
  const shown = only ? builds.filter((b) => b.source === only) : builds
  if (!builds.length) return null
  return (
    <section className="builds" data-bg="#FF4A2E" data-ink="#FFF3F8" aria-labelledby="builds-h">
      <div className="section-head">
        <div>
          <h2 id="builds-h" className="chapter">People are<br />building</h2>
          <p className="chapter-note builds-note">Real things people made with AI in the last few days. Steal the ideas.</p>
        </div>
        <div className="chips light" role="group" aria-label="Filter by where it came from">
          <button aria-pressed={!only} onClick={() => setOnly(null)}>All {builds.length}</button>
          {sources.map((src) => (
            <button key={src} aria-pressed={only === src} onClick={() => setOnly(only === src ? null : src)}>
              {SOURCE_STYLE[src]?.label ?? src}
            </button>
          ))}
        </div>
      </div>
      <ul className="build-wall">
        {shown.map((b, i) => {
          const st = SOURCE_STYLE[b.source] ?? { bg: '#FFF3F8', ink: '#3B0A24', label: b.source }
          const name = b.kind === 'build' && b.source === 'HF Spaces' ? b.title.split('/')[1] ?? b.title : b.headline || b.title
          return (
            <li key={b.id} style={{ '--bg': st.bg, '--ink': st.ink, '--r': `${(i % 3 - 1) * 1.4}deg` } as React.CSSProperties}>
              <button className="build" onClick={() => onOpen(b)} data-cursor="Open">
                <span className="build-src">{st.label}</span>
                <span className="build-name">{name}</span>
                {b.summary && <span className="build-what">{b.summary}</span>}
                {b.idea && (
                  <span className="build-idea">
                    <span className="build-idea-label">Use the idea</span>
                    {b.idea}
                  </span>
                )}
                <span className="build-meta">
                  {b.points != null && <span>▲ {b.points}</span>}
                  {b.likes != null && <span>♥ {compact(b.likes)}</span>}
                  {b.author && <span>by {b.author}</span>}
                  <span>{b.source === 'HF Spaces' ? 'Trending now' : ago(b.published)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------------------------------------------------------- Voices */

export function Voices({ posts }: { posts: Item[] }) {
  if (!posts.length) return null
  return (
    <section className="voices" data-bg="#B9A4FF" data-ink="#3B0A24" aria-labelledby="voices-h">
      <div className="section-head">
        <h2 id="voices-h" className="chapter">What AI people<br />are saying</h2>
        <p className="chapter-note">Posts from researchers and builders worth following, from the last two days.</p>
      </div>
      <ul className="voice-wall">
        {posts.map((p) => (
          <li key={p.id}>
            <a className="voice" href={p.url} target="_blank" rel="noreferrer" data-cursor="Open">
              <span className="voice-who">
                {p.avatar ? <img src={p.avatar} alt="" loading="lazy" /> : <span className="voice-dot" />}
                <span>
                  <span className="voice-name">{p.author}</span>
                  <span className="voice-handle">@{p.handle} · {p.source}</span>
                </span>
              </span>
              <span className="voice-text">{p.summary}</span>
              {p.image && <img className="voice-img" src={p.image} alt="" loading="lazy" />}
              {p.link?.url && (
                <span className="voice-link">
                  {p.link.thumb && <img src={p.link.thumb} alt="" loading="lazy" />}
                  <span>{p.link.title || new URL(p.link.url).hostname}</span>
                </span>
              )}
              <span className="voice-meta">♥ {compact(p.likes)} · ↻ {compact(p.reposts)} · {ago(p.published)}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------------------------------------------------------- Word of the day */

export function WordOfDay({ word }: { word: Issue['wordOfDay'] }) {
  const [ref, seen] = useInView<HTMLDivElement>(0.4)
  if (!word) return null
  return (
    <section className="word" data-bg="#FFB31A" data-ink="#3B0A24" aria-labelledby="word-h">
      <h2 id="word-h" className="kicker">Word of the day</h2>
      <div ref={ref} className={`word-big ${seen ? 'in' : ''}`} aria-label={word.word}>
        {word.word.split('').map((ch, i) => (
          <span key={i} aria-hidden style={{ '--i': i } as React.CSSProperties}>{ch}</span>
        ))}
      </div>
      <div className="word-cols">
        <p className="word-meaning">{word.meaning}</p>
        <p className="word-example">
          <span className="sticker">In your wardrobe app</span>
          {word.example}
        </p>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- Videos */

export function Videos({ videos, onPlay }: { videos: Item[]; onPlay: (i: Item) => void }) {
  if (!videos.length) return null
  return (
    <section className="videos" data-bg="#3B0A24" data-ink="#FFF3F8" aria-labelledby="videos-h">
      <div className="section-head">
        <h2 id="videos-h" className="chapter">Watch,<br />don't read</h2>
        <p className="chapter-note">Fresh videos from AI channels. They play right here.</p>
      </div>
      <div className="polaroids" role="list">
        {videos.map((v, i) => (
          <button
            role="listitem"
            key={v.id}
            className="polaroid"
            style={{ '--r': `${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg` } as React.CSSProperties}
            onClick={() => onPlay(v)}
            data-cursor="Play"
          >
            <span className="polaroid-img">
              <img src={v.thumbnail} alt="" loading="lazy" />
              <span className="play" aria-hidden />
            </span>
            <span className="polaroid-title">{v.headline !== v.title ? v.headline : v.title}</span>
            <span className="polaroid-meta">{v.source} · {compact(v.views)} views</span>
          </button>
        ))}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- GitHub race */

export function RepoRace({ repos, onOpen }: { repos: Item[]; onOpen: (i: Item) => void }) {
  const list = repos.slice(0, 8)
  const max = Math.max(...list.map((r) => r.starsPerDay ?? 0), 1)
  const [ref, seen] = useInView<HTMLOListElement>(0.2)
  if (!list.length) return null
  return (
    <section className="race" data-bg="#00806E" data-ink="#FFF3F8" aria-labelledby="race-h">
      <div className="section-head">
        <h2 id="race-h" className="chapter">The GitHub<br />race</h2>
        <p className="chapter-note">New projects, sorted by how many stars they get each day. Longer bar means faster growth.</p>
      </div>
      <ol ref={ref} className={`race-list ${seen ? 'in' : ''}`}>
        {list.map((r, i) => {
          const [owner, name] = r.title.split('/')
          return (
            <li key={r.id} style={{ '--w': (r.starsPerDay ?? 0) / max, '--i': i } as React.CSSProperties}>
              <button className="lane" onClick={() => onOpen(r)} data-cursor="Open">
                <span className="lane-pos">{i + 1}</span>
                <span className="lane-main">
                  <span className="lane-name"><span className="lane-owner">{owner}/</span>{name}</span>
                  <span className="lane-what">{r.headline !== r.title ? r.headline : r.summary}</span>
                  <span className="lane-bar"><span /></span>
                </span>
                <span className="lane-stat"><strong>{compact(r.starsPerDay)}</strong> stars / day</span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/* ---------------------------------------------------------- Models + papers */

export function Lab({ models, papers, onOpen }: { models: Item[]; papers: Item[]; onOpen: (i: Item) => void }) {
  return (
    <section className="lab" data-bg="#FFF3F8" data-ink="#3B0A24" aria-labelledby="lab-h">
      <div className="section-head">
        <h2 id="lab-h" className="chapter">Fresh from<br />the lab</h2>
        <p className="chapter-note">New models people are downloading, and research papers that got the most votes.</p>
      </div>
      <div className="model-strip" role="list" aria-label="Trending models">
        {models.filter((m) => !/uncensored|abliterated|nsfw/i.test(m.title)).slice(0, 8).map((m) => {
          const [org, name] = m.title.split('/')
          return (
            <button role="listitem" key={m.id} className="model" onClick={() => onOpen(m)} data-cursor="Open">
              <span className="model-org">{org}</span>
              <span className="model-name">{name}</span>
              {m.headline !== m.title && <span className="model-what">{m.headline}</span>}
              <span className="model-likes">♥ {compact(m.likes)}</span>
            </button>
          )
        })}
      </div>
      <ul className="papers">
        {papers.slice(0, 6).map((p, i) => (
          <li key={p.id} style={tagVars(p.tag)}>
            <button className="paper" onClick={() => onOpen(p)} data-cursor="Read">
              <span className="paper-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="paper-main">
                <span className="paper-title">{p.headline !== p.title ? p.headline : p.title}</span>
                {p.why && <span className="paper-why">{p.why}</span>}
              </span>
              <span className="paper-votes">▲ {p.upvotes}</span>
              {p.thumbnail && <img className="paper-peek" src={p.thumbnail} alt="" loading="lazy" />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------------------------------------------------------- Everything else */

export function AllNews({ stories, onOpen }: { stories: Item[]; onOpen: (i: Item) => void }) {
  const rest = stories.slice(12)
  const tags = useMemo(() => [...new Set(rest.map((s) => s.tag))], [rest])
  const [filter, setFilter] = useState<Tag | null>(null)
  const shown = filter ? rest.filter((s) => s.tag === filter) : rest
  if (!rest.length) return null
  return (
    <section className="rest" data-bg="#FFF3F8" data-ink="#3B0A24" aria-labelledby="rest-h">
      <div className="section-head">
        <h2 id="rest-h" className="chapter">Everything<br />else</h2>
        <div className="chips" role="group" aria-label="Filter by type">
          <button aria-pressed={!filter} onClick={() => setFilter(null)}>All</button>
          {tags.map((t) => (
            <button key={t} aria-pressed={filter === t} onClick={() => setFilter(filter === t ? null : t)} style={tagVars(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <ul className="rest-list">
        {shown.map((s) => (
          <li key={s.id} style={tagVars(s.tag)}>
            <button className="rest-row" onClick={() => onOpen(s)} data-cursor="Read">
              <span className="rest-tag">{s.tag}</span>
              <span className="rest-text">
                <span className="rest-headline">{s.headline}</span>
                {s.summary && s.summary !== s.title && <span className="rest-summary">{s.summary}</span>}
              </span>
              <span className="rest-src">{s.source}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
