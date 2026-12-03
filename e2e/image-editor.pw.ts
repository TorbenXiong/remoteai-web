import { expect, test, type Page } from '@playwright/test';

const editor = (page: Page) => page.frameLocator('iframe');
const snapshot = (page: Page) => editor(page).locator('canvas')
  .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

async function redoAction(page: Page) {
  const redo = editor(page).getByRole('button', { name: '重做', exact: true });
  if (await redo.isVisible()) await redo.click();
  else await editor(page).getByRole('button', { name: '撤销', exact: true }).press('Control+Shift+z');
}

async function stroke(page: Page) {
  const bounds = await editor(page).locator('canvas').boundingBox();
  if (!bounds) throw new Error('Missing canvas');
  await page.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.8, bounds.y + bounds.height * 0.6, { steps: 12 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.goto('e2e/image-editor-harness.html');
  await expect(editor(page).getByRole('button', { name: '完成', exact: true })).toBeEnabled();
});

test('erases annotations without changing the photo and supports undoable reset', async ({ page }) => {
  const clean = await snapshot(page);
  await stroke(page);
  const marked = await snapshot(page);
  expect(marked).not.toBe(clean);
  await editor(page).getByRole('button', { name: '橡皮擦', exact: true }).click();
  await stroke(page);
  expect(await snapshot(page)).toBe(clean);
  await editor(page).getByRole('button', { name: '撤销', exact: true }).click();
  expect(await snapshot(page)).toBe(marked);
  await editor(page).getByRole('button', { name: '重置', exact: true }).click();
  expect(await snapshot(page)).toBe(clean);
  await editor(page).getByRole('button', { name: '撤销', exact: true }).click();
  expect(await snapshot(page)).toBe(marked);
  await redoAction(page);
  expect(await snapshot(page)).toBe(clean);
  const original = await page.getByRole('img', { name: '保存的图片' }).getAttribute('src');
  await editor(page).getByRole('button', { name: '完成', exact: true }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('img', { name: '保存的图片' })).toHaveAttribute('src', original!);
});

test('adds text, custom colors and mosaic to the saved photo', async ({ page }) => {
  const clean = await snapshot(page);
  await editor(page).getByRole('button', { name: '自定义颜色', exact: true }).click();
  const colorDialog = editor(page).getByRole('dialog', { name: '自定义颜色', exact: true });
  await colorDialog.getByRole('textbox', { name: '颜色值' }).fill('#a12be4');
  await colorDialog.getByRole('button', { name: '使用颜色' }).click();
  await expect(editor(page).getByRole('button', { name: '自定义颜色' })).toHaveAttribute('aria-pressed', 'true');
  await editor(page).getByRole('button', { name: '文字', exact: true }).click();
  await editor(page).locator('canvas').click();
  const textInput = editor(page).getByRole('textbox', { name: '标注文字' });
  await textInput.fill('重点\nReview this');
  if (await editor(page).locator('#text-done').isVisible()) await editor(page).locator('#text-done').click();
  else await textInput.press('Enter');
  const text = await snapshot(page);
  expect(text).not.toBe(clean);
  await editor(page).getByRole('button', { name: '马赛克', exact: true }).click();
  const width = editor(page).getByRole('slider', { name: '画笔粗细' });
  if (await width.isVisible()) { await width.focus(); await width.press('End'); }
  else await editor(page).getByRole('button', { name: '很粗', exact: true }).click();
  await stroke(page);
  const mosaic = await snapshot(page);
  expect(mosaic).not.toBe(text);
  await editor(page).getByRole('button', { name: '撤销', exact: true }).click();
  expect(await snapshot(page)).toBe(text);
  await redoAction(page);
  expect(await snapshot(page)).toBe(mosaic);
  await editor(page).getByRole('button', { name: '完成', exact: true }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('img', { name: '保存的图片' })).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
});

test('cancels inline text without closing the image editor', async ({ page }) => {
  const clean = await snapshot(page);
  await editor(page).getByRole('button', { name: '文字', exact: true }).click();
  await editor(page).locator('canvas').click();
  await editor(page).getByRole('textbox', { name: '标注文字' }).fill('Discard this');
  await page.keyboard.press('Escape');
  await expect(editor(page).getByRole('textbox', { name: '标注文字' })).not.toBeVisible();
  await expect(editor(page).getByRole('button', { name: '完成', exact: true })).toBeEnabled();
  expect(await snapshot(page)).toBe(clean);
});

