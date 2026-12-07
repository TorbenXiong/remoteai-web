import { expect, test } from '@playwright/test';

for (const appearance of [{ width: 1280, large: false, dark: false },
  { width: 900, large: true, dark: true },
  { width: 680, large: true, dark: true }, { width: 390, large: false, dark: false },
  { width: 390, large: true, dark: true }]) {
  const label = `web-${appearance.dark ? 'dark' : 'light'}-${appearance.width}`;
  test(`${label} computer candidates filter, select and send`, async ({ page }) => {
    await page.setViewportSize({ width: appearance.width, height: 900 });
    await page.goto(`e2e/computer-mentions-harness.html?${appearance.large ? 'large&' : ''}${appearance.dark ? 'dark' : ''}`);
    const editor = page.getByRole('textbox', { name: '聊天消息', exact: true });
    if (appearance.width >= 861) {
      await expect(editor).toHaveAttribute('placeholder', /#@ 引用其他电脑/);
      await page.locator('.chat-composer').screenshot({
        path: `../../.codex-tmp/computer-mentions/${label}-placeholder.png`,
      });
    } else {
      await expect(editor).toHaveAttribute('placeholder', '% 引用文件，@ 引用对话…');
    }
    const prefix = appearance.large ? '＃＠' : '#@';
    await editor.fill(prefix);
    const popup = page.getByRole('menu', { name: '选择电脑', exact: true });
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
