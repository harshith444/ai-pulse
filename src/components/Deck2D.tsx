import { TAG_COLORS, TAG_INK, type Item } from '../data'

/** Flat card fan: same look as the 3D deck, no WebGL. Used on low-memory phones or if 3D fails. */
export default function Deck2D({ items, onSelect }: { items: Item[]; onSelect: (i: Item) => void }) {
  const cards = items.slice(0, 7)
  const seats = cards.map((_, i) => (i === 0 ? 0 : i % 2 ? -Math.ceil(i / 2) : Math.ceil(i / 2)))
  return (
    <div className="fan" role="list" aria-label="Top stories">
      {cards.map((item, i) => {
        const d = seats[i]
        return (
          <button
            role="listitem"
            key={item.id}
            className="fan-card"
            onClick={() => onSelect(item)}
            data-cursor="Read"
            style={{
              '--d': d,
              '--z': cards.length - i,
              '--i': cards.length - 1 - i,
              '--tag': TAG_COLORS[item.tag],
              '--tag-ink': TAG_INK[item.tag],
            } as React.CSSProperties}
          >
            <span className="fan-top">
              <span className="fan-rank">{i + 1}</span>
              <span className="fan-tag">{item.tag}</span>
            </span>
            <span className="fan-headline">{item.headline}</span>
            <span className="fan-foot">{item.source}</span>
          </button>
        )
      })}
    </div>
  )
}
