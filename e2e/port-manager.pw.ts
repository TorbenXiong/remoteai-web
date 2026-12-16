import { expect, test } from '@playwright/test';
import { checkPortList, portCapture } from '../../desktop/e2e/port-manager-checks';
import { computers, provideComputers } from './chat-device-fixture';
import { fixtureUrl, login, navigate, state } from './chat-helpers';

for (const dark of [false, true]) {
  test('manage ports on the selected computer ' + (dark ? 'dark' : 'light'), async ({ page, request }, info) => {
    const mobile = info.project.name === 'mobile';
    page.setDefaultNavigationTimeout(90_000);
    const mode = ['web', info.project.name, dark ? 'dark' : 'light'].join('-');
    if (dark && !mobile) await page.setViewportSize({ width: 940, height: 780 });
    await request.post(fixtureUrl + '/test/reset');
    await provideComputers(page, computers);
    await page.addInitScript(dark => {
      localStorage.setItem('codex-switch.web.theme.v1', dark ? 'dark' : 'light');
      localStorage.setItem('codex-switch:global-font-size', dark ? '18' : '14');
    }, dark);
    await login(page);
    await navigate(page, '发现');
    await expect(page.getByText('欢迎回来', { exact: true })).toHaveCount(0);
    const entry = page.locator('.discovery-ports:visible');
    await expect(entry).toBeVisible();
    await portCapture(page, info, mode + '-discover');
    await entry.click();
    await checkPortList(page, info, mode);
    const ends = (await state(request)).operations.filter(op => op.operation === 'guiPortProcessEnd');
    expect(ends).toHaveLength(1);
    expect(ends[0].target).toMatchObject({ port: 3000, pid: 9452 });
    await entry.click();
    await page.getByRole('region', { name: '端口管理' }).getByRole('button', { name: '选择电脑' }).click();
    await expect(page.getByRole('button', { name: /另一台电脑 在线/ })).toBeVisible();
    await portCapture(page, info, mode + '-choose');
    await page.getByRole('button', { name: /另一台电脑 在线/ }).click();
    await expect(page.getByText('请先在所选电脑上更新 Remote AI，再使用端口管理。')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('table', { name: '端口管理' })).toHaveCount(0);
    await portCapture(page, info, mode + '-legacy');
  });
}
