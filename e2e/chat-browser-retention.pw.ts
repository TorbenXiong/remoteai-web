import { expect, test } from '@playwright/test';
import { connect, fixtureUrl, login, navigate, openChatList, screenshot, state } from './chat-helpers';

for (const mode of ['light', 'dark']) {
  test(`keeps chat messages and reading position when returning from the browser (${mode})`,
    async ({ page, request }, info) => {
      await page.addInitScript(mode => localStorage.setItem('codex-switch.web.theme.v1', mode), mode);
      await request.post(`${fixtureUrl}/test/reset`);
      await login(page);
      await connect(page);
      await request.post(`${fixtureUrl}/test/sidebar`, { data: { action: 'history-pages' } });
      await openChatList(page);
      await page.getByRole('button', { name: '移动端聊天体验', exact: true }).click();
      const items = page.locator('[data-message-id]');
      await expect(items).toHaveCount(10);
      const history = page.locator('.chat-messages');
      await page.getByRole('textbox', { name: '聊天消息' }).fill('回来继续编辑');
      await history.evaluate(node => { node.scrollTop = Math.max(1, (node.scrollHeight - node.clientHeight) / 2); });
      const scrollTop = await history.evaluate(node => node.scrollTop);
      const ids = await items.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-message-id')));
      const connections = (await state(request)).mobileConnections;
      await screenshot(page, info, `web-${info.project.name}-${mode}-chat-before-browser`);
      await navigate(page, '浏览器');
      await expect(page.locator('.browser-main-page')).toBeVisible();
      // Offscreen rows may release their DOM contents, but the history and row identities must survive.
      await expect(items).toHaveCount(10);
      expect(await items.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-message-id')))).toEqual(ids);
      await screenshot(page, info, `web-${info.project.name}-${mode}-browser`);
      await request.post(`${fixtureUrl}/test/history-delay`, { data: { milliseconds: 5000 } });
      await navigate(page, '聊天');
      await expect(page.getByText('正在加载聊天记录…', { exact: true })).toHaveCount(0);
      await expect(items).toHaveCount(10);
      await expect(page.getByText('历史消息 28', { exact: true })).toBeVisible();
      expect(await history.evaluate(node => node.scrollTop)).toBeCloseTo(scrollTop, 0);
      await expect(page.getByRole('textbox', { name: '聊天消息' })).toHaveValue('回来继续编辑');
      expect((await state(request)).mobileConnections).toBe(connections);
      await screenshot(page, info, `web-${info.project.name}-${mode}-chat-returned-during-refresh`);
      await request.post(`${fixtureUrl}/test/history-delay`, { data: { milliseconds: 0 } });
    });
}
