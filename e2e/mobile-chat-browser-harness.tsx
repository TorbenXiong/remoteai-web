import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { fromByteArray } from 'base64-js';
import { localBrowserWorkbooks } from '../../../shared/workbooks/useBrowserWorkbooks';
import { WorkbooksPage } from '../../../shared/workbooks/WorkbooksPage';
import { RecentWorkbooksContext } from '../../../shared/workbooks/useWorkbookPreview';
import type { FileRead } from '../../../shared/remote-chat/fileDownload';
import { workbookMime } from '../../../shared/workbooks/format';
import { ApplicationTypography } from '../../../shared/appearance/ApplicationTypography';
import { BrowserNavigationProvider } from '../../../shared/browser/BrowserNavigationProvider';
import { BrowserPage } from '../../../shared/browser/BrowserPage';
import { BookmarkProvider } from '../../../shared/browser/bookmarks/context';
import { ChatDetailsWorkspace } from '../../../shared/remote-chat/views/ChatDetailsWorkspace';
import { ChatFileContext } from '../../../shared/remote-chat/views/ChatFileLink';
import { ChatImageContext } from '../../../shared/remote-chat/views/ChatImage';
import { ChatMarkdown } from '../../../shared/remote-chat/views/ChatMarkdown';
import { ChatMessages } from '../../../shared/remote-chat/views/ChatMessages';
import type { Thread } from '../../../shared/remote-chat/views/types';
import { setLanguage } from '../../../shared/localization/browserLanguage';
import { WebLocaleProvider } from '../src/i18n/WebLocaleProvider';
import { initializeTheme } from '../src/theme/preference';
import 'antd/dist/reset.css';
import 'antd-mobile/es/global';
import '../src/styles.css';
import '../../../shared/remote-chat/views/chat.css';
import '../../../shared/remote-chat/views/messages.css';
import { bindBrowserDownloads } from './browser-download-fixture';

initializeTheme(); setLanguage('zh');
const files: Record<string, string> = {
  'C:/fixture/页面预览.html': '<!doctype html><h1>聊天页面预览</h1><input aria-label="draft" value="保留页面状态">',
  'C:/fixture/说明文档.md': '# 中文预览标题\n\n聊天预览在独立标签中打开。\n\n[相关文件](代码预览.ts#L2)',
  'C:/fixture/图文.md': '# 年度工作总结\n\n![同目录截图](./第01页%20截图.png)\n\n![上级目录截图](../图片/第02页.png)',
  'C:/fixture/代码预览.ts': 'const retained = true;\nconst newTab = true;\n',
  'C:/fixture/文件清单.ts': ['const files = [',
    ...Array.from({ length: 180 }, (_, i) => `  { id: ${i + 1}, path: "src/components/Document${i + 1}.tsx" },`),
    '];'].join('\n'),
};
const transfers = new Map<string, Uint8Array>();
const context = { threadId: 'fixture', ready: true,
  load: async (_thread: string, path: string) => ({
    path: path.endsWith('图文.md') ? 'C:/fixture/报告/备注/图文.md' : path, text: files[path],
  }),
  client: { open: async (_thread: string, path: string) => {
    if (!path.endsWith('.xlsx')) throw new Error('Unavailable fixture file');
    const id = crypto.randomUUID();
    const bytes = new Uint8Array(await (await fetch('/workbook-fixture.xlsx')).arrayBuffer());
    transfers.set(id, bytes);
    return { id, name: path.split('/').at(-1)!, mimeType: workbookMime, size: bytes.byteLength };
  }, read: async ({ id, offset, length }: FileRead) => ({ offset,
    data: fromByteArray(transfers.get(id)!.subarray(offset, offset + length)) }),
  close: async (_thread: string, id: string) => { transfers.delete(id); } },
};
const reply = new URLSearchParams(location.search).get('reply');
const thread: Thread | null = reply ? { id: 'fixture', cwd: '', preview: '', updatedAt: 1,
  turns: [{ id: 'turn', status: 'completed', items: [
    { id: 'question', type: 'userMessage', text: '请根据周报生成 12 月绩效表。' },
    { id: 'answer', type: 'agentMessage', phase: 'final_answer', text: reply },
  ] }] } : null;
if (reply) files['D:/项目资料/周报/填写说明.md'] = '# 填写说明\n\n已保留原表结构和格式。';
const images = { threadId: 'fixture', ready: true, load: async (_thread: string, source: string) => {
  const path = source.startsWith('file:') ? decodeURIComponent(new URL(source).pathname).slice(1) : source;
  const screenshots = ['C:/fixture/报告/备注/第01页 截图.png', 'C:/fixture/报告/图片/第02页.png'];
  const url = screenshots.includes(path) ? '/web/icon-192.png' : source;
  if (!screenshots.includes(path) && url !== location.origin + '/preview-site/image.svg') {
    throw new Error('Unknown fixture image: ' + path);
  }
  const response = await fetch(url);
  return URL.createObjectURL(await response.blob());
} };
bindBrowserDownloads(context.client);
function Fixture() {
  const [browser, setBrowser] = useState(false);
  const [discover, setDiscover] = useState(false);
  const [library] = useState(() => localBrowserWorkbooks('phone', 'phone'));
  return <ApplicationTypography><WebLocaleProvider><BookmarkProvider scope="chat-browser-fixture">
    <RecentWorkbooksContext.Provider value={library.recents}>
    <BrowserNavigationProvider onOpen={() => setBrowser(true)}>
      <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
        <main className="chat-page" hidden={browser || discover} style={{ flex: 1, minHeight: 0 }}>
          <ChatFileContext.Provider value={context}><ChatImageContext.Provider value={images}>
            <ChatDetailsWorkspace selected="fixture" active={!browser} enabled={false}>
              {thread ? <div className="chat-conversation">
                <header className="chat-header"><h2>12 月绩效表</h2></header>
                <ChatMessages thread={thread} />
              </div> : <div className="chat-conversation" style={{ padding: 16 }}><ChatMarkdown text={
                Object.keys(files).map(path =>
                  `[${path.split('/').at(-1)}](${path}${path.endsWith('文件清单.ts') ? '#L79' : ''})`).join('\n\n')
                + `\n\n[下载文件.zip](C:/fixture/下载文件.zip)\n\n[网页链接](${location.origin}/preview-site/page)`
                + `\n\n![图片菜单](${location.origin}/preview-site/image.svg)`} /></div>}
            </ChatDetailsWorkspace>
          </ChatImageContext.Provider></ChatFileContext.Provider>
        </main>
        <BrowserPage language="zh" active={browser && !discover} onClose={() => setBrowser(false)} />
        {discover && <WorkbooksPage library={library} mobile onBack={() => setDiscover(false)} />}
        <nav style={{ display: 'flex', justifyContent: 'space-around', padding: 12 }}>
          <button onClick={() => { setDiscover(false); setBrowser(false); }}>聊天</button>
          {thread && <button onClick={() => setDiscover(true)}>表格</button>}
          <button onClick={() => { setDiscover(false); setBrowser(true); }}>浏览器</button>
        </nav>
      </div>
    </BrowserNavigationProvider>
    </RecentWorkbooksContext.Provider>
  </BookmarkProvider></WebLocaleProvider></ApplicationTypography>;
}
createRoot(document.getElementById('root')!).render(<Fixture />);
