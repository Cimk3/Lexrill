<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { PhArrowFatUp, PhBackspace } from '@phosphor-icons/vue'
import { useStudy } from '../stores/study'
const s = useStudy()
const emit = defineEmits<{ focus: [] }>()
const layers = [
  ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  ['1234567890', '-/:;()$&@"', ".,?!'#+"],
  ['[]{}#%^*+=', '_\\|~<>$&@`', ".,?!'%*"],
]
const apostrophe = "'"
const layer = ref(0)
const upper = ref(false)
const rows = computed(() => layers[layer.value].map((row) => (upper.value ? row.toUpperCase() : row)))
function reset() {
  layer.value = 0
  upper.value = s.deck?.kind === 'sentence' && !s.attempt?.cursor && /^[A-Z]/.test(s.item?.text ?? '')
}
watch(() => [s.session.id, s.session.index], reset, { immediate: true })
function numbers() {
  layer.value = layer.value ? 0 : 1
  upper.value = false
}
function shift() {
  if (layer.value) layer.value = layer.value === 1 ? 2 : 1
  else upper.value = !upper.value
}
function press(key: string) {
  if (s.attempt?.blocked && key !== 'Backspace') return
  emit('focus')
  s.input(key)
  if (!s.attempt?.cursor && !s.attempt?.blocked) reset()
  else if (key !== 'Backspace') {
    upper.value = false
    if (key === ' ') layer.value = 0
  }
}
</script>

<template>
  <div class="touch-keys" role="group" aria-label="英文练习键盘" @mousedown.prevent @contextmenu.prevent>
    <div v-for="(row, i) in rows" :key="i" class="key-row" :class="{ inset: i === 1 && !layer }">
      <button
        v-if="i === 2"
        class="utility"
        :class="{ lit: upper }"
        :aria-label="layer ? '更多符号' : '切换大小写'"
        :aria-pressed="layer ? layer === 2 : upper"
        @click="shift"
      >
        <template v-if="layer">{{ layer === 1 ? '#+=' : '123' }}</template>
        <PhArrowFatUp v-else :weight="upper ? 'fill' : 'regular'" />
      </button>
      <button v-for="(ch, k) in row" :key="k" :data-key="ch" @click="press(ch)">{{ ch }}</button>
      <button
        v-if="i === 2"
        class="utility"
        aria-label="退格"
        :class="{ lit: s.attempt?.blocked }"
        @click="press('Backspace')"
      >
        <PhBackspace />
      </button>
    </div>
    <div class="key-row">
      <button class="utility numbers" @click="numbers">
        {{ layer ? 'ABC' : '123' }}
      </button>
      <button @click="press(',')">,</button>
      <button class="space" @click="press(' ')">空格</button>
      <button @click="press('.')">.</button>
      <button @click="press(apostrophe)">'</button>
      <button @click="press('?')">?</button>
    </div>
  </div>
</template>

<style scoped>
.touch-keys {
  width: min(100vw - 8px, 660px);
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.key-row {
  display: flex;
  height: clamp(42px, 6.6dvh, 64px);
}
.inset {
  margin-inline: 5%;
}
button {
  position: relative;
  isolation: isolate;
  flex: 1 1 0;
  font: 500 21px/1 var(--ui);
  color: var(--ink);
  transition: none;
}
button::before {
  content: '';
  position: absolute;
  inset: 3px clamp(2px, 0.65vw, 4px);
  border-radius: 8px;
  background: var(--surface);
  box-shadow:
    0 2px 0 var(--edge),
    0 2px 5px #46122510;
  z-index: -1;
}
.utility {
  flex: 1.5;
  font-size: 15px;
  font-weight: 650;
}
.utility::before {
  background: color-mix(in srgb, var(--tint) 65%, var(--surface));
}
.numbers {
  flex: 1.8;
}
.space {
  flex: 4.2;
  font-size: 14px;
  color: var(--muted);
}
.lit,
button:active {
  color: var(--surface);
}
.lit::before,
button:active::before {
  background: var(--accent);
}
button:active {
  transform: translateY(2px);
}
@media (max-height: 500px) {
  .key-row {
    height: clamp(34px, 10dvh, 46px);
  }
}
</style>
