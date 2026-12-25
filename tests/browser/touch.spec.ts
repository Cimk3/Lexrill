import { test, expect, type Page } from '@playwright/test'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const tap = (p: Page, name: string) => button(p, name).tap()
const word = (p: Page) => p.getByTestId('word')
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(word(page)).toHaveText('journey')
  await expect(page.getByLabel('练习输入')).toHaveAttribute('readonly', '')
  await expect(page.getByLabel('练习输入')).toHaveAttribute('inputmode', 'none')
})
test('touch typing, correction, mixed hardware keys and mode preference', async ({ page: p }) => {
  await tap(p, '设置')
  await tap(p, '退格纠错')
  await tap(p, '关闭')
  await tap(p, 'j')
  await tap(p, 'x')
  await expect(p.getByText(/请按退格/)).toBeVisible()
  await tap(p, '退格')
  await tap(p, 'o')
  await expect(p.getByLabel('练习输入')).toBeFocused()
  await p.keyboard.type('urney')
  await expect(word(p)).toHaveText('discover')
  await expect(p.getByTestId('accuracy')).toHaveText('85.7%')
  await tap(p, '设置')
  await p.getByRole('switch', { name: '内置英文键盘' }).tap()
  await tap(p, '关闭')
  await p.reload()
  await expect(p.getByLabel('练习输入')).toBeEditable()
  await expect(p.getByLabel('英文练习键盘')).toHaveCount(0)
  await word(p).tap()
  await p.keyboard.type('di')
  await expect(word(p).locator('.hit')).toHaveCount(2)
})
test('touch sentence case, space, punctuation and symbol pages', async ({ page: p }) => {
  await tap(p, '短句')
  await expect(word(p)).toContainText('Can I get')
  for (const letter of 'Can I get a glass of water?') {
    if (letter === 'I') await tap(p, '切换大小写')
    await tap(p, letter === ' ' ? '空格' : letter)
  }
  await expect(word(p)).toContainText("I'll be there")
  await tap(p, '123')
  await expect(button(p, '0')).toBeVisible()
  await tap(p, '更多符号')
  await expect(button(p, '~')).toBeVisible()
  await tap(p, 'ABC')
  await expect(button(p, 'q')).toBeVisible()
})
test('touch layout keeps keys and prompt in view', async ({ page: p }) => {
  await p.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [390, 844],
    [360, 740],
    [320, 640],
    [320, 568],
    [844, 390],
    [667, 375],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height })
    await p.screenshot({
      path: 'artifacts/touch-' + width + '.png',
      animations: 'disabled',
      fullPage: true,
    })
    const site = p.getByRole('link', { name: 'Cimk3 个人官网' })
    await expect(site).toHaveAttribute('href', 'https://cimk3-me.a2034379061.workers.dev/#/')
    await expect(site).toHaveAttribute('target', '_blank')
    await expect(site).toBeInViewport({ ratio: 0.95 })
    await expect(button(p, '空格')).toBeInViewport({ ratio: 0.95 })
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await expect(word(p)).toBeInViewport({ratio: 0.95})
  }
})
