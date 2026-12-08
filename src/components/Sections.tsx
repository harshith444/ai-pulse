import { useMemo, useState } from 'react'
import { TAG_COLORS, ago, compact, type Issue, type Item, type Tag } from '../data'

const tagStyle = (tag: Tag) => ({ '--tag': TAG_COLORS[tag] ?? '#fff' }) as React.CSSProperties

function Meter({ value }: { value: number }) {
  return (
    <span className="meter" role="img" aria-label={`Importance ${value} out of 10`}>
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} className={i < value ? 'on' : ''} />
      ))}
    </span>
  )
}

export function TagPill({ tag }: { tag: Tag }) {
  return (
    <span className="tag" style={tagStyle(tag)}>
      <span className="tag-dot" />
      {tag}
    </span>
  )
}

export function TermChip({ term }: { term: Item['term'] }) {
  if (!term) return null
  return (
    <p className="term">
      <span className="term-word">{term.word}</span>
      <span className="term-eq">=</span>
      {term.meaning}
    </p>
  )
}

/* ---------------------------------------------------------- Top stories */

export function TopStories({ stories, onOpen }: { stories: Item[]; onOpen: (i: Item) => void }) {
  const [lead, ...rest] = stories.slice(0, 5)
  if (!lead) return null
  return (
    <section className="block top" aria-labelledby="top-h">
      <h2 id="top-h" className="block-title">The five that matter</h2>
      <div className="top-grid">
        <article className="lead" style={tagStyle(lead.tag)}>
          <button className="lead-hit" onClick={() => onOpen(lead)} aria-label={`Open: ${lead.headline}`} />
          <div className="lead-rank" aria-hidden>1</div>
          <div className="lead-body">
            <div className="row-meta">
              <TagPill tag={lead.tag} />
              <Meter value={lead.importance} />
            </div>
            <h3 className="lead-headline">{lead.headline}</h3>
            <p className="lead-summary">{lead.summary}</p>
            {lead.why && (
              <p className="why">
                <span className="why-label">Why you should care</span>
                {lead.why}
              </p>
            )}
            <TermChip term={lead.term} />
            <p className="src">{lead.source} · {ago(lead.published)}</p>
          </div>
        </article>
        <ol className="runners" start={2}>
          {rest.map((s, i) => (
            <li key={s.id} style={tagStyle(s.tag)}>
              <button className="runner" onClick={() => onOpen(s)}>
                <span className="runner-rank" aria-hidden>{i + 2}</span>
                <span className="runner-body">
                  <span className="row-meta">
                    <TagPill tag={s.tag} />
                    <Meter value={s.importance} />
                  </span>
                  <span className="runner-headline">{s.headline}</span>
                  <span className="runner-summary">{s.summary}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- Word of the day */

export function WordOfDay({ word }: { word: Issue['wordOfDay'] }) {
  if (!word) return null
  return (
    <section className="block word" aria-labelledby="word-h">
      <h2 id="word-h" className="block-title">Word of the day</h2>
      <div className="word-inner">
        <p className="word-big" aria-hidden>
          {word.word.split('').map((ch, i) => (
            <span key={i} style={{ '--i': i } as React.CSSProperties}>{ch}</span>
          ))}
        </p>
        <div className="word-text">
          <p className="word-sr">{word.word}</p>
          <p className="word-meaning">{word.meaning}</p>
          <p className="word-example">
            <span className="word-example-label">In your wardrobe app</span>
            {word.example}
          </p>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- GitHub */

export function Repos({ repos, onOpen }: { repos: Item[]; onOpen: (i: Item) => void }) {
  const list = repos.slice(0, 8)
  const max = Math.max(...list.map((r) => r.starsPerDay ?? 0), 1)
  if (!list.length) return null
  return (
    <section className="block repos" aria-labelledby="repos-h">
      <div className="block-head">
        <h2 id="repos-h" className="block-title">Rising on GitHub</h2>
        <p className="block-note">New projects, sorted by how fast people star them.</p>
      </div>
      <ul className="repo-list">
        {list.map((r) => {
          const [owner, name] = r.title.split('/')
          return (
            <li key={r.id}>
              <button className="repo" onClick={() => onOpen(r)}>
                <span className="repo-name">
                  <span className="repo-owner">{owner}/</span>
                  {name}
                </span>
                <span className="repo-headline">{r.headline !== r.title ? r.headline : r.summary}</span>
                <span className="repo-bar" aria-hidden>
                  <span style={{ width: `${((r.starsPerDay ?? 0) / max) * 100}%` }} />
                </span>
                <span className="repo-stat">
                  <strong>{compact(r.starsPerDay)}</strong> stars a day
                  <span className="repo-total"> · {compact(r.stars)} total{r.language ? ` · ${r.language}` : ''}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------------------------------------------------------- Models */

export function Models({ models, onOpen }: { models: Item[]; onOpen: (i: Item) => void }) {
  if (!models.length) return null
  return (
    <section className="block models" aria-labelledby="models-h">
      <div className="block-head">
        <h2 id="models-h" className="block-title">Trending models</h2>
        <p className="block-note">What people download on Hugging Face right now.</p>
      </div>
      <div className="model-rail" role="list">
        {models.slice(0, 10).map((m) => {
          const [org, name] = m.title.split('/')
          return (
            <button role="listitem" key={m.id} className="model" onClick={() => onOpen(m)}>
              <span className="model-org">{org}</span>
              <span className="model-name">{name}</span>
              {m.headline !== m.title && <span className="model-headline">{m.headline}</span>}
              <span className="model-stat">
                {m.task ? m.task.replace(/-/g, ' ') : 'model'} · {compact(m.likes)} likes
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- Videos */

export function Videos({ videos, onPlay }: { videos: Item[]; onPlay: (i: Item) => void }) {
  if (!videos.length) return null
  return (
    <section className="block videos" aria-labelledby="videos-h">
      <div className="block-head">
        <h2 id="videos-h" className="block-title">Watch instead of read</h2>
        <p className="block-note">Fresh videos from AI channels. Tap to play here.</p>
      </div>
      <div className="video-rail" role="list">
        {videos.map((v) => (
          <button role="listitem" key={v.id} className="video" onClick={() => onPlay(v)}>
            <span className="video-thumb">
              <img src={v.thumbnail} alt="" loading="lazy" />
              <span className="video-play" aria-hidden />
            </span>
            <span className="video-channel">{v.source} · {compact(v.views)} views</span>
            <span className="video-title">{v.headline !== v.title ? v.headline : v.title}</span>
            {v.why && <span className="video-why">{v.why}</span>}
          </button>
        ))}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- Papers */

export function Papers({ papers, onOpen }: { papers: Item[]; onOpen: (i: Item) => void }) {
  if (!papers.length) return null
  return (
    <section className="block papers" aria-labelledby="papers-h">
      <div className="block-head">
        <h2 id="papers-h" className="block-title">New research</h2>
        <p className="block-note">The papers researchers voted up today.</p>
      </div>
      <ul className="paper-list">
        {papers.slice(0, 6).map((p) => (
          <li key={p.id}>
            <button className="paper" onClick={() => onOpen(p)}>
              {p.thumbnail && <img src={p.thumbnail} alt="" loading="lazy" />}
              <span className="paper-body">
                <span className="paper-votes">▲ {p.upvotes}</span>
                <span className="paper-headline">{p.headline !== p.title ? p.headline : p.title}</span>
                {p.why && <span className="paper-why">{p.why}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------------------------------------------------------- Everything */

export function AllNews({ stories, onOpen }: { stories: Item[]; onOpen: (i: Item) => void }) {
  const rest = stories.slice(5)
  const tags = useMemo(() => [...new Set(rest.map((s) => s.tag))], [rest])
  const [filter, setFilter] = useState<Tag | null>(null)
  const shown = filter ? rest.filter((s) => s.tag === filter) : rest
  if (!rest.length) return null
  return (
    <section className="block all" aria-labelledby="all-h">
      <div className="block-head">
        <h2 id="all-h" className="block-title">Everything else</h2>
        <div className="filters" role="group" aria-label="Filter by type">
          <button aria-pressed={!filter} onClick={() => setFilter(null)}>All</button>
          {tags.map((t) => (
            <button key={t} aria-pressed={filter === t} onClick={() => setFilter(filter === t ? null : t)} style={tagStyle(t)}>
              <span className="tag-dot" />
              {t}
            </button>
          ))}
        </div>
      </div>
      <ul className="all-list">
        {shown.map((s) => (
          <li key={s.id} style={tagStyle(s.tag)}>
            <button className="all-row" onClick={() => onOpen(s)}>
              <span className="all-dot" aria-hidden />
              <span className="all-headline">{s.headline}</span>
              <span className="all-src">{s.source}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
