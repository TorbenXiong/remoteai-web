import { expect, test } from '@playwright/test';
import { computers, provideComputers } from './chat-device-fixture';
import { connect, fixtureUrl, login, navigate, screenshot } from './chat-helpers';

test('Discover keeps the volume and the end of a long folder path visible', async ({ page, request }) => {
  await request.post(fixtureUrl + '/test/reset');
  await provideComputers(page, computers);
  await login(page); await connect(page); await navigate(page, '发现');
  await page.getByRole('button', { name: '文件浏览', exact: true }).click();
  const files = page.locator('.mobile-files');
  await expect(files.getByRole('heading', { name: '文件浏览' })).toHaveCount(0);
  const open = (name: string) => files.locator('.files-entry').filter({ hasText: name }).click();
  await files.getByRole('button', { name: '选择电脑' }).click();
  await page.getByRole('button', { name: /我的工作电脑.*在线/ }).click();
  await open('F:'); await open('projects');
  await files.getByRole('button', { name: '排序' }).click();
  await files.getByRole('button', { name: '平铺', exact: true }).click();
  await expect(files.locator('.tiles')).toBeVisible();
  await files.getByRole('button', { name: '在当前文件夹中搜索' }).click();
  await files.getByRole('searchbox').fill('用于验证');
  await expect(files.locator('.files-entry')).toHaveCount(1);
  await open('用于验证');
  const path = files.locator('.files-path');
  await expect(path).toHaveText(/^F:\/projects\/用于验证.+项目名称$/);
  expect(await path.locator('span').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  await files.getByRole('button', { name: '向上一级' }).click();
  await expect(path).toHaveText('F:/projects');
  await files.getByRole('button', { name: '选择电脑' }).click();
  await page.getByRole('button', { name: '另一台电脑 在线' }).click();
  await expect(files.getByRole('button', { name: '选择电脑' })).toContainText('另一台电脑');
  await expect(path).toHaveText('此电脑');
  await expect(files.locator('.files-entry').filter({ hasText: 'F:' })).toBeVisible();
});

for (const mode of ['light', 'dark'] as const) {
  test(`mobile Discover entries return and reopen in ${mode} mode`, async ({ page, request }, info) => {
    await request.post(`${fixtureUrl}/test/reset`);
    await page.route('**/sync/ssh-profiles**', route => route.fulfill({ json: [] }));
    await login(page);
    await connect(page);
    await page.evaluate(theme => window.dispatchEvent(new StorageEvent('storage', {
      key: 'codex-switch.web.theme.v1', newValue: theme,
    })), mode);
    await navigate(page, '发现');
    const list = page.locator('.discovery-list');
    const entries = await list.locator('button').allTextContents();
    expect(entries).toHaveLength(7);
    for (const [index, label] of entries.entries()) {
      for (let repeat = 0; repeat < 2; repeat++) {
        await list.getByRole('button', { name: label.trim(), exact: true }).click();
        const back = page.getByRole('button', {
          name: label.trim() === 'Token 汇总' ? '返回上一层' : '返回发现', exact: true,
        });
        await expect(back).toBeVisible();
        if (!repeat) await screenshot(page, info, `web-mobile-${mode}-${index}-open`);
        await back.click();
        await expect(back).toBeHidden();
        await expect(list).toBeVisible();
        await expect(list.locator('button')).toHaveCount(7);
      }
    }
    await screenshot(page, info, `web-mobile-${mode}-returned-discover`);
  });
}
