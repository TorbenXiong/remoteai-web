import { afterEach, expect, it, vi } from 'vitest';
import { webChatConnection } from './webChatConnection';

const auth = vi.hoisted(() => ({ epoch: 1, session: {
  baseUrl: 'https://example.test', email: 'viewer@example.test', accessToken: 'original',
} }));
vi.mock('../api', () => ({ apiJson: vi.fn(async () => ({})), getActiveSession: () => auth.session,
  getSessionEpoch: () => auth.epoch, refreshSession: vi.fn() }));

class Socket {
  static instances: Socket[] = [];
  close = vi.fn();
  constructor() { Socket.instances.push(this); }
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); Socket.instances.length = 0; });

it('shares Web transport across viewers during token refresh and isolates a new sign-in', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', Socket);
  const connect = () => webChatConnection(auth.session, 'target', {
    mode: vi.fn(), ready: vi.fn(), error: vi.fn(), event: vi.fn(),
  });
  const chat = connect();
  chat.start();
  auth.session = { ...auth.session, accessToken: 'rotated' };
  const desktop = connect();
  desktop.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(Socket.instances).toHaveLength(1);
  auth.epoch++;
  const newLogin = connect();
  try {
    newLogin.start(); await vi.advanceTimersByTimeAsync(0);
    expect(Socket.instances).toHaveLength(2);
    chat.stop(); expect(Socket.instances[0].close).not.toHaveBeenCalled();
    desktop.stop(); expect(Socket.instances[0].close).toHaveBeenCalledOnce();
    expect(Socket.instances[1].close).not.toHaveBeenCalled();
  } finally { chat.stop(); desktop.stop(); newLogin.stop(); }
  expect(vi.getTimerCount()).toBe(0);
});
