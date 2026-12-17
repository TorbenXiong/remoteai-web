import { Button } from 'antd';
import { Popup, SafeArea } from 'antd-mobile';
import { t, useLanguage } from '../../../../shared/localization/browserClient';
import { AccountBindingDialog, AccountBindingQuestion } from '../../../../shared/totp/AccountBindingDialog';
import type { BindingPrompt } from '../../../../shared/totp/useAccountBinding';
import './form.less';

export function WebAccountBindingDialog({ prompt, desktop }: { prompt: BindingPrompt; desktop: boolean }) {
  useLanguage();
  if (desktop) return <AccountBindingDialog prompt={prompt} />;
  const confirm = t('client.totpBinding.confirm');
  return <Popup visible bodyClassName="totp-binding-popup" closeOnMaskClick={false}>
    <section role="dialog" aria-modal="true" aria-labelledby="totp-binding-title">
      <div className="sheet-handle" />
      <h2 id="totp-binding-title">{t('client.totpBinding.title')}</h2>
      <AccountBindingQuestion key={prompt.key} prompt={prompt} />
      <div className="totp-sheet-actions">
        <Button disabled={prompt.busy} onClick={prompt.keepSeparate}>{t('client.totpBinding.keep')}</Button>
        <Button type="primary" loading={prompt.busy} aria-label={confirm}
          aria-busy={prompt.busy} disabled={prompt.busy} onClick={prompt.confirm}>{confirm}</Button>
      </div>
      <SafeArea position="bottom" />
    </section>
  </Popup>;
}
