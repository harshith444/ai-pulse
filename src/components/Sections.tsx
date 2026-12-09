import { useEffect, useMemo, useRef, useState } from 'react'
import { nextBites, unseenCount, type Bite, type BiteType } from '../content/bites'
import { useMarkDay, useStored } from '../lib/store'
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

/* ---------------------------------------------------------- Daily bites: 5 tiny story cards */

const BITE_LABEL: Record<BiteType, string> = { guess: 'Guess first', fact: 'Did you know?', how: 'How it works', myth: 'Myth or fact?' }

function BiteCard({ bite, pick, setPick, story, onOpen }: {
  bite: Bite
  pick: number | boolean | undefined
  setPick: (v: number | boolean) => void
  story?: Item
  onOpen: (i: Item) => void
}) {
  const answered = pick !== undefined
  const showBody = bite.type === 'fact' || bite.type === 'how' || answered
  return (
    <div className={`bite bite-${bite.type}`}>
      <span className="bite-label">{BITE_LABEL[bite.type]}</span>
      {bite.type === 'fact' && bite.big && <span className="bite-big">{bite.big}</span>}
      <p className="bite-hook">{bite.hook}</p>

      {bite.type === 'how' && bite.steps && (
        <ol className="bite-steps">{bite.steps.map((s, i) => <li key={s} style={{ '--i': i } as React.CSSProperties}>{s}</li>)}</ol>
      )}

      {bite.type === 'guess' && bite.options && (
        <div className="bite-opts">
          {bite.options.map((o, n) => {
            const state = !answered ? '' : n === bite.answer ? 'right' : n === pick ? 'wrong' : 'dim'
            return <button key={o} className={`bite-opt ${state}`} disabled={answered} onClick={() => setPick(n)}>{o}</button>
          })}
        </div>
      )}

      {bite.type === 'myth' && (
        <div className="bite-opts two">
          {[true, false].map((v) => {
            const state = !answered ? '' : v === bite.isMyth ? 'right' : v === pick ? 'wrong' : 'dim'
            return <button key={String(v)} className={`bite-opt ${state}`} disabled={answered} onClick={() => setPick(v)}>{v ? 'Myth' : 'Fact'}</button>
          })}
        </div>
      )}

      {showBody && (
        <p className="bite-body">
          {answered && bite.type === 'guess' && <strong>{pick === bite.answer ? 'You got it. ' : 'Not quite. '}</strong>}
          {answered && bite.type === 'myth' && <strong>{pick === bite.isMyth ? 'You got it. ' : 'Not quite. '}</strong>}
          {bite.body}
        </p>
      )}
      {showBody && bite.ref && (
        <a className="bite-ref" href={bite.ref.url ?? `https://www.google.com/search?q=${encodeURIComponent(bite.ref.label)}`} target="_blank" rel="noreferrer">
          📖 Learn more: {bite.ref.label}
        </a>
      )}
      {showBody && story && (
        <button className="bite-story" onClick={() => onOpen(story)}>From today's news: {story.headline} →</button>
      )}
    </div>
  )
}

