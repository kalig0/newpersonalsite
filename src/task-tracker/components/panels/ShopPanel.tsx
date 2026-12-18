import { useState } from 'react'
import { ITEMS } from '../../game/items.ts'
import { inSeason } from '../../game/rules.ts'
import type { CatId, GameState, Item, Slot } from '../../game/types.ts'
import Icon from '../Icon.tsx'
import ItemPreview from '../ItemPreview.tsx'

const SECTIONS: { id: Slot | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'hat', label: 'Hats' },
  { id: 'neck', label: 'Collars' },
  { id: 'face', label: 'Glasses' },
  { id: 'toy', label: 'Toys' },
  { id: 'decor', label: 'Room' },
]

interface Props {
  game: GameState
  now: number
  /** Which cat models the clothes. */
  cat: CatId
  onBuy: (item: Item) => void
}

export default function ShopPanel({ game, now, cat, onBuy }: Props) {
  const [section, setSection] = useState<Slot | 'all'>('all')

  const footer = (item: Item, price: number) => {
    if (game.owned.includes(item.id)) return <span className="sub">Owned</span>
    if (!inSeason(item, now)) return <span className="sub">Back in December</span>
    const short = price - game.coins
    return (
      <>
        <button
          className={`btn small${short > 0 ? '' : ' primary'}`}
          disabled={short > 0}
          onClick={() => onBuy(item)}
          aria-label={`Buy ${item.name} for ${price} coins`}
        >
          <Icon name="coin" />
          {price}
        </button>
        {short > 0 && <span className="sub">{short} more</span>}
      </>
    )
  }

  return (
    <>
      <div className="chips" role="group" aria-label="Shop sections">
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            className="fchip"
            aria-pressed={section === id}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="grid">
        {ITEMS.map(
          (item) =>
            !!item.price &&
            (section === 'all' || item.slot === section) && (
              <li key={item.id} className="tile">
                {item.winter && <span className="tag">Winter</span>}
                <div className="pv">
                  <ItemPreview item={item} cat={cat} />
                </div>
                <div className="nm">{item.name}</div>
                {footer(item, item.price)}
              </li>
            ),
        )}
      </ul>
      <p className="hint">
        Crowns, tags and a few other things can't be bought. Earn them under Goals.
      </p>
    </>
  )
}
