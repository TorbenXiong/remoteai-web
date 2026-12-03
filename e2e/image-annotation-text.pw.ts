import { expect, test } from '@playwright/test';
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
  test('mobile Web: the image caret follows the insertion point', async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('e2e/image-editor-harness.html');
    const editor = page.frameLocator('iframe[title="图片标注"]');
    const canvas = editor.locator('canvas');
    const input = editor.getByRole('textbox', { name: '标注文字' });
    const caret = editor.locator('#text-caret');
    const pixels = () => canvas.evaluate((node: HTMLCanvasElement) => node.toDataURL());
    await expect(editor.locator('#done')).toBeEnabled();
    const clean = await pixels();
    await editor.getByRole('button', { name: '文字', exact: true }).tap();
    const before = (await canvas.boundingBox())!;
    await canvas.tap({ position: { x: before.width * .35, y: before.height * .45 } });
    await expect(caret).toBeVisible();
    await expect(input).toBeFocused();
    const expectAnchor = async () => {
      const image = (await canvas.boundingBox())!;
      const cursor = (await caret.boundingBox())!;
      expect(Math.abs(cursor.x - image.x - image.width * .35)).toBeLessThan(2);
      expect(Math.abs(cursor.y - image.y - image.height * .45)).toBeLessThan(2);
    };
    await expectAnchor();
    await page.setViewportSize({ width: 390, height: 540 });
    await expect(async () => expectAnchor()).toPass();
    await page.screenshot({ path: info.outputPath('mobile-web-empty-caret.png') });
    expect(await pixels()).toBe(clean);
    await input.fill('标注位置\n第二行');
    const end = (await caret.boundingBox())!;
    await page.screenshot({ path: info.outputPath('mobile-web-multiline-caret.png') });
    await input.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(0, 0));
    await expect(async () => expectAnchor()).toPass();
    const start = (await caret.boundingBox())!;
    expect(end.x).toBeGreaterThan(start.x);
    expect(end.y).toBeGreaterThan(start.y);
    const preview = await pixels();
    await editor.locator('#text-done').tap();
    await expect(caret).toBeHidden();
    expect(await pixels()).toBe(preview);
    await editor.locator('.text-annotation').tap();
    await expect(caret).toBeVisible();
    await editor.locator('#text-cancel').tap();
    await expect(caret).toBeHidden();
    expect(await pixels()).toBe(preview);
  });
  for (const [width, height, dark] of [[390, 844, false], [320, 568, true], [844, 390, true]] as const) {
    test(`mobile Web: tap, edit, explicit newline and white expansion (${width})`, async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      await page.goto(`e2e/image-editor-harness.html${dark ? '?dark&large' : ''}`);
      await verifyTextOverflow(page, info, { label: `mobile-web-${width}-${dark ? 'dark-large' : 'light'}`, touch: true });
    });
  }
});
