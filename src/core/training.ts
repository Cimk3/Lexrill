export type Strategy = 'restart' | 'backspace'
export type Mode = 'copy' | 'recall' | 'review' | 'sentence' | 'retry'
export interface Attempt {
  cursor: number
  first: boolean[]
  errors: number
  blocked: string
  ms: number
}
export interface Session {
  id: string
  deck: string
  chapter: number
  size: number
  random: boolean
  mode: Mode
  order: string[]
  attempts: Attempt[]
  index: number
  updated: number
}
export const emptyAttempt = (): Attempt => ({ cursor: 0, first: [], errors: 0, blocked: '', ms: 0 })
export function start(
  config: Pick<Session, 'deck' | 'size' | 'chapter' | 'random' | 'mode'>,
  order: string[],
): Session {
  if (!order.length) throw Error('当前章节为空')
  return { ...config, id: cryptoId(), order, attempts: [emptyAttempt()], index: 0, updated: Date.now() }
}
export function cryptoId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
}
export const finished = (session: Session) => session.index === session.order.length

// The caller supplies one printable ASCII character or Backspace. No browser state is read here.
export function transition(old: Attempt, target: string, key: string, strategy: Strategy) {
  if (old.cursor === target.length) return old
  if (key === 'Backspace') {
    if (old.blocked) return { ...old, blocked: '' }
    return old.cursor ? { ...old, cursor: old.cursor - 1 } : old
  }
  if (old.blocked || !/^[ -~]$/.test(key)) return old
  const match = key === target[old.cursor]
  const first = old.first.length === old.cursor ? [...old.first, match] : old.first
  if (match) return { ...old, first, cursor: old.cursor + 1 }
  return {
    ...old,
    first,
    errors: old.errors + 1,
    cursor: strategy === 'restart' ? 0 : old.cursor,
    blocked: strategy === 'backspace' ? key : '',
  }
}

export function answer(session: Session, target: string, key: string, strategy: Strategy) {
  if (finished(session)) return
  const i = session.index,
    old = session.attempts[i]
  const next = transition(old, target, key, strategy)
  if (next === old) return
  session.attempts[i] = next
  const complete = next.cursor === target.length
  if (complete) {
    session.index++
    if (!finished(session)) session.attempts.push(emptyAttempt())
  }
  return {
    mistake: next.errors > old.errors,
    complete,
    firstError: !old.errors && next.errors > 0,
    attempt: next,
  }
}

export class ActiveClock {
  private since?: number
  constructor(private now: () => number = () => performance.now()) {}
  get running() {
    return this.since !== undefined
  }
  start() {
    this.since ??= this.now()
  }
  elapsed() {
    return this.since === undefined ? 0 : Math.max(0, this.now() - this.since)
  }
  flush(stop = false) {
    if (this.since === undefined) return 0
    const now = this.now(),
      delta = Math.max(0, now - this.since)
    this.since = stop ? undefined : now
    return delta
  }
}
