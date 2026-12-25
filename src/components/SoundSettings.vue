<script setup lang="ts">
import { computed, ref } from 'vue'
import { PhPlay } from '@phosphor-icons/vue'
import { sounds } from '../adapters/sound'
import { useStudy } from '../stores/study'
const s = useStudy()
const failed = ref(false)
const prefs = computed(() => s.prefs.sounds)
const cues = [
  ['key', '按键音'],
  ['miss', '错误音'],
  ['bell', '完成音'],
] as const
type Effect = (typeof cues)[number][0]
function toggle(key: Effect | 'enabled') {
  failed.value = false
  prefs.value[key] = !prefs.value[key]
  sounds.stop()
  s.persist()
}
async function preview(key: Effect) {
  failed.value = false
  if (
    !(await sounds.play(key, prefs.value, true)) &&
    s.panel === 'settings' &&
    prefs.value.enabled &&
    prefs.value[key]
  )
    failed.value = true
}
</script>
<template>
  <section aria-label="交互音效">
    <hr />
    <button class="row" role="switch" :aria-checked="prefs.enabled" @click="toggle('enabled')">
      交互音效<span class="switch" />
    </button>
    <template v-if="prefs.enabled">
      <label class="row"
        >音效音量
        <input
          type="range"
          min="0"
          max="100"
          aria-label="音效音量"
          v-model.number="prefs.volume"
          @change="s.persist()"
        />
        <output>{{ prefs.volume }}%</output>
      </label>
      <div v-for="[key, title] in cues" :key="key" class="cue">
        <button class="row" role="switch" :aria-checked="prefs[key]" @click="toggle(key)">
          {{ title }}<span class="switch" />
        </button>
        <button
          class="link"
          :aria-label="'预听' + title"
          :disabled="!prefs.volume || !prefs[key]"
          @click="preview(key)"
        >
          <PhPlay weight="fill" />预听
        </button>
      </div>
      <p v-if="failed" role="status">暂时无法播放音效，请检查浏览器音频权限或刷新重试。</p>
    </template>
  </section>
</template>
<style scoped>
.cue {
  display: flex;
  align-items: center;
  gap: 14px;
}
.link {
  min-height: 40px;
  gap: 4px;
}
.link svg {
  font-size: 13px;
}
input[type='range'] {
  flex: 1;
  min-width: 0;
  accent-color: var(--accent);
  cursor: pointer;
}
output {
  min-width: 4ch;
  font: 13px var(--mono);
  color: var(--muted);
  text-align: right;
}
</style>
