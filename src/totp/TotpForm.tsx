import { t, useLanguage } from '../../../../shared/localization/browserClient';
import { useRef, useState, type ChangeEvent } from 'react';
import { Toast } from 'antd-mobile';
import { Button, Form, Input, Modal, Select } from 'antd';
import { QrCode } from 'lucide-react';
import { normalizeTotpSecret, parseOtpAuthUri } from '../totp';
import { ACCOUNT_TOTP, resolveTotpDraft, withAccountPreset } from '../../../../shared/totp/accountBinding';
import { ServiceNameField } from '../../../../shared/totp/ServiceNameField';
import type { TotpEntry } from '../types';
import { AdaptiveSheet } from '../../../../shared/layout/AdaptiveSheet';
import { useDesktopLayout } from '../../../../shared/layout/useDesktopLayout';
import './form.less';

type Draft = Omit<TotpEntry, 'id' | 'createdAt' | 'updatedAt'>;
const EMPTY_DRAFT: Draft = { issuer: '', accountName: '', secret: '', ...ACCOUNT_TOTP };

async function scanQrFile(file: File) {
  const detectorType = (window as unknown as {
    BarcodeDetector?: new (options: { formats: string[] }) => {
      detect(source: ImageBitmap): Promise<Array<{ rawValue?: string }>>;
    };
  }).BarcodeDetector;
  if (!detectorType) throw new Error(t("client.settings.thisBrowserCannotScanQrCodesPasteTheKeyManually"));
  const bitmap = await createImageBitmap(file);
  try {
    const values = await new detectorType({ formats: ['qr_code'] }).detect(bitmap);
    const value = values[0]?.rawValue;
    if (!value) throw new Error(t("client.settings.noValidQrCodeFound"));
    return parseOtpAuthUri(value);
  } finally { bitmap.close(); }
}

