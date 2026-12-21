import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function setPreviewAppearance(page: Page, enlarged: boolean) {
  await page.setViewportSize({ width: enlarged ? 360 : 390, height: 844 });
  await page.addInitScript(enlarged => {
    localStorage.setItem('codex-switch.web.theme.v1', enlarged ? 'dark' : 'light');
    localStorage.setItem('codex-switch:global-font-size', enlarged ? '20' : '14');
  }, enlarged);
}

for (const enlarged of [false, true]) test(`phone opens a cited workbook ${enlarged}`, async ({ page }, info) => {
  await setPreviewAppearance(page, enlarged);
  const workbook = readFileSync(new URL('../../desktop/e2e/fixtures/regional-sales.xlsx', import.meta.url));
  await page.route('**/workbook-fixture.xlsx', route => route.fulfill({ body: workbook }));
  const name = '月度绩效系数打分表（2025版） -12月.xlsx';
  const path = `D:/项目资料/周报/1.绩效/${name}`;
  const reply = '已生成 **2026 年 12 月绩效表**，并填写了 2027 年 1 月工作计划。\n\n'
    + `:codex-file-citation{path="${path}" artifact_kind="workbook" purpose="output"}\n\n`
    + '已保留原表结构和格式，领导评分留空待评。\n\n'
    + '另附 :codex-file-citation{path="D:/项目资料/周报/填写说明.md" purpose="output"}。';
  await page.goto(`e2e/mobile-chat-browser-harness.html?${new URLSearchParams({ reply })}`);
  const mode = enlarged ? 'dark-20px' : 'light-14px';
  const file = page.getByRole('button', { name, exact: true });
  await expect(file).toBeVisible();
  await expect(file).toHaveCSS('text-decoration-line', 'underline');
  expect(await file.evaluate(node => getComputedStyle(node).fontSize ===
    getComputedStyle(node.closest('p')!).fontSize)).toBe(true);
  const markdown = page.locator('.chat-assistant-message .chat-markdown');
  await expect(markdown).not.toContainText('codex-file-citation');
  expect(await markdown.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath(`phone-${mode}-citation-reply.png`), caret: 'initial' });
  await file.tap();
  const capture = (state: string) => page.screenshot({
    path: info.outputPath(`phone-${mode}-citation-${state}.png`), caret: 'initial', animations: 'disabled',
  });
  const preview = page.frameLocator('.workbook-preview iframe');
  await expect(preview.locator('.title.preview')).toContainText(name, { timeout: 20000 });
  await expect(preview.locator('.xst-tab')).toHaveText(['区域销售', '季度汇总']);
  await expect(preview.locator('xlsx-editor')).toHaveJSProperty('readOnly', true);
  await capture('preview');
  await preview.locator('.xst-tab').last().tap();
  await expect(preview.locator('.xst-active')).toHaveText('季度汇总');
  await capture('summary');
  await page.locator('nav').getByRole('button', { name: '表格', exact: true }).tap();
  const recent = page.getByRole('treeitem', { name });
  const folder = page.getByRole('treeitem', { name: '最近打开' });
  await expect(recent).toBeVisible();
  await capture('recent');
  const row = recent.locator('.notes-row');
  const bounds = (await row.boundingBox())!;
  const touch = { pointerType: 'touch', pointerId: 1, button: 0, isPrimary: true,
    clientX: bounds.x + 12, clientY: bounds.y + 12 };
  await row.dispatchEvent('pointerdown', touch);
  const remove = page.getByRole('menuitem', { name: '从最近打开中移除' });
  await remove.click({ trial: true });
  await row.dispatchEvent('pointerup', touch);
  await capture('recent-long-press');
  await page.keyboard.press('Escape');
  await expect(remove).toBeHidden();
  await recent.locator('.notes-row').tap();
  const editor = page.frameLocator('.workbook-page iframe');
  await expect(editor.locator('.xst-tab')).toHaveText(['区域销售', '季度汇总'], { timeout: 15000 });
  await capture('reopened');
  await editor.getByRole('button', { name: '返回工作簿列表' }).tap();
  await folder.getByRole('button', { name: '清空最近打开' }).tap();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('原文件会保留');
  const clear = dialog.getByRole('button', { name: '清空最近打开' });
  await clear.click({ trial: true });
  await expect(dialog).not.toHaveClass(/ant-zoom-(appear|enter)/);
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveCSS('transform', 'none');
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await expect(clear).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.screenshot({ path: info.outputPath(`phone-${mode}-citation-confirm.png`), caret: 'initial' });
  await dialog.getByRole('button', { name: '取消' }).tap();
  await expect(recent).toBeVisible();
  await folder.getByRole('button', { name: '清空最近打开' }).tap();
  await clear.tap();
  await expect(folder).toHaveCount(0);
  await expect(dialog).toBeHidden();
  await capture('cleared');
  await page.locator('nav').getByRole('button', { name: '聊天', exact: true }).tap();
  await file.tap();
  const selected = page.locator('.browser-tab-selected').frameLocator('.workbook-preview iframe');
  await expect(selected.locator('.xst-active')).toHaveText('区域销售', { timeout: 20000 });
  await page.locator('nav').getByRole('button', { name: '表格', exact: true }).tap();
  await recent.locator('.notes-row').tap();
  await editor.getByRole('button', { name: '保存为可编辑副本' }).tap();
  await expect(editor.locator('xlsx-editor')).toHaveJSProperty('readOnly', false);
  await expect(editor.locator('.xve-ribbon')).toBeVisible();
  await capture('copy');
  await editor.getByRole('button', { name: '返回工作簿列表' }).tap();
  const copy = page.getByRole('treeitem', { name: name.replace('.xlsx', '（副本）') });
  await expect(copy).toBeVisible();
  await recent.getByRole('button', { name: '从最近打开中移除' }).tap();
  await expect(folder).toHaveCount(0);
  await expect(copy).toBeVisible();
  await capture('copy-list');
  await copy.locator('.notes-row').tap();
  await expect(editor.locator('.xst-tab')).toHaveText(['区域销售', '季度汇总']);
  await expect(editor.locator('xlsx-editor')).toHaveJSProperty('readOnly', false);
  await editor.getByRole('button', { name: '返回工作簿列表' }).tap();
  await page.locator('nav').getByRole('button', { name: '聊天', exact: true }).tap();
  await page.getByRole('button', { name: '填写说明.md', exact: true }).tap();
  await expect(page.locator('.browser-tab-selected').getByRole('heading', { name: '填写说明' })).toBeVisible();
  await page.screenshot({ path: info.outputPath(`phone-${mode}-citation-markdown.png`), caret: 'initial' });
  await page.locator('nav').getByRole('button', { name: '聊天', exact: true }).tap();
  await expect(file).toBeVisible();
});

