import { defineConfig } from '@playwright/test';
import { testBrowserLaunchOptions } from '../../../scripts/test-browser.mjs';

export default defineConfig({ testDir: '../e2e', testMatch: 'browser-page-menu.pw.ts',
  grep: /web preview menu/, workers: 1, timeout: 45_000,
  outputDir: '../../../.codex-tmp/web-browser-page-menu-playwright', reporter: [['list']],
  use: { launchOptions: testBrowserLaunchOptions(), baseURL: 'http://127.0.0.1:1604/web/',
    locale: 'zh-CN', headless: true },
  webServer: { cwd: '..',
    command: 'npx vite --config scripts/vite.browser-page-menu.config.ts --host 127.0.0.1 --port 1604 --strictPort',
    url: 'http://127.0.0.1:1604/web/', reuseExistingServer: false },
});
