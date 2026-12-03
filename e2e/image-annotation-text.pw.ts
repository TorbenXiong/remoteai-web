import { expect, test, type FrameLocator } from '@playwright/test';
import { verifyImageEditorText } from '../../../shared/testing/imageEditorText.mts';
import { verifyTextOverflow } from '../../../shared/testing/imageEditorTextOverflow.mts';
import { verifyImageEditorWheel } from '../../../shared/testing/imageEditorWheel.mts';

async function expectCaretFitsPaintedLine(editor: FrameLocator, previousImage: string) {
  const edges = await editor.locator('canvas').evaluate(async (canvas: HTMLCanvasElement, previous) => {
    const image = new Image();
    image.src = previous;
    await image.decode();
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const before = context.getImageData(0, 0, copy.width, copy.height).data;
    const after = canvas.getContext('2d')!.getImageData(0, 0, copy.width, copy.height).data;
    // Only the added line changes pixels. Its first and last painted rows give independent visual bounds.
    const first = after.findIndex((value, index) => value !== before[index]);
    const last = after.findLastIndex((value, index) => value !== before[index]);
    const box = canvas.getBoundingClientRect();
    const scale = box.height / canvas.height;
    const row = (index: number) => Math.floor(index / (canvas.width * 4));
    const caret = document.querySelector('#text-caret')!.getBoundingClientRect();
    return { first, top: box.top + row(first) * scale, bottom: box.top + (row(last) + 1) * scale,
      caretTop: caret.top, caretBottom: caret.bottom };
  }, previousImage);
  expect(edges.first).toBeGreaterThanOrEqual(0);
  expect(Math.abs(edges.caretTop - edges.top)).toBeLessThan(1);
  expect(Math.abs(edges.caretBottom - edges.bottom)).toBeLessThan(1);
}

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
      expect(Math.abs(cursor.y - image.y - image.height * .45)).toBeLessThan(2 + cursor.height / 2);
    };
    await expectAnchor();
    await page.setViewportSize({ width: 390, height: 540 });
    await expect(async () => expectAnchor()).toPass();
    await page.screenshot({ path: info.outputPath('mobile-web-empty-caret.png') });
    expect(await pixels()).toBe(clean);
    await input.fill('2026');
    await expectCaretFitsPaintedLine(editor, clean);
    const firstLine = await pixels();
    await input.fill('2026\n第二行 Ag');
    await expectCaretFitsPaintedLine(editor, firstLine);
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
    await input.fill('取消这次编辑');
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