test('undoes one action per shortcut press and leaves text undo in the inline input', async ({ page }) => {
  const clean = await snapshot(page);
  await stroke(page);
  const first = await snapshot(page);
  await editor(page).getByRole('button', { name: '蓝色', exact: true }).click();
  await stroke(page);
  expect(await snapshot(page)).not.toBe(first);
  await page.keyboard.down('Control');
  await page.keyboard.down('z');
  expect(await snapshot(page)).toBe(first);
  await page.keyboard.down('z');
  expect(await snapshot(page)).toBe(first);
  await page.keyboard.up('z');
  await page.keyboard.up('Control');
  await page.keyboard.press('Control+z');
  expect(await snapshot(page)).toBe(clean);
  await redoAction(page);
  expect(await snapshot(page)).toBe(first);
  await page.keyboard.press('Meta+z');
  expect(await snapshot(page)).toBe(clean);
  await stroke(page);
  const marked = await snapshot(page);
  await editor(page).getByRole('button', { name: '文字', exact: true }).click();
  await editor(page).locator('canvas').click();
  const text = editor(page).getByRole('textbox', { name: '标注文字' });
  await text.pressSequentially('Undo this text');
  await text.press('Control+z');
  // Mobile keyboards can group undo by character; it must stay inside the text edit.
  await expect(text).not.toHaveValue('Undo this text');
  await page.keyboard.press('Escape');
  expect(await snapshot(page)).toBe(marked);
  await editor(page).getByRole('button', { name: '重置', exact: true }).click();
  expect(await snapshot(page)).toBe(clean);
  await page.keyboard.press('Control+z');
  expect(await snapshot(page)).toBe(marked);
});

async function expectLayoutFits(page: Page) {
  const frame = page.locator('iframe');
  const viewport = page.viewportSize()!;
  const bounds = (await frame.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
  const clipped = await editor(page).locator('body').evaluate(body => {
    const view = body.ownerDocument.defaultView!;
    return [...body.querySelectorAll('button, input[type="range"], canvas, #notice')].filter(element => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const panel = element.closest('.editor-panel')?.getBoundingClientRect();
      if (panel && (rect.top < panel.top || rect.bottom > panel.bottom + 1)) return true;
      return rect.left < 0 || rect.top < 0 || rect.right > view.innerWidth + 1 || rect.bottom > view.innerHeight + 1;
    }).map(element => element.id || element.getAttribute('aria-label') || element.textContent);
  });
  expect(clipped).toEqual([]);
  const canvas = (await editor(page).locator('canvas').boundingBox())!;
  expect(canvas.width).toBeGreaterThan(50);
  expect(canvas.height).toBeGreaterThan(50);
  const stage = (await editor(page).locator('#stage').boundingBox())!;
  expect(canvas.x).toBeGreaterThanOrEqual(stage.x);
  expect(canvas.y).toBeGreaterThanOrEqual(stage.y);
  expect(canvas.x + canvas.width).toBeLessThanOrEqual(stage.x + stage.width + 1);
  expect(canvas.y + canvas.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
}

test('keeps the photo and every control visible on phones, landscape and short PC windows', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Run the viewport matrix once');
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [667, 375], [844, 390],
    [768, 600], [1024, 600], [1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    for (const shape of ['', '?wide']) {
      await page.goto(`e2e/image-editor-harness.html${shape}`);
      await expect(editor(page).getByRole('button', { name: '完成', exact: true })).toBeEnabled();
      await expectLayoutFits(page);
    }
    await page.goto('e2e/image-editor-harness.html');
    await expect(editor(page).getByRole('button', { name: '完成', exact: true })).toBeEnabled();
    await page.screenshot({ path: info.outputPath(`editor-${width}x${height}.png`) });
  }
});

test('fits English controls in a narrow phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('e2e/image-editor-harness.html?english');
  await expect(editor(page).getByRole('button', { name: 'Done', exact: true })).toBeEnabled();
  await expectLayoutFits(page);
  await expect(editor(page).getByRole('button', { name: 'Reset', exact: true })).toBeVisible();
});

