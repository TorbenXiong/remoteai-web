import { expect, test } from '@playwright/test';
import { prepareAddressPages, verifyAddressDisplay } from '../../desktop/e2e/browser-address-checks';

test.use({ hasTouch: true });

test('opens a pasted Chrome file URL using the file selected on this computer', async ({ page }, info) => {
  const name = '入库包装 页面 #1.html';
  const url = 'file:///C:/Downloads/' + encodeURIComponent(name);
  await page.goto('e2e/web-browser-bookmarks-harness.html');
  const address = page.getByLabel('页面地址', { exact: true });
  await address.fill(url);
  await address.press('Enter');
  await expect(page.getByRole('tab', { name, exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('web-desktop-select-file.png') });
  const choose = page.getByRole('button', { name: '选择文件', exact: true });
  const chooser = page.waitForEvent('filechooser');
  await choose.click();
  await (await chooser).setFiles({ name, mimeType: 'text/html', buffer: Buffer.from(
    '<meta charset="utf-8"><title>入库包装</title><main style="padding:32px;font:16px system-ui">' +
    '<h1>入库包装</h1><p>批次 20261202</p><button onclick="this.textContent=\'已核对\'">核对包装</button></main>') });
  const frame = page.frameLocator('.pm-browser-page:visible iframe');
  await frame.getByRole('button', { name: '核对包装' }).click();
  await expect(frame.getByRole('button', { name: '已核对' })).toBeVisible();
  await expect(address).toHaveValue(url);
  await page.screenshot({ path: info.outputPath('web-desktop-file-open.png') });
  await page.getByRole('button', { name: '刷新', exact: true }).click();
  await expect(frame.getByRole('button', { name: '核对包装' })).toBeVisible();
  await address.fill('file:///C:/Downloads/next.html');
  await address.press('Enter');
  await expect(choose).toBeVisible();
  await page.getByRole('button', { name: '后退', exact: true }).click();
  await expect(address).toHaveValue(url);
  await expect(frame.getByRole('heading', { name: '入库包装' })).toBeVisible();
});

for (const entry of ['desktop-main', 'desktop-sidebar', 'mobile']) for (const enlarged of [false, true]) {
  const mobile = entry === 'mobile';
  const label = `web-${entry}-${enlarged ? 'dark-20px-narrow' : 'light-14px'}`;
  test(label, async ({ page }, info) => {
    await page.setViewportSize({ width: mobile ? (enlarged ? 360 : 390) : (enlarged ? 900 : 1440), height: 900 });
    await prepareAddressPages(page);
    const query = `${entry.endsWith('sidebar') ? 'sidebar=1&' : ''}${enlarged ? 'dark=1&font=20' : ''}`;
    await page.goto(`e2e/web-browser-bookmarks-harness.html?${query}`, { waitUntil: 'domcontentloaded' });
    await verifyAddressDisplay({ page, info, label, mobile });
  });
}
