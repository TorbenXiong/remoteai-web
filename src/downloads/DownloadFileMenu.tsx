import { useContext, useRef, useState } from 'react';
import { Dropdown, type MenuProps } from 'antd';
import { ChevronDown, ExternalLink, Globe, Network, Paperclip } from 'lucide-react';
import { BrowserNavigationContext } from '../../../../shared/browser/BrowserNavigationProvider';
import { downloadedFileReferenceError, useReferenceDownloadedFile } from '../../../../shared/chat/DownloadedFileContext';
import { readFileBase64 } from '../../../../shared/chat/fileData';
import { displayError, t } from '../../../../shared/localization/browserClient';
import { downloadPreviewResource, readWebDownload } from '../../../../shared/downloads/previewResource';
import { canPreviewCompletedDownload } from '../../../../shared/downloads/previewCompletedDownload';
import { filePreviewKind } from '../../../../shared/file-preview/kinds';
import type { DownloadTask } from '../../../../shared/downloads/types';
import { checkFileUploadSize } from '../../../../shared/remote-chat/policy';
import { isMapDownload } from '../../../../shared/mind-map/exportDownloads';

export function DownloadFileMenu({ task, busy, onOpen, onReference }: {
  task: DownloadTask; busy: boolean; onOpen: () => void; onReference?: () => void;
}) {
  const browser = useContext(BrowserNavigationContext);
  const addReference = useReferenceDownloadedFile();
  const pending = useRef(false);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const reference = async () => {
    if (pending.current) return;
    pending.current = true; setLoading(true); setError('');
    try {
      await addReference(async mode => {
        checkFileUploadSize(task.size, mode);
        const blob = await readWebDownload(task);
        checkFileUploadSize(blob.size, mode);
        const data = await readFileBase64(new File([blob], task.name));
        return { kind: 'file', name: task.name, path: '', data };
      });
      onReference?.();
    } catch (cause) {
      setError(displayError(downloadedFileReferenceError(cause)));
    } finally { pending.current = false; setLoading(false); }
  };
  const map = isMapDownload(task);
  const items: MenuProps['items'] = [{ key: 'open', label: t(map
    ? 'client.mindMap.title' : 'client.workspaceActions.openInBrowser'),
    icon: map ? <Network size={16} /> : <ExternalLink size={16} />, onClick: onOpen }];
  const preview = !task.browser && browser && canPreviewCompletedDownload(task, 'direct')
    ? () => browser.openResource(downloadPreviewResource(task)) : undefined;
  if (preview) items.push({ key: 'preview', label: t('client.filePreview.openInBuiltInBrowser'),
    icon: <Globe size={16} />, onClick: preview });
  if (!task.browser && onReference) items.push({ key: 'reference', label: t('client.projectBrowser.referenceFile'),
    icon: <Paperclip size={16} />, onClick: () => { void reference(); } });
  const direct = preview && filePreviewKind(task.name) === 'pdf';
  const menu = <Dropdown menu={{ items, className: 'mobile-download-menu' }}
      trigger={['click']} placement="bottomRight" align={{ overflow: { adjustX: true, adjustY: true, shiftY: true } }}
      onOpenChange={setExpanded} disabled={busy || loading}>
      <button type="button" aria-haspopup="menu" aria-expanded={expanded}
        aria-label={direct ? t('client.composer.openWith') : undefined}
        className="download-button" disabled={busy || loading}>
        <ChevronDown size={17} />{!direct && t('client.portForwarding.open')}</button>
    </Dropdown>;
  return <>
    {direct ? <span className="mobile-download-pdf">
      <button type="button" className="download-button" disabled={busy || loading} onClick={preview}>
        <Globe size={16} />{t('client.portForwarding.open')}</button>
      {menu}
    </span> : menu}
    {error && <p role="alert" className="download-notice">{error}</p>}
  </>;
}
