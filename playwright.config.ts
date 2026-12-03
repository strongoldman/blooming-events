// Browser tests: open the finished build in Chrome, as a phone and as a laptop, and check what visitors get:
// pages, accessibility, keyboard use, the Plan your event popup, security settings and search files.
// Run: npm run test:e2e   (builds first). Uses the Chrome installed on this computer.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4500;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,                              // the rose and album pages are heavy; more at once slows every test
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'tests/report' }]],
  outputDir: 'tests/results',
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'laptop', use: { viewport: { width: 1366, height: 800 }, channel: 'chrome' } },
  ],
  // The build is served the way Vercel serves it (compression, clean addresses, vercel.json headers).
  webServer: { command: `node scripts/serve-build.mjs ${PORT}`, port: PORT, reuseExistingServer: true },
});
