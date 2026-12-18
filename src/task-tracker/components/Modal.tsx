import { useEffect, useRef, type ReactNode } from 'react'

export interface ModalContent {
  title: string
  body: string
  art?: ReactNode
  buttons: { label: string; primary?: boolean; onPress?: () => void }[]
}

interface Props {
  content: ModalContent
  onClose: () => void
}

/** Give each modal its own `key`, so the first button gets focus every time. */
export default function Modal({ content, onClose }: Props) {
  const firstButton = useRef<HTMLButtonElement>(null)
  useEffect(() => firstButton.current?.focus(), [])

  return (
    <div className="modal">
      <div className="mbox" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        {content.art && <div className="pv">{content.art}</div>}
        <h2 id="modal-title">{content.title}</h2>
        <p className="hint">{content.body}</p>
        <div className="row">
          {content.buttons.map(({ label, primary, onPress }, i) => (
            <button
              key={label}
              ref={i === 0 ? firstButton : undefined}
              className={`btn${primary ? ' primary' : ''}`}
              onClick={() => {
                onClose()
                onPress?.()
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
