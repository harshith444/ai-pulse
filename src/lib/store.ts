import { useCallback, useEffect, useState } from 'react'

/** State that survives reloads, saved in this browser only (nothing leaves the phone). */
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(`pulse:${key}`)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(`pulse:${key}`, JSON.stringify(value))
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [key, value])
  return [value, setValue] as const
}

export const today = () => new Date().toISOString().slice(0, 10)

export function daysBetween(a: string, b: string) {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000)
}

/** Count a daily streak: consecutive days that appear in `days`, ending today or yesterday. */
export function streak(days: string[]) {
  const set = new Set(days)
  let n = 0
  const d = new Date()
  if (!set.has(today())) d.setDate(d.getDate() - 1)
  while (set.has(d.toISOString().slice(0, 10))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export function useMarkDay(key: string) {
  const [days, setDays] = useStored<string[]>(key, [])
  const mark = useCallback(() => setDays((d) => (d.includes(today()) ? d : [...d, today()].slice(-400))), [setDays])
  return { days, mark, streak: streak(days) }
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
