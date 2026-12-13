import { defineConfig, devices } from '@playwright/test'

if (!process.env.E2E_BASE_URL)
  throw new Error('Usa bash scripts/test-fullstack.sh para crear el entorno temporal.')

export default defineConfig({
  testDir: './tests/fullstack',
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    actionTimeout: 10000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    baseURL: process.env.E2E_BASE_URL,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
})
