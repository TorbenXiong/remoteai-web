import { expect, test } from '@playwright/test';

for (const narrow of [false, true]) {
  test(`web: outside annotations expand to white and survive saving (${narrow ? 'narrow dark' : 'wide light'})`,
    async ({ page }, info) => {
      await page.setViewportSize({ width: narrow ? 900 : 1440, height: 960 });
      await page.route('https://fonts.googleapis.com/**', route => route.abort());
      await page.goto(`e2e/image-preview-annotation-harness.html?mode=web${narrow ? '&dark' : ''}`);
      await page.getByRole('button', { name: '放大查看：界面截图', exact: true }).click();
      await page.getByRole('button', { name: '标注', exact: true }).click();
      const editor = page.frameLocator('iframe[title="图片标注"]');
      await expect(editor.getByRole('button', { name: '完成', exact: true })).toBeEnabled();
      const canvas = editor.locator('canvas');
      const snapshot = () => canvas.evaluate((element: HTMLCanvasElement) => ({
        width: element.width, height: element.height, pixels: element.toDataURL(),
      }));
      const initial = await snapshot();
      const box = (await canvas.boundingBox())!;
      await editor.getByRole('button', { name: '矩形', exact: true }).click();
      await page.mouse.move(box.x - 20, box.y - 20);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width + 20, box.y + box.height + 20, { steps: 12 });
      await page.mouse.up();
      const marked = await snapshot();
      expect(marked.width).toBeGreaterThan(initial.width);
      expect(marked.height).toBeGreaterThan(initial.height);
      expect(await canvas.evaluate((element: HTMLCanvasElement) =>
        [...element.getContext('2d')!.getImageData(10, 10, 1, 1).data])).toEqual([255, 255, 255, 255]);
      await editor.getByRole('button', { name: '撤销', exact: true }).click();
      expect(await snapshot()).toEqual(initial);
      await editor.getByRole('button', { name: '重做', exact: true }).click();
      expect(await snapshot()).toEqual(marked);
      const label = `web-${narrow ? 'narrow-dark' : 'wide-light'}`;
      await page.screenshot({ path: info.outputPath(`${label}-expanded.png`) });
      await editor.getByRole('button', { name: '完成', exact: true }).click();
      const output = page.locator('.chat-attachment-preview img');
      await expect(output).toHaveCount(1);
      await expect.poll(() => output.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(marked.width);
      expect(await output.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(marked.height);
      await page.screenshot({ path: info.outputPath(`${label}-saved.png`) });
    });
}
