import { useRef, useState } from 'react'
import { TAG_COLORS, TAG_INK, type Item } from '../data'

/**
 * Flat card fan, no WebGL. Used on phones and anywhere 3D is not safe.
 * Swipe left/right (or use the arrows) to bring the next card to the middle; tap the middle card to read it.
 */
export default function Deck2D({ items, onSelect }: { items: Item[]; onSelect: (i: Item) => void }) {
  const cards = items.slice(0, 10)
  const [center, setCenter] = useState(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)

  const go = (n: number) => setCenter(Math.max(0, Math.min(cards.length - 1, n)))

  const onDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY }
    swiped.current = false
  }
  const onUp = (e: React.PointerEvent) => {
    const s = start.current
    start.current = null
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true
      go(center + (dx < 0 ? 1 : -1))
    }
  }

  return (
    <div
      className="fan"
      role="region"
      aria-roledescription="carousel"
      aria-label="Top stories"
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={() => (start.current = null)}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(center + 1); if (e.key === 'ArrowLeft') go(center - 1) }}
    >
      {cards.map((item, i) => {
        const d = i - center
        const hidden = Math.abs(d) > 3
        return (
          <button
            key={item.id}
            className={`fan-card ${d === 0 ? 'is-front' : ''}`}
            aria-hidden={hidden}
            tabIndex={hidden ? -1 : 0}
            aria-label={d === 0 ? `Read: ${item.headline}` : `Show story ${i + 1}`}
            onClick={() => {
              if (swiped.current) { swiped.current = false; return }
              if (d === 0) onSelect(item)
              else go(i)
            }}
            data-cursor={d === 0 ? 'Read' : 'Show'}
            style={{
              '--d': d,
              '--ad': Math.abs(d),
              '--i': i,
              '--tag': TAG_COLORS[item.tag],
              '--tag-ink': TAG_INK[item.tag],
            } as React.CSSProperties}
          >
            <span className="fan-top">
              <span className="fan-rank">{i + 1}</span>
              <span className="fan-tag">{item.tag}</span>
            </span>
            <span className="fan-headline">{item.headline}</span>
            {d === 0 && item.summary && <span className="fan-summary">{item.summary}</span>}
            <span className="fan-foot">{item.source}{d === 0 ? ' · Tap to read' : ''}</span>
          </button>
        )
      })}
      <div className="fan-nav">
        <button onClick={() => go(center - 1)} disabled={center === 0} aria-label="Previous story">‹</button>
        <span aria-live="polite">{center + 1} / {cards.length}</span>
        <button onClick={() => go(center + 1)} disabled={center === cards.length - 1} aria-label="Next story">›</button>
      </div>
    </div>
  )
}
