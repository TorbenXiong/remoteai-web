import { expect, test } from '@playwright/test';
import { login, navigate, screenshot } from './chat-helpers';

test.beforeEach(async ({ page }) => {
  // The first navigation can include a cold Vite transform of the standalone Web workspace.
  page.setDefaultNavigationTimeout(90_000);
  await login(page);
  await navigate(page, '发现');
});

test('Discover adapts the number of entries per row to the viewport', async ({ page }, info) => {
  const cards = page.locator('.discovery-list:visible .discovery-row');
  await expect(cards.first()).toBeVisible();
  const sizes = info.project.name === 'mobile' ? [[390, 1], [860, 1]]
    : [[861, 4], [1279, 4], [1280, 5], [1599, 5], [1600, 6], [1920, 6]];
  for (const [width, columns] of sizes) {
    await page.setViewportSize({ width, height: 900 });
    const firstRow = await cards.evaluateAll(items => {
      const tops = items.map(item => item.getBoundingClientRect().top);
      return tops.filter(top => top === tops[0]).length;
    });
    expect(firstRow, `viewport ${width}px`).toBe(columns);
  }
});

test('Discover pins control desktop shortcuts and preserve phone navigation', async ({ page }, info) => {
  const gallery = page.locator('.discovery-page:visible');
  if (info.project.name === 'mobile') {
    await expect(gallery.locator('button[aria-pressed]')).toHaveCount(0);
    await expect(gallery.getByRole('button')).toHaveCount(13);
    await expect(gallery.getByRole('button', { name: '表格', exact: true })).toBeVisible();
    await expect(gallery.getByRole('button', { name: '画板', exact: true })).toBeVisible();
    await expect(gallery.getByRole('button', { name: '端口管理', exact: true })).toBeVisible();
    await expect(gallery.getByRole('button', { name: '邮箱', exact: true })).toBeVisible();
    await gallery.getByRole('button', { name: '2FA', exact: true }).click();
    await page.getByRole('button', { name: '返回发现', exact: true }).click();
    await screenshot(page, info, 'web-phone-discover');
    return;
  }
  const sidebar = page.locator('.desktop-sidebar nav');
  const shortcut = sidebar.getByRole('button', { name: '2FA', exact: true });
  const group = gallery.getByRole('group', { name: '2FA' });
  const pin = group.locator('button[aria-pressed]');
  await expect(shortcut).toHaveCount(0);
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await expect(shortcut).toBeVisible();
  await screenshot(page, info, 'web-desktop-pinned');
  await page.reload();
  await navigate(page, '发现');
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await shortcut.click();
  await expect(shortcut).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: '返回发现', exact: true }).click();
  await pin.press('Enter');
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await expect(shortcut).toHaveCount(0);
  await screenshot(page, info, 'web-desktop-unpinned');

  await page.setViewportSize({ width: 980, height: 640 });
  for (const tool of await gallery.getByRole('group').all()) {
    const add = tool.getByRole('button', { name: '添加到侧栏', exact: true });
    if (await add.count()) await add.click();
  }
  await expect(gallery).toBeVisible();
  await expect(gallery.locator('button[aria-pressed="true"]')).toHaveCount(12);
  await expect(sidebar.getByRole('button', { name: '画板', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('button', { name: '表格', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('button', { name: '邮箱', exact: true })).toBeVisible();
  await expect.poll(() => sidebar.evaluate(nav => nav.scrollHeight > nav.clientHeight)).toBe(true);
  await sidebar.hover();
  await page.mouse.wheel(0, 700);
  await expect(sidebar.getByRole('button', { name: '下载管理' })).toBeInViewport();
  await expect(page.locator('.sidebar-profile')).toBeInViewport();
});
