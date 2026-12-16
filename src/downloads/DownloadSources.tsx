import { ChevronRight, Folder, Info, Monitor } from 'lucide-react';
import type { DownloadConnection } from '../../../../shared/downloads/types';
import { displayText, t } from '../../../../shared/localization/browserClient';
import { downloadConnectionLabel } from '../../../../shared/remote-chat/downloadConnection';

function SourceCard({ project, disabled, open }: { project?: boolean; disabled: boolean; open(): void }) {
  const title = t(project ? 'client.downloads.currentProject' : 'client.downloads.thisComputer');
  return <button type="button" className="download-card" aria-label={title} disabled={disabled} onClick={open}>
    <span className="download-source-icon">{project ? <Folder size={20} /> : <Monitor size={20} />}</span>
    <span className="download-source-label">
      <strong>{title}</strong>
      <small>{t(project ? 'client.mobile.browseProjectFiles' : 'client.mobile.browseComputerFiles')}</small>
    </span>
    <ChevronRight size={12} />
  </button>;
}

export function DownloadSources({ connection, browse }: {
  connection?: DownloadConnection; browse: (scope: 'computer' | 'project') => void;
}) {
  const ready = !!connection?.ready;
  const project = ready && !!(connection.cwd || connection.threadId);
  return <>
    <div className="download-source-heading">
      <span>{t('client.mobile.addDownload')}</span>
      <div className="download-connection" role="status">
        <span aria-hidden className={ready ? 'download-connection-dot' : 'download-connection-dot is-offline'} />
        <span className="download-connection-name">
          {connection?.deviceName || t('client.mobile.noComputerConnected')}
        </span>
        {connection && <span>{displayText(downloadConnectionLabel(connection.mode))}</span>}
      </div>
    </div>
    <div className="download-sources">
      <SourceCard project disabled={!project} open={() => browse('project')} />
      <SourceCard disabled={!ready} open={() => browse('computer')} />
    </div>
    {!project && <p className="download-source-hint">
      <Info size={15} />{t(ready ? 'client.mobile.chooseAProjectInChatOrAddDownloadsFromThis'
        : 'client.mobile.connectToAComputerInChatToAddDownloads')}
    </p>}
  </>;
}
