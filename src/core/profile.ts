import { z } from 'zod'
import { deckSchema, splitChapter, type Deck, type Header } from './library'
import type { Session } from './training'
import type { Review } from './review'

const nat = z.int().nonnegative()
const identifier = z.string().regex(/^[a-f0-9]{32}$/)
const size = z.int().min(1).max(200)
export const soundDefaults = () => ({ enabled: true, volume: 28, key: true, miss: true, bell: true })
export type SoundPrefs = ReturnType<typeof soundDefaults>
const settings = z.object({
  sounds: z
    .object({
      enabled: z.boolean(),
      volume: z.int().min(0).max(100),
      key: z.boolean(),
      miss: z.boolean(),
      bell: z.boolean(),
    })
    .default(soundDefaults),
  serif: z.boolean().default(false),
  theme: z.enum(['light', 'dark']),
  size,
  random: z.boolean(),
  strategy: z.enum(['restart', 'backspace']),
  showMeaning: z.boolean(),
  speak: z.boolean(),
  accent: z.enum(['en-US', 'en-GB']),
})
export function defaults(): z.infer<typeof settings> {
  return {
    sounds: soundDefaults(),
    serif: false,
    theme: 'light',
    size: 20,
    random: false,
    strategy: 'restart',
    showMeaning: true,
    speak: false,
    accent: 'en-US',
  }
}
const attempt = z.object({
  cursor: nat,
  first: z.array(z.boolean()).max(300),
  errors: nat,
  blocked: z.string().regex(/^[ -~]?$/),
  ms: z.number().min(0).max(Number.MAX_SAFE_INTEGER),
})
const session = z.object({
  id: identifier,
  deck: z.string(),
  chapter: nat,
  size,
  random: z.boolean(),
  mode: z.enum(['copy', 'recall', 'sentence', 'review', 'retry']),
  order: z.array(z.string()).min(1).max(200),
  attempts: z.array(attempt).min(1).max(200),
  index: nat,
  updated: nat.max(8640000000000000),
})
const reviewSchema = z.object({
  deck: z.string(),
  misses: nat,
  streak: nat.max(1),
  errors: nat,
  last: z.string(),
  active: z.boolean(),
})
const snapshot = z.object({
  schemaVersion: z.literal(1),
  exportedAt: nat,
  versions: z.record(z.string(), z.string()),
  prefs: settings,
  current: nat,
  sessions: z.array(session).min(1),
  custom: z.array(deckSchema),
  reviews: z.record(z.string(), reviewSchema),
})
export interface Profile {
  prefs: ReturnType<typeof defaults>
  current: number
  sessions: Session[]
  custom: Deck[]
  reviews: Record<string, Review>
  versions: Record<string, string>
}
export const versionsOf = (catalog: Header[]) => Object.fromEntries(catalog.map((d) => [d.id, d.version]))
export function emptyProfile(catalog: Header[]): Profile {
  return {
    prefs: defaults(),
    current: 0,
    sessions: [],
    custom: [],
    reviews: {},
    versions: versionsOf(catalog),
  }
}
export const backup = (data: Profile) =>
  JSON.stringify({ ...data, exportedAt: Date.now(), schemaVersion: 1 })
function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error('备份中有无效词条或练习记录，原数据未变更')
}
export function validateBackup(text: string, builtins: Deck[]): Profile {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw Error('无法读取 JSON 备份')
  }
  const res = snapshot.safeParse(parsed)
  if (!res.success) throw Error('备份格式不正确或版本不受支持')
  const { versions, prefs, current, sessions, custom, reviews } = res.data
  if (
    builtins.some((d) => versions[d.id] !== d.version) ||
    Object.keys(versions).length !== builtins.length
  )
    throw Error('内置词库版本不匹配，请使用原版本恢复')
  const decks = new Map(builtins.map((d) => [d.id, d]))
  for (const d of custom) {
    requireValid(
      /^custom-[a-f0-9]{32}$/.test(d.id) &&
        !decks.has(d.id) &&
        d.count === d.entries.length &&
        d.count <= 20000,
    )
    requireValid(d.entries.every((e, i) => e.id === d.id + ':' + i))
    requireValid(new Set(d.entries.map((e) => e.text)).size === d.count)
    decks.set(d.id, d)
  }
  const lookup = new Map([...decks.values()].map((d) => [d.id, new Map(d.entries.map((e) => [e.id, e]))]))
  requireValid(current < sessions.length && new Set(sessions.map((s) => s.id)).size === sessions.length)
  for (const s of sessions) {
    const d = decks.get(s.deck)
    requireValid(
      d && s.order.length <= s.size && s.index <= s.order.length && s.chapter < Math.ceil(d.count / s.size),
    )
    requireValid(
      new Set(s.order).size === s.order.length &&
        s.attempts.length === Math.min(s.index + 1, s.order.length),
    )
    if (s.mode !== 'review' && s.mode !== 'retry') {
      requireValid((s.mode === 'sentence') === (d.kind === 'sentence'))
      const chapter = splitChapter(d, s.chapter, s.size)
      requireValid(
        s.order.length === chapter.length &&
          s.order.every((id, i) => (s.random ? chapter.includes(id) : chapter[i] === id)),
      )
    }
    const items = lookup.get(s.deck)!
    requireValid(s.order.every((id) => items.has(id)))
    s.attempts.forEach((a, i) => {
      const len = items.get(s.order[i])!.text.length
      requireValid(
        a.cursor <= a.first.length &&
          a.first.length <= len &&
          a.errors >= a.first.filter((hit) => !hit).length,
      )
      requireValid(i < s.index ? a.cursor === len && !a.blocked : a.cursor < len)
      if (a.blocked) requireValid(a.errors > 0 && a.cursor < a.first.length)
    })
  }
  const sessionsById = new Map(sessions.map((s) => [s.id, s]))
  for (const [key, r] of Object.entries(reviews)) {
    const [sessionId, position] = r.last.split(':')
    const lastSession = sessionsById.get(sessionId)
    const index = Number(position)
    requireValid(
      lastSession?.order[index] === key &&
        lastSession.attempts[index] &&
        r.last === sessionId + ':' + index,
    )
    requireValid(lookup.get(r.deck)?.has(key) && r.active === r.misses >= 2 && r.errors >= r.misses)
  }
  return { prefs, versions, current, sessions, custom, reviews }
}