for (const enlarged of [false, true]) test(`document tabs use the phone preview actions ${enlarged}`, async ({
  page,
}, info) => {
  await setPreviewAppearance(page, enlarged);
  await page.goto('e2e/mobile-chat-browser-harness.html');
  const tab = page.locator('.browser-tab-selected');
  const actions = tab.getByRole('group', { name: '文件预览' });
  const mode = enlarged ? 'dark-20px' : 'light-14px';
  for (const [file, label, format] of [['图文.md', '原文', 'markdown'], ['页面预览.html', '源码', 'html']]) {
    await page.getByRole('button', { name: file, exact: true }).click();
    const toggle = actions.getByRole('button', { name: label, exact: true });
    const download = actions.getByRole('button', { name: '下载', exact: true });
    await expect(toggle).toBeEnabled();
    await expect(download).toBeEnabled();
    await expect(actions.getByRole('button')).toHaveCount(2);
    await expect(toggle).toHaveText('');
    await expect(download).toHaveText('');
    for (const button of [toggle, download]) {
      await expect(button).toHaveCSS('width', '44px');
      await expect(button).toHaveCSS('height', '44px');
      await expect(button).toHaveCSS('border-radius', '12px');
    }
    const left = (await toggle.boundingBox())!, right = (await download.boundingBox())!;
    expect(right.y).toBe(left.y);
    expect(right.x - left.x - left.width).toBe(4);
    expect(page.viewportSize()!.width - right.x - right.width).toBeLessThanOrEqual(12);
    if (format === 'markdown') await expect(tab.getByRole('img', { name: '同目录截图' })).toBeVisible();
    else await expect(tab.frameLocator('iframe').getByRole('heading', { name: '聊天页面预览' })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${format}-preview-${mode}.png`) });
    await toggle.click();
    const preview = actions.getByRole('button', { name: '预览', exact: true });
    await expect(tab.locator('pre')).toContainText(format === 'markdown' ? '![同目录截图]' : '<h1>');
    await expect(tab.getByRole('button', { name: format === 'markdown' ? '复制原文' : '复制文件内容' })).toBeEnabled();
    await page.screenshot({ path: info.outputPath(`${format}-source-${mode}.png`) });
    await preview.click();
    await expect(toggle).toBeVisible();
    await page.getByRole('button', { name: '聊天', exact: true }).click();
  }
});

for (const enlarged of [false, true]) test(`Markdown images resolve from the loaded file ${enlarged}`, async ({
  page,
}, info) => {
  await setPreviewAppearance(page, enlarged);
  await page.goto('e2e/mobile-chat-browser-harness.html');
  await page.getByRole('button', { name: '图文.md', exact: true }).click();
  for (const name of ['同目录截图', '上级目录截图']) {
    const image = page.getByRole('img', { name, exact: true });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  await page.screenshot({ path: info.outputPath(`markdown-images-${enlarged ? 'dark-20px' : 'light-14px'}.png`) });
});

for (const enlarged of [false, true]) test(`mobile source preview fills the tab ${enlarged}`, async ({ page }, info) => {
  await setPreviewAppearance(page, enlarged);
  await page.goto('e2e/mobile-chat-browser-harness.html');
  for (const long of [false, true]) {
    await page.getByRole('button', { name: long ? '文件清单.ts' : '代码预览.ts', exact: true }).click();
    const preview = page.locator('.browser-tab-selected .chat-mobile-text-preview');
    const code = preview.locator('pre');
    const text = preview.locator('.chat-file-metadata span').first();
    const download = preview.getByRole('button', { name: '下载', exact: true });
    await expect(text).toContainText(long ? /当前文件内容.*79/ : '当前文件内容');
    await expect(download).toBeEnabled();
    await expect(code).toContainText(long ? 'const files' : 'const retained');
    const label = (await text.boundingBox())!;
    const action = (await download.boundingBox())!;
    expect(action.x).toBeGreaterThanOrEqual(label.x + label.width);
    expect(label.y + label.height / 2).toBeGreaterThan(action.y);
    expect(label.y + label.height / 2).toBeLessThan(action.y + action.height);
    const box = (await preview.locator('.chat-code-block').boundingBox())!;
    const nav = (await page.locator('nav').last().boundingBox())!;
    expect(Math.abs(nav.y - box.y - box.height)).toBeLessThan(20);
    if (long) {
      await code.hover();
      await page.mouse.wheel(0, 620);
      await expect.poll(() => code.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
      expect(await download.boundingBox()).toEqual(action);
      expect(await page.locator('nav').last().boundingBox()).toEqual(nav);
      await page.screenshot({ path: info.outputPath(`web-mobile-${enlarged ? 'dark-20px' : 'light-14px'}-code.png`) });
    } else {
      expect(await code.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
    }
    await page.locator('nav').getByRole('button', { name: '聊天', exact: true }).click();
  }
});

for (const enlarged of [false, true]) test(`chat previews allocate retained browser tabs ${enlarged}`, async ({ page }, info) => {
  await setPreviewAppearance(page, enlarged);
  await page.route('**/preview-site/page', route => route.fulfill({ contentType: 'text/html', body: '<h1>Website preview</h1>' }));
  await page.route('**/preview-site/image.svg', route => route.fulfill({ contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180">'
      + '<rect width="320" height="180" fill="#d5eee5"/><circle cx="160" cy="90" r="50" fill="#138475"/></svg>' }));
  await page.goto('e2e/mobile-chat-browser-harness.html', { waitUntil: 'domcontentloaded' });
  const chat = page.locator('main.chat-page');
  const browser = page.locator('.browser-main-page');
  const back = () => page.locator('nav').getByRole('button', { name: '聊天', exact: true }).click();
  await chat.getByRole('button', { name: '页面预览.html', exact: true }).click();
  await expect(browser).toBeVisible();
  await expect(browser.locator('.pm-browser-page')).toHaveCount(2);
  const first = browser.locator('.pm-browser-page').nth(1).locator('iframe');
  await expect(first.contentFrame().getByRole('heading')).toHaveText('聊天页面预览');
  await first.contentFrame().getByRole('textbox').fill('独立标签保留状态');
  await page.screenshot({ path: info.outputPath(`web-mobile-${enlarged ? 'dark-20px' : 'light-14px'}-html.png`) });
  await back();
  await chat.getByRole('button', { name: '页面预览.html', exact: true }).click();
  await expect(browser.locator('.pm-browser-page')).toHaveCount(3);
  await expect(browser.locator('.pm-browser-page').nth(2).locator('iframe').contentFrame().getByRole('textbox'))
    .toHaveValue('保留页面状态');
  await browser.getByRole('button', { name: /管理标签页/ }).click();
  await page.screenshot({ path: info.outputPath(`web-mobile-${enlarged ? 'dark-20px' : 'light-14px'}-duplicate-tabs.png`) });
  await browser.getByRole('button', { name: '页面预览.html', exact: true }).first().click();
  await expect(first.contentFrame().getByRole('textbox')).toHaveValue('独立标签保留状态');
  await back();
  await chat.getByRole('button', { name: '说明文档.md', exact: true }).click();
  await expect(browser.getByRole('heading', { name: '中文预览标题' })).toBeVisible();
  await page.screenshot({ path: info.outputPath(`web-mobile-${enlarged ? 'dark-20px' : 'light-14px'}-markdown.png`) });
  await browser.getByRole('button', { name: '相关文件', exact: true }).click();
  await expect(browser.locator('.pm-browser-page')).toHaveCount(5);
  await expect(browser.locator('.pm-browser-page').last()).toContainText('const retained');
  await back();
  await chat.getByRole('button', { name: '下载文件.zip', exact: true }).click();
  await expect(browser.locator('.resource-download-card')).toBeVisible();
  await back();
  await chat.getByRole('link', { name: '网页链接' }).click();
  await back();
  await chat.getByRole('link', { name: '网页链接' }).click();
  await expect(browser.locator('.pm-browser-page')).toHaveCount(8);
  await expect(browser.locator('.pm-browser-page').last().locator('iframe').contentFrame().getByRole('heading'))
    .toHaveText('Website preview');
  for (const gesture of ['right-click', 'long-press']) {
    await back();
    const thumbnail = chat.getByRole('button', { name: '放大查看：图片菜单' });
    await thumbnail.scrollIntoViewIfNeeded();
    if (gesture === 'right-click') await thumbnail.click({ button: 'right' });
    else {
      const bounds = (await thumbnail.boundingBox())!;
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart',
        touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }] });
      await page.waitForTimeout(700);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    }
    await page.getByRole('menuitem', { name: '在内置浏览器中打开' }).click();
    const image = browser.locator('.pm-browser-page').last().getByRole('img');
    await expect(image).toBeVisible();
    await image.tap();
    await expect(browser).toBeVisible();
    await expect(image).toBeVisible();
  }
  await expect(browser.locator('.pm-browser-page')).toHaveCount(10);
  await page.screenshot({ path: info.outputPath(`web-mobile-${enlarged ? 'dark-20px' : 'light-14px'}-image.png`) });
});
