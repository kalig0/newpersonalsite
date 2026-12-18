import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import Dock from './components/Dock.tsx'
import Effects, { type EffectsHandle } from './components/Effects.tsx'
import Hud from './components/Hud.tsx'
import Icon from './components/Icon.tsx'
import ItemPreview from './components/ItemPreview.tsx'
import Modal, { type ModalContent } from './components/Modal.tsx'
import ClosetPanel from './components/panels/ClosetPanel.tsx'
import GoalsPanel from './components/panels/GoalsPanel.tsx'
import MorePanel from './components/panels/MorePanel.tsx'
import ShopPanel from './components/panels/ShopPanel.tsx'
import TasksPanel from './components/panels/TasksPanel.tsx'
import QuestCard from './components/QuestCard.tsx'
import Scene from './components/Scene.tsx'
import Sheet, { type PanelId } from './components/Sheet.tsx'
import Toast, { type ToastState } from './components/Toast.tsx'
import { findItem, REWARDS } from './game/items.ts'
import * as rules from './game/rules.ts'
import type { CatId, Item, Size } from './game/types.ts'
import { decodeSave, encodeSave } from './state/localSave.ts'
import { getGame, onNotice, replaceGame, rollToday, startOver, sync, update, useStore } from './state/store.ts'
import { keyFromHash, syncLink } from './state/syncClient.ts'
import { useSceneFx } from './useSceneFx.ts'

const TOAST_MS = 3200
const REFRESH_MS = 60000

