import { useRef, useState } from 'react'
import type { SyncStatus } from '../../state/syncClient.ts'

export interface SaveCardProps {
  savedLocally: boolean
  syncStatus: SyncStatus
  /** The private link, when syncing is on. */
  syncLink: string | null
  onCreateLink: () => Promise<void>
  onStopSync: () => void
  onDeleteOnline: () => void
  /** Returns the current save code. */
  getSaveCode: () => string
  onLoadCode: (code: string, onLoaded: () => void) => void
  onReset: () => void
  onToast: (text: string) => void
}

function saveNote(savedLocally: boolean, status: SyncStatus): string {
  if (status === 'synced') return 'Synced. Your other devices catch up when you open the game there.'
  if (status === 'syncing') return 'Syncing…'
  if (!savedLocally) {
    return 'This browser is not letting the game save. Copy a save code before you close it.'
  }
  if (status === 'error') {
    return 'Saved in this browser, but not synced right now. It will try again after your next change.'
  }
  return 'Saved in this browser on this device. To play on another device too, create a sync link.'
}

export default function SaveCard(props: SaveCardProps) {
  const { savedLocally, syncStatus, syncLink, onToast } = props
  const [creating, setCreating] = useState(false)
  const [code, setCode] = useState('')
  const linkBox = useRef<HTMLInputElement>(null)

  async function copy(text: string, done: string, onBlocked: () => void) {
    try {
      await navigator.clipboard.writeText(text)
      onToast(done)
    } catch {
      onBlocked()
    }
  }

  const copyCode = () => {
    const saveCode = props.getSaveCode()
    void copy(saveCode, 'Save code copied. Paste it into this game on the other device.', () => {
      setCode(saveCode)
      onToast('Copying was blocked. The code is in the box below: select it and copy.')
    })
  }

  const copyLink = (link: string) =>
    void copy(link, 'Sync link copied. Open it on your other device.', () => {
      linkBox.current?.select()
      onToast('Copying was blocked. The link is selected: copy it from the box.')
    })

  const create = async () => {
    setCreating(true)
    await props.onCreateLink()
    setCreating(false)
  }

  return (
    <div className="card view">
      <h3>Your save</h3>
      <p className="hint" role="status">
        {saveNote(savedLocally, syncStatus)}
      </p>

      {syncLink ? (
        <>
          <label className="hint" htmlFor="sync-link">
            Your private sync link. Open it once on each device. Anyone who has it can see and
            change this save, including your tasks.
          </label>
          <input
            className="field"
            id="sync-link"
            readOnly
            value={syncLink}
            ref={linkBox}
            onFocus={(e) => e.target.select()}
          />
          <div className="row">
            <button className="btn small" onClick={() => copyLink(syncLink)}>
              Copy link
            </button>
            <button className="btn small" onClick={props.onStopSync}>
              Stop syncing here
            </button>
            <button className="btn small" onClick={props.onDeleteOnline}>
              Delete online copy
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="hint">
            A sync link stores this save online, including your tasks. Anyone who has the link can
            see and change it.
          </p>
          <div className="row">
            <button className="btn small" disabled={creating} onClick={() => void create()}>
              {creating ? 'Creating…' : 'Create sync link'}
            </button>
          </div>
        </>
      )}

      <div className="row">
        <button className="btn small" onClick={copyCode}>
          Copy save code
        </button>
      </div>
      <label className="hint" htmlFor="save-code">
        Moving to another device? Paste a save code here.
      </label>
      <textarea
        className="field"
        id="save-code"
        rows={2}
        spellCheck={false}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <div className="row">
        <button className="btn small" onClick={() => props.onLoadCode(code, () => setCode(''))}>
          Load save code
        </button>
        <button className="btn small" onClick={props.onReset}>
          Start over
        </button>
      </div>
    </div>
  )
}
