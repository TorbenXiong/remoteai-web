import { expect, test, type Locator } from '@playwright/test';

async function checkNotice(message: Locator, mobile: boolean, scale = 1) {
  const layout = await message.evaluate(element => {
    const text = element.getBoundingClientRect();
    const container = element.parentElement!.getBoundingClientRect();
    const stage = element.closest('.rd-stage')!.getBoundingClientRect();
    const button = element.parentElement!.querySelector('button')!.getBoundingClientRect();
    const style = getComputedStyle(element);
    const range = document.createRange(); range.selectNodeContents(element);
    const glyphs = Array.from(range.getClientRects());
    return { width: text.width, height: text.height, lineHeight: parseFloat(style.lineHeight),
      fontSize: parseFloat(style.fontSize), cardWidth: container.width, available: stage.width,
      padding: parseFloat(style.paddingTop) + parseFloat(style.paddingBottom),
      complete: glyphs.every(rect => rect.left >= text.left && rect.right <= text.right
        && rect.top >= text.top && rect.bottom <= text.bottom),
      separate: text.bottom <= button.top,
      contained: text.top >= container.top && text.bottom <= container.bottom && button.bottom <= container.bottom,
      onscreen: container.left >= stage.left && container.right <= stage.right
        && container.top >= stage.top && container.bottom <= stage.bottom };
  });
  expect(layout.fontSize).toBeCloseTo(14 * scale, 1);
  expect(layout.lineHeight).toBeGreaterThanOrEqual(22);
  expect(layout.padding).toBe(4);
  expect(Math.ceil(layout.height)).toBeGreaterThanOrEqual(layout.lineHeight + layout.padding);
  expect(layout.width).toBeLessThanOrEqual(400);
  if (mobile) expect(layout.cardWidth).toBeCloseTo(Math.min(400, layout.available - 24), 1);
  expect(layout.contained).toBe(true);
  expect(layout.complete).toBe(true);
  expect(layout.separate).toBe(true);
  expect(layout.onscreen).toBe(true);
}

for (const scenario of ['connecting', 'reconnecting', 'permission'] as const) {
  test(`keeps ${scenario} status text and its action fully visible`, async ({ page }, info) => {
    if (scenario === 'connecting') await page.addInitScript(() => {
      RTCPeerConnection.prototype.createOffer = () => new Promise(() => undefined);
    });
    if (scenario === 'reconnecting') await page.addInitScript(() => {
      RTCPeerConnection.prototype.createOffer = () => Promise.reject(new Error('Desktop unavailable'));
    });
    await page.goto(`e2e/remote-desktop-harness.html${scenario === 'permission' ? '?macos&permissions' : ''}`);
    await page.getByRole('button', { name: '打开工具', exact: true }).click();
    await page.getByRole('button', { name: '远程桌面', exact: true }).click();
    const message = page.locator('.rd-status > span');
    const messages = { connecting: '正在连接桌面…', reconnecting: '连接已断开，正在重连…', permission: '请在 Mac 上允许屏幕录制' };
    await expect(message).toContainText(messages[scenario]);
    await expect(page.locator('.rd-status button')).toHaveText(scenario === 'permission' ? '检查授权' : '重新连接');
    const mobile = !!info.project.use.isMobile;
    await checkNotice(message, mobile);
    await page.screenshot({ path: info.outputPath(`${scenario}-status.png`) });
    if (mobile) {
      await page.evaluate(() => document.documentElement.style.setProperty('--app-font-scale', '1.3'));
      await checkNotice(message, true, 1.3);
      await page.screenshot({ path: info.outputPath(`${scenario}-status-large.png`) });
    }
    await page.getByRole('button', { name: '关闭', exact: true }).click();
  });
}
