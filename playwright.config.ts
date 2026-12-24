import { defineConfig, devices } from '@playwright/test';

// Set CHROMIUM_PATH to use a browser that is already installed instead of Playwright's own.
const executablePath = process.env.CHROMIUM_PATH;
// Set PORT when two copies of the project are tested at the same time.
const port = process.env.PORT ?? '4173';

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  // Two whole flights need this long on a busy computer without a graphics card, and a camera
  // that has to arrive before a text appears takes several seconds.
  timeout: 240_000,
  expect: { timeout: 20_000 },
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(executablePath && { launchOptions: { executablePath } }),
      },
    },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
