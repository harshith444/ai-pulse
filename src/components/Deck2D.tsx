import { useRef, useState } from 'react'
import { TAG_COLORS, TAG_INK, type Item } from '../data'

/**
 * Flat card fan, no WebGL. Used on phones and anywhere 3D is not safe.
 * Swipe left/right (or use the arrows) to bring the next card to the middle; tap the middle card to read it.
 */
export default function Deck2D({ items, onSelect }: { items: Item[]; onSelect: (i: Item) => void }) {
  const cards = items.slice(0, 10)
  // same layout as the 3D deck: #1 in the middle, then left, right, left, right…
  const seats = cards.map((_, i) => (i === 0 ? 0 : i % 2 ? -Math.ceil(i / 2) : Math.ceil(i / 2)))
  const minSeat = Math.min(...seats)
  const maxSeat = Math.max(...seats)
  const [offset, setOffset] = useState(0) // which seat sits in the middle
  const start = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)

  const go = (seat: number) => setOffset(Math.max(minSeat, Math.min(maxSeat, seat)))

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
      go(offset + (dx < 0 ? 1 : -1))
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
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(offset + 1); if (e.key === 'ArrowLeft') go(offset - 1) }}
    >
      {cards.map((item, i) => {
        const d = seats[i] - offset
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
              else go(seats[i])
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
              <span className="fan-tag">{item.isNew ? 'New · ' : ''}{item.tag}</span>
            </span>
            <span className="fan-headline">{item.headline}</span>
            <span className="fan-foot">{item.source}</span>
          </button>
        )
      })}
      <div className="fan-dots" aria-hidden>
        {Array.from({ length: maxSeat - minSeat + 1 }, (_, k) => <i key={k} className={minSeat + k === offset ? 'on' : ''} />)}
      </div>
    </div>
  )
}
