import { useCallback, useEffect, useRef, useState } from 'react'
import { tr } from './i18n'

export type AsyncState<T> =
  | { status: 'idle'; data: null; error: null }
  | { status: 'loading'; data: null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: null; error: string }

function describeError(e: unknown): string {
  if (e instanceof Error && e.name === 'ZodError') return tr('The service answered in an unexpected format. Please try again later.')
  return e instanceof Error ? e.message : tr('Something went wrong.')
}

/** Runs an async loader when `enabled`, exposing loading, error and retry. */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[], enabled = true) {
  const [state, setState] = useState<AsyncState<T>>({ status: 'idle', data: null, error: null })
  const [attempt, setAttempt] = useState(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'idle', data: null, error: null })
      return
    }
    let active = true
    setState({ status: 'loading', data: null, error: null })
    loaderRef.current().then(
      (data) => active && setState({ status: 'success', data, error: null }),
      (e: unknown) =>
        active &&
        setState({ status: 'error', data: null, error: describeError(e) }),
    )
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...state, retry }
}

export function useDebounced<T>(value: T, ms = 200): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export function useLocalStorage<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (v: T) => {
      setValue(v)
      try {
        localStorage.setItem(key, JSON.stringify(v))
      } catch {
        /* storage unavailable: keep the in-memory value */
      }
    },
    [key],
  )
  return [value, set]
}

/** Closes a popover on outside click or Escape. */
export function useDismiss(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  return ref
}

const LS_RECENT = 'dinupharm.recent.plants'
export function recordRecentPlant(id: string) {
  try {
    const list = (JSON.parse(localStorage.getItem(LS_RECENT) ?? '[]') as string[]).filter((x) => x !== id)
    localStorage.setItem(LS_RECENT, JSON.stringify([id, ...list].slice(0, 6)))
  } catch {
    /* ignore */
  }
}
export function recentPlants(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LS_RECENT) ?? '[]') as string[]
  } catch {
    return []
  }
}
