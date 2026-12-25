<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import {
  PhSpeakerHigh,
  PhSpeakerSlash,
  PhPlay,
  PhArrowsClockwise,
  PhArrowRight,
  PhEye,
  PhKeyboard,
  PhCheck,
} from '@phosphor-icons/vue'
import { touchKeyboard } from '../adapters/touchKeyboard'
import { useStudy } from '../stores/study'
const s = useStudy()
const props = defineProps<{ ready: boolean; talking: boolean }>()
const emit = defineEmits<{ read: []; context: [x: number, y: number] }>()
const field = ref<HTMLInputElement>()
const composing = ref(false)
const state = computed(() => s.item && s.attempt)
const recall = computed(() => s.session.mode === 'recall')
const fault = computed(() =>
  s.attempt?.blocked ? { pos: s.attempt.cursor, key: s.attempt.blocked } : s.errorKey,
)
const showHint = computed(() => s.prefs.showMeaning || (recall.value && !props.ready))
const wordSize = computed(() => ({
  '--letters': Math.max(1, s.item?.text.length ?? 0),
  '--longest': Math.max(1, ...(s.item?.text.split(' ').map((w) => w.length) ?? [])),
}))
function focus() {
  field.value?.focus({ preventScroll: true })
}
function showMeaning() {
  s.prefs.showMeaning = true
  s.persist()
}
function keydown(e: KeyboardEvent) {
  if (e.metaKey || e.altKey || e.isComposing || composing.value || e.keyCode === 229) return
  if (e.ctrlKey) {
    if (!e.shiftKey || !['KeyY','KeyX'].includes(e.code)) return
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyX') emit('context', window.innerWidth / 2, window.innerHeight / 2)
    else {
      s.prefs.showMeaning = !s.prefs.showMeaning
      s.persist()
    }
    return
  }
  if (touchKeyboard.value && /^[ -~]$/.test(e.key)) {
    e.preventDefault()
    s.input(e.key)
  } else if (e.key === 'Backspace') {
    e.preventDefault()
    s.input(e.key)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    if (s.paused) s.run()
    else s.pause()
  } else if (e.key === 'Enter') {
    e.preventDefault()
    if (!e.repeat) emit('read')
  } else if (e.key === 'ContextMenu') {
    e.preventDefault()
    emit('context', window.innerWidth / 2, window.innerHeight / 2)
  }
}
function commit(chars: string) {
  if (!/^[ -~]+$/.test(chars)) {
    if (chars) s.toast('请切换至英文输入法')
    return
  }
  const index = s.session.index
  for (const key of chars) {
    s.input(key)
    if (index !== s.session.index) break
  }
}
let justComposed = ''
function ended(e: CompositionEvent) {
  if (touchKeyboard.value || !composing.value || document.activeElement !== field.value) return
  composing.value = false
  if (field.value) field.value.value = ''
  justComposed = e.data
  if (e.data) commit(e.data)
  setTimeout(() => {
    justComposed = ''
  }, 0)
}
function typed(e: Event) {
  const ev = e as InputEvent
  if (touchKeyboard.value || ev.isComposing || composing.value) return
  const el = e.target as HTMLInputElement
  const chars = ev.data ?? el.value
  el.value = ''
  if (ev.inputType === 'deleteContentBackward') s.input('Backspace')
  else if (ev.inputType === 'insertText' && chars && chars !== justComposed) commit(chars)
}
function resetIme() {
  composing.value = false
  if (field.value) field.value.value = ''
  s.pause()
}
function refocus() {
  if (
    !s.panel &&
    !s.done &&
    !s.loading &&
    (document.activeElement === document.body || document.activeElement === field.value)
  )
    focus()
}
function resume() {
  s.run()
  focus()
}
const continueButton = ref<HTMLButtonElement>()
function returnFocus() {
  if (s.done) continueButton.value?.focus({ preventScroll: true })
  else focus()
}
watch(
  () => [s.done, s.panel, s.session.id, s.loading],
  () => {
    if (!s.panel && !s.loading) nextTick(returnFocus)
  },
)
onMounted(() => {
  window.addEventListener('focus', refocus)
  returnFocus()
})
onBeforeUnmount(() => window.removeEventListener('focus', refocus))
defineExpose({ focus: returnFocus })
</script>
<template>
  <main class="stage" @click.self="focus">
    <section v-if="s.done" class="result">
      <div class="result-icon"><PhCheck weight="bold" /></div>
      <h1>{{ s.session.mode === 'review' || s.session.mode === 'retry' ? '复习完成' : '本章完成' }}</h1>
      <p>
        完成 {{ s.session.index }} {{ s.deck?.kind === 'sentence' ? '句' : '词' }} · 错误
        {{ s.score.errors }} 次 · 首次正确率 {{ s.score.accuracy }}%
      </p>
      <div class="actions">
        <button class="soft" @click="s.restart"><PhArrowsClockwise />再练一次</button>
        <button v-if="s.session.mode === 'copy'" class="soft" @click="s.changeMode('recall')">
          本章默写
        </button>
        <button v-if="s.score.wrong.length" class="soft" @click="s.retryErrors()">
          重练错词 ({{ s.score.wrong.length }})
        </button>
        <button
          ref="continueButton"
          class="primary"
          v-if="s.session.mode === 'review' || s.session.mode === 'retry'"
          @click="s.changeMode(s.deck?.kind === 'sentence' ? 'sentence' : 'copy')"
        >
          返回练习<PhArrowRight />
        </button>
        <button
          ref="continueButton"
          class="primary"
          v-else-if="s.session.chapter + 1 < s.count"
          @click="s.select(s.session.deck, s.session.mode, s.session.chapter + 1)"
        >
          下一章<PhArrowRight />
        </button>
        <button ref="continueButton" v-else class="primary" @click="s.open('books')">
          选择词库<PhArrowRight />
        </button>
      </div>
    </section>
    <section
      v-else-if="s.item && state"
      class="question"
      :class="{ sentence: s.deck?.kind === 'sentence' }"
      @click="focus"
      @contextmenu.prevent="emit('context', $event.clientX, $event.clientY)"
    >
      <input
        class="typing-input"
        aria-label="练习输入"
        ref="field"
        :inputmode="touchKeyboard ? 'none' : 'text'"
        :readonly="touchKeyboard"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        @keydown="keydown"
        @blur="resetIme"
        @input="typed"
        @compositionstart="composing = !touchKeyboard"
        @compositionend="ended"
      />
      <div
        class="progress"
        :aria-label="'已完成 ' + s.session.index + ' / ' + s.session.order.length"
        role="progressbar"
        :aria-valuenow="s.session.index"
        :aria-valuemax="s.session.order.length"
      >
        <div class="segments" :class="{ dense: s.session.order.length > 32 }">
          <i
            v-for="n in Math.min(50, s.session.order.length)"
            :key="n"
            :class="{
              filled: n <= s.session.index * Math.min(1, 50 / s.session.order.length),
              now: n === Math.floor(s.session.index * Math.min(1, 50 / s.session.order.length)) + 1,
            }"
          ></i>
        </div>
        <span
          ><b>{{ String(s.session.index + 1).padStart(2, '0') }}</b> /
          {{ String(s.session.order.length).padStart(2, '0') }}</span
        >
      </div>
      <div class="word-area" :style="wordSize">
        <h1 class="word" lang="en" :class="{ shaking: !!s.errorKey, recall }" data-testid="word">
          <span
            v-for="(ch, i) in s.item.text.split('')"
            :key="i"
            class="letter"
            :class="{
              hit: i < state.cursor,
              caret: i === state.cursor,
              miss: fault?.pos === i,
              blank: recall && i >= state.cursor,
            }"
            >{{ recall && i >= state.cursor ? '_' : ch }}</span
          >
        </h1>
        <span v-if="fault" class="error-message" role="status"
          >误按 {{ fault.key === ' ' ? '空格' : fault.key }} ·
          {{ state.blocked ? '请按退格键纠正' : '请重新输入' }}</span
        >
      </div>
      <div class="pronunciation">
        <span v-if="s.item.phonetic">/{{ s.item.phonetic.replace(/^\/|\/$/g, '') }}/</span>
        <button
          class="audio"
          aria-label="重听发音"
          :class="{ speaking: talking }"
          @mousedown.prevent
          @click="emit('read')"
        >
          <PhSpeakerHigh v-if="ready" weight="fill" /><PhSpeakerSlash v-else />
        </button>
      </div>
      <div class="definition" v-if="showHint">
        <span class="part" v-if="s.item.pos">{{ s.item.pos }}</span>
        <span>{{ s.item.meaning }}</span>
      </div>
      <button
        class="show-meaning"
        v-else
        @mousedown.prevent
        @click="showMeaning"
      >
        <PhEye />显示释义
      </button>
      <div class="prompt">
        <button v-if="s.paused" class="resume" @click="resume">
          <PhPlay weight="fill" />已暂停，继续输入或点击恢复
        </button>
        <span v-else-if="composing">请切换至英文输入法</span>
        <span v-else-if="!s.active && !state.first.length"
          ><PhKeyboard />{{ recall ? '根据提示默写单词' : '直接键入即可开始' }}</span
        >
        <small v-if="!ready"
          >英语语音不可用{{ recall && !s.prefs.showMeaning ? '，已显示释义' : '' }}</small
        >
      </div>
    </section>
  </main>
</template>
