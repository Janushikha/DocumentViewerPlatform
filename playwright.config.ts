import { defineConfig } from '@playwright/test';

const webUrl = 'http://127.0.0.1:5273';
const apiUrl = 'http://127.0.0.1:5300';

export default defineConfig({
  testDir: './e2e',
  outputDir: '.nx/cache/playwright',
  use: {
    baseURL: webUrl,
    channel: process.env.E2E_BROWSER_CHANNEL,
  },
  webServer: [
    {
      command: 'node --env-file-if-exists=.env apps/api/dist/main.js',
      url: `${apiUrl}/health`,
      env: {
        PORT: '5300',
        WEB_ORIGIN: webUrl,
        ONLYOFFICE_API_URL: 'http://host.docker.internal:5300',
      },
    },
    {
      command:
        'node ../../node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5273 --strictPort',
      cwd: 'apps/web',
      url: webUrl,
      env: { VITE_API_BASE_URL: apiUrl, E2E_VITE: '1' },
    },
  ],
});
