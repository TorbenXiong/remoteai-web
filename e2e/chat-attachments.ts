import { readFile } from 'node:fs/promises';
import { expect, type Page, type APIRequestContext, type TestInfo } from '@playwright/test';
import { connect, send, settled, screenshot, state } from './chat-helpers';
import { isDesktop } from './chat-settings';

// A two-frame looping GIF and an RGBA PNG with transparent and translucent pixels.
const files = [
    { name: 'animated.gif', mimeType: 'image/gif', data: 'R0lGODlhAgACAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4w'
      + 'AwEAAAAh+QQADAAAACwAAAAAAgACAAAIBgABCAQQEAAh+QQBDAABACwAAAAAAgACAIEAAP8AAAAAAAAAAAAIBgABCAQQEAA7' },
    { name: 'transparent.png', mimeType: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+K'
      + 'AAAADklEQVR4nGP4zwAC/xsACn8Cf0Yvh0oAAAAASUVORK5CYII=' },
];

export async function originalImageFiles(page: Page, request: APIRequestContext, info: TestInfo) {
  await connect(page);
  await expect(page.getByRole('status').filter({ hasText: 'Relay' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: '添加内容', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: '文件', exact: true }).click();
  await (await chooser).setFiles(files.map(({ name, mimeType, data }) =>
    ({ name, mimeType, buffer: Buffer.from(data, 'base64') })));
  const submit = page.getByRole('button', { name: '发送消息', exact: true });
  await expect(submit).toBeEnabled();
  await screenshot(page, info, 'original-image-files');
  await submit.click();
  const sent = async () => (await state(request)).operations.find(entry => entry.operation === 'send');
  await expect.poll(sent).toMatchObject({ images: [], attachments: files.map(({ name, data }) =>
    ({ kind: 'file', name, data })) });
  expect((await state(request)).relayFrames).toBeGreaterThan(0);
}

export async function pastedOriginalImages(page: Page, request: APIRequestContext, info: TestInfo) {
  await connect(page);
  await expect(page.getByRole('status').filter({ hasText: 'Relay' })).toBeVisible({ timeout: 20_000 });
  const input = page.getByRole('textbox', { name: '聊天消息' });
  await input.evaluate((node, files) => {
    const clipboardData = new DataTransfer();
    for (const { name, data } of files) {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      clipboardData.items.add(new File([bytes], name));
    }
    node.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, files);
  const annotate = page.getByRole('button', { name: '标注图片 1', exact: true });
  await expect(annotate).toBeVisible();
  await expect(page.getByRole('button', { name: '标注图片 2', exact: true })).toBeVisible();
  await annotate.click();
  await page.frameLocator('iframe[title="图片标注"]').getByRole('button', { name: '完成', exact: true }).click();
  await expect(page.locator('iframe[title="图片标注"]')).toHaveCount(0);
  await screenshot(page, info, 'pasted-original-images');
  await page.getByRole('button', { name: '发送消息', exact: true }).click();
  const originals = files.map(({ mimeType, data }) => `data:${mimeType};base64,${data}`);
  const sent = () => state(request).then(result => result.operations.find(item => item.operation === 'send'));
  await expect.poll(async () => (await sent())?.images).toEqual(originals);
  expect((await sent())?.attachments ?? []).toEqual([]);
  expect((await state(request)).relayFrames).toBeGreaterThan(0);
}

export async function fileCancelJourney(page: Page) {
  await connect(page);
  const draft = page.getByRole('textbox', { name: '聊天消息' });
  await draft.fill('Keep this draft');
  const open = async () => {
    await page.getByRole('button', { name: '添加内容', exact: true }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: '文件', exact: true }).click();
    return chooser;
  };
  const file = { name: 'picker-retry.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') };
  await (await open()).setFiles(file);
  const attachment = page.locator('.chat-composer-capsules').getByText(file.name, { exact: true });
  await expect(attachment).toBeVisible();
  for (let cycle = 0; cycle < 3; cycle++) {
    const picker = await open();
    // Exercise both cancellation and browsers that notify an empty selection through change.
    await picker.element().dispatchEvent('cancel');
    await picker.setFiles([]);
    await expect(draft).toHaveValue('Keep this draft');
    await expect(attachment).toBeVisible();
    await expect(page.getByRole('button', { name: '发送消息', exact: true })).toBeEnabled();
    await expect(page.locator('.chat-error')).toHaveCount(0);
  }
  await (await open()).setFiles(file);
  await expect(attachment).toHaveCount(2);
}

