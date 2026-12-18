import { useState } from 'react'
import { MAX_NAME_LENGTH } from '../../game/rules.ts'
import type { CatId, GameState } from '../../game/types.ts'
import SaveCard, { type SaveCardProps } from './SaveCard.tsx'

interface NameFieldProps {
  label: string
  name: string
  onRename: (name: string) => void
}

function NameField({ label, name, onRename }: NameFieldProps) {
  // While typing, show exactly what was typed, even if the saved name differs
  // (an empty box saves the default name).
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label>
      {label}
      <input
        className="field"
        type="text"
        maxLength={MAX_NAME_LENGTH}
        value={draft ?? name}
        onChange={(e) => {
          setDraft(e.target.value)
          onRename(e.target.value)
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  )
}

interface Props extends SaveCardProps {
  game: GameState
  onRename: (cat: CatId, name: string) => void
}

export default function MorePanel({ game, onRename, ...save }: Props) {
  return (
    <>
      <div className="card view">
        <h3>Their names</h3>
        <div className="names">
          <NameField
            label="Gray tabby"
            name={game.cats.gray.name}
            onRename={(name) => onRename('gray', name)}
          />
          <NameField
            label="Orange tabby"
            name={game.cats.orange.name}
            onRename={(name) => onRename('orange', name)}
          />
        </div>
      </div>
      <div className="card view">
        <h3>How to play</h3>
        <ul className="how">
          <li>Add real tasks. Small pays 5 coins, medium 10, big 20.</li>
          <li>
            Every finished task also drops a fish. Tap Feed to fill their bellies with one.
          </li>
          <li>Coins buy hats, collars, toys and things for the room, up to 60 coins a day.</li>
          <li>Streaks and levels unlock rewards the shop doesn't sell.</li>
          <li>
            Tap Play to use their toy, or tap a cat to pet it. They get sleepy when you're away,
            but never sick.
          </li>
        </ul>
      </div>
      <SaveCard {...save} />
    </>
  )
}
