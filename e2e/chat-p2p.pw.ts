import { expect, test } from '@playwright/test';
import { testBrowserLaunchOptions } from '../../../scripts/test-browser.mjs';
import { checkP2pRetry, checkP2pSettings, p2pViews, prepareP2pView } from '../../../shared/testing/agentHubP2p.mts';

test.use({ launchOptions: testBrowserLaunchOptions({ args: ['--blink-settings=caretBrowsingEnabled=true'] }) });

test('Web P2P can still edit addresses and retry a failed server lookup', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Agent Hub desktop preferences');
  await prepareP2pView(page, p2pViews[0]);
  await page.goto('e2e/chat-settings-harness.html?p2p=3&retry&desktop', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
  await checkP2pRetry(page, 'web');
});

for (const view of p2pViews) {
  test('Web P2P ' + (view.dark ? 'dark' : 'light') + ' ' + view.font, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'Agent Hub desktop preferences');
    await prepareP2pView(page, view);
    await page.goto('e2e/chat-settings-harness.html?p2p=24&desktop', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
    await checkP2pSettings(page, 'web', view);
  });
}

test('large text keeps Web settings tabs reachable before and after opening P2P', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Agent Hub desktop preferences');
  await page.setViewportSize({ width: 830, height: 610 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => localStorage.setItem('codex-switch:global-font-size', '24'));
  await page.goto('e2e/chat-settings-harness.html?p2p=3&desktop&images=3', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Agent Hub 设置' }).click();
  const capture = (name: string) => page.screenshot({
    path: '../../.codex-tmp/agenthub-p2p/screenshots/web-light-24-' + name + '.png',
    animations: 'disabled', caret: 'initial',
  });
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });
  await tab('图像设置').click();
  await expect(tab('图像设置')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('radio', { name: 'art@example.com' })).toBeVisible();
  await capture('tabs');
  await tab('P2P 直连').click();
  const panel = page.getByRole('region', { name: 'P2P 直连', exact: true });
  const family = panel.getByRole('radiogroup', { name: '打洞 IP 版本' });
  await family.getByText('仅 IPv6').click();
  await expect(family.getByRole('radio', { name: '仅 IPv6' })).toBeChecked();
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await capture('ipv6');
  await tab('界面').click();
  await expect(tab('界面')).toHaveAttribute('aria-selected', 'true');
});
