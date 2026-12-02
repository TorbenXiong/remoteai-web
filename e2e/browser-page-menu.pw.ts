import { expect, test } from '@playwright/test';

for (const dark of [false, true]) {
  test(`web preview menu: ${dark ? 'dark narrow 20px' : 'light wide 14px'}`, async ({ page }, info) => {
    await page.setViewportSize({ width: dark ? 850 : 1440, height: 900 });
    await page.goto(`e2e/browser-page-menu-harness.html?mode=web${dark ? '&dark' : ''}`);
    await page.getByRole('button', { name: '打开网页', exact: true }).click();
    const preview = page.locator('.website-browser-stream');
    await preview.click({ button: 'right' });
    const menu = page.getByRole('menu', { name: '标签页操作' });
    await expect(menu.getByRole('menuitem')).toHaveText(['标注并引用', '复制图片', '下载图片']);
    const annotate = menu.getByRole('menuitem', { name: '标注并引用', exact: true });
    await annotate.hover();
    const label = `web-${dark ? 'dark-narrow-20px' : 'light-wide-14px'}`;
    await page.screenshot({ path: info.outputPath(`${label}-menu.png`) });
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    const bounds = (await preview.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart',
      touchPoints: [{ x: bounds.x + 55, y: bounds.y + bounds.height / 2 }] });
    await expect(menu).toBeVisible();
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await touch.detach();
    await annotate.click();
    const editor = page.frameLocator('iframe[title="图片标注"]');
    const done = editor.getByRole('button', { name: '完成', exact: true });
    await expect(done).toBeEnabled();
    await page.screenshot({ path: info.outputPath(`${label}-editor.png`) });
    await done.click();
    await expect(page.locator('[aria-label="图片附件"] img')).toHaveCount(1);
    await expect(page.getByRole('textbox', { name: '消息', exact: true })).toHaveValue('请查看标注的位置');
    await expect(page.getByTestId('references')).toHaveText('1');
    await page.screenshot({ path: info.outputPath(`${label}-draft.png`) });
  });
}
