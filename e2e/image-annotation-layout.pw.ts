import { expect, test } from '@playwright/test';
import { verifyImageEditorLayout } from '../../../shared/testing/imageEditorLayout.mts';
import { verifyImageEditorLine } from '../../../shared/testing/imageEditorLine.mts';
import { verifyMosaicCursor } from '../../../shared/testing/imageEditorMosaicCursor.mts';
import { verifyColorPicker } from '../../../shared/testing/imageEditorColorPicker.mts';

test('desktop Web: mosaic cursor follows the painted brush at different sizes and zoom levels', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('e2e/image-editor-harness.html?wide');
  await verifyMosaicCursor(page, info, 'web-light-mosaic');
});

for (const mobile of [false, true]) {
  test.describe(mobile ? 'mobile Web' : 'desktop Web', () => {
    test.use({ hasTouch: mobile, viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 } });
    test('color picker selects and applies the exact brush color', async ({ page }, info) => {
      await page.goto('e2e/image-editor-harness.html');
      await verifyColorPicker(page, info, mobile ? 'mobile-web-light' : 'desktop-web-light', mobile);
    });
    if (mobile) test('color picker fits a narrow phone with enlarged text', async ({ page }, info) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto('e2e/image-editor-harness.html?dark&large');
      await verifyColorPicker(page, info, 'mobile-web-dark-large', true);
      const editor = page.frameLocator('iframe');
      await editor.locator('#custom-color').click();
      expect(await editor.locator('#color-dialog').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth))
        .toBe(true);
      await expect(editor.locator('#color-apply')).toBeInViewport({ ratio: 1 });
    });
    test('straight line connects the endpoints of a bent drag', async ({ page }, info) => {
      await page.goto('e2e/image-editor-harness.html');
      await verifyImageEditorLine(page, info, mobile ? 'mobile-web' : 'desktop-web');
    });
  });
}

for (const fontSize of [14, 20]) {
  test(`web: fixed controls and growing canvas at font ${fontSize}`, async ({ page }, info) => {
    // Keep the Web desktop host active while the toolbar wraps.
    await page.setViewportSize({ width: 900, height: 700 });
    await page.addInitScript(size => localStorage.setItem('codex-switch:global-font-size', String(size)), fontSize);
    await page.goto(`e2e/image-preview-annotation-harness.html?mode=web${fontSize === 20 ? '&dark' : ''}`);
    await page.getByRole('button', { name: '放大查看：界面截图', exact: true }).click();
    await page.getByRole('button', { name: '标注', exact: true }).click();
    await verifyImageEditorLayout(page, info, `web-${fontSize === 20 ? 'dark-large-font' : 'light-default-font'}`, 900);
  });
}
