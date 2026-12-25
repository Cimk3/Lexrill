import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { catalog, load } from '../adapters/catalog'
import { Repository } from '../adapters/database'
import { splitChapter, type Deck, type Header } from '../core/library'
import { sounds } from '../adapters/sound'
import { soundDefaults, emptyProfile, validateBackup, backup, type Profile } from '../core/profile'
import { start, finished, answer, ActiveClock, type Mode, type Session } from '../core/training'
import { review } from '../core/review'
import { stats } from '../core/statistics'

export type Panel =
  | 'books'
  | 'chapters'
  | 'settings'
  | 'import'
  | 'backup'
  | 'history'
  | 'list'
  | 'mistakes'
  | 'empty'
  | 'sources'
  | 'keys'
  | 'rules'
export const useStudy = defineStore('study', () => {
  const repo = new Repository()
  const bank = shallowRef<Header[]>([])
  const data = ref<Profile>(emptyProfile([]))
  const deck = shallowRef<Deck>()
  const panel = ref<Panel>()
  const loading = ref(true),
    failure = ref(''),
    notice = ref(''),
    saveError = ref('')
  const paused = ref(false),
    active = ref(false),
    pending = ref(0)
  const clock = new ActiveClock()
  let noticeTimer: number, heartbeat: number
  const errorKey = ref<{ pos: number; key: string }>()
  let flash: number
  const headers = computed<Header[]>(() => [...bank.value, ...data.value.custom])
  const prefs = computed(() => data.value.prefs)
  const session = computed(() => data.value.sessions[data.value.current])
  const lookup = computed(() => new Map(deck.value?.entries.map((e) => [e.id, e])))
  const done = computed(() => !session.value || finished(session.value))
  const item = computed(() => lookup.value.get(session.value?.order[session.value.index]))
  const attempt = computed(() => session.value?.attempts[session.value.index])
  const score = computed(() => stats(session.value, pending.value))
  const previousTime = computed(() =>
    data.value.sessions.reduce(
      (n, s, i) => (i === data.value.current ? n : n + s.attempts.reduce((v, a) => v + a.ms, 0)),
      0,
    ),
  )
  const queued = computed(() => Object.entries(data.value.reviews).filter(([, r]) => r.active))
  const count = computed(() => Math.ceil((deck.value?.count ?? 0) / prefs.value.size))
  function toast(msg: string) {
    window.clearTimeout(noticeTimer)
    notice.value = msg
    noticeTimer = window.setTimeout(() => (notice.value = ''), 3000)
  }
  function persist(kind: 'practice' | 'reviews' | 'full' = 'practice') {
    if (!session.value || saveError.value) return
    session.value.updated = Date.now()
    repo.save(data.value, kind).catch((err) => {
      saveError.value = String(err.message).includes('标签页') ? err.message : '本地保存失败，请先导出备份'
    })
  }
  function tick(stop = false) {
    if (!clock.running) return
    const elapsed = clock.flush(stop)
    if (attempt.value) attempt.value.ms += elapsed
    pending.value = 0
    active.value = clock.running
  }
  function pause() {
    // Finishing removes the field and triggers blur. Keep the final stroke and bell.
    if (done.value) return
    sounds.stop()
    paused.value = true
    if (clock.running) {
      tick(true)
      persist()
    }
  }
  function open(next?: Panel) {
    if (next) {
      pause()
      errorKey.value = undefined
    }
    panel.value = next
  }
  async function getDeck(id: string) {
    const custom = data.value.custom.find((d) => d.id === id)
    if (custom) return custom
    const info = bank.value.find((h) => h.id === id)
    if (!info) throw Error('找不到词库')
    return load(info)
  }
  function changeSession(next: Session, d: Deck) {
    const profile = data.value
    let i = profile.sessions.findIndex((s) => s.id === next.id)
    if (i < 0) i = profile.sessions.push(next) - 1
    profile.current = i
    deck.value = d
    errorKey.value = undefined
    pending.value = 0
    paused.value = false
    panel.value = undefined
    persist()
  }
  function recent(predicate: (s: Session) => boolean) {
    return data.value.sessions.filter(predicate).sort((a, b) => b.updated - a.updated)[0]
  }
  async function select(id: string, mode?: Mode, chapter?: number, fresh = false, subset?: string[]) {
    if (loading.value) return
    pause()
    loading.value = true
    try {
      const d = await getDeck(id)
      const m =
        mode ?? (d.kind === 'sentence' ? 'sentence' : session.value?.mode === 'recall' ? 'recall' : 'copy')
      const { size, random } = prefs.value
      const matches = (s: Session) =>
        s.deck === d.id && s.size === size && s.random === random && s.mode === m
      const previous = recent((s) => matches(s) && (chapter == null || s.chapter === chapter))
      if (!fresh && previous && !subset && m !== 'retry' && (m !== 'review' || !finished(previous))) {
        changeSession(previous, d)
        return
      }
      const page = chapter ?? 0
      let order = subset ?? splitChapter(d, page, size, random)
      if (m === 'review') {
        const ids = new Set(d.entries.map((e) => e.id))
        order = queued.value
          .filter(([key]) => ids.has(key))
          .map(([key]) => key)
          .slice(0, size)
        if (!order.length) {
          open('empty')
          return
        }
      }
      changeSession(start({ deck: id, size, random, mode: m, chapter: page }, order), d)
    } catch (e) {
      if (!deck.value) failure.value = (e as Error).message
      else toast((e as Error).message)
    } finally {
      loading.value = false
    }
  }
  async function boot() {
    loading.value = true
    failure.value = ''
    try {
      bank.value = await catalog()
      data.value = emptyProfile(bank.value)
      let existing: Profile | undefined
      try {
        existing = await repo.open()
      } catch {
        saveError.value = '浏览器存储不可用，练习仅临时保存，请及时备份'
      }
      const pendingBackup = repo.recovery()
      if (pendingBackup) {
        try {
          const latest = await inspect(pendingBackup)
          await repo.save(latest, 'full')
          existing = latest
        } catch {
          toast('未能恢复最后几次输入，已保留上次保存记录')
        }
      }
      if (existing) {
        existing.prefs.serif ??= false
        existing.prefs.sounds ??= soundDefaults()
        if (bank.value.some((h) => existing!.versions[h.id] !== h.version)) {
          data.value = existing
          throw Error('本地记录与内置词库版本不同，请导出备份后使用原版本')
        }
        data.value = existing
        deck.value = await getDeck(session.value.deck)
        paused.value = !!attempt.value && (attempt.value.ms > 0 || attempt.value.first.length > 0)
      } else {
        loading.value = false
        await select('cet4', 'copy', 0)
      }
    } catch (e) {
      failure.value = (e as Error).message || '无法载入数据'
    } finally {
      loading.value = false
    }
  }
  function run() {
    if (done.value || panel.value || loading.value) return
    paused.value = false
    active.value = true
    clock.start()
  }
  function input(key: string) {
    if (document.hidden || !item.value || !attempt.value || loading.value || panel.value) return
    if (key === 'Backspace' && !attempt.value.blocked && !attempt.value.cursor) return
    if (attempt.value.blocked && key !== 'Backspace') return
    const s = session.value,
      index = s.index,
      current = item.value,
      pos = attempt.value.cursor
    run()
    tick()
    errorKey.value = undefined
    const event = answer(s, current.text, key, prefs.value.strategy)
    if (!event) return
    // A blocked correction clears the fault without deleting a character.
    if (key !== 'Backspace') {
      void sounds.play(event.mistake ? 'miss' : 'key', prefs.value.sounds)
      if (event.complete) void sounds.play('bell', prefs.value.sounds)
    } else if (event.attempt.cursor < pos) {
      void sounds.play('return', prefs.value.sounds)
    }
    if (event.mistake) {
      errorKey.value = { pos, key }
      window.clearTimeout(flash)
      flash = window.setTimeout(() => (errorKey.value = undefined), 470)
    }
    if (event.mistake || event.complete) {
      const next = review(data.value.reviews[current.id], s, index, event.mistake)
      if (next) data.value.reviews[current.id] = next
    }
    if (finished(s)) {
      clock.flush(true)
      active.value = false
    }
    persist(event.mistake || event.complete ? 'reviews' : 'practice')
  }
  function changeMode(m: Mode) {
    const s = session.value
    if (m === 'review') {
      if (!queued.value.length) {
        open('empty')
        return
      }
      const here = queued.value.some(([id]) => lookup.value.has(id))
      return select(here ? s.deck : queued.value[0][1].deck, 'review', 0)
    }
    const sentence = m === 'sentence'
    const inDeck = deck.value?.kind === (sentence ? 'sentence' : 'word')
    const last = recent(
      (r) =>
        headers.value.find((h) => h.id === r.deck)?.kind === (sentence ? 'sentence' : 'word') &&
        r.mode !== 'review' &&
        r.mode !== 'retry',
    )
    const id = inDeck ? s.deck : (last?.deck ?? (sentence ? 'life' : 'cet4'))
    return select(id, m, inDeck && s.mode !== 'review' ? s.chapter : undefined)
  }
  function restart() {
    const s = session.value
    return select(s.deck, s.mode, s.chapter, true, s.mode === 'retry' ? [...s.order] : undefined)
  }
  function retryErrors() {
    const s = session.value
    return select(s.deck, 'retry', s.chapter, true, score.value.wrong)
  }
  function reconfigure(size: number, random: boolean) {
    const s = session.value
    pause()
    prefs.value.size = size
    prefs.value.random = random
    const mode = s.mode === 'retry' || s.mode === 'review' ? undefined : s.mode
    return select(s.deck, mode, size === s.size ? s.chapter : 0)
  }
  async function add(d: Deck) {
    data.value.custom.push(d)
    persist('full')
    await select(d.id, d.kind === 'sentence' ? 'sentence' : 'copy', 0)
  }
  function download() {
    pause()
    const url = URL.createObjectURL(new Blob([backup(data.value)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'Lexrill-' + new Date().toISOString().slice(0, 10) + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  async function inspect(text: string) {
    return validateBackup(text, await Promise.all(bank.value.map(load)))
  }
  async function restore(value: Profile) {
    const id = value.sessions[value.current].deck
    const d = value.custom.find((book) => book.id === id) ?? (await getDeck(id))
    await repo.save(value, 'full')
    data.value = value
    deck.value = d
    errorKey.value = undefined
    paused.value = !done.value
    panel.value = undefined
    saveError.value = ''
    toast('备份已恢复')
  }
  function startHeartbeat() {
    heartbeat = window.setInterval(() => {
      if (!clock.running) return
      pending.value = clock.elapsed()
      if (pending.value >= 1000) {
        tick()
        persist()
      }
    }, 120)
  }
  function stop() {
    pause()
    clearInterval(heartbeat)
    clearTimeout(flash)
    clearTimeout(noticeTimer)
    repo.close()
  }
  function checkpoint() {
    if (!saveError.value && session.value) repo.checkpoint(data.value)
  }
  return {
    boot,
    deck,
    data,
    headers,
    session,
    lookup,
    item,
    attempt,
    prefs,
    done,
    score,
    previousTime,
    queued,
    count,
    loading,
    failure,
    saveError,
    errorKey,
    pending,
    notice,
    toast,
    paused,
    active,
    panel,
    pause,
    run,
    open,
    persist,
    select,
    changeMode,
    input,
    reconfigure,
    restart,
    retryErrors,
    startHeartbeat,
    stop,
    add,
    inspect,
    download,
    restore,
    checkpoint,
  }
})
