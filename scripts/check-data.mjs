import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = (name) => JSON.parse(readFileSync('public/data/' + name + '.json', 'utf8'))
const all = new Map()
const catalog = read('catalog')
assert.equal(catalog.length, 7)
for (const deck of catalog) {
  const { entries, ...header } = read(deck.id)
  assert.deepEqual(header, deck)
  assert.ok(deck.license && deck.sources === 'SOURCES.md')
  assert.ok(
    deck.source &&
      deck.version &&
      deck.count >= (deck.kind === 'sentence' ? 40 : ['tech', 'daily'].includes(deck.id) ? 500 : 2000),
  )
  assert.equal(entries.length, deck.count)
  assert.equal(new Set(entries.map((e) => e.text)).size, deck.count)
  for (const e of entries) {
    assert.ok(
      e.id && /^[ -~]+$/.test(e.text) && e.meaning && (deck.kind === 'sentence' || (e.pos && e.phonetic)),
      JSON.stringify(e),
    )
    if (all.has(e.id)) assert.deepEqual(e, all.get(e.id))
    all.set(e.id, e)
  }
  console.log(deck.name, entries.length, deck.source)
}
assert.match(readFileSync('public/data/ECDICT-LICENSE.txt', 'utf8'), /2025 Linwei/)
console.log('Unique spellings:', new Set([...all.values()].filter((e) => e.pos).map((e) => e.text)).size)
