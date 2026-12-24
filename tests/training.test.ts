import { it, expect } from 'vitest'
import { start, answer, finished, ActiveClock, transition, emptyAttempt } from '../src/core/training'
import { stats, duration } from '../src/core/statistics'
const config = { deck: 'demo', size: 1, chapter: 0, mode: 'copy', random: false } as const
it.each(['restart', 'backspace'] as const)('counts first strokes once with %s', (strategy) => {
  const s = start(config, ['key'])
  for (const k of 'kex') answer(s, 'keyboard', k, strategy)
  if (strategy === 'backspace') {
    expect(answer(s, 'keyboard', 'y', strategy)).toBeUndefined()
    answer(s, 'keyboard', 'Backspace', strategy)
  }
  for (const k of strategy === 'restart' ? 'keyboard' : 'yboard') answer(s, 'keyboard', k, strategy)
  expect(finished(s)).toBe(true)
  expect(stats(s, 6000)).toMatchObject({ accuracy: 87.5, chars: 8, wpm: 16, errors: 1, wrong: ['key'] })
  expect(answer(s, 'keyboard', 'x', strategy)).toBeUndefined()
})
it('rejects keys outside the input alphabet and accounts for deleted characters', () => {
  const a = emptyAttempt()
  for (const key of ['Backspace', 'Shift', 'Enter', '你', 'Dead', 'ab'])
    expect(transition(a, 'ab', key, 'restart')).toBe(a)
  const s = start(config, ['a', 'b'])
  for (const key of ['a', 'Backspace', 'a', 'b']) answer(s, 'ab', key, 'backspace')
  expect(s.index).toBe(1)
  expect(stats(s)).toMatchObject({ total: 2, accuracy: 100, wpm: null, chars: 2 })
})
it('includes literal spaces, case and punctuation', () => {
  const s = start(config, ['phrase'])
  for (const key of 'Hi,  Jo!') answer(s, 'Hi,  Jo!', key, 'restart')
  expect(stats(s)).toMatchObject({ chars: 8, accuracy: 100 })
})
it('excludes paused intervals and never starts twice', () => {
  let t = 0
  const clock = new ActiveClock(() => t)
  clock.start()
  t = 500
  clock.start()
  t = 1000
  expect(clock.flush(true)).toBe(1000)
  t += 30000
  expect(clock.elapsed()).toBe(0)
  clock.start()
  t += 5000
  expect(clock.flush()).toBe(5000)
  expect(duration(3601000)).toBe('01:00:01')
})
