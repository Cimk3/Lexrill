import type { Session } from './training'
export function stats(s: Session, pendingMs = 0) {
  let ms = pendingMs,
    chars = 0,
    hits = 0,
    total = 0,
    errors = 0
  const wrong = new Set<string>()
  s.attempts.forEach((a, i) => {
    ms += a.ms
    chars += a.cursor
    total += a.first.length
    hits += a.first.filter(Boolean).length
    errors += a.errors
    if (a.errors) wrong.add(s.order[i])
  })
  return {
    ms,
    chars,
    errors,
    wrong: [...wrong],
    hits,
    total,
    accuracy: total ? Math.round((1000 * hits) / total) / 10 : null,
    wpm: ms > 0 ? Math.round((chars * 12000) / ms) : null,
  }
}
export function duration(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60]
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600))
  return parts.map((n) => String(n).padStart(2, '0')).join(':')
}
