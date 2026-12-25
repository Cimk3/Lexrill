<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  PhBookOpen,
  PhCaretDown,
  PhKeyboard,
  PhPencilSimpleLine,
  PhNotebook,
  PhQuotes,
  PhGearSix,
  PhChartBar,
  PhSun,
  PhMoon,
  PhSpeedometer,
  PhTimer,
  PhTarget,
  PhWarningCircle,
  PhArrowCounterClockwise,
  PhSpeakerHigh,
  PhEye,
  PhArrowsOutSimple,
  PhArrowsInSimple,
  PhListNumbers,
} from '@phosphor-icons/vue'
import { useStudy } from './stores/study'
import { duration } from './core/statistics'
import { sounds } from './adapters/sound'
import { useSpeech } from './adapters/speech'
import TouchKeyboard from './components/TouchKeyboard.vue'
import { touchKeyboard } from './adapters/touchKeyboard'
import Typing from './components/Typing.vue'
import Dock from './components/Dock.vue'
import Panels from './components/Panels.vue'
import Waves from './components/Waves.vue'
import './style.css'

const s = useStudy()
const practice = ref<InstanceType<typeof Typing>>()
const focus = () => nextTick(() => practice.value?.focus())
const { play, cancel, ready, talking } = useSpeech(s.toast)
watch(() => [s.prefs.sounds, talking.value] as const, ([prefs, speaking]) => {
  sounds.mix(prefs, speaking)
}, {deep:true, immediate:true, flush:'sync'})
watch(() => s.prefs.serif, (enabled) => {
  document.documentElement.classList.toggle('serif', enabled)
}, { immediate: true })
function read() {
  if (s.item) play(s.item.text, s.prefs.accent)
}
const options = [
  ['copy', '跟打', PhKeyboard],
  ['recall', '默写', PhPencilSimpleLine],
  ['review', '错词', PhNotebook],
  ['sentence', '短句', PhQuotes],
] as const
const selected = computed(() =>
  options.findIndex(([m]) => m === (s.session.mode === 'retry' ? 'review' : s.session.mode)),
)
const context = ref<{ x: number; y: number }>()
const menuEl = ref<HTMLElement>()
const full = ref(false)
function showContext(x: number, y: number) {
  s.pause()
  context.value = {
    x: Math.max(8, Math.min(innerWidth - 200, x)),
    y: Math.max(8, Math.min(innerHeight - 175, y)),
  }
  nextTick(() => menuEl.value?.querySelector('button')?.focus())
}
function hideContext() {
  context.value = undefined
  focus()
}
function outside(e: Event) {
  if (context.value && !menuEl.value?.contains(e.target as Node)) hideContext()
}
function toggleTheme() {
  s.prefs.theme = s.prefs.theme === 'light' ? 'dark' : 'light'
  s.persist()
  focus()
}
function toggleMeaning() {
  s.prefs.showMeaning = !s.prefs.showMeaning
  s.persist()
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    s.toast('当前浏览器不支持全屏')
  }
  focus()
}
function fullscreenChanged() {
  full.value = !!document.fullscreenElement
}
function pause() {
  s.pause()
  if (s.done) sounds.stop()
  cancel()
}
function leaving() {
  pause()
  s.checkpoint()
}
function visibility() {
  if (document.hidden) pause()
}
function track(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const panel = (e.target as HTMLElement).closest<HTMLElement>('.dock,.topbar')
  if (panel && s.prefs.theme === 'dark') {
    const r = panel.getBoundingClientRect()
    panel.style.setProperty('--px', e.clientX - r.left + 'px')
    panel.style.setProperty('--py', e.clientY - r.top + 'px')
  }
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-magnet]')
  if (b) {
    const rect = b.getBoundingClientRect()
    b.style.setProperty('--x', (e.clientX - rect.x - rect.width / 2) * 0.2 + 'px')
    b.style.setProperty('--y', (e.clientY - rect.y - rect.height / 2) * 0.2 + 'px')
  }
}
function release(e: PointerEvent) {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-magnet]')
  if (b) {
    b.style.removeProperty('--x')
    b.style.removeProperty('--y')
  }
}
watch(
  () => s.prefs.theme,
  (t) => {
    document.documentElement.dataset.theme = t
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', t === 'dark' ? '#19181e' : '#fffafb')
  },
  { immediate: true },
)
watch(
  () => [s.session?.id, s.session?.index, s.paused, s.panel, s.prefs.speak, s.prefs.accent, s.loading],
  () => {
    cancel()
    if (s.item && !s.loading && !s.paused && !s.panel && s.prefs.speak) read()
  },
)
watch(
  () => s.panel,
  (p) => {
    if (!p) focus()
  },
)
onMounted(() => {
  void s.boot().then(() => {
    if (s.prefs.sounds.enabled) sounds.preload()
  })
  s.startHeartbeat()
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', leaving)
  document.addEventListener('visibilitychange', visibility)
  document.addEventListener('pointerdown', outside)
  document.addEventListener('fullscreenchange', fullscreenChanged)
})
onBeforeUnmount(() => {
  s.stop()
  window.removeEventListener('blur', pause)
  window.removeEventListener('pagehide', leaving)
  document.removeEventListener('visibilitychange', visibility)
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('fullscreenchange', fullscreenChanged)
})
</script>
<template>
  <Waves />
  <div class="layout" :class="{ 'touch-layout': touchKeyboard && s.session && !s.done }" @pointerdown.capture="sounds.unlock()" @pointermove="track" @pointerout="release" @click.self="focus">
    <section class="fatal" v-if="s.failure">
      <h1>词库未能加载</h1>
      <p>{{ s.failure }}</p>
      <button class="primary" @click="s.boot">重试</button>
      <button v-if="s.session" class="soft" @click="s.download">导出备份</button>
    </section>
    <div v-else-if="!s.session || !s.deck" class="loading" role="status" aria-label="正在准备词库">
      <span /><span /><span /><span />
    </div>
    <template v-else>
      <header class="topbar glass" @mousedown.prevent>
        <div class="left-tools">
          <button class="brand" aria-label="关于 Lexrill 和词库来源" @click="s.open('sources')">
            <img src="/mark.svg" alt="" width="36" height="36" /><strong>Lexrill</strong>
          </button>
          <span class="divider"></span>
          <button class="book" aria-label="选择词库" @click="s.open('books')">
            <PhBookOpen /><span>{{ s.deck?.name }}</span
            ><PhCaretDown />
          </button>
          <button class="chapter" aria-label="选择章节" @click="s.open('chapters')">
            <PhListNumbers class="compact" />第 {{ s.session.chapter + 1 }} 章<PhCaretDown />
          </button>
        </div>
        <nav class="modes" aria-label="训练模式" :style="{ '--mode': selected }">
          <button
            v-for="([mode, label, icon], i) in options"
            :key="mode"
            :aria-pressed="selected === i"
            @click="s.changeMode(mode)"
          >
            <component :is="icon" :weight="selected === i ? 'bold' : 'regular'" />{{ label }}
          </button>
        </nav>
        <div class="right-tools">
          <button data-magnet data-tip="学习记录" aria-label="学习记录" @click="s.open('history')">
            <PhChartBar />
          </button>
          <button
            class="full"
            data-magnet
            :data-tip="full ? '退出全屏' : '全屏'"
            aria-label="切换全屏"
            @click="fullscreen"
          >
            <PhArrowsInSimple v-if="full" /><PhArrowsOutSimple v-else />
          </button>
          <span class="divider"></span>
          <button
            data-magnet
            :data-tip="s.prefs.theme === 'light' ? '深色主题' : '浅色主题'"
            aria-label="切换主题"
            @click="toggleTheme"
          >
            <PhMoon v-if="s.prefs.theme === 'light'" /><PhSun v-else />
          </button>
          <button data-magnet data-tip="设置" aria-label="设置" @click="s.open('settings')">
            <PhGearSix />
          </button>
        </div>
      </header>
      <div class="storage-alert" v-if="s.saveError" role="alert">
        {{ s.saveError }}<button @click="s.download">备份</button>
      </div>
      <Typing ref="practice" :ready="ready" :talking="talking" @read="read" @context="showContext" />
      <footer @click.self="focus">
        <div class="stats" @mousedown.prevent>
          <button aria-label="速度说明" @click="s.open('rules')">
            <span><PhSpeedometer />速度</span
            ><strong data-testid="wpm"
              >{{ s.score.ms < 1000 && !s.done ? '—' : (s.score.wpm ?? '—') }}<small>WPM</small></strong
            >
          </button>
          <button aria-label="首次正确率说明" @click="s.open('rules')">
            <span><PhTarget />首次正确率</span
            ><strong data-testid="accuracy">{{ s.score.accuracy ?? '—' }}<small>%</small></strong>
          </button>
          <button
            aria-label="练习时间与历史记录"
            :data-tip="'累计练习 ' + duration(s.previousTime + s.score.ms)"
            @click="s.open('history')"
          >
            <span><PhTimer />练习时间</span
            ><strong data-testid="duration">{{ duration(s.score.ms) }}</strong>
          </button>
          <button aria-label="本章错词" @click="s.open('mistakes')">
            <span><PhWarningCircle />本章错词</span
            ><strong :class="{ wrong: s.score.wrong.length }">{{ s.score.wrong.length }}</strong>
          </button>
        </div>
        <Dock @focus="focus" />
        <button class="shortcuts" aria-label="查看快捷键" @click="s.open('keys')">
          <span><kbd>Enter</kbd> 重听</span><span><kbd>Ctrl+Shift+Y</kbd> 释义</span
          ><span><kbd>Esc</kbd> {{ s.paused ? '继续' : '暂停' }}</span>
        </button>
        <div class="footer-links">
          <a href="https://cimk3-me.a2034379061.workers.dev/#/" target="_blank" rel="noopener noreferrer">Cimk3 个人官网</a>
          <span aria-hidden="true">·</span>
          <a class="source-link" href="https://github.com/Cimk3/Lexrill/tree/v1.3.1" target="_blank" rel="noopener noreferrer">源码 · GPL-3.0</a>
        </div>
        <TouchKeyboard v-if="touchKeyboard && !s.done" :inert="!!s.panel || !!context || s.loading" @focus="focus" />
      </footer>
      <div
        v-if="context"
        ref="menuEl"
        class="menu"
        :style="{ left: context.x + 'px', top: context.y + 'px' }"
        @keydown.esc="hideContext"
        @click="hideContext"
      >
        <button @click="read"><PhSpeakerHigh />重听发音</button>
        <button
          @click="toggleMeaning"
        >
          <PhEye />{{ s.prefs.showMeaning ? '隐藏' : '显示' }}释义
        </button>
        <button @click="s.open('list')"><PhNotebook />本章词表</button>
        <button @click="s.restart()"><PhArrowCounterClockwise />重新练习</button>
      </div>
      <Panels v-if="s.panel" :key="s.panel" :speech="ready" />
    </template>
    <div v-if="s.notice" role="status" class="toast">{{ s.notice }}</div>
  </div>
</template>
