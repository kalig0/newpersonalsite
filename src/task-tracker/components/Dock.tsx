import type { CSSProperties } from 'react'
import Icon from './Icon.tsx'
import type { PanelId } from './Sheet.tsx'

const BUTTONS = [
  { id: 'tasks', label: 'Tasks', color: '#FDEBD6' },
  { id: 'shop', label: 'Shop', color: '#FBDDE5' },
  { id: 'closet', label: 'Closet', color: '#DDF0E8' },
  { id: 'goals', label: 'Goals', color: '#FFF1C9' },
] as const

interface Props {
  panel: PanelId | null
  openTasks: number
  onTogglePanel: (panel: PanelId) => void
}

export default function Dock({ panel, openTasks, onTogglePanel }: Props) {
  return (
    <nav className="dock" aria-label="Game menu">
      {BUTTONS.map(({ id, label, color }) => (
        <button
          key={id}
          className="dk"
          style={{ '--bg': color } as CSSProperties}
          aria-pressed={panel === id}
          onClick={() => onTogglePanel(id)}
        >
          <span className="ball">
            <Icon name={id} />
          </span>
          <span>{label}</span>
          {id === 'tasks' && openTasks > 0 && <span className="badge">{openTasks}</span>}
        </button>
      ))}
    </nav>
  )
}
