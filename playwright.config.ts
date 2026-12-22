import { defineConfig, devices } from '@playwright/test';

// Set CHROMIUM_PATH to use a browser that is already installed instead of Playwright's own.
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  // Two whole flights need this long on a computer without a graphics card.
  timeout: 90000,
  use: { baseURL: 'http://localhost:4173' },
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
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
  },
});
