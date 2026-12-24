import type { Session } from './training'
export type Review = {
  deck: string
  misses: number
  streak: number
  errors: number
  last: string
  active: boolean
}
export function review(
  prev: Review | undefined,
  session: Session,
  index: number,
  wrong: boolean,
): Review | undefined {
  const eventId = session.id + ':' + index
  if (wrong) {
    // A learner can leave an unfinished attempt, review the word, then resume it.
    const repeated = prev?.last === eventId || session.attempts[index].errors > 1
    const count = (prev?.misses ?? 0) + (repeated ? 0 : 1)
    return {
      deck: session.deck,
      misses: count,
      streak: 0,
      errors: (prev?.errors ?? 0) + 1,
      last: eventId,
      active: count >= 2,
    }
  }
  if (
    !prev?.active ||
    session.attempts[index].errors ||
    prev.last === eventId ||
    !['review', 'retry'].includes(session.mode)
  )
    return prev
  const mastered = prev.streak + 1 >= 2
  return {
    ...prev,
    streak: mastered ? 0 : prev.streak + 1,
    misses: mastered ? 0 : prev.misses,
    active: !mastered,
    last: eventId,
  }
}
