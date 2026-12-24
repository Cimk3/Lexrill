import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import { Repository } from '../src/adapters/database'
import { backup, emptyProfile, validateBackup } from '../src/core/profile'
import { customDeck, previewImport } from '../src/core/library'
import { answer, start } from '../src/core/training'
function example() {
  const data = emptyProfile([])
  const deck = customDeck('食物', previewImport('word,meaning\napple,苹果', 'csv'))
  data.custom.push(deck)
  data.sessions.push(
    start({ size: 1, chapter: 0, mode: 'copy', random: false, deck: deck.id }, [deck.entries[0].id]),
  )
  return data
}
it('serializes pending progress and rejects stale writers', async () => {
  const db = new Repository(),
    second = new Repository()
  await db.open('test')
  const data = example()
  await db.save(data, 'full')
  const a = db.save(data)
  answer(data.sessions[0], 'apple', 'x', 'backspace')
  const b = db.save(data)
  await Promise.all([a, b])
  const read = await second.open('test')
  expect(read).toEqual(data)
  await db.save(data)
  await expect(second.save(data, 'full')).rejects.toThrow('标签页')
  db.close()
  second.close()
})
it('validates backup references and cursor boundaries', () => {
  const p = example()
  expect(validateBackup(backup(p), [])).toEqual(p)
  expect(() => validateBackup('bad', [])).toThrow()
  p.sessions[0].attempts[0].cursor = 2
  expect(() => validateBackup(backup(p), [])).toThrow()
  p.sessions[0].attempts[0].cursor = 0
  p.sessions[0].order[0] = 'unknown'
  expect(() => validateBackup(backup(p), [])).toThrow()
})
