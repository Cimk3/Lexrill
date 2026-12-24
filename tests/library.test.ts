import { it, expect } from 'vitest'
import { customDeck, previewImport, splitChapter } from '../src/core/library'
import { review } from '../src/core/review'
import { start } from '../src/core/training'
it('checks csv quoting, BOM, duplicates, blank fields and native punctuation', () => {
  const sample = previewImport('\uFEFFword,meaning\ncat,"猫,猫咪"\ncat,猫\nfox,狐狸\ncow,牛', 'csv')
  expect(sample).toMatchObject({ duplicates: 1, missing: 3, errors: [] })
  expect(sample.entries[0].meaning).toBe('猫,猫咪')
  const deck = customDeck('测试', sample)
  expect(splitChapter(deck, 1, 2)).toEqual([deck.entries[2].id])
  expect(splitChapter(deck, 0, 2, true, () => 0)).toEqual(
    deck.entries
      .slice(0, 2)
      .map((e) => e.id)
      .reverse(),
  )
  expect(previewImport('word,meaning\nabc,', 'csv').errors[0]).toContain('2')
  expect(() => previewImport('word,meaning\nabc', 'csv')).toThrow()
})
it('rejects malformed json, mixed types and unsupported characters', () => {
  expect(() => previewImport('{', 'json')).toThrow()
  const data = previewImport(
    '[{"sentence":"Hi,  there!","meaning":"你好"},{"word":"abc","meaning":"abc"},{"sentence":"你","meaning":"我"}]',
    'json',
  )
  expect(data.errors).toHaveLength(2)
  expect(data.entries[0].text).toBe('Hi,  there!')
  expect(() => customDeck('test', data)).toThrow()
})
it('two separate failed encounters and two clean reviews', () => {
  const play = () => start({ deck: 'test', mode: 'copy', size: 1, random: false, chapter: 0 }, ['word'])
  const a = play()
  const first = review(review(undefined, a, 0, true), a, 0, true)
  expect(first).toMatchObject({ misses: 1, errors: 2, active: false })
  const active = review(first, play(), 0, true)
  expect(active?.active).toBe(true)
  const b = { ...play(), mode: 'review' as const }
  const once = review(active, b, 0, false)
  expect(review(once, b, 0, false)?.streak).toBe(1)
  expect(review(once, { ...play(), mode: 'review' }, 0, false)).toMatchObject({ active: false, misses: 0 })
})
