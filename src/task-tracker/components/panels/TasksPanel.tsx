import { useState, type FormEvent, type RefObject } from 'react'
import { SIZES } from '../../game/items.ts'
import { MAX_TASK_LENGTH } from '../../game/rules.ts'
import type { GameState, Payout, Size } from '../../game/types.ts'
import Icon from '../Icon.tsx'

function Pay({ coins, fish }: Payout) {
  return (
    <>
      <Icon name="coin" />+{coins}
      <span className="sr">coins</span> · <Icon name="fish" />+{fish}
      <span className="sr">fish</span>
    </>
  )
}

interface Props {
  game: GameState
  inputRef: RefObject<HTMLInputElement>
  /** Returns whether the task was added, so the text can be cleared. */
  onAdd: (text: string, size: Size) => boolean
  onDone: (id: string) => void
  onUndo: (id: string) => void
  onRemove: (id: string) => void
}

export default function TasksPanel({ game, inputRef, onAdd, onDone, onUndo, onRemove }: Props) {
  const [text, setText] = useState('')
  const [size, setSize] = useState<Size>('m')
  const open = game.tasks.filter((t) => !t.done)
  const done = game.tasks.filter((t) => t.done)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (onAdd(text, size)) setText('')
  }

  return (
    <>
      <form className="card add" autoComplete="off" onSubmit={submit}>
        <label className="sr" htmlFor="task-text">
          New task
        </label>
        <input
          className="field"
          type="text"
          id="task-text"
          maxLength={MAX_TASK_LENGTH}
          placeholder="Add a real task"
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="segs" role="radiogroup" aria-label="Task size and coins">
          {(Object.keys(SIZES) as Size[]).map((id) => (
            <label key={id} className="seg">
              <input
                type="radio"
                name="size"
                value={id}
                checked={size === id}
                onChange={() => setSize(id)}
              />
              <span>
                {SIZES[id].label} <b>{SIZES[id].coins}</b>
              </span>
            </label>
          ))}
        </div>
        <button className="btn primary" type="submit">
          Add task
        </button>
      </form>

      <ul className="tasks">
        {open.map((task) => (
          <li key={task.id} className="task">
            <div>
              <span className="tt">{task.text}</span>
              <span className="meta">
                {SIZES[task.size].label} · <Pay {...SIZES[task.size]} />
              </span>
            </div>
            <button className="btn primary small" onClick={() => onDone(task.id)}>
              Done
            </button>
            <button className="x" onClick={() => onRemove(task.id)} aria-label={`Remove ${task.text}`}>
              ×
            </button>
          </li>
        ))}
        {!open.length && <li className="empty">Nothing open. Add the next real thing above.</li>}
      </ul>

      {done.length > 0 && <h3>Done today</h3>}
      <ul className="tasks">
        {done.map((task) => (
          <li key={task.id} className="task done">
            <div>
              <span className="tt">{task.text}</span>
              <span className="meta">{task.paid && <Pay {...task.paid} />}</span>
            </div>
            <button className="btn small" onClick={() => onUndo(task.id)}>
              Undo
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
