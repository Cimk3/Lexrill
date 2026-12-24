import { ref, onMounted, onBeforeUnmount } from 'vue'
export function useSpeech(notify: (s: string) => void) {
  const synth = window.speechSynthesis
  const ready = ref(false),
    talking = ref(false)
  let voices: SpeechSynthesisVoice[] = []
  let token = 0
  let timeout: number
  const detect = () => {
    voices = (synth?.getVoices() ?? []).filter((v) => /^en([-_]|$)/i.test(v.lang))
    ready.value = !!voices.length && typeof SpeechSynthesisUtterance === 'function'
  }
  function cancel() {
    token++
    clearTimeout(timeout)
    if (talking.value) synth?.cancel()
    talking.value = false
  }
  function play(text: string, accent: string) {
    cancel()
    if (!ready.value) detect()
    if (!ready.value) {
      notify('未检测到英语语音，请在系统中安装英语语音包')
      return
    }
    const ticket = token
    function failed() {
      if (ticket !== token) return
      cancel()
      ready.value = false
      notify('朗读不可用，请检查英语语音包或浏览器权限')
    }
    try {
      const voice =
        voices.find((v) => v.lang === accent && v.localService) ??
        voices.find((v) => v.lang === accent) ??
        voices.find((v) => v.localService) ??
        voices[0]
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice
      u.lang = voice.lang
      u.rate = 0.9
      u.onstart = () => {
        if (ticket === token) clearTimeout(timeout)
      }
      u.onend = () => {
        if (ticket === token) {
          clearTimeout(timeout)
          talking.value = false
        }
      }
      u.onerror = failed
      timeout = window.setTimeout(failed, 4000)
      talking.value = true
      synth.speak(u)
    } catch {
      failed()
    }
  }
  onMounted(() => {
    detect()
    synth?.addEventListener('voiceschanged', detect)
  })
  onBeforeUnmount(() => {
    cancel()
    synth?.removeEventListener('voiceschanged', detect)
  })
  return { play, cancel, ready, talking }
}