test('preserves annotations and settings when switching between PC and phone layouts', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Run the resize regression once');
  const tools = editor(page);
  await expect(tools.getByRole('button', { name: '圆形', exact: true })).toBeVisible();
  const panel = (await tools.locator('.editor-panel').boundingBox())!;
  const stage = (await tools.locator('#stage').boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(stage.y + stage.height);
  await tools.getByRole('slider', { name: '画笔粗细' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tools.locator('#stroke-width-value')).toHaveText('5 px');
  await stroke(page);
  const marked = await snapshot(page);
  await tools.getByRole('button', { name: '放大图片' }).click();
  await tools.getByRole('button', { name: '拖动图片' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(tools.getByRole('button', { name: '拖动图片', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(tools.getByRole('button', { name: '圆形', exact: true })).toBeVisible();
  expect(await snapshot(page)).toBe(marked);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(tools.getByRole('slider', { name: '画笔粗细' })).toHaveValue('5');
  await expect(tools.locator('#zoom-value')).toHaveText('125%');
  expect(await snapshot(page)).toBe(marked);
  await tools.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await snapshot(page)).not.toBe(marked);
});

async function cropFromCorner(page: Page) {
  const tools = editor(page);
  await tools.getByRole('button', { name: '裁剪', exact: true }).click();
  const handle = (await tools.locator('[data-crop-handle="se"]').boundingBox())!;
  const canvas = (await tools.locator('canvas').boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width * 0.7, canvas.y + canvas.height * 0.65, { steps: 10 });
  await page.mouse.up();
}

test('crops the photo and annotations together, with move, cancel, reset, undo and redo', async ({ page }, info) => {
  const tools = editor(page);
  const label = `${info.project.name}-web-light`;
  const dimensions = () => tools.locator('canvas').evaluate((node: HTMLCanvasElement) => [node.width, node.height]);
  const original = await dimensions();
  const clean = await snapshot(page);
  await stroke(page);
  const marked = await snapshot(page);
  await cropFromCorner(page);
  await expect(tools.getByRole('button', { name: '完成', exact: true })).toBeDisabled();
  await expect(tools.getByRole('button', { name: '画笔', exact: true })).toBeDisabled();
  const selection = tools.locator('#crop-selection');
  const before = (await selection.boundingBox())!;
  await tools.locator('#crop-move').press('Shift+ArrowRight');
  expect((await selection.boundingBox())!.x).toBeGreaterThan(before.x);
  await page.screenshot({ path: info.outputPath(`${label}-crop.png`) });
  await page.keyboard.press('Escape');
  expect(await snapshot(page)).toBe(marked);
  await expect(tools.locator('#crop-overlay')).toBeHidden();
  await cropFromCorner(page);
  await tools.getByRole('button', { name: '完成裁剪', exact: true }).click();
  const croppedSize = await dimensions();
  expect(croppedSize[0]).toBeLessThan(original[0]);
  expect(croppedSize[1]).toBeLessThan(original[1]);
  const cropped = await snapshot(page);
  await tools.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await snapshot(page)).toBe(marked);
  await redoAction(page);
  expect(await snapshot(page)).toBe(cropped);
  await tools.getByRole('button', { name: '重置', exact: true }).click();
  expect(await snapshot(page)).toBe(clean);
  await tools.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await snapshot(page)).toBe(cropped);
  await page.screenshot({ path: info.outputPath(`${label}-cropped.png`) });
  await tools.getByRole('button', { name: '完成', exact: true }).click();
  const saved = page.getByRole('img', { name: '保存的图片' });
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect.poll(() => saved.evaluate((node: HTMLImageElement) => [node.naturalWidth, node.naturalHeight]))
    .toEqual(croppedSize);
});

test('shows five icon actions and keeps crop controls reachable in dark, enlarged and landscape layouts',
  async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Run the touch viewport matrix once');
    for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.goto('e2e/image-editor-harness.html?dark&large');
      const tools = editor(page);
      await expect(tools.locator('#done')).toBeEnabled();
      const actions = await tools.locator('#cancel, #reset, #undo, #crop, #done').evaluateAll(buttons =>
        buttons.map(button => {
          const rect = button.getBoundingClientRect();
          const style = getComputedStyle(button);
          const text = [...button.querySelectorAll('span')].filter(span => span.getBoundingClientRect().width > 1)
            .map(span => span.innerText.trim()).join('');
          return { id: button.id, x: rect.x, y: rect.y, text,
            color: style.color, background: style.backgroundColor };
        }).sort((a, b) => a.x - b.x));
      expect(actions.map(action => action.id)).toEqual(['cancel', 'reset', 'undo', 'crop', 'done']);
      expect(new Set(actions.map(action => action.y)).size).toBe(1);
      expect(actions.every(action => !action.text && action.background === 'rgba(0, 0, 0, 0)')).toBe(true);
      expect(actions[4].color).not.toBe(actions[0].color);
      const gaps = await tools.locator('.editor-panel').evaluate(panel => {
        const rows = [...panel.children].filter(row => ['SECTION', 'DIV'].includes(row.tagName))
          .map(row => row.getBoundingClientRect());
        return rows.slice(1).map((row, index) => row.top - rows[index].bottom);
      });
      expect(gaps).toEqual([8, 8, 8]);
      await page.screenshot({ path: info.outputPath(`mobile-web-dark-large-${width}-ready.png`) });
      await tools.locator('#crop').click();
      await expectLayoutFits(page);
      await page.screenshot({ path: info.outputPath(`mobile-web-dark-large-${width}-crop.png`) });
      // Cropping without any annotations still exports the selected area.
      await tools.locator('[data-crop-handle="e"]').press('Shift+ArrowLeft');
      await tools.locator('#crop-apply').click();
      await tools.locator('#done').click();
      await expect(page.locator('iframe')).toHaveCount(0);
      const saved = page.getByRole('img', { name: '保存的图片' });
      await expect.poll(() => saved.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeLessThan(600);
    }
  });
