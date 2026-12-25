import { test, expect } from '@playwright/test'
for (const mobile of [false, true]) {
  test.describe(mobile ? 'phone' : 'desktop', () => {
    test.use({
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 360, height: 740 } : { width: 1280, height: 800 },
    })
    test('serif toggle, persisted preference and stable recall slots', async ({ page: p }) => {
      await p.goto('/')
      const button = (name: string) => p.getByRole('button', { name, exact: true })
      const word = p.getByTestId('word')
      await expect(word).toHaveCSS('font-family', /JetBrains/)
      await p.keyboard.type('jo')
      await button('设置').click()
      await button('衬线').click()
      await button('关闭').click()
      await expect(word).toHaveCSS('font-family', /Source Serif/)
      await p.reload()
      await expect(word.locator('.hit')).toHaveCount(2)
      await expect(word).toHaveCSS('font-family', /Source Serif/)
      expect(
        await p.evaluate(async () => (await document.fonts.load('520 48px "Source Serif 4"')).length),
      ).toBe(1)
      if (mobile) await button('切换主题').click()
      await p.keyboard.press('Escape')
      await p.screenshot({ path: 'artifacts/serif-' + mobile + '.png', animations: 'disabled' })
      await button('默写').click()
      await expect(word).toHaveText('_______')
      const last = word.locator('.letter').last()
      const before = await last.boundingBox()
      await p.keyboard.type('jour')
      await expect(word).toHaveText('jour___')
      expect((await last.boundingBox())?.x).toBe(before?.x)
      await button('短句').click()
      await expect(word).toContainText('Can I get')
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
      await button('设置').click()
      await button('默认').click()
      await button('关闭').click()
      await expect(word).toHaveCSS('font-family', /JetBrains/)
    })
  })
}
