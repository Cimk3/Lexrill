import { openDB, type IDBPDatabase, type DBSchema } from 'idb'
import { backup, type Profile } from '../core/profile'
import { cryptoId } from '../core/training'

type Meta = Pick<Profile, 'prefs' | 'current' | 'versions'> & { revision: number; writer: string }
interface Tables extends DBSchema {
  meta: { key: string; value: Meta }
  sessions: { key: number; value: Profile['sessions'][number] }
  custom: { key: string; value: Profile['custom'] }
  reviews: { key: string; value: Profile['reviews'] }
}
export function snapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value))
}
const stores = ['meta', 'sessions', 'custom', 'reviews'] as const
export class Repository {
  private db?: IDBPDatabase<Tables>
  private revision = 0
  private writer = cryptoId()
  private previousWriter = ''
  private queued = 0
  private journalKey = 'lexrill:pending'
  private pending = Promise.resolve()
  async open(name = 'lexrill') {
    const db = await openDB<Tables>(name, 1, {
      upgrade(database) {
        for (const key of stores) database.createObjectStore(key)
      },
    })
    this.db = db
    const tx = db.transaction(stores, 'readonly')
    const [meta, sessions, custom, reviews] = await Promise.all([
      tx.objectStore('meta').get('profile'),
      tx.objectStore('sessions').getAll(),
      tx.objectStore('custom').get('decks'),
      tx.objectStore('reviews').get('words'),
    ])
    if (!meta) return
    this.revision = meta.revision
    this.previousWriter = meta.writer
    return {
      sessions,
      custom: custom ?? [],
      reviews: reviews ?? {},
      current: meta.current,
      prefs: meta.prefs,
      versions: meta.versions,
    }
  }
  close() {
    this.db?.close()
  }
  // The browser may abort asynchronous writes during navigation. Keep a tab-local
  // checkpoint only while a write is pending. Never overwrite a newer writer.
  checkpoint(data: Profile) {
    if (!this.db || !this.queued) return
    try {
      sessionStorage.setItem(
        this.journalKey,
        JSON.stringify({
          from: this.revision,
          to: this.revision + this.queued,
          writer: this.writer,
          payload: backup(data),
        }),
      )
    } catch {
      /* Retain the last successful IndexedDB transaction if storage is full. */
    }
  }
  recovery(): string | undefined {
    try {
      const raw = sessionStorage.getItem(this.journalKey)
      if (!raw) return
      sessionStorage.removeItem(this.journalKey)
      const { writer, from, to, payload } = JSON.parse(raw)
      if (
        from === this.revision ||
        (this.previousWriter === writer && from < this.revision && this.revision < to)
      )
        return payload
    } catch {
      /* Use the durable state. */
    }
  }
  save(data: Profile, kind: 'practice' | 'reviews' | 'full' = 'practice') {
    // Capture before entering the queue. A subsequent key or deck switch may change the live objects.
    const { prefs, current, versions } = data
    const payload = snapshot({
      prefs,
      current,
      versions,
      records: kind === 'full' ? data.sessions : [data.sessions[current]],
      custom: kind === 'full' ? data.custom : undefined,
      reviews: kind === 'practice' ? undefined : data.reviews,
    })
    this.queued++
    const write = this.pending
      .then(async () => {
        if (!this.db) throw Error('无法访问本地数据库')
        const tx = this.db.transaction(stores, 'readwrite')
        const meta = tx.objectStore('meta')
        const previous = await meta.get('profile')
        if ((previous?.revision ?? 0) !== this.revision) {
          await tx.done
          throw Error('其他标签页已保存新进度，请先备份当前练习再刷新')
        }
        const revision = this.revision + 1
        const sessions = tx.objectStore('sessions')
        const ops: Promise<unknown>[] = []
        if (payload.custom) {
          ops.push(sessions.clear(), tx.objectStore('custom').put(payload.custom, 'decks'))
        }
        payload.records.forEach((s, i) => ops.push(sessions.put(s, kind === 'full' ? i : current)))
        if (payload.reviews) ops.push(tx.objectStore('reviews').put(payload.reviews, 'words'))
        ops.push(
          meta.put(
            { prefs: payload.prefs, current, versions: payload.versions, revision, writer: this.writer },
            'profile',
          ),
        )
        await Promise.all([...ops, tx.done])
        this.revision = revision
      })
      .finally(() => this.queued--)
    this.pending = write.catch(() => {})
    return write
  }
}
