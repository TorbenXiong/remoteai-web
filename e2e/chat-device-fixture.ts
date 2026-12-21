import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { openDeviceDisconnect, waitForPicker } from '../../../shared/testing/phonePicker.mts';
import { state } from './chat-helpers';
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

export function devicePicker(page: Page) {
  const open = page.getByRole('button', { name: '选择电脑', exact: true });
  const sheet = page.locator('.chat-device-picker:visible');
  const workstation = sheet.getByRole('button', { name: '我的工作电脑 在线' });
  const other = sheet.getByRole('button', { name: '另一台电脑 在线' });
  const phone = sheet.getByRole('button', { name: '为 Pixel 9 选择操作电脑' });
  return { open, sheet, workstation, other, phone };
}

export async function connectedTo(page: Page, name: string) {
  await expect(page.getByRole('button', { name: '选择电脑', exact: true })).toContainText(name);
  await expect(page.getByRole('status').filter({ hasText: /P2P|Relay/ })).toBeVisible({ timeout: 20_000 });
}

export async function chooseLaptop(page: Page) {
  await page.getByRole('button', { name: '选择电脑', exact: true }).click();
  await page.getByRole('button', { name: '另一台电脑 在线', exact: true }).click();
}

export async function checkHostDisconnects(page: Page, request: APIRequestContext, mobile: boolean,
  capture: (label: string) => Promise<unknown>) {
  const [, , laptop] = computers();
  const { open, sheet, workstation, other, phone } = devicePicker(page);
  const connections = () => state(request).then(snapshot => snapshot.connectedMobiles);
  await chooseLaptop(page);
  await connectedTo(page, laptop.name);
  await expect.poll(connections).toBe(2);
  const draft = page.getByRole('textbox', { name: '聊天消息' });
  await draft.fill('保留当前对话草稿');
  await open.click();
  await waitForPicker(workstation);
  await expect(other).toHaveAttribute('data-device-link', 'true');
  await expect(phone).toHaveAttribute('data-device-link', 'false');
  const release = await openDeviceDisconnect(workstation, mobile ? 'click' : 'touch');
  await capture('background-menu');
  await release.click();
  await expect.poll(connections).toBe(1);
  await expect(workstation).toHaveAttribute('data-device-link', 'false');
  await expect(other).toHaveAttribute('data-device-link', 'true');
  await expect(draft).toHaveValue('保留当前对话草稿');
  await capture('disconnected');
  const disconnect = await openDeviceDisconnect(other, mobile ? 'touch' : 'keyboard');
  await capture('current-menu');
  await disconnect.click();
  await expect.poll(connections).toBe(0);
  await expect(open).toHaveText('选择电脑，开始聊天');
  await open.click();
  await waitForPicker(workstation);
  await expect(sheet.locator('[data-device-link="true"]')).toHaveCount(0);
  await capture('idle');
  await other.click();
  await connectedTo(page, laptop.name);
  await expect.poll(connections).toBe(1);
  await expect(draft).toHaveValue('保留当前对话草稿');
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
