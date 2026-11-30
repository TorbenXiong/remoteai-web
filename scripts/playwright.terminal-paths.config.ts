import { defineConfig } from '@playwright/test';
import { testBrowserLaunchOptions } from '../../../scripts/test-browser.mjs';

const port = 1594;
export default defineConfig({
  testDir: '../e2e', testMatch: 'terminal-paths.pw.ts', grep: /web/, workers: 1, timeout: 60_000,
  outputDir: '../../../.codex-tmp/terminal-paths-web',
  use: { baseURL: `http://127.0.0.1:${port}/web/`, launchOptions: testBrowserLaunchOptions(), locale: 'zh-CN' },
  webServer: { cwd: '..', command: `npx vite --config scripts/vite.config.ts --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/web/`, reuseExistingServer: false, timeout: 120_000 },
});
