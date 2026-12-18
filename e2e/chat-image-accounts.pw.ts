import { expect, test, type Locator, type Page } from '@playwright/test';

const capture = (page: Page, name: string) => page.screenshot({
  path: `../../.codex-tmp/image-accounts/web-${name}.png`, animations: 'disabled',
});

async function swipeUp(page: Page, list: Locator) {
  const box = (await list.boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2;
  const point = (amount: number) => ({ x, y: box.y + box.height * amount });
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(.9)] });
    for (let step = 1; step <= 8; step++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(.9 - step / 10)] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}

for (const dark of [false, true]) {
  for (const font of [14, 18]) {
    const style = `${dark ? 'dark' : 'light'}-${font}`;
    test(`select an image account, filter and restore chat - ${style}`, async ({ page }, info) => {
      const mobile = info.project.name === 'mobile';
      const name = `${info.project.name}-${style}`;
      await page.setViewportSize(mobile ? { width: 393, height: 852 } : { width: 1060, height: 910 });
      await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
      await page.addInitScript(size => localStorage.setItem('codex-switch:global-font-size', String(size)), font);
      await page.goto(`e2e/chat-settings-harness.html?images=24${mobile ? '' : '&desktop'}`,
        { waitUntil: 'domcontentloaded', timeout: 90_000 });
      if (!mobile) await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
      const entry = page.getByRole(mobile ? 'button' : 'tab', { name: '图像设置', exact: true });
      await expect(entry).toBeVisible();
      if (mobile) await capture(page, name + '-settings');
      await entry.click();
      const group = page.getByRole('radiogroup', { name: '账户与模型' });
      const follow = group.getByRole('radio', { name: '跟随聊天账户' });
      const last = group.getByRole('radio', { name: 'team24@example.com' });
      await expect(follow).toBeChecked();
      await expect(group.getByRole('radio')).toHaveCount(25);
      await expect(group.getByRole('combobox')).toHaveCount(0);
      const list = mobile ? page.locator('.chat-image-accounts-sheet .adaptive-sheet-content')
        : page.getByRole('region', { name: '账户与模型' });
      if (!mobile) {
        const body = page.locator('.ant-modal-body');
        expect(await body.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBeTruthy();
      }
      expect(await list.evaluate(el => getComputedStyle(el, '::-webkit-scrollbar').width)).toBe('8px');
      await list.scrollIntoViewIfNeeded();
      const actualFont = await group.getByRole('searchbox').evaluate(el => getComputedStyle(el).fontSize);
      expect(parseFloat(actualFont)).toBeCloseTo(font, 1);
      await capture(page, name + '-many');
      if (mobile) {
        for (let attempt = 0; attempt < 12; attempt++) {
          await swipeUp(page, list);
          await page.waitForTimeout(250);
          if (await list.evaluate(el => el.scrollHeight - el.scrollTop <= el.clientHeight + 1)) break;
        }
      } else {
        await list.hover();
        await page.mouse.wheel(0, 5000);
      }
      await expect(last).toBeInViewport();
      await last.click();
      await expect(last).toBeChecked();
      await expect(page.getByRole('button', { name: '刷新账户列表' })).toBeEnabled();
      expect(await list.evaluate(el => el.scrollTop > 0)).toBeTruthy();
      expect(await group.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
      await capture(page, name + '-last');
      await page.getByRole('searchbox', { name: '搜索账户或模型' }).fill('studio');
      await expect(group.getByRole('radio')).toHaveCount(2);
      await group.getByRole('radio', { name: 'studio@example.com' }).click();
      await expect(group.getByRole('radio', { name: 'studio@example.com' })).toBeChecked();
      await page.getByRole('button', { name: '刷新账户列表' }).click();
      await expect(group.getByRole('radio', { name: 'studio@example.com' })).toBeChecked();
      expect(await list.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBeTruthy();
      await capture(page, name + '-filtered');
      await follow.click();
      await expect(follow).toBeChecked();
      if (mobile) {
        await page.getByRole('button', { name: '返回上一层' }).click();
        await expect(entry).toBeVisible();
      }
    });
  }
}

test('image accounts remain selectable when the chat model only accepts text', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  await page.setViewportSize(mobile ? { width: 393, height: 852 } : { width: 830, height: 695 });
  await page.addInitScript(() => localStorage.setItem('codex-switch:global-font-size', '18'));
  await page.goto(`e2e/chat-settings-harness.html?images=3&textOnly${mobile ? '' : '&desktop'}`,
    { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (!mobile) await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
  await page.getByRole(mobile ? 'button' : 'tab', { name: '图像设置' }).click();
  await expect(page.getByText(/聊天模型仅支持文字/)).toBeVisible();
  await capture(page, info.project.name + '-warning');
  const account = page.getByRole('radio', { name: 'design@example.com' });
  await account.click();
  await expect(account).toBeChecked();
  await capture(page, info.project.name + '-text-only');
});

test('a long explanation and the largest font leave all accounts reachable', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  await page.setViewportSize(mobile ? { width: 375, height: 815 } : { width: 830, height: 610 });
  await page.addInitScript(() => localStorage.setItem('codex-switch:global-font-size', '24'));
  await page.goto(`e2e/chat-settings-harness.html?images=3&textOnly${mobile ? '' : '&desktop'}`,
    { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (!mobile) await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
  await page.getByRole(mobile ? 'button' : 'tab', { name: '图像设置' }).click();
  const account = page.getByRole('radio', { name: 'art@example.com' });
  await account.click();
  await expect(account).toBeChecked();
  await expect(account).toBeInViewport();
  await capture(page, info.project.name + '-light-24-selected');
});

test('a failed image is visible after an otherwise successful reply', async ({ page }, info) => {
  await page.goto('e2e/chat-settings-harness.html?images=3&failure', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/生图请求已达上限/)).toBeVisible();
  await capture(page, info.project.name + '-failure');
});

test('a missing image account stays visible until explicitly reset', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  if (mobile) await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(`e2e/chat-settings-harness.html?images=0${mobile ? '' : '&desktop'}`,
    { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (!mobile) await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
  await page.getByRole(mobile ? 'button' : 'tab', { name: '图像设置' }).click();
  await expect(page.getByRole('alert')).toContainText('指定的生图账户或模型已不可用');
  const follow = page.getByRole('radio', { name: '跟随聊天账户' });
  await expect(follow).not.toBeChecked();
  await capture(page, info.project.name + '-unavailable');
  await follow.click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(follow).toBeChecked();
});

for (const dark of [false, true]) {
  test(`route image requests by model - ${dark ? 'dark' : 'light'}`, async ({ page }, info) => {
    const mobile = info.project.name === 'mobile';
    const name = info.project.name + (dark ? '-dark-18' : '-light-14');
    await page.setViewportSize(mobile ? { width: 393, height: 852 } : { width: 1060, height: 910 });
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
    await page.addInitScript(size => localStorage.setItem('codex-switch:global-font-size', String(size)),
      dark ? 18 : 14);
    await page.goto(`e2e/chat-settings-harness.html?images=3&textOnly${mobile ? '' : '&desktop'}`,
      { waitUntil: 'domcontentloaded', timeout: 90_000 });
    if (!mobile) await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
    await page.getByRole(mobile ? 'button' : 'tab', { name: '图像设置', exact: true }).click();
    const provider = page.getByRole('button', { name: /Creative API/ });
    const draw = page.getByRole('radio', { name: 'image-v3' });
    const input = page.getByRole('button', { name: '图片输入', exact: true });
    const output = page.getByRole('button', { name: '图像生成', exact: true });
    const follow = page.getByRole('radio', { name: '跟随聊天账户' });
    const read = page.getByRole('radio', { name: 'vision-pro' });
    await provider.click();
    await expect(follow).toBeChecked();
    await draw.click();
    await expect(draw).toBeChecked();
    await capture(page, name + '-output');
    await input.click();
    await expect(follow).toBeChecked();
    await provider.click();
    await expect(draw).toHaveCount(0);
    await read.click();
    await expect(read).toBeChecked();
    await expect(page.getByText(/图片输入设置已保存/)).toBeVisible();
    await capture(page, name + '-input');
    await output.click();
    await expect(page.getByText(/聊天模型仅支持文字/)).toHaveCount(0);
    await expect(provider).toContainText('image-v3');
    await provider.click();
    await expect(draw).toBeChecked();
    await input.click();
    await expect(provider).toContainText('vision-pro');
    await page.getByRole('button', { name: /studio@example.com/ }).click();
    const fast = page.getByRole('radio', { name: 'vision-fast' });
    await fast.click();
    await expect(fast).toBeChecked();
    await capture(page, name + '-official-input');
    await page.getByRole('button', { name: '刷新账户列表' }).click();
    await expect(page.getByRole('button', { name: /studio@example.com/ })).toContainText('vision-fast');
    await follow.click();
    await expect(follow).toBeChecked();
    await output.click();
    await expect(provider).toContainText('image-v3');
    await page.getByRole('searchbox', { name: '搜索账户或模型' }).fill('image-v3');
    await provider.click();
    await expect(draw).toBeChecked();
    await expect(page.getByRole('radio', { name: 'image-v2' })).toHaveCount(0);
    await page.getByRole('searchbox', { name: '搜索账户或模型' }).fill('image-v2');
    await expect(provider).toContainText('image-v3');
    await provider.click();
    await expect(draw).toHaveCount(0);
    const alternative = page.getByRole('radio', { name: 'image-v2' });
    await expect(alternative).not.toBeChecked();
    await alternative.click();
    await expect(alternative).toBeChecked();
    await expect(provider).toContainText('image-v2');
    await capture(page, name + '-search-selected');
  });
}
