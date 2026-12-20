import { expect, test, type Locator } from '@playwright/test';

async function scrollDevices(viewport: Locator, touch: boolean) {
  const page = viewport.page();
  const box = (await viewport.boundingBox())!;
  const x = box.x + box.width / 2;
  if (!touch) {
    await page.mouse.move(x, box.y + box.height / 2);
    await page.mouse.wheel(0, 850);
    return;
  }
  const session = await page.context().newCDPSession(page);
  try {
    for (let swipe = 0; swipe < 3; swipe++) {
      const before = await viewport.evaluate(el => el.scrollTop);
      if (await viewport.evaluate(el => el.scrollHeight - el.scrollTop <= el.clientHeight + 1)) break;
      const start = box.y + box.height - 25;
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: start }] });
      for (let step = 1; step <= 8; step++) {
        const y = start - (box.height - 50) * step / 8;
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
      }
      // Finish the drag slowly. Releasing at full speed starts a Chromium fling
      // that consumes the next tap even when the list is already at its edge.
      await page.waitForTimeout(150);
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: box.y + 24 }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBeGreaterThan(before);
    }
  } finally { await session.detach(); }
}

for (const appearance of [{ width: 1280, large: false, dark: false },
  { width: 900, large: true, dark: true },
  { width: 680, large: true, dark: true }, { width: 390, large: false, dark: false },
  { width: 390, large: true, dark: true }]) {
  const label = `web-${appearance.dark ? 'dark' : 'light'}-${appearance.width}`;
  test(`${label} Android access and basic device reference`, async ({ page }) => {
    await page.setViewportSize({ width: appearance.width, height: 900 });
    await page.goto(`e2e/computer-mentions-harness.html?android&${appearance.large ? 'large&dark' : ''}`);
    const editor = page.getByRole('textbox', { name: '聊天消息', exact: true });
    const popup = page.getByRole('menu', { name: '选择设备', exact: true });
    const rows = popup.getByRole('menuitem');
    await editor.fill('#@安卓');
    await expect(rows).toHaveCount(4);
    const viewport = popup.locator('../..');
    expect(await viewport.evaluate(el => ({
      color: getComputedStyle(el).scrollbarColor,
      width: getComputedStyle(el, '::-webkit-scrollbar').width,
      buttons: getComputedStyle(el, '::-webkit-scrollbar-button').display,
      thumb: getComputedStyle(el, '::-webkit-scrollbar-thumb').minHeight,
    }))).toEqual({ color: 'auto', width: '8px', buttons: 'none', thumb: '36px' });
    await expect(popup.locator('.lucide-smartphone')).toHaveCount(4);
    await expect(rows.filter({ hasText: '随身手机' })).toContainText('基础模式 · 执行系统命令需开启 Wi-Fi 调试');
    await expect(rows.filter({ hasText: 'Pixel 9' })).toContainText('Wi-Fi 调试已连接');
    await expect(rows.filter({ hasText: '测试手机' })).toContainText('Root 模式');
    await expect(rows.last()).toHaveAttribute('disabled', '');
    expect(await rows.evaluateAll(nodes => nodes.every(row =>
      row.scrollWidth <= row.clientWidth + 1 && Array.from(row.querySelectorAll('small')).every(el =>
        el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)))).toBe(true);
    const path = `../../.codex-tmp/computer-mentions/${label}-android`;
    await page.screenshot({ path: `${path}.png` });
    await editor.fill('#@');
    await expect(rows).toHaveCount(7);
    expect(await viewport.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await scrollDevices(viewport, appearance.width === 390);
    await expect(rows.last()).toBeInViewport({ ratio: 0.95 });
    await page.screenshot({ path: `${path}-end.png` });
    await editor.fill('#@basic');
    await expect(rows).toHaveCount(1);
    expect(await viewport.evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true);
    await page.screenshot({ path: `${path}-basic.png` });
    if (appearance.width === 390) await rows.first().tap();
    else if (appearance.large) await rows.first().click();
    else await editor.press('Enter');
    await expect(page.getByText('#@随身手机', { exact: true })).toBeVisible();
    await editor.fill('#@adb');
    await expect(rows).toHaveCount(1);
    if (appearance.width === 390) await rows.first().tap();
    else await rows.first().click();
    await expect(page.getByText('#@Pixel 9', { exact: true })).toBeVisible();
    await expect(page.locator('.lucide-smartphone')).toHaveCount(2);
    await editor.fill('查看设备状态');
    await page.screenshot({ path: `${path}-selected.png` });
    await page.getByRole('button', { name: '发送消息', exact: true }).click();
    await expect(page.locator('body')).toHaveAttribute('data-sent');
    const input = JSON.parse((await page.locator('body').getAttribute('data-sent'))!);
    expect(input.attachments).toEqual([
      { kind: 'computer', name: '随身手机', path: 'remote-computer://phone-basic' },
      { kind: 'computer', name: 'Pixel 9', path: 'remote-computer://phone-adb' },
    ]);
  });
  test(`${label} computer candidates filter, select and send`, async ({ page }) => {
    await page.setViewportSize({ width: appearance.width, height: 900 });
    await page.goto(`e2e/computer-mentions-harness.html?${appearance.large ? 'large&' : ''}${appearance.dark ? 'dark' : ''}`);
    const editor = page.getByRole('textbox', { name: '聊天消息', exact: true });
    if (appearance.width >= 861) {
      await expect(editor).toHaveAttribute('placeholder', /#@ 引用设备/);
      await page.locator('.chat-composer').screenshot({
        path: `../../.codex-tmp/computer-mentions/${label}-placeholder.png`,
      });
    } else {
      await expect(editor).toHaveAttribute('placeholder', '% 引用文件，@ 引用对话…');
    }
    const prefix = appearance.large ? '＃＠' : '#@';
    await editor.fill(prefix);
    const popup = page.getByRole('menu', { name: '选择设备', exact: true });
    await expect(popup.getByRole('menuitem')).toHaveCount(3);
    expect((await popup.locator('..').boundingBox())!.width).toBeLessThanOrEqual(400);
    await page.screenshot({ path: `../../.codex-tmp/computer-mentions/${label}-candidates.png` });
    await editor.fill(`${prefix}开发`); await expect(popup.getByRole('menuitem')).toHaveCount(1);
    if (appearance.large) await popup.getByRole('menuitem').first().click();
    else await editor.press('Enter');
    await expect(page.getByText('#@开发电脑', { exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toHaveAttribute('data-sent');
    await page.screenshot({ path: `../../.codex-tmp/computer-mentions/${label}-selected.png` });
    await editor.fill('检查磁盘空间');
    await page.getByRole('button', { name: '发送消息', exact: true }).click();
    const input = JSON.parse((await page.locator('body').getAttribute('data-sent'))!);
    expect(input.attachments).toEqual([{ kind: 'computer', name: '开发电脑', path: 'remote-computer://dev-pc-01' }]);
  });
}
