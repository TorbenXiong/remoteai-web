import { useEffect } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, File, FolderClosed, HardDrive,
  Monitor, RotateCw, Search, SlidersHorizontal } from 'lucide-react';
import { getLocale, t, useLanguage } from '../../../../shared/localization/browserClient';
import { ChatDevices } from '../../../../shared/remote-chat/views/ChatDevices';
import { textKey } from '../../../../shared/project-explorer/model';
import { fileCaption, fileDetails, fileOptionGroups, splitVolume, useMobileFiles,
  type MobileFilesProps } from '../../../../shared/project-explorer/useMobileFiles';
import type { RemoteDevice } from '../types';
import './files.less';

export function FilesPage(props: MobileFilesProps<RemoteDevice>) {
  useLanguage();
  const browser = useMobileFiles(props);
  const locale = getLocale();
  const title = t('client.projectBrowser.browseFiles');
  const computer = t('client.settings.chooseAComputer');
  const backLabel = browser.file || browser.panel || browser.searching ? t(textKey('back'))
    : browser.directory ? t(textKey('up')) : t('client.discovery.back');
  const [volume, tail] = splitVolume(browser.directory);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || browser.panel === 'devices') return;
      event.preventDefault(); browser.back();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [browser.back, browser.panel]);
  return <section className="mobile-files" aria-label={title}>
    <header>
      <button className="files-computer" aria-label={computer} onClick={() => browser.setPanel('devices')}>
        <Monitor size={17} /><span>{props.device?.name || computer}</span><ChevronDown size={14} />
      </button>
      <h1>{browser.file ? t(textKey('details')) : title}</h1>
      <div className="files-tools">{!browser.file && <>
        <button aria-label={t(textKey('search'))} onClick={browser.toggleSearch}>
          <Search size={21} /></button>
        <button aria-label={t(textKey('sort'))}
          aria-expanded={browser.panel === 'options'} onClick={() => browser.setPanel('options')}>
          <SlidersHorizontal size={20} /></button>
      </>}</div>
    </header>
    <div className="files-location">
      <button aria-label={backLabel} onClick={browser.back}><ChevronLeft size={21} /></button>
      <span className="files-path" aria-label={browser.directory || t(textKey('computer'))} title={browser.directory}>
        {volume}<span dir="rtl"><bdi dir="ltr">{tail || (!volume && t(textKey('computer')))}</bdi></span>
      </span>
      {!browser.file && <button disabled={!props.ready} aria-label={t(textKey('refresh'))} onClick={browser.refresh}>
        <RotateCw size={17} /></button>}
    </div>
    {browser.file ? <dl className="files-details">{fileDetails(browser.file, locale, t).map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <>
      {browser.searching && <input className="files-search" type="search" autoFocus value={browser.query}
        aria-label={t(textKey('search'))} placeholder={t(textKey('search'))}
        onChange={e => browser.setQuery(e.target.value)} />}
      <div key={browser.directory} className="files-scroll">
        {browser.status && <p className="files-status" role="status">{t(browser.status)}</p>}
        {props.ready && <div className={'files-entries ' + browser.layout}>{browser.entries.map(entry => {
          const root = !browser.directory;
          const Icon = root ? HardDrive : entry.directory ? FolderClosed : File;
          return <button key={entry.path} className="files-entry" onClick={() => browser.open(entry)}>
            <Icon className={root ? 'drive' : entry.directory ? 'folder' : 'file'} size={30} />
            <span><strong>{entry.name}</strong>{!root && <small>{fileCaption(entry, locale, t)}</small>}</span>
            {entry.directory && browser.layout === 'list' && <ChevronRight size={17} className="files-chevron" />}
          </button>;
        })}</div>}
        {browser.truncated && <p className="files-status">{t(textKey('truncated'))}</p>}
      </div>
    </>}
    {browser.panel === 'options' && <div className="files-overlay">
      <button aria-label={t(textKey('cancel'))} className="files-scrim" onClick={browser.closePanel} />
      <div className="files-options" role="dialog" aria-label={t(textKey('sort'))}>
        {fileOptionGroups.map(group => <div key={group[0]}>{group.map(option => {
          const checked = option === browser.layout || option === browser.sort || option === browser.order;
          return <button key={option} aria-pressed={checked} onClick={() => browser.chooseOption(option)}>
            {t(textKey(option))}{checked && <Check size={18} />}</button>;
        })}</div>)}
      </div>
    </div>}
    {browser.panel === 'devices' && <ChatDevices devices={props.devices} onClose={browser.closePanel}
      choose={id => { browser.closePanel(); props.chooseDevice(id); }} />}
  </section>;
}
