import { test } from '@playwright/test';
import { verifyImageEditorText } from '../../../shared/testing/imageEditorText.mts';
import { verifyTextOverflow } from '../../../shared/testing/imageEditorTextOverflow.mts';
import { verifyImageEditorWheel } from '../../../shared/testing/imageEditorWheel.mts';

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

for (const dark of [false, true]) {
  test(`web: mouse wheel zooms around the pointer without changing annotations (${dark})`, async ({ page }, info) => {
    await page.setViewportSize({ width: dark ? 1000 : 1440, height: 960 });
    await page.goto(`e2e/image-editor-harness.html${dark ? '?dark&large' : ''}`);
    await verifyImageEditorWheel(page, info, `web-${dark ? 'dark-20px' : 'light-14px'}`);
  });
}

for (const dark of [false, true]) {
  test(`web: long text expands the white canvas (${dark})`, async ({ page }, info) => {
    await page.setViewportSize({ width: dark ? 900 : 1440, height: 960 });
    await page.goto(`e2e/image-editor-harness.html${dark ? '?dark&large' : ''}`);
    await verifyTextOverflow(page, info, { label: `web-${dark ? 'dark-20px' : 'light-14px'}` });
  });
}

test.describe('touch text editing', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const [width, height, dark] of [[390, 844, false], [320, 568, true], [844, 390, true]] as const) {
    test(`mobile Web: tap, edit, explicit newline and white expansion (${width})`, async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      await page.goto(`e2e/image-editor-harness.html${dark ? '?dark&large' : ''}`);
      await verifyTextOverflow(page, info, { label: `mobile-web-${width}-${dark ? 'dark-large' : 'light'}`, touch: true });
    });
  }
});
