import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { connect, fixtureUrl, login, navigate, screenshot, state } from './chat-helpers';

const badgeCount = (page: Page) => page.evaluate(() =>
  (window as unknown as { badgeCounts: number[] }).badgeCounts.at(-1));

test('combines chat and private unread counts, excludes group messages, and clears on read and sign-out',
  async ({ page, request }, info) => {
    let lounge: WebSocketRoute | undefined;
    await page.addInitScript(() => {
      const counts: number[] = [];
      (window as unknown as { badgeCounts: number[] }).badgeCounts = counts;
      Object.defineProperties(navigator, {
        setAppBadge: { configurable: true, value: async (count: number) => { counts.push(count); } },
        clearAppBadge: { configurable: true, value: async () => { counts.push(0); } },
      });
      window.RTCPeerConnection = class {
        constructor() { throw new Error('Relay fixture'); }
      } as unknown as typeof RTCPeerConnection;
    });
    await page.route('**/lounge/ticket', route => route.fulfill({ json: { ticket: 'fixture' } }));
    await page.routeWebSocket('**/lounge/socket', socket => {
      lounge = socket;
      socket.onMessage(raw => {
        if (JSON.parse(String(raw)).type === 'authenticate') socket.send(JSON.stringify({
          type: 'ready', user: { id: 'test-owner', account: 'mobile-test' }, direct: true, receipts: true,
          policy: { moderator: false, mutedUntil: null }, notificationSettings: true, mutedConversations: [],
        }));
      });
    });
    await request.post(`${fixtureUrl}/test/reset`);
    await login(page);
    await connect(page);
    await expect(page.getByRole('status').filter({ hasText: 'Relay' })).toBeVisible({ timeout: 30_000 });
    await expect.poll(async () => (await state(request)).connectedMobiles).toBe(1);
    await expect.poll(() => Boolean(lounge)).toBe(true);
    await navigate(page, '发现');
    await request.post(`${fixtureUrl}/test/sidebar`, { data: { action: 'start' } });
    await request.post(`${fixtureUrl}/test/sidebar`, { data: { action: 'complete' } });
    await expect.poll(async () => (await state(request)).sidebar.readState['demo-chat']?.unread).toBe(true);
    await expect.poll(() => badgeCount(page)).toBe(1);
    const receive = (id: string, direct: boolean) => lounge!.send(JSON.stringify({
      type: 'message', id, text: direct ? 'Private fixture message' : 'Group fixture message', images: [],
      sender: { id: 'peer', account: 'badge-peer' }, sentAt: new Date().toISOString(),
      ...(direct ? { recipient: { id: 'test-owner', account: 'mobile-test' } } : {}),
    }));
    receive('private-one', true); receive('private-two', true); receive('group-one', false);
    await expect.poll(() => badgeCount(page)).toBe(3);
    await screenshot(page, info, 'mobile-web-light-unread-total-3');
    await request.post(`${fixtureUrl}/test/sidebar`, { data: { action: 'read' } });
    await expect.poll(() => badgeCount(page)).toBe(2);
    await page.getByRole('button', { name: /在线交流/ }).click();
    await page.getByText('badge-peer', { exact: true }).first().click();
    await expect.poll(() => badgeCount(page)).toBe(0);
    await screenshot(page, info, 'mobile-web-light-private-read-total-0');
    await page.getByRole('button', { name: '返回聊天列表', exact: true }).click();
    await page.getByRole('button', { name: '返回发现', exact: true }).click();
    await navigate(page, '设置');
    receive('private-three', true);
    await expect.poll(() => badgeCount(page)).toBe(1);
    await page.getByRole('button', { name: '退出登录', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: '退出登录', exact: true }).click();
    await expect(page.getByPlaceholder('name@example.com')).toBeVisible();
    await expect.poll(() => badgeCount(page)).toBe(0);
  });
