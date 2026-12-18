import { ITEMS } from '../../game/items.ts'
import type { CatId, GameState, Item, WearSlot } from '../../game/types.ts'
import Cat from '../Cat.tsx'
import ItemPreview from '../ItemPreview.tsx'

const WARDROBE: { slot: WearSlot; title: string }[] = [
  { slot: 'hat', title: 'Hats' },
  { slot: 'neck', title: 'Collars' },
  { slot: 'face', title: 'Glasses' },
]

interface SectionProps {
  title: string
  items: Item[]
  empty: string
  cat: CatId
  isOn: (item: Item) => boolean
  note: (item: Item, on: boolean) => string
  onPick: (id: string) => void
}

function Section({ title, items, empty, cat, isOn, note, onPick }: SectionProps) {
  return (
    <>
      <h3>{title}</h3>
      {items.length ? (
        <div className="grid">
          {items.map((item) => (
            <button
              key={item.id}
              className="tile"
              aria-pressed={isOn(item)}
              onClick={() => onPick(item.id)}
            >
              <div className="pv">
                <ItemPreview item={item} cat={cat} />
              </div>
              <div className="nm">{item.name}</div>
              <span className="sub">{note(item, isOn(item))}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">{empty}</p>
      )}
    </>
  )
}

interface Props {
  game: GameState
  cat: CatId
  onChooseCat: (cat: CatId) => void
  onWear: (id: string) => void
  onChooseToy: (id: string) => void
  onToggleDecor: (id: string) => void
}

export default function ClosetPanel(props: Props) {
  const { game, cat, onChooseCat, onWear, onChooseToy, onToggleDecor } = props
  const wearing = game.cats[cat].wear
  const owned = (slot: string) =>
    ITEMS.filter((item) => item.slot === slot && game.owned.includes(item.id))

  return (
    <>
      <div className="stage">
        <svg viewBox="-6 -10 40 38" aria-hidden="true">
          <rect x="-2" y="25" width="30" height="2" fill="#fff" opacity=".8" />
          <Cat cat={cat} wear={wearing} />
        </svg>
        <div className="who" role="group" aria-label="Which cat to dress">
          {(['gray', 'orange'] as const).map((id) => (
            <button
              key={id}
              className="fchip"
              aria-pressed={cat === id}
              onClick={() => onChooseCat(id)}
            >
              {game.cats[id].name}
            </button>
          ))}
        </div>
      </div>
      {WARDROBE.map(({ slot, title }) => (
        <Section
          key={slot}
          title={title}
          items={owned(slot)}
          empty={`No ${title.toLowerCase()} yet. The shop has some.`}
          cat={cat}
          isOn={(item) => wearing[slot] === item.id}
          note={(_item, on) => (on ? 'Wearing' : 'Tap to wear')}
          onPick={onWear}
        />
      ))}
      <Section
        title="Toy for playtime"
        items={owned('toy')}
        empty=""
        cat={cat}
        isOn={(item) => game.toy === item.id}
        note={(item, on) => (on ? 'In use' : `Play +${item.boost}`)}
        onPick={onChooseToy}
      />
      <Section
        title="Room"
        items={owned('decor')}
        empty="Nothing for the room yet. Try the shop."
        cat={cat}
        isOn={(item) => !game.hidden.includes(item.id)}
        note={(_item, on) => (on ? 'In the room' : 'Put away')}
        onPick={onToggleDecor}
      />
    </>
  )
}
