<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
const canvas = ref<HTMLCanvasElement>()
function draw() {
  const c = canvas.value!
  const ctx = c.getContext('2d')
  if (!ctx) return
  const w = c.clientWidth,
    h = c.clientHeight
  const scale = Math.min(devicePixelRatio, 2)
  c.width = w * scale
  c.height = h * scale
  ctx.scale(scale, scale)
  for (let i = 0; i < 38; i++) {
    const t = i / 37
    ctx.beginPath()
    ctx.moveTo(-2, (0.28 + t * 0.48) * h)
    ctx.bezierCurveTo(
      0.16 * w,
      (0.26 + 0.5 * t) * h,
      0.21 * w,
      (1.02 - 0.48 * t) * h,
      0.48 * w,
      (0.96 - 0.22 * t) * h,
    )
    ctx.bezierCurveTo(
      0.76 * w,
      (0.9 + 0.25 * t) * h,
      0.83 * w,
      (0.08 + 0.76 * t) * h,
      w + 2,
      (0.35 + 0.29 * t) * h,
    )
    ctx.lineWidth = 0.85
    ctx.strokeStyle = 'rgba(244,116,164,' + (0.2 - Math.abs(0.5 - t) * 0.22) + ')'
    ctx.stroke()
  }
}
onMounted(() => {
  draw()
  window.addEventListener('resize', draw)
})
onBeforeUnmount(() => window.removeEventListener('resize', draw))
</script>
<template><canvas ref="canvas" class="waves" aria-hidden="true"></canvas></template>
