import { test, expect, type Page } from '@playwright/test'

const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const sw = (p: Page, name: string) => p.getByRole('switch', { name, exact: true })
const word = (p: Page) => p.getByTestId('word')
const log = (p: Page) => p.evaluate(() => document.body.dataset.cues ?? '')
const type = (p: Page, text: string) => p.keyboard.type(text)
const start = async (p: Page) => {
  await p.goto('/')
  await expect(word(p)).toHaveText('journey')
  expect(await p.evaluate(() => document.body.dataset.decoded)).toBeUndefined()
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const decoded = new Map<AudioBuffer, string>()
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function (bytes) {
      const buf = await decode.call(this, bytes)
      const ms = Math.round(buf.duration * 1000)
      const name = ms === 111 ? 'k' : ms === 157 ? 'm' : ms === 556 ? 'b' : ms === 108 ? 'r' : '?'
      decoded.set(buf, name)
      document.body.dataset.decoded = String(decoded.size)
      return buf
    }
    const start = AudioBufferSourceNode.prototype.start
    let previous: AudioBuffer | null = null
    AudioBufferSourceNode.prototype.start = function (when) {
      const cue = decoded.get(this.buffer!)!
      if (cue === 'k') {
        if (previous === this.buffer) document.body.dataset.repeat = 'yes'
        previous = this.buffer
      }
      document.body.dataset.cues = (document.body.dataset.cues ?? '') + cue
      start.call(this, when)
    }
  })
})
test('mechanics: real buffers, pause, shortcuts, empty vs effective backspace, rollover and burst', async ({
  page: p,
}) => {
  let files = 0
  p.on('request', (r) => {
    if (r.url().includes('/sounds/')) files++
  })
  await start(p)
  await p.keyboard.press('Backspace')
  await p.keyboard.press('Shift')
  await p.keyboard.press('Control+Shift+y')
  await expect(p.locator('.definition')).toHaveCount(0)
  await p.keyboard.press('Control+Shift+x')
  await expect(p.locator('.menu')).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(p.getByLabel('练习输入')).toBeFocused()
  expect(await log(p)).toBe('')
  await type(p, 'j')
  await expect.poll(() => log(p)).toBe('k')
  await p.keyboard.press('Backspace')
  await type(p, 'xjourney')
  await expect(word(p)).toHaveText('discover')
  expect(await log(p)).toBe('krm' + 'k'.repeat(7) + 'b')
  await p.keyboard.press('Escape')
  await expect(p.getByText(/已暂停/)).toBeVisible()
  await p.keyboard.press('Control+a')
  expect(await log(p)).toBe('krm' + 'k'.repeat(7) + 'b')
  await p.keyboard.press('Escape')
  await p.keyboard.insertText('discover')
  await expect(word(p)).toHaveText('breeze')
  expect(await log(p)).toBe('krm' + 'k'.repeat(7) + 'b' + 'k'.repeat(8) + 'b')
  expect(files).toBe(6)
  await expect(p.locator('body')).toHaveAttribute('data-decoded', '6')
  expect(await p.locator('body').getAttribute('data-repeat')).toBeNull()
})
test('preview, volume, controls, muted reload and independent completion bell', async ({ page: p }) => {
  await start(p)
  await btn(p, '设置').click()
  await btn(p, '预听错误音').click()
  await expect.poll(() => log(p)).toBe('m')
  const volume = p.getByLabel('音效音量', { exact: true })
  await volume.press('ArrowRight')
  await sw(p, '按键音').click()
  await sw(p, '错误音').click()
  await btn(p, '关闭').click()
  await type(p, 'xjourney')
  expect(await log(p)).toBe('mb')
  await btn(p, '设置').click()
  await sw(p, '完成音').click()
  await sw(p, '交互音效').click()
  await btn(p, '关闭').click()
  await p.reload()
  await expect(word(p)).toHaveText('discover')
  await type(p, 'discover')
  await expect(word(p)).toHaveText('breeze')
  expect(await log(p)).toBe('')
  await btn(p, '设置').click()
  await expect(sw(p, '交互音效')).not.toBeChecked()
  await sw(p, '交互音效').click()
  await expect(volume).toHaveValue('29')
  for (const name of ['按键音', '错误音', '完成音']) await expect(sw(p, name)).not.toBeChecked()
})
test('recall, review and sentence use the same accepted events', async ({ page: p }) => {
  await start(p)
  await btn(p, '选择章节').click()
  await p.getByLabel('每章数量').fill('1')
  await btn(p, '应用设置').click()
  await expect(p.locator('body')).toHaveAttribute('data-decoded', '6')
  expect(await log(p)).toBe('')
  await type(p, 'xjourney')
  await btn(p, '本章默写').click()
  await expect(word(p)).toHaveText('_______')
  await type(p, 'xjourney')
  await btn(p, '错词').click()
  await expect(word(p)).toHaveText('journey')
  await type(p, 'journey')
  await expect(p.getByText('复习完成', { exact: true })).toBeVisible()
  await btn(p, '短句').click()
  const sentence = 'Can I get a glass of water?'
  await expect(word(p)).toHaveText(sentence)
  await type(p, sentence)
  const one = 'k'.repeat(7) + 'b'
  expect(await log(p)).toBe(('m' + one).repeat(2) + one + 'k'.repeat(sentence.length) + 'b')
})
test('missing recordings never block practice or statistics', async ({ page: p }) => {
  await p.route('**/sounds/*.wav', (r) => r.abort())
  await start(p)
  await type(p, 'xjourney')
  await expect(word(p)).toHaveText('discover')
  await expect(p.getByTestId('accuracy')).toHaveText('85.7%')
  expect(await log(p)).toBe('')
  await btn(p, '设置').click()
  await btn(p, '预听完成音').click()
  await expect(p.getByText(/暂时无法播放音效/)).toBeVisible()
})
test('search and blocked corrections are silent, older stored profiles keep progress', async ({
  page: p,
}) => {
  await start(p)
  await btn(p, '本章词表').click()
  await p.getByRole('searchbox').pressSequentially('journey')
  await btn(p, '关闭').click()
  await btn(p, '设置').click()
  await btn(p, '退格纠错').click()
  await btn(p, '关闭').click()
  expect(await log(p)).toBe('')
  await type(p, 'jxuu')
  await p.keyboard.press('Backspace')
  expect(await log(p)).toBe('km')
  await p.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open('lexrill')
      open.onsuccess = () => resolve(open.result)
    })
    const tx = db.transaction('meta', 'readwrite')
    const store = tx.objectStore('meta')
    const profile = store.get('profile')
    profile.onsuccess = () => {
      delete profile.result.prefs.sounds
      store.put(profile.result, 'profile')
    }
    await new Promise<void>((resolve) => (tx.oncomplete = () => resolve()))
    db.close()
  })
  await p.reload()
  await expect(word(p).locator('.hit')).toHaveCount(1)
  await btn(p, '设置').click()
  await expect(sw(p, '交互音效')).toBeChecked()
  await expect(p.getByLabel('音效音量', { exact: true })).toHaveValue('28')
  await expect(btn(p, '退格纠错')).toHaveAttribute('aria-pressed', 'true')
})
