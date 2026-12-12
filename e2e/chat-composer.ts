import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { persistentAstra } from '../../../shared/remote-chat/testing/settingsFixture';
import { connect, operationCount, screenshot, state, fixtureUrl } from './chat-helpers';
import { closeChatSettings } from './chat-settings';

export async function mobileModelWidth(page: Page, request: APIRequestContext, info: TestInfo) {
  await connect(page);
  await expect(page.getByRole('status').filter({ hasText: /P2P|Relay/ })).toBeVisible();
  await page.getByRole('textbox', { name: '聊天消息' }).fill('继续检查');
  const button = page.locator('.chat-model');
  const label = button.locator('span').first();
  const clipped = () => label.evaluate(node => node.scrollWidth > node.clientWidth);
  const showModel = async (displayName: string) => {
    await request.post(`${fixtureUrl}/test/composer`, { data: {
      models: [{ ...persistentAstra, displayName }], model: persistentAstra.model, effort: 'ultra',
    } });
    await expect(label).toHaveText(`${displayName} · Ultra`);
  };
  await showModel(persistentAstra.displayName);
  expect(await clipped()).toBe(false);
  await screenshot(page, info, 'model-ultra');
  const fontSize = () => label.evaluate(node => parseFloat(getComputedStyle(node).fontSize));
  const initialSize = await fontSize();
  await page.evaluate(() => {
    localStorage.setItem('codex-switch:global-font-size', '18');
    window.dispatchEvent(new Event('codex-switch:gui-appearance-changed'));
  });
  await expect.poll(fontSize).toBeGreaterThan(initialSize);
  expect(await clipped()).toBe(false);
  await screenshot(page, info, 'model-ultra-large');
  await page.setViewportSize({ width: 480, height: 844 });
  await showModel('Research / GPT-6.3-Astra');
  expect(await clipped()).toBe(false);
  await screenshot(page, info, 'model-wide');
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await clipped()).toBe(true);
  await expect(button).toHaveAccessibleName(/Research .*GPT-6\.3-Astra · Ultra/);
  await expect(page.locator('.chat-composer-submit')).toBeInViewport({ ratio: 1 });
  await screenshot(page, info, 'model-narrow');
  await button.tap();
  await expect(page.getByRole('button', { name: '设置模型' })).toBeVisible();
  await closeChatSettings(page);
  await expect(button).toBeVisible();
}

export async function composerLayout(page: Page, info: TestInfo) {
  await connect(page);
  const input = page.getByRole('textbox', { name: '聊天消息' });
  const send = page.getByRole('button', { name: '发送消息' });
  const add = page.getByRole('button', { name: '添加内容', exact: true });
  const settings = page.locator('.chat-model');
  const desktop = page.viewportSize()!.width > 860;
  await expect(settings).toBeVisible();
  if (desktop) {
    await expect(page.locator('.chat-composer')).not.toHaveClass(/is-compact/);
    expect((await input.boundingBox())!.height).toBeGreaterThanOrEqual(83);
    await expect(page.locator('.chat-composer-hint')).toContainText('Codex');
    await expect(page.locator('.chat-conversation-metrics .cs-usage-today')).toContainText('USD');
  } else await expect(page.locator('.chat-composer')).toHaveClass(/is-compact/);
  for (const text of ['一行消息', '第一行\n第二行\n第三行', '多行消息\n'.repeat(60)]) {
    await input.fill(text);
    await expect(send).toHaveCSS('border-radius', '50%');
    const content = (await page.locator('.chat-composer-content').boundingBox())!;
    const left = (await add.boundingBox())!;
    const right = (await send.boundingBox())!;
    expect(left.y).toBeGreaterThanOrEqual(content.y + content.height - 1);
    if (desktop) expect(right.y).toBeGreaterThanOrEqual(left.y);
    else expect(right.y).toBe(left.y);
    expect(right.y + right.height).toBeLessThan(page.viewportSize()!.height);
    expect(right.width).toBe(right.height);
    await expect(settings).toBeVisible();
  }
  await input.fill('');
  if (desktop) await expect(send).toBeDisabled();
  else await expect(page.getByRole('button', { name: '语音输入', exact: true })).toBeVisible();
  if (!desktop) await expect(page.locator('.chat-composer')).toHaveClass(/is-compact/);
  await page.evaluate(() => {
    if (!window.visualViewport) throw new Error('Visual viewport is required');
    Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => innerHeight - 300 });
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(settings).toBeVisible();
  await settings.click();
  if (desktop) {
    await expect(page.getByRole('slider', { name: '推理强度' })).toBeVisible();
    await page.keyboard.press('Escape');
  } else {
    await expect(page.getByRole('radiogroup', { name: '推理强度' })).toBeVisible();
    await closeChatSettings(page);
  }
  await page.evaluate(() => {
    Reflect.deleteProperty(window.visualViewport!, 'height');
    window.visualViewport!.dispatchEvent(new Event('resize'));
  });
  await input.blur();
  await expect(settings).toBeVisible();
  await screenshot(page, info, 'composer-layout');
  await page.setViewportSize({ width: 320, height: 640 });
  await input.fill('窄屏长消息\n'.repeat(40));
  await expect(send).toBeInViewport();
  await expect(settings).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await input.fill('');
  await expect(page.locator('.chat-composer')).toHaveClass(/is-compact/);
  await screenshot(page, info, 'composer-narrow');
}

export async function desktopComposer(page: Page, request: APIRequestContext, info: TestInfo) {
  await connect(page);
  await expect(page.getByRole('status').filter({ hasText: /P2P|Relay/ })).toBeVisible();
  const input = page.getByRole('textbox', { name: '聊天消息' });
  const access = page.getByRole('button', { name: /^访问权限：/ });
  await access.click();
  expect((await page.locator('.chat-composer-access-menu').boundingBox())!.width).toBeLessThanOrEqual(400);
  await page.getByRole('menuitemradio', { name: /请求批准/ }).click();
  await expect.poll(async () => (await state(request)).composer.settings.access).toBe('read-only');
  await expect(access).toHaveAccessibleName('访问权限：请求批准');
  await page.getByRole('button', { name: /^模型与推理强度：/ }).click();
  const speed = page.locator('.request-speed-button');
  await speed.click();
  await expect.poll(async () => (await state(request)).composer.settings.speed).toBe('fast');
  await request.post(`${fixtureUrl}/test/composer`, { data: { speed: 'normal' } });
  await expect(speed).toHaveAttribute('data-speed', 'normal');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: '当前对话用量' })).toContainText('USD');
  await input.fill('电脑输入第一行');
  await input.press('Shift+Enter');
  await input.pressSequentially('second line slow');
  await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
  expect(await operationCount(request, 'send')).toBe(0);
  await expect(input).toHaveValue('电脑输入第一行\nsecond line slow');
  await screenshot(page, info, 'desktop-composer');
  await input.press('Enter');
  await expect.poll(() => operationCount(request, 'send')).toBe(1);
  await expect(input).toHaveValue('');
  await expect(page.getByRole('button', { name: '暂停生成' })).toBeVisible();
  await input.press('Enter');
  await expect(page.getByRole('button', { name: '暂停生成' })).toBeVisible();
  await input.fill('生成时仍可输入');
  const usageReads = await operationCount(request, 'usageSummary');
  await expect.poll(() => operationCount(request, 'usageSummary'), { timeout: 8_000 }).toBeGreaterThan(usageReads);
  await expect(input).toHaveValue('生成时仍可输入');
}
