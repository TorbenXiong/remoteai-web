import { test } from '@playwright/test';
import { verifyImageEditorLayout } from '../../../shared/testing/imageEditorLayout.mts';

for (const fontSize of [14, 20]) {
  test(`web: fixed controls and growing canvas at font ${fontSize}`, async ({ page }, info) => {
    // Stay in the Web desktop host while crossing the editor's own 900px layout breakpoint.
    await page.setViewportSize({ width: 900, height: 700 });
    await page.addInitScript(size => localStorage.setItem('codex-switch:global-font-size', String(size)), fontSize);
    await page.goto(`e2e/image-preview-annotation-harness.html?mode=web${fontSize === 20 ? '&dark' : ''}`);
    await page.getByRole('button', { name: '放大查看：界面截图', exact: true }).click();
    await page.getByRole('button', { name: '标注', exact: true }).click();
    await verifyImageEditorLayout(page, info, `web-${fontSize === 20 ? 'dark-large-font' : 'light-default-font'}`, 900);
  });
}
