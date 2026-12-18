import { forwardRef, useLayoutEffect, useRef, type ReactNode } from 'react'

export type PanelId = 'tasks' | 'shop' | 'closet' | 'goals' | 'more'

const TITLES: Record<PanelId, string> = {
  tasks: 'Tasks',
  shop: 'Shop',
  closet: 'Closet',
  goals: 'Goals',
  more: 'Names, help and save',
}

interface Props {
  panel: PanelId | null
  onClose: () => void
  /** Every panel stays mounted, so half-typed text survives switching. */
  panels: Record<PanelId, ReactNode>
}

/** The panel that opens over the room. */
const Sheet = forwardRef<HTMLElement, Props>(function Sheet({ panel, onClose, panels }, ref) {
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [panel])

  return (
    <section className="sheet" hidden={!panel} aria-labelledby="sheet-title" ref={ref}>
      <div className="shead">
        <h2 id="sheet-title">{panel && TITLES[panel]}</h2>
        <button className="close" onClick={onClose} aria-label="Close panel">
          ×
        </button>
      </div>
      <div className="sbody" ref={body}>
        {(Object.keys(TITLES) as PanelId[]).map((id) => (
          <div key={id} className="view" hidden={panel !== id}>
            {panels[id]}
          </div>
        ))}
      </div>
    </section>
  )
})

export default Sheet
