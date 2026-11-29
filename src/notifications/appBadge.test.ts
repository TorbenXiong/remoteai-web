import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ChatUnreadCounts, chatUnreadCount, directUnreadCount } from '../../../../shared/notifications/unreadBadge';

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

it('sets the combined count and clears it after reading', async () => {
  const api = { setAppBadge: vi.fn().mockResolvedValue(undefined), clearAppBadge: vi.fn().mockResolvedValue(undefined) };
  vi.stubGlobal('navigator', api);
  const chats = new ChatUnreadCounts();
  chats.report('pc', chatUnreadCount({ readState: { thread: { turnId: 'turn', unread: true } } }));
  const privateCount = directUnreadCount({ unreadByConversation: { '': 20, peer: 3 }, blocked: [] });
  const { updateAppBadge } = await import('./appBadge');
  await updateAppBadge(chats.snapshot() + privateCount);
  await updateAppBadge(0);
  expect(api.setAppBadge).toHaveBeenCalledWith(4);
  expect(api.clearAppBadge).toHaveBeenCalledOnce();
});

it('does not break mobile browsers without the Badging API', async () => {
  vi.stubGlobal('navigator', {});
  const { updateAppBadge } = await import('./appBadge');
  await expect(updateAppBadge(5)).resolves.toBeUndefined();
  await expect(updateAppBadge(0)).resolves.toBeUndefined();
});

it('recovers after permission denial and preserves the order of updates', async () => {
  const api = { setAppBadge: vi.fn().mockRejectedValueOnce(new Error('NotAllowedError'))
    .mockResolvedValue(undefined) };
  vi.stubGlobal('navigator', api);
  const { updateAppBadge } = await import('./appBadge');
  await Promise.all([updateAppBadge(8), updateAppBadge(3), updateAppBadge(0)]);
  expect(api.setAppBadge.mock.calls).toEqual([[8], [3], [0]]);
});
