import { defineConfig, devices } from '@playwright/test'

const app = /(app|quick)\.spec/
const web = 'http://127.0.0.1:4174'
export default defineConfig({
  testDir: 'tests',
  // Real git and real storage: on a busy computer a connection alone may take more than five seconds.
  timeout: 45_000,
  expect: { timeout: 12_000 },
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4173', locale: 'en-GB', colorScheme: 'dark', trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' } },
  webServer: [{ command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', cwd: 'apps/mobile', url: 'http://127.0.0.1:4173', reuseExistingServer: false }, {
    command: 'npx next build && npx next start -H 127.0.0.1 -p 4174', cwd: 'apps/web', url: 'http://127.0.0.1:4174', timeout: 120_000,
    env: { MYSWARM_E2E: '1' }, reuseExistingServer: false,
  }],
  projects: [
    { name: 'celular', testMatch: app, use: { ...devices['Pixel 7'] } },
    { name: 'celular-estreito', testMatch: app, use: { ...devices['Pixel 7'], viewport: { width: 320, height: 568 } } },
    { name: 'tablet', testMatch: app, use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'monitor', testMatch: app, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'web-celular', testMatch: [app, /web\.spec/], use: { ...devices['Pixel 7'], baseURL: web } },
    { name: 'web-monitor', testMatch: app, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, baseURL: web } },
    { name: 'electron', testMatch: /electron\.spec/ },
  ],
})
