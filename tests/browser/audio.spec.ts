import { test, expect } from '@playwright/test'

test('speech adapter replays, advances, then falls back on voice failure', async ({ page }) => {
  await page.addInitScript(() => {
    // Exercise browser events without requesting sound or fetching recordings.
    const synth = new EventTarget()
    const calls: string[] = []
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(synth, {
        getVoices: () => [{ lang: 'en-US', localService: true }],
        cancel: () => {},
        speak: (u: SpeechSynthesisUtterance) => {
          calls.push(u.text)
          document.body.dataset.voices = calls.join('|')
          if (calls.length === 3) u.onerror?.(new Event('error') as SpeechSynthesisErrorEvent)
        },
      }),
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(public text: string) {}
      },
    })
  })
  await page.goto('/')
  await expect(page.getByTestId('word')).toHaveText('journey')
  await page.getByLabel('自动朗读', { exact: true }).click()
  await expect(page.locator('body')).toHaveAttribute('data-voices', 'journey')
  await page.keyboard.press('Enter')
  await expect(page.locator('body')).toHaveAttribute('data-voices', 'journey|journey')
  await page.keyboard.type('journey')
  await expect(page.locator('body')).toHaveAttribute('data-voices', 'journey|journey|discover')
  await expect(page.getByText('英语语音不可用', { exact: true })).toBeVisible()
})