export function Bites({ issue, onOpen }: { issue: Issue; onOpen: (i: Item) => void }) {
  const [seen, setSeen] = useStored<string[]>('bites-seen', [])
  // snapshot what was seen before this visit, so cards don't vanish while you play
  // each round is drawn once from what was unseen at that moment, so cards don't vanish while you play
  const [seenAtStart, setSeenAtStart] = useState(() => new Set(seen))
  const list = useMemo(() => nextBites(issue.bites, issue.date, seenAtStart), [issue, seenAtStart])
  const [rounds, setRounds] = useState(1)
  const [i, setI] = useState(0)
  // a card counts as seen only once you answer it or move past it, not just by loading the page
  const markSeen = (id?: string) => { if (id && !seen.includes(id)) setSeen((s) => [...s, id].slice(-600)) }
  const [picks, setPicks] = useState<Record<string, number | boolean>>({})
  const { streak, mark } = useMarkDay('bites-days')
  const touch = useRef<number | null>(null)
  const done = i >= list.length
  const empty = list.length === 0
  const stories = useMemo(() => new Map([...issue.stories, ...issue.repos, ...(issue.builds ?? [])].map((s) => [s.id, s])), [issue])

  const go = (n: number) => {
    if (n > i) markSeen(list[i]?.id)
    const next = Math.max(0, Math.min(list.length, n))
    if (next === list.length) mark()
    setI(next)
  }
  const onCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    const r = e.currentTarget.getBoundingClientRect()
    go(i + (e.clientX - r.left > r.width * 0.35 ? 1 : -1))
  }

  return (
    <section className="bites" data-bg="#FFF3F8" data-ink="#3B0A24" aria-labelledby="bites-h">
      <div className="bites-head">
        <p className="deck-lede">{issue.lede}</p>
        <h2 id="bites-h" className="chapter">Daily bites</h2>
        <p className="chapter-note">10 AI questions a round to keep you sharp. Guess first, then see why, with a source to read more. Never repeated; play as many rounds as you like.</p>
      </div>

      <div
        className="bite-stage"
        onClick={done || empty ? undefined : onCardClick}
        onPointerDown={(e) => { touch.current = e.clientX }}
        onPointerUp={(e) => {
          if (touch.current === null) return
          const dx = e.clientX - touch.current
          touch.current = null
          if (Math.abs(dx) > 45) go(i + (dx < 0 ? 1 : -1))
        }}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1) }}
        tabIndex={0}
        role="region"
        aria-roledescription="stories"
        aria-label={done ? 'Daily bites finished' : `Card ${i + 1} of ${list.length}`}
      >
        <div className="bite-progress" aria-hidden>
          {list.map((b, n) => <i key={b.id} className={n < i ? 'full' : n === i ? 'now' : ''} />)}
        </div>
        {empty ? (
          <div className="bite bite-done">
            <span className="bite-big">✓</span>
            <p className="bite-hook">You've seen every bite for now.</p>
            <p className="bite-body">New AI questions arrive with the next edition at 6 AM or 6 PM.</p>
          </div>
        ) : done ? (
          <div className="bite bite-done">
            <span className="bite-big">🔥 {streak}</span>
            <p className="bite-hook">{streak > 1 ? `${streak}-day learning streak!` : 'Day 1 of your learning streak!'}</p>
            <p className="bite-body">
              {rounds > 1 ? `${rounds} rounds, ${rounds * list.length} questions today.` : `You answered ${list.length} questions.`}{' '}
              {unseenCount(issue.bites, new Set(seen)) > 0 ? `${unseenCount(issue.bites, new Set(seen))} new questions are waiting.` : 'You have seen every question. New ones arrive with the next edition.'}
            </p>
            {unseenCount(issue.bites, new Set(seen)) > 0 && (
              <button className="pill solid" onClick={() => { setSeenAtStart(new Set(seen)); setI(0); setPicks({}); setRounds((r) => r + 1) }}>Play 10 more</button>
            )}
          </div>
        ) : (
          <BiteCard
            key={list[i].id}
            bite={list[i]}
            pick={picks[list[i].id]}
            setPick={(v) => { markSeen(list[i].id); setPicks((p) => ({ ...p, [list[i].id]: v })) }}
            story={list[i].storyId ? stories.get(list[i].storyId!) : undefined}
            onOpen={onOpen}
          />
        )}
        {!done && !empty && (
          <div className="bite-nav">
            <button className="pill" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
            <span>{i + 1} / {list.length}</span>
            <button className="pill solid" onClick={() => go(i + 1)}>{i + 1 === list.length ? 'Finish' : 'Next'}</button>
          </div>
        )}
      </div>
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

export function Voices({ posts, onSeen }: { posts: Item[]; onSeen: (id: string) => void }) {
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
            <a className="voice" href={p.url} target="_blank" rel="noreferrer" data-cursor="Open" onClick={() => onSeen(p.id)}>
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

export function AllNews({ stories, onOpen, readToday, showRead, onToggleRead }: {
  stories: Item[]
  onOpen: (i: Item) => void
  readToday: number
  showRead: boolean
  onToggleRead: () => void
}) {
  const rest = stories.slice(7) // the hero cards show the top stories
  const tags = useMemo(() => [...new Set(rest.map((s) => s.tag))], [rest])
  const [filter, setFilter] = useState<Tag | null>(null)
  const shown = filter ? rest.filter((s) => s.tag === filter) : rest
  if (!rest.length && !readToday) return null
  return (
    <section className="rest" data-bg="#FFF3F8" data-ink="#3B0A24" aria-labelledby="rest-h">
      <div className="section-head">
        <h2 id="rest-h" className="chapter">More<br />news</h2>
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
                <span className="rest-headline">{s.isNew && <span className="new-tag">New</span>}{s.headline}</span>
                {s.summary && s.summary !== s.title && <span className="rest-summary">{s.summary}</span>}
              </span>
              <span className="rest-src">{s.source}</span>
            </button>
          </li>
        ))}
      </ul>
      {readToday > 0 && (
        <p className="read-note">
          ✓ You've read {readToday} {readToday === 1 ? 'story' : 'stories'} from this edition{showRead ? '' : ', so they are hidden'}.{' '}
          <button className="link-btn inline" onClick={onToggleRead}>{showRead ? 'Hide them again' : 'Show them'}</button>
        </p>
      )}
    </section>
  )
}
