import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4183'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined),
    locale: 'zh-CN',
    colorScheme: 'light',
    timezoneId: 'Asia/Shanghai',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4183 --strictPort',
    url: baseURL,
  },
})
