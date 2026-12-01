import { test } from '@playwright/test';
import { verifyBrowserTabSorting, verifyBrowserTabSortOverflow, verifyBrowserTabMotion }
  from '../../../shared/testing/browserTabSorting.mts';

for (const enlarged of [false, true]) {
  test(`web tab sorting ${enlarged ? 'dark narrow enlarged' : 'light wide'}`, async ({ page }, info) => {
    await page.setViewportSize({ width: enlarged ? 900 : 1440, height: 800 });
    await verifyBrowserTabSorting(page, info,
      `e2e/web-browser-bookmarks-harness.html${enlarged ? '?dark=1&font=20' : ''}`);
  });
}
test('web overflowing tab sorting', async ({ page }, info) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await verifyBrowserTabSortOverflow(page, info, 'e2e/web-browser-bookmarks-harness.html');
});

test('web tab follows pointer, slides neighbors and supports touch', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await verifyBrowserTabMotion(page, info, 'e2e/web-browser-bookmarks-harness.html');
});
