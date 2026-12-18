import { forwardRef, useCallback, useImperativeHandle, useRef, useState, type ReactNode } from 'react'

const LIFETIME_MS = 1100

interface Floater {
  id: number
  className: string
  left: number
  top: number
  content: ReactNode
}

export interface EffectsHandle {
  /** Floats something up from `anchor`. `offset` is how far down it starts, 0 to 1. */
  pop: (anchor: Element, className: 'gain' | 'pop', content: ReactNode, offset?: number) => void
}

/** Rewards and hearts that float up over the game. */
const Effects = forwardRef<EffectsHandle>(function Effects(_props, ref) {
  const layer = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const [floaters, setFloaters] = useState<Floater[]>([])

  const pop = useCallback<EffectsHandle['pop']>((anchor, className, content, offset = 0.15) => {
    if (!layer.current) return
    const base = layer.current.getBoundingClientRect()
    const rect = anchor.getBoundingClientRect()
    const id = nextId.current++
    const left = rect.left + rect.width / 2 - base.left
    const top = rect.top - base.top + rect.height * offset
    setFloaters((all) => [...all, { id, className, left, top, content }])
    setTimeout(() => setFloaters((all) => all.filter((f) => f.id !== id)), LIFETIME_MS)
  }, [])
  useImperativeHandle(ref, () => ({ pop }), [pop])

  return (
    <div className="fx-layer" ref={layer}>
      {floaters.map(({ id, className, left, top, content }) => (
        <span key={id} className={className} style={{ left, top }}>
          {content}
        </span>
      ))}
    </div>
  )
})

export default Effects
