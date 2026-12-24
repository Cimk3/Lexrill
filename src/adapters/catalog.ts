import { z } from 'zod'
import { deckSchema, headerSchema, type Deck, type Header } from '../core/library'
async function data(name: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'data/' + name + '.json')
  if (!response.ok) throw Error('词库暂时无法读取')
  return response.json()
}
export async function catalog() {
  return z
    .array(headerSchema)
    .min(1)
    .parse(await data('catalog'))
}
const cache = new Map<string, Deck>()
export async function load(h: Header): Promise<Deck> {
  if (cache.has(h.id)) return cache.get(h.id)!
  const deck = deckSchema.parse(await data(h.id))
  if (deck.id !== h.id || deck.version !== h.version || deck.entries.length !== h.count)
    throw Error('词库版本不一致，请刷新页面')
  cache.set(h.id, deck)
  return deck
}
