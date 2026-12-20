import { testBrowserLaunchOptions } from '../../../scripts/test-browser.mjs';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '../e2e', testMatch: 'computer-mentions.pw.ts', workers: 1, timeout: 60_000,
  outputDir: '../../../.codex-tmp/computer-mentions-web-playwright', reporter: 'list',
  use: { launchOptions: testBrowserLaunchOptions({ ignoreDefaultArgs: ['--hide-scrollbars'] }),
    baseURL: 'http://127.0.0.1:1496/web/',
    locale: 'zh-CN', screenshot: 'only-on-failure', hasTouch: true },
  webServer: { cwd: '..',
    command: 'npx vite --config scripts/vite.config.ts --host 127.0.0.1 --port 1496 --strictPort',
    url: 'http://127.0.0.1:1496/web/', reuseExistingServer: false },
});
