import { test } from '@playwright/test';
import { verifyImageEditorText } from '../../../shared/testing/imageEditorText.mts';

for (const dark of [false, true]) {
  test(`web: inline text can be edited, moved and undone (${dark ? 'dark' : 'light'})`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1440, height: 960 });
    if (dark) await page.addInitScript(() => localStorage.setItem('codex-switch:global-font-size', '20'));
    await page.goto(`e2e/image-preview-annotation-harness.html?mode=web${dark ? '&dark' : ''}`);
    await page.getByRole('button', { name: '放大查看：界面截图', exact: true }).click();
    await page.getByRole('button', { name: '标注', exact: true }).click();
    await verifyImageEditorText(page, info, `web-${dark ? 'dark-large-font' : 'light-default-font'}`);
  });
}