export default function App() {
  const { game, savedLocally, sync: syncState } = useStore()
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const now = Date.now()

  const [panel, setPanel] = useState<PanelId | null>(null)
  const [dressing, setDressing] = useState<CatId>('gray')
  const [skipped, setSkipped] = useState(0)
  const [toastState, setToast] = useState<ToastState>({ text: '', visible: false })
  const [modals, setModals] = useState<(ModalContent & { id: number })[]>([])
  const { fx, react, petted } = useSceneFx()

  const effects = useRef<EffectsHandle>(null)
  const questCard = useRef<HTMLElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const taskInput = useRef<HTMLInputElement>(null)
  const focusTaskInput = useRef(false)
  const toastTimer = useRef(0)
  const nextModalId = useRef(0)

  /* Feedback */

  const toast = useCallback((text: string) => {
    setToast({ text, visible: true })
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(
      () => setToast((t) => ({ ...t, visible: false })),
      TOAST_MS,
    )
  }, [])
  /** Modals wait their turn, so several rewards show one after another. */
  const showModal = useCallback((content: ModalContent) => {
    const id = nextModalId.current++
    setModals((all) => [...all, { ...content, id }])
  }, [])
  const closeModal = () => setModals((all) => all.slice(1))

  const togglePanel = (id: PanelId) => setPanel((open) => (open === id ? null : id))

  /* Background work */

  // Meters drop and the window changes with the time, even when nothing is tapped.
  useEffect(() => {
    const tick = () => {
      rollToday()
      refresh()
    }
    const onVisibility = () => {
      if (document.hidden) return sync.flush()
      tick()
      void sync.syncNow()
    }
    const onFocus = () => void sync.syncNow()
    const timer = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  useEffect(
    () =>
      onNotice((notice) =>
        toast(
          notice === 'loaded-newer'
            ? 'Loaded your latest progress from your other device.'
            : 'The online copy was deleted, so syncing is off. Your progress is still here.',
        ),
      ),
    [toast],
  )

  // Start syncing, and offer to join when the page was opened from a sync link.
  useEffect(() => {
    const join = async (key: string) => {
      const result = await sync.join(key)
      toast(
        result === 'joined'
          ? 'This device is synced now.'
          : result === 'missing'
            ? 'That sync link no longer works.'
            : 'Could not reach the synced save. Open the link again in a moment.',
      )
    }
    const checkLink = () => {
      const key = keyFromHash(location.hash)
      if (!key) return
      // Take the key out of the address bar and the browser history.
      history.replaceState(null, '', location.pathname + location.search)
      if (key === sync.currentKey()) return
      showModal({
        title: 'Sync this device?',
        body: 'The synced save replaces the coins, items and tasks on this device.',
        buttons: [
          { label: 'Use synced save', primary: true, onPress: () => void join(key) },
          { label: 'Not now' },
        ],
      })
    }
    void sync.start()
    checkLink()
    window.addEventListener('hashchange', checkLink)
    return () => window.removeEventListener('hashchange', checkLink)
  }, [showModal, toast])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (modals.length) closeModal()
      else setPanel(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [modals.length])

  useEffect(() => {
    if (focusTaskInput.current) taskInput.current?.focus()
    focusTaskInput.current = false
  }, [panel])

  /* Tasks */

  const addTask = (text: string, size: Size): boolean => {
    const trimmed = text.trim().slice(0, rules.MAX_TASK_LENGTH)
    if (!trimmed) {
      toast('Type the task first.')
      taskInput.current?.focus()
      return false
    }
    if (game.tasks.filter((t) => !t.done).length >= rules.MAX_OPEN_TASKS) {
      toast('That is a lot of open tasks. Finish or remove one first.')
      return false
    }
    update((s) => void s.tasks.push(rules.newTask(trimmed, size)))
    return true
  }

  const announceReward = (item: Item) => {
    const where = item.slot === 'decor' ? 'It is in the room now.' : 'It is waiting in the closet.'
    showModal({
      art: <ItemPreview item={item} cat={dressing} />,
      title: `New reward: ${item.name}`,
      body: `${item.reward ? REWARDS[item.reward].label : ''}, done. ${where}`,
      buttons: [
        { label: 'Open closet', primary: true, onPress: () => setPanel('closet') },
        { label: 'Keep going' },
      ],
    })
  }

  const finishTask = (id: string) => {
    const result = update((s) => rules.completeTask(s, id, Date.now()))
    if (!result) return
    react('cheer', 1500)

    const anchor = panel ? sheet.current : questCard.current
    if (anchor) {
      const gain = (
        <>
          {result.coins > 0 && (
            <>
              <Icon name="coin" />+{result.coins}{' '}
            </>
          )}
          <Icon name="fish" />+{result.fish}
        </>
      )
      effects.current?.pop(anchor, 'gain', gain, panel ? 0.4 : -0.1)
    }

    const notes: string[] = []
    if (result.capped) {
      notes.push(
        result.coins
          ? "That fills today's coin purse."
          : "Today's coin purse is full, so this one paid a fish only.",
      )
    }
    if (result.levelUp) notes.push(`Level ${result.level}! Bonus fish.`)
    if (notes.length) toast(notes.join(' '))

    for (const unlocked of result.unlocked) {
      const item = findItem(unlocked)
      if (item) announceReward(item)
    }
  }

  const undoTask = (id: string) => {
    const result = update((s) => rules.undoTask(s, id))
    if (result.reason === 'spent') {
      toast('Those coins or fish are already spent, so this one stays done.')
    }
  }

  /* Cats */

  const feed = () => {
    const result = update((s) => rules.feed(s, Date.now()))
    if (!result.ok) {
      toast(
        result.reason === 'full'
          ? 'They are full. Save the fish for later.'
          : 'No fish left. Finish a task to earn one.',
      )
      return
    }
    setPanel(null)
    react('eat', 1600)
  }

  const play = () => {
    const result = update((s) => rules.play(s, Date.now()))
    if (!result.ok) {
      const minutes = Math.ceil(result.wait / 60000)
      toast(`They are catching their breath. Play again in ${minutes} min.`)
      return
    }
    setPanel(null)
    react('play', 1600)
  }

  const pet = (cat: CatId, el: SVGGElement) => {
    update((s) => rules.pet(s, Date.now()))
    petted(cat)
    effects.current?.pop(el, 'pop', <Icon name="heart" />)
  }

  const buy = (item: Item) => {
    if (!update((s) => rules.buy(s, item.id, Date.now())).ok) return
    const where =
      item.slot === 'decor'
        ? 'is in the room.'
        : item.slot === 'toy'
          ? 'is ready for playtime.'
          : 'is in the closet.'
    toast(`${item.name} ${where}`)
  }

  /* Saves */

  const loadCode = (code: string, onLoaded: () => void) => {
    const save = decodeSave(code)
    if (!save) {
      toast('That is not a complete save code. Copy the whole thing and try again.')
      return
    }
    showModal({
      title: 'Replace this progress?',
      body: `Loading the save code replaces the coins, items and tasks on ${
        syncState.key ? 'every synced device' : 'this device'
      }.`,
      buttons: [
        {
          label: 'Load it',
          primary: true,
          onPress: () => {
            replaceGame(save)
            onLoaded()
            toast('Save loaded.')
          },
        },
        { label: 'Cancel' },
      ],
    })
  }

  const reset = () =>
    showModal({
      title: 'Start over?',
      body: `This clears every coin, item and task${
        syncState.key ? ' on every synced device' : ''
      } and brings back the starting room.`,
      buttons: [
        { label: 'Keep my progress', primary: true },
        {
          label: 'Start over',
          onPress: () => {
            startOver()
            setSkipped(0)
            toast('Fresh start.')
          },
        },
      ],
    })

  const createLink = async () => {
    toast(
      (await sync.create())
        ? 'Sync link ready. Open it on your other device.'
        : 'Could not create a sync link. Check your connection and try again.',
    )
  }

  const stopSync = () => {
    sync.stop()
    toast('This device stopped syncing. The online copy is still there.')
  }

  const deleteOnline = () =>
    showModal({
      title: 'Delete the online copy?',
      body: 'The sync link stops working on every device. Each device keeps the progress it has now. This cannot be undone.',
      buttons: [
        { label: 'Keep it', primary: true },
        {
          label: 'Delete it',
          onPress: async () =>
            toast(
              (await sync.deleteOnline())
                ? 'Online copy deleted. Your progress is still on this device.'
                : 'Could not delete it. Check your connection and try again.',
            ),
        },
      ],
    })

  return (
    <div className="game">
      <Scene game={game} now={now} fx={fx} onPet={pet} onFeed={feed} onPlay={play} />
      <Effects ref={effects} />
      <Hud game={game} now={now} onTogglePanel={togglePanel} onFeed={feed} onPlay={play} />
      <QuestCard
        ref={questCard}
        game={game}
        hidden={panel !== null}
        skipped={skipped}
        onSkip={() => setSkipped((n) => n + 1)}
        onDone={finishTask}
        onAddTask={() => {
          focusTaskInput.current = true
          setPanel('tasks')
        }}
      />
      <Dock
        panel={panel}
        openTasks={game.tasks.filter((t) => !t.done).length}
        onTogglePanel={togglePanel}
      />
      <Sheet
        ref={sheet}
        panel={panel}
        onClose={() => setPanel(null)}
        panels={{
          tasks: (
            <TasksPanel
              game={game}
              inputRef={taskInput}
              onAdd={addTask}
              onDone={finishTask}
              onUndo={undoTask}
              onRemove={(id) => update((s) => rules.removeTask(s, id))}
            />
          ),
          shop: <ShopPanel game={game} now={now} cat={dressing} onBuy={buy} />,
          closet: (
            <ClosetPanel
              game={game}
              cat={dressing}
              onChooseCat={setDressing}
              onWear={(id) => update((s) => rules.wear(s, dressing, id))}
              onChooseToy={(id) => update((s) => rules.chooseToy(s, id))}
              onToggleDecor={(id) => update((s) => rules.toggleDecor(s, id))}
            />
          ),
          goals: <GoalsPanel game={game} now={now} cat={dressing} />,
          more: (
            <MorePanel
              game={game}
              onRename={(cat, name) => update((s) => rules.renameCat(s, cat, name))}
              savedLocally={savedLocally}
              syncStatus={syncState.status}
              syncLink={syncState.key && syncLink(location.origin, syncState.key)}
              onCreateLink={createLink}
              onStopSync={stopSync}
              onDeleteOnline={deleteOnline}
              getSaveCode={() => encodeSave(getGame())}
              onLoadCode={loadCode}
              onReset={reset}
              onToast={toast}
            />
          ),
        }}
      />
      <Toast {...toastState} />
      {modals.length > 0 && (
        <Modal key={modals[0].id} content={modals[0]} onClose={closeModal} />
      )}
    </div>
  )
}
