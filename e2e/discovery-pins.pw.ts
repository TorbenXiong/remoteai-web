import { expect, test } from '@playwright/test';
import { login, navigate, screenshot } from './chat-helpers';

test.beforeEach(async ({ page }) => {
  // The first navigation can include a cold Vite transform of the standalone Web workspace.
  page.setDefaultNavigationTimeout(90_000);
  await login(page);
  await navigate(page, '发现');
});

test('only list activations report one click and navigation works on legacy servers', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  const clicks: unknown[] = [];
  await page.route('**/api/v1/discovery/clicks', async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.continue();
    expect(request.method()).toBe('POST');
    expect(Boolean(request.headers().authorization)).toBe(true);
    clicks.push(request.postDataJSON());
    await route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } });
  });
  const gallery = page.locator('.discovery-page:visible');
  const card = gallery.getByRole('button', { name: '2FA', exact: true });
  const back = page.getByRole('button', { name: '返回发现', exact: true });
  if (!mobile) {
    const group = gallery.getByRole('group', { name: '2FA', exact: true });
    await group.locator('button[aria-pressed]').click();
    await page.locator('.desktop-sidebar nav').getByRole('button', { name: '2FA', exact: true }).click();
    await back.click();
    await card.click({ button: 'right' });
    await page.getByRole('menuitem').filter({ hasText: '从侧栏移除' }).click();
  }
  expect(clicks).toEqual([]);
  await screenshot(page, info, mobile ? 'web-phone-list' : 'web-desktop-list');
  const event = { card: 'totp', platform: mobile ? 'web-mobile' : 'web-desktop' };
  for (let count = 1; count <= 2; count++) {
    if (mobile) await card.tap();
    else await card.press('Enter');
    await expect(back).toBeVisible();
    await expect.poll(() => clicks).toEqual(Array(count).fill(event));
    if (count === 1) await screenshot(page, info, mobile ? 'web-phone-totp' : 'web-desktop-totp');
    await back.click();
    await expect(card).toBeVisible();
  }
  expect(clicks).toEqual([event, event]);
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

test('Discover keeps the phone list aligned and scrollable without a scrollbar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Desktop uses a grid of cards.');
  await page.setViewportSize({ width: 320, height: 640 });
  const pane = page.locator('[data-primary-page="discover"]');
  const rows = pane.locator('.discovery-row');
  await expect(rows.first()).toBeVisible();
  const names = await rows.evaluateAll(items => items.map(item => item.getAttribute('aria-label')));
  expect(names.slice(0, 4)).toEqual(['在线交流', '下载管理', '2FA', '邮箱']);
  const spacing = await rows.evaluateAll(items => items.map(item => {
    const row = item.getBoundingClientRect();
    const icon = item.querySelector('svg')!.getBoundingClientRect();
    const label = item.querySelector(':scope > span:last-of-type')!.getBoundingClientRect();
    const arrow = item.querySelector('.discovery-chevron')!.getBoundingClientRect();
    return [icon.left - row.left, label.left - icon.right, row.right - arrow.right, row.height];
  }));
  for (const distances of spacing) expect(distances).toEqual([8, 4, 8, 48]);
  await expect(rows.first()).toHaveCSS('padding', '6px 8px');
  await expect(pane).toHaveCSS('scrollbar-width', 'none');
  await expect(rows.last()).not.toBeInViewport();
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last()).toBeInViewport({ ratio: 1 });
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
