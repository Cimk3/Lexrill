import { defineConfig } from '@playwright/test'
const port = 4287
const url = 'http://127.0.0.1:' + port
export default defineConfig({
  testDir: 'tests/browser',
  timeout: 30000,
  workers: 2,
  reporter: 'list',
  use: { baseURL: url, channel: process.env.BROWSER_CHANNEL || 'chrome', screenshot: 'only-on-failure' },
  globalSetup: './tests/server.ts',
})
