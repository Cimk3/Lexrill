<script setup lang="ts">
import { ref } from 'vue'
import {
  PhSpeakerHigh,
  PhSpeakerSlash,
  PhEye,
  PhEyeSlash,
  PhPause,
  PhPlay,
  PhListBullets,
  PhDotsThree,
  PhKeyboard,
  PhShuffle,
  PhArrowCounterClockwise,
  PhGearSix,
  PhArrowsClockwise,
} from '@phosphor-icons/vue'
import { useStudy } from '../stores/study'
const s = useStudy()
const emit = defineEmits<{ focus: [] }>()
const expanded = ref(false)
function expand() {
  expanded.value = !expanded.value
  emit('focus')
}
function toggle() {
  if (s.done) s.restart()
  else if (s.paused) {
    s.run()
    emit('focus')
  } else {
    s.pause()
    emit('focus')
  }
}
function move(ev: PointerEvent) {
  if (ev.pointerType !== 'mouse') return
  const root = ev.currentTarget as HTMLElement
  for (const b of root.querySelectorAll('button')) {
    const pos = b.getBoundingClientRect()
    const d = Math.abs(ev.clientX - pos.left - pos.width / 2)
    b.style.setProperty('--zoom', String(Math.max(0, 1 - d / 92) ** 2))
  }
}
function reset(ev: PointerEvent) {
  for (const b of (ev.currentTarget as HTMLElement).querySelectorAll('button'))
    b.style.removeProperty('--zoom')
}
function toggleOption(key: 'speak' | 'showMeaning') {
  s.prefs[key] = !s.prefs[key]
  s.persist()
  emit('focus')
  if (key === 'speak') s.toast(s.prefs.speak ? '已开启自动朗读' : '已关闭自动朗读')
}
</script>
<template>
  <div class="dock glass" @pointermove="move" @pointerleave="reset" @mousedown.prevent>
    <button
      :data-tip="s.prefs.speak ? '关闭自动朗读' : '开启自动朗读'"
      aria-label="自动朗读"
      :aria-pressed="s.prefs.speak"
      @click="toggleOption('speak')"
    >
      <PhSpeakerHigh v-if="s.prefs.speak" /><PhSpeakerSlash v-else />
    </button>
    <button
      :data-tip="s.prefs.showMeaning ? '隐藏释义' : '显示释义'"
      aria-label="切换释义"
      :aria-pressed="s.prefs.showMeaning"
      @click="toggleOption('showMeaning')"
    >
      <PhEye v-if="s.prefs.showMeaning" /><PhEyeSlash v-else />
    </button>
    <span class="divider"></span>
    <button
      class="toggle"
      :aria-label="s.done ? '再练一次' : s.paused ? '继续' : '暂停'"
      :data-tip="s.done ? '再练一次' : s.paused ? '继续' : '暂停'"
      @click="toggle"
    >
      <span
        ><PhArrowsClockwise v-if="s.done" /><PhPlay v-else-if="s.paused" weight="fill" /><PhPause
          v-else
          weight="fill"
      /></span>
    </button>
    <span class="divider"></span>
    <button aria-label="本章词表" data-tip="本章词表" @click="s.open('list')"><PhListBullets /></button>
    <div class="extra" :class="{ expanded }" :inert="!expanded">
      <button aria-label="重新练习" data-tip="重新练习" @click="s.restart()">
        <PhArrowCounterClockwise />
      </button>
      <button aria-label="随机顺序" data-tip="练习顺序" @click="s.open('chapters')"><PhShuffle /></button>
      <button aria-label="快捷键说明" data-tip="快捷键" @click="s.open('keys')"><PhKeyboard /></button>
    </div>
    <button
      :aria-label="expanded ? '收起工具栏' : '展开工具栏'"
      :data-tip="expanded ? '收起工具栏' : '更多工具'"
      :aria-expanded="expanded"
      @click="expand"
    >
      <PhGearSix v-if="expanded" /><PhDotsThree v-else weight="bold" />
    </button>
  </div>
</template>
