import { ref } from 'vue'

// A device preference, kept separate from portable study backups.
const storageKey = 'lexrill.touchKeyboard'
export const touchDevice = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
function initialChoice() {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return saved === 'on'
  } catch {
    // Storage may be disabled.
  }
  return matchMedia('(pointer: coarse)').matches || (touchDevice && matchMedia('(hover: none)').matches)
}
export const touchKeyboard = ref(touchDevice && initialChoice())
export function toggleTouchKeyboard() {
  touchKeyboard.value = !touchKeyboard.value
  try {
    localStorage.setItem(storageKey, touchKeyboard.value ? 'on' : 'off')
  } catch {
    // The in-memory choice still works.
  }
}