export function TotpForm({ entry, scanFirst, onSave, onClose }: {
  entry: TotpEntry | null; scanFirst: boolean; onSave: (draft: Draft, id?: string) => void; onClose: () => void;
}) {
  useLanguage();
  const desktop = useDesktopLayout();
  const [draft, setDraft] = useState<Draft>(entry ?? EMPTY_DRAFT);
  const [scanning, setScanning] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const official = Boolean(draft.chatGptBinding);
  const accountLabel = t(official ? 'client.totpBinding.email' : 'client.settings.accountName');
  const fileRef = useRef<HTMLInputElement>(null);
  const save = () => {
    try {
      const imported = draft.secret.trim().toLowerCase().startsWith('otpauth://')
        ? parseOtpAuthUri(draft.secret) : undefined;
      const parsed = resolveTotpDraft(imported ? draft : {
        ...draft, issuer: draft.issuer.trim(), accountName: draft.accountName.trim(),
        secret: normalizeTotpSecret(draft.secret),
      }, imported);
      if (typeof parsed === 'string') throw new Error(t(parsed));
      if (!parsed.issuer) throw new Error(t("client.settings.enterAServiceName"));
      if (!Number.isInteger(parsed.period) || parsed.period < 15 || parsed.period > 120) {
        throw new Error(t("client.settings.invalidVerificationPeriod"));
      }
      onSave(parsed, entry?.id);
      Toast.show({ icon: 'success', content: t("client.settings.2faKeySaved") });
      onClose();
    } catch (error) {
      Toast.show({ icon: 'fail', content: error instanceof Error ? error.message : t("client.settings.invalid2faKey") });
    }
  };
  const importQr = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setScanning(true);
    try {
      const values = resolveTotpDraft(draft, await scanQrFile(file));
      if (typeof values === 'string') throw new Error(t(values));
      setDraft(values);
    }
    catch (error) {
      Toast.show({ icon: 'fail', content: error instanceof Error ? error.message : t("client.settings.couldNotReadTheQrCode") });
    } finally { setScanning(false); }
  };
  const title = t(entry ? 'client.settings.edit2faKey' : 'client.settings.add2faKey');
  const update = (values: Partial<Draft>) => setDraft(current => ({ ...current, ...values }));
  const hint = official && <p className="verification-binding-hint">{t('client.totpBinding.hint')}</p>;
  const fields = <div className="totp-entry-fields">
    {scanFirst && <p className="settings-hint">{t('client.settings.chooseAQrCodeFromYourPhotosOrTakeA')}</p>}
    <Button className="totp-entry-qr" loading={scanning} onClick={() => fileRef.current?.click()}
      icon={desktop && <QrCode size="1em" />}>{t('client.settings.chooseQrCodeImage')}</Button>
    <input ref={fileRef} hidden type="file" accept="image/*" onChange={event => void importQr(event)} />
    <Form layout="vertical" component="div" requiredMark={false}>
      <div className="totp-entry-identity">
        <Form.Item label={t('client.settings.serviceName')} htmlFor="totp-service">
          <ServiceNameField id="totp-service" label={t('client.settings.serviceName')} value={draft.issuer}
            placeholder={t('client.mobile.forExampleGithub')} official={official}
            onPreset={selected => setDraft(current => withAccountPreset(current, selected))}
            onChange={issuer => update({ issuer })} />
          {!desktop && hint}
        </Form.Item>
        <Form.Item label={accountLabel} htmlFor="totp-account">
          <Input id="totp-account" value={draft.accountName} autoComplete="off" maxLength={320} enterKeyHint="next"
            onPressEnter={() => document.getElementById('totp-secret')?.focus()}
            placeholder={official ? 'name@example.com' : t('client.mobile.emailOrUsername')}
            inputMode={official ? 'email' : 'text'} autoCapitalize="none" autoCorrect="off"
            onChange={event => update({ accountName: event.target.value })} />
        </Form.Item>
      </div>
      {desktop && hint}
      <Form.Item label={t('client.mobile.secretKey')} htmlFor="totp-secret">
        <div className="totp-entry-secret">
          <Input id="totp-secret" value={draft.secret} autoComplete="off" autoCorrect="off" spellCheck={false}
            type={showSecret ? 'text' : 'password'} placeholder={t('client.mobile.base32KeyOrOtpauthUrl')}
            onChange={event => update({ secret: event.target.value })} />
          <button type="button" onClick={() => setShowSecret(current => !current)}>
            {t(showSecret ? 'client.mobile.hide' : 'client.mobile.view.db8db0')}
          </button>
        </div>
      </Form.Item>
      <div className="totp-entry-options">
        <Choice label={t('client.mobile.algorithm')} items={['SHA1', 'SHA256', 'SHA512'] as const}
          desktop={desktop} active={draft.algorithm} onChange={algorithm => update({ algorithm })} />
        <Choice label={t('client.mobile.codeDigits')} items={[6, 8] as const}
          desktop={desktop} active={draft.digits} onChange={digits => update({ digits })} />
        <Form.Item label={t('client.mobile.refreshPeriodSeconds')} htmlFor="totp-period">
          <Input id="totp-period" value={draft.period || ''} inputMode="numeric" maxLength={3} placeholder="30"
            onChange={event => update({ period: Number(event.target.value.replace(/\D/g, '')) })} />
          {!desktop && <p className="totp-entry-note">{t('client.mobile.choose15120SecondsUsually30')}</p>}
        </Form.Item>
      </div>
    </Form>
  </div>;
  const cancel = t('client.accounts.cancel');
  const submit = t('client.projectBrowser.save');
  if (desktop) return <Modal className="totp-entry-modal" open centered title={title} onCancel={onClose}
    cancelText={cancel} onOk={save} okText={submit} okButtonProps={{ disabled: scanning }}>{fields}</Modal>;
  return <AdaptiveSheet open presentation="bottom" title={title} className="totp-entry-sheet"
    subtitle={t('client.mobile.supportsStandardAuthenticatorKeysAndQrCodes')} onClose={onClose}>
    {fields}
    <div className="totp-sheet-actions">
      <Button onClick={onClose}>{cancel}</Button>
      <Button type="primary" onClick={save} disabled={scanning}>{submit}</Button>
    </div>
  </AdaptiveSheet>;
}

function Choice<T extends string | number>({ label, items, desktop, active, onChange }: {
  label: string;
  items: readonly T[];
  desktop: boolean;
  active: T;
  onChange: (value: T) => void;
}) {
  return <Form.Item label={label}>
    {desktop ? <Select aria-label={label} options={items.map(value => ({ value, label: String(value) }))}
      value={active} onChange={onChange} /> : <div className="totp-entry-choices" role="group" aria-label={label}>
      {items.map(value => <Button key={value} aria-pressed={value === active}
        onClick={() => onChange(value)}>{value}</Button>)}
    </div>}
  </Form.Item>;
}
