import { useContext, useEffect, useRef, useState } from 'react';
import { Check, ClipboardPaste, Copy, Download, Eye, FilePlus, FolderPlus, Link, Pencil, Quote, Scissors,
  Trash2, X } from 'lucide-react';
import { displayError, t } from '../../../../shared/localization/browserClient';
import { entryNameError } from '../../../../shared/project-browser/entryActions';
import { browserHost } from '../../../../shared/project-browser/views/browserHost';
import { useMobileFileActions, type DiscoveryFilesProps, type MobileFileActions }
  from '../../../../shared/project-explorer/useMobileFileActions';
import { useMobileFilePreview } from '../../../../shared/project-explorer/useMobileFilePreview';
import type { ExplorerEntry } from '../../../../shared/project-explorer/model';
import type { useMobileFiles } from '../../../../shared/project-explorer/useMobileFiles';
import type { ProjectBrowserClient } from '../../../../shared/project-browser/protocol';
import { BrowserNavigationContext } from '../../../../shared/browser/BrowserNavigationProvider';
import { randomUUID } from '../../../../shared/crypto/randomUUID';
import { fileResourceUrl } from '../../../../shared/file-preview/resourceAddress';
import { LoungeFilePreviewContent } from '../../../../shared/lounge/LoungeFilePreviewContent';
import type { RemoteDevice } from '../types';

function Preview({ client, entry }: { client: ProjectBrowserClient; entry: ExplorerEntry }) {
  const { result, failed } = useMobileFilePreview(client, entry, randomUUID);
  return result ? <LoungeFilePreviewContent {...result} /> : <p role="status" className="file-preview-feedback">
    {t(failed ? 'client.filePreview.unavailable' : 'client.projectBrowser.loading')}</p>;
}

export function useEntryActions(browser: ReturnType<typeof useMobileFiles>, props: DiscoveryFilesProps<RemoteDevice>) {
  const navigation = useContext(BrowserNavigationContext);
  return useMobileFileActions(browser, { ...props, host: browserHost(props.client),
    preview: navigation ? entry => navigation.openResource({
      key: JSON.stringify([props.device?.deviceId, entry.path]), url: fileResourceUrl(entry.path), title: entry.name,
      render: ({ active }) => active && <Preview client={props.client} entry={entry} />,
    }) : undefined });
}

const icons = { preview: Eye, reference: Quote, createFile: FilePlus, createFolder: FolderPlus, cut: Scissors,
  copy: Copy, copyPath: Link, paste: ClipboardPaste, rename: Pencil, delete: Trash2, download: Download };
export function FileEntryActions({ actions, ready }: { actions: MobileFileActions; ready: boolean }) {
  const { entry, prompt, busy } = actions;
  const [name, setName] = useState(prompt?.action === 'rename' ? prompt.entry.name : '');
  const deleting = prompt?.action === 'delete';
  const invalid = prompt && !deleting && entryNameError(name);
  const card = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const close = prompt ? actions.cancel : actions.close;
  useEffect(() => {
    const origin = document.activeElement;
    const target = card.current?.querySelector<HTMLElement>('input')
      ?? card.current?.querySelector<HTMLElement>('[role=menuitem]:not(:disabled)')
      ?? card.current?.querySelector<HTMLElement>('.files-dismiss');
    target?.focus();
    if (target instanceof HTMLInputElement) target.select();
    return () => { if (origin instanceof HTMLElement && origin.isConnected) origin.focus(); };
  }, []);
  const title = prompt?.entry.name ?? entry?.name;
  return <div className="files-overlay" onPointerDownCapture={() => { pressed.current = true; }}
    onClickCapture={event => {
      // A touch released after long-press can land on the newly mounted menu or its backdrop.
      if (event.detail && !pressed.current) { event.preventDefault(); event.stopPropagation(); }
      pressed.current = false;
    }}>
    <button className="files-scrim" tabIndex={-1} aria-label={t('client.accounts.cancel')} onClick={close} />
    <div className="files-action-card" role="dialog" aria-modal="true" aria-label={title} ref={card}
      onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const fields = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')];
        event.preventDefault();
        fields[(fields.indexOf(document.activeElement as HTMLElement) + (event.shiftKey ? -1 : 1) + fields.length)
          % fields.length]?.focus();
      }}>
      <div className="files-action-title"><strong>{title}</strong>
        <button className="files-dismiss" aria-label={t('client.accounts.cancel')} disabled={busy} onClick={close}>
          <X size={18} /></button></div>
      {entry && <div role="menu" aria-label={t('client.projectBrowser.fileActions')}>{actions.items.map(item => {
        const Icon = icons[item.key];
        return <button role="menuitem" key={item.key} disabled={item.disabled || !ready}
          className={item.key === 'delete' ? 'danger' : ''} onClick={() => actions.select(item.key)}>
          <Icon size={18} />{t(item.label)}</button>;
      })}</div>}
      {prompt && <form onSubmit={event => { event.preventDefault(); if (ready && !busy && !invalid) void actions.confirm(name); }}>
        {deleting ? <p>{t(prompt.entry.directory ? 'client.projectBrowser.thisWillDeleteTheFolderAndAllItsContentsIncluding'
          : 'client.projectBrowser.thisWillDeleteTheFileIncludingUnsavedChangesThisCannot')}</p>
          : <label>{t(prompt.action === 'rename' ? 'client.projectBrowser.renamed' : prompt.action === 'createFile'
            ? 'client.projectBrowser.newFile' : 'client.projectBrowser.newFolder')}
            <input value={name} maxLength={255} disabled={busy} onChange={e => setName(e.target.value)} /></label>}
        {name && invalid && <p role="alert">{t(invalid)}</p>}
        {actions.error && <p role="alert">{displayError(actions.error)}</p>}
        <button className={deleting ? 'danger' : ''} disabled={!ready || busy || !!invalid} type="submit">
          <Check size={18} />{t(deleting ? 'client.mobile.confirmDeletion' : 'client.projectBrowser.ok')}</button>
      </form>}
    </div>
  </div>;
}
