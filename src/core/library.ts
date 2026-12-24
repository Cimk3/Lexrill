import Papa from 'papaparse'
import { z } from 'zod'
import { cryptoId } from './training'
export const entrySchema = z.object({
  id: z.string().min(1),
  text: z
    .string()
    .min(1)
    .max(300)
    .regex(/^[ -~]+$/)
    .refine((v) => v.trim().length > 0),
  phonetic: z.string().max(160),
  pos: z.string().max(48),
  meaning: z.string().trim().min(1).max(500),
})
export const headerSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(60),
  kind: z.enum(['word', 'sentence']),
  source: z.string(),
  version: z.string(),
  count: z.int().positive(),
})
export const deckSchema = headerSchema.extend({ entries: z.array(entrySchema).min(1) })
export type Entry = z.infer<typeof entrySchema>
export type Header = z.infer<typeof headerSchema>
export type Deck = z.infer<typeof deckSchema>
export function splitChapter(deck: Deck, chapter: number, size: number, random = false, rng = Math.random) {
  const ids = deck.entries.slice(chapter * size, (chapter + 1) * size).map((e) => e.id)
  if (random)
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
    }
  return ids
}

type Row = Record<string, unknown>
export function previewImport(input: string, format: 'csv' | 'json') {
  const raw = input.replace(/^\uFEFF/, '')
  let rows: unknown[]
  if (format === 'csv') {
    const parsed = Papa.parse<Row>(raw, {
      header: true,
      delimiter: ',',
      skipEmptyLines: 'greedy',
      transformHeader: (v) => v.trim().toLowerCase(),
    })
    if (parsed.errors.length) {
      const err = parsed.errors[0]
      throw Error('CSV 第 ' + ((err.row ?? 0) + 2) + ' 行的引号或列数有误')
    }
    if (Object.keys(parsed.meta.renamedHeaders ?? {}).length) throw Error('CSV 表头有重复列')
    rows = parsed.data
  } else {
    let result
    try {
      result = JSON.parse(raw)
    } catch {
      throw Error('JSON 语法错误，请检查引号和逗号')
    }
    if (!Array.isArray(result)) throw Error('JSON 顶层应为词条数组')
    rows = result
  }
  if (!rows.length || rows.length > 20000) throw Error('每次可导入 1 至 20000 条内容')
  const entries: Entry[] = [],
    errors: string[] = []
  const seen = new Set<string>()
  let duplicates = 0,
    missing = 0,
    kind: Header['kind'] | undefined
  rows.forEach((row, i) => {
    const line = '第 ' + (i + (format === 'csv' ? 2 : 1)) + ' 行'
    if (!row || typeof row !== 'object') {
      errors.push(line + ' 需要词条对象')
      return
    }
    const r = row as Row
    if ((r.sentence != null) === (r.word != null)) {
      errors.push(line + ' 请选择 word 或 sentence 其中一列')
      return
    }
    const type = r.sentence != null ? 'sentence' : 'word'
    kind ??= type
    if (type !== kind) {
      errors.push(line + ' 请将单词与短句分开导入')
      return
    }
    const text = type === 'sentence' ? r.sentence : typeof r.word === 'string' ? r.word.trim() : r.word
    const result = entrySchema.safeParse({
      id: 'item-' + i,
      text,
      meaning: r.meaning,
      phonetic: r.phonetic ?? '',
      pos: r.pos ?? '',
    })
    if (!result.success) {
      const key = result.error.issues[0].path[0]
      errors.push(
        line +
          ' ' +
          (key === 'text'
            ? '拼写应为 1 至 300 个可键入的英文字符、空格或半角标点'
            : String(key) + ' 缺失或格式有误'),
      )
      return
    }
    const entry = result.data
    if (seen.has(entry.text)) {
      duplicates++
      return
    }
    seen.add(entry.text)
    if (type === 'word' && (!entry.phonetic || !entry.pos)) missing++
    entries.push(entry)
  })
  return { kind: kind ?? 'word', entries, errors, duplicates, missing }
}
export function customDeck(name: string, data: ReturnType<typeof previewImport>): Deck {
  if (data.errors.length || !data.entries.length) throw Error('请先修正导入错误')
  const id = 'custom-' + cryptoId()
  return deckSchema.parse({
    id,
    name,
    kind: data.kind,
    version: '1',
    source: '用户导入',
    count: data.entries.length,
    entries: data.entries.map((entry, i) => ({ ...entry, id: id + ':' + i })),
  })
}
