export interface ToastState {
  text: string
  visible: boolean
}

/** Keeps its text while fading out. */
export default function Toast({ text, visible }: ToastState) {
  return (
    <div className={`toast${visible ? ' show' : ''}`} role="status" aria-live="polite">
      {text}
    </div>
  )
}
