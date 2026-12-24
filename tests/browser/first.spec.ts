import { test, expect } from '@playwright/test'
test('practice, auto advance, restart error and reload', async ({ page }) => {
  await page.goto('/')
  const w = page.getByTestId('word')
  await expect(w).toHaveText('journey')
  const field = page.getByLabel('练习输入')
  await expect(field).toBeFocused()
  await page.keyboard.type('jox')
  await expect(page.getByText(/误按/)).toBeVisible()
  await page.keyboard.type('journey')
  await expect(w).toHaveText('discover')
  await expect(page.getByTestId('accuracy')).toHaveText('85.7%')
  await page.keyboard.type('dis')
  await expect(w.locator('.hit')).toHaveCount(3)
  await page.reload()
  await expect(w).toHaveText('discover')
  await expect(w.locator('.hit')).toHaveCount(3)
  await page.keyboard.type('cover')
  await expect(w).toHaveText('breeze')
})
test('responsive and color themes', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('word')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await page.screenshot({ path: 'artifacts/ui-' + width + '.png', animations: 'disabled' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1366, height: 800 })
  await page.getByLabel('切换主题').click()
  await page.screenshot({ path: 'artifacts/dark.png', animations: 'disabled' })
  await page.getByLabel('设置', { exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.screenshot({ path: 'artifacts/settings.png', animations: 'disabled' })
})
