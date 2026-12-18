import { useCallback, useEffect, useRef, useState } from 'react'
import type { CatId } from './game/types.ts'

export type SceneEvent = 'cheer' | 'eat' | 'play'

export interface SceneFx {
  /** What both cats are happy about right now. */
  all: SceneEvent | null
  /** Cats being petted. */
  cats: Record<CatId, boolean>
}

const PET_MS = 1200
const IDLE: SceneFx = { all: null, cats: { gray: false, orange: false } }

/** Short-lived reactions in the room. Each one replaces the last and times out. */
export function useSceneFx() {
  const [fx, setFx] = useState(IDLE)
  const timers = useRef<Partial<Record<CatId | 'all', number>>>({})

  useEffect(() => {
    const pending = timers.current
    return () => Object.values(pending).forEach((timer) => clearTimeout(timer))
  }, [])

  const react = useCallback((event: SceneEvent, ms: number) => {
    setFx((f) => ({ ...f, all: event }))
    clearTimeout(timers.current.all)
    timers.current.all = window.setTimeout(() => setFx((f) => ({ ...f, all: null })), ms)
  }, [])

  const petted = useCallback((cat: CatId) => {
    const set = (on: boolean) => setFx((f) => ({ ...f, cats: { ...f.cats, [cat]: on } }))
    set(true)
    clearTimeout(timers.current[cat])
    timers.current[cat] = window.setTimeout(() => set(false), PET_MS)
  }, [])

  return { fx, react, petted }
}
