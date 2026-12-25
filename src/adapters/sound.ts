import type { SoundPrefs } from '../core/profile'

const clips = ['key1', 'key2', 'key3', 'miss', 'bell', 'return'] as const
type Clip = (typeof clips)[number]
export type Cue = 'key' | 'miss' | 'bell' | 'return'
const levels = { key: 0.26, miss: 0.27, bell: 0.125, return: 0.17 }

export class SoundManager {
  private ctx?: AudioContext
  private master?: GainNode
  private files = new Map<Clip, Promise<ArrayBuffer | undefined>>()
  private buffers = new Map<Clip, Promise<AudioBuffer | undefined>>()
  private playing = new Set<AudioBufferSourceNode>()
  private generation = 0
  private lastKey = -1
  private volume = 0
  private speaking = false

  preload() {
    for (const name of clips) {
      if (!this.files.has(name))
        this.files.set(
          name,
          fetch('./sounds/' + name + '.wav')
            .then((r) => (r.ok ? r.arrayBuffer() : undefined))
            .catch(() => undefined),
        )
    }
  }

  // Called only from a gesture or a validated input, never during boot.
  unlock() {
    if (!this.volume) return
    try {
      if (!this.ctx) {
        const ctx = new AudioContext({ latencyHint: 'interactive' })
        this.master = ctx.createGain()
        this.master.gain.value = this.volume
        this.master.connect(ctx.destination)
        this.ctx = ctx
        this.preload()
        for (const [name, file] of this.files) {
          this.buffers.set(
            name,
            file.then((bytes) => bytes && ctx.decodeAudioData(bytes)).catch(() => undefined),
          )
        }
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* Silent fallback on unsupported devices. */
    }
  }

  mix(prefs: SoundPrefs, speaking: boolean) {
    this.speaking = speaking
    this.volume = prefs.enabled ? (prefs.volume / 100) * (this.speaking ? 0.28 : 1) : 0
    if (!this.volume) this.stop()
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.008)
  }

  stop() {
    this.generation++
    for (const node of this.playing) node.stop()
    this.playing.clear()
  }

  async play(cue: Cue, prefs: SoundPrefs, preview = false) {
    if (!this.volume || !prefs.enabled || !prefs[cue === 'return' ? 'key' : cue]) return false
    const generation = this.generation
    const time = performance.now()
    try {
      this.unlock()
      const ctx = this.ctx
      if (!ctx || !this.master) return false
      let name: Clip
      if (cue === 'key') {
        this.lastKey =
          this.lastKey < 0
            ? Math.floor(Math.random() * 3)
            : (this.lastKey + 1 + Math.floor(Math.random() * 2)) % 3
        name = clips[this.lastKey]
      } else name = cue
      const buffer = await this.buffers.get(name)
      if (!buffer || generation !== this.generation || !this.volume || document.hidden) return false
      if (ctx.state !== 'running' || (!preview && performance.now() - time > 100)) return false
      // Five voices at most. Evict the oldest to keep the newest stroke responsive.
      if (this.playing.size >= 5) {
        const oldest = this.playing.values().next().value!
        oldest.stop()
        this.playing.delete(oldest)
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const gain = ctx.createGain()
      gain.gain.value = levels[cue]
      source.connect(gain).connect(this.master)
      source.onended = () => {
        this.playing.delete(source)
        source.disconnect()
        gain.disconnect()
      }
      source.start(ctx.currentTime + (cue === 'bell' ? 0.045 : 0))
      this.playing.add(source)
      return true
    } catch {
      return false
    }
  }
}
export const sounds = new SoundManager()
