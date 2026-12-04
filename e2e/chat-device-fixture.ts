import type { Locator, Page } from '@playwright/test';
import type { RemoteDevice } from '../src/types';

const COMPUTER = 'computer';
const LAPTOP = 'laptop';

export function computers(): RemoteDevice[] {
  return [
    { deviceId: 'offline', name: '离线电脑', online: false },
    { deviceId: COMPUTER, name: '我的工作电脑', online: true },
    { deviceId: LAPTOP, name: '另一台电脑', online: true },
  ].map((device) => ({ ...device, platform: 'Windows', capabilities: [],
    localProxyRunning: false, lastSeenAt: new Date().toISOString() }));
}

export async function provideComputers(page: Page, devices: () => RemoteDevice[]) {
  let publish = () => {};
  // The local chat fixture routes every device ID to the same emulated computer.
  await page.route('**/devices', (route) => route.fulfill({ json: { devices: devices() } }));
  await page.routeWebSocket('**/device-switch', (socket) => {
    publish = () => socket.send(JSON.stringify({ type: 'devices-snapshot', devices: devices() }));
    socket.onMessage(() => publish());
  });
  return () => publish();
}

export async function swipeUpList(viewport: Locator) {
  const page = viewport.page();
  const box = (await viewport.boundingBox())!;
  const x = box.x + box.width / 2;
  const start = box.y + box.height * 0.85;
  const touch = await page.context().newCDPSession(page);
  try {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: start }] });
    for (let step = 1; step <= 6; step++) {
      const y = start - box.height * 0.1 * step;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally { await touch.detach(); }
}