async function choosePhotos(page: Page, count: number) {
  await page.getByRole('button', { name: '添加内容', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: '相册', exact: true }).click();
  const picker = await chooser;
  expect(picker.isMultiple()).toBe(true);
  await picker.setFiles(Array.from({ length: count }, () => '../desktop/src-tauri/icons/128x128.png'));
  await expect(page.locator('.chat-attachment-preview')).toHaveCount(count);
}

export async function attachmentJourney({ page, request, info, relay }: {
  page: Page; request: APIRequestContext; info: TestInfo; relay: boolean;
}) {
  if (relay) await page.evaluate(() => {
    window.RTCPeerConnection = class {
      constructor() { throw new Error('Use relay for image regression'); }
    } as unknown as typeof RTCPeerConnection;
  });
  await connect(page);
  await expect(page.getByRole('status').filter({ hasText: relay ? 'Relay' : 'P2P' }))
    .toBeVisible({ timeout: 20_000 });
  const submit = page.getByRole('button', { name: '发送消息', exact: true });
  if (isDesktop(page)) await expect(submit).toBeDisabled();
  else {
    await expect(page.getByRole('button', { name: '语音输入', exact: true })).toBeVisible();
    await expect(submit).toHaveCount(0);
  }
  await page.getByRole('button', { name: '添加内容', exact: true }).click();
  await screenshot(page, info, 'photo-drawer');
  await page.keyboard.press('Escape');
  // Mobile sheets use an explicit close button.
  const close = page.getByRole('button', { name: '关闭', exact: true });
  if (await close.isVisible()) await close.click();
  await choosePhotos(page, 2);
  await page.getByRole('button', { name: '移除图片 1', exact: true }).click();
  await expect(page.locator('.chat-attachment-preview')).toHaveCount(1);
  await screenshot(page, info, 'photo-preview');
  await page.getByRole('button', { name: '发送消息', exact: true }).click();
  await expect.poll(async () => (await state(request)).operations.filter((item) => item.operation === 'send').length)
    .toBe(1);
  const sent = (await state(request)).operations.find((item) => item.operation === 'send')!;
  expect(sent.text).toBe('');
  const original = await readFile('../desktop/src-tauri/icons/128x128.png', 'base64');
  expect(sent.images).toEqual([`data:image/png;base64,${original}`]);

  await settled(page);
  await send(page, 'slow image conversation');
  await expect(page.getByRole('button', { name: '暂停生成' })).toBeVisible();
  await choosePhotos(page, 1);
  await page.getByRole('textbox', { name: '聊天消息' }).fill('补充这张图片');
  await page.getByRole('button', { name: '发送消息', exact: true }).click();
  const queue = page.getByRole('region', { name: '待发送消息', exact: true });
  await expect(queue).toContainText('补充这张图片');
  await expect(queue).toContainText('1 张图片');
  await queue.getByRole('button', { name: '立即发送', exact: true }).click();
  await expect.poll(async () => (await state(request)).operations.filter((item) => item.operation === 'steer').length)
    .toBe(1);
  const steered = (await state(request)).operations.find((item) => item.operation === 'steer')!;
  expect(steered.text).toBe('补充这张图片');
  expect(steered.images).toEqual(sent.images);
  await expect(page.locator('.chat-attachment-preview')).toHaveCount(0);
  await page.getByRole('button', { name: '暂停生成' }).click();
  await settled(page);
  if (relay) expect((await state(request)).relayFrames).toBeGreaterThan(0);
}
