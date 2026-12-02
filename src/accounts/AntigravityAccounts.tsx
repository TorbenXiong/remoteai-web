import { Select } from 'antd';
import { Toast } from 'antd-mobile';
import { useEffect, useState } from 'react';
import { AntigravityUsageDetails } from '../../../../shared/accounts/AntigravityUsage';
import { useAntigravityAccounts } from '../../../../shared/accounts/useAntigravityAccounts';
import { AntigravityAccountActions } from '../../../../shared/accounts/AntigravityAccountActions';
import { antigravityPlan, type AntigravityAccount } from '../../../../shared/accounts/antigravityAccounts';
import { accountSourceLabel } from '../../../../shared/accounts/source';
import { uiText } from '../../../../shared/localization/uiText';
import type { AuthSession, RemoteDevice } from '../types';
import { useChat } from '../chat/useChat';
import { maskEmail } from './formatters';
import { selectUsageDevice } from './remoteUsage';

export function useDeviceAntigravityAccounts(session: AuthSession, devices: RemoteDevice[], preferred: string | null) {
  const [selected, setSelected] = useState<string>();
  const deviceId = selectUsageDevice(devices, selected ?? preferred)?.deviceId ?? '';
  const chat = useChat(session, deviceId, false);
  const manager = useAntigravityAccounts(chat.controller.antigravityAccounts, chat.state.ready && Boolean(deviceId));
  const [pendingLogin, setPendingLogin] = useState('');
  const { ready, setDialog } = manager;
  useEffect(() => {
    if (!pendingLogin) return;
    if (pendingLogin !== deviceId) setPendingLogin('');
    else if (ready) { setDialog({ kind: 'login' }); setPendingLogin(''); }
  }, [pendingLogin, deviceId, ready, setDialog]);
  const openLogin = () => {
    if (ready) setDialog({ kind: 'login' });
    else if (deviceId) { setPendingLogin(deviceId); Toast.show(uiText('client.settings.connecting')); }
    else Toast.show(uiText('client.officialAccounts.noDevice'));
  };
  const online = devices.filter(device => device.online);
  const deviceSelector = online.length > 1 && <Select aria-label={uiText('client.antigravity.selectDevice')}
    value={deviceId} onChange={setSelected}
    options={online.map(device => ({ label: device.name, value: device.deviceId }))} />;
  return { manager, deviceSelector, openLogin };
}

export function AntigravityAccountCard({ account, privateMode, manager }: {
  account: AntigravityAccount; privateMode: boolean; manager: ReturnType<typeof useAntigravityAccounts>;
}) {
  const email = privateMode ? maskEmail(account.email) : account.email;
  return <article className="account-row" data-account-source="antigravity">
    <div className="antigravity-card-body">
      <div className="account-row-identity antigravity-identity">
        <span className="plan-badge">{antigravityPlan(account.plan)}</span><strong>{email}</strong>
        <small>{uiText('client.officialAccounts.source')}: {accountSourceLabel({
          accountSource: 'antigravity' })}</small>
      </div>
      <AntigravityUsageDetails usage={account.usage} includeWindows />
    </div>
    <AntigravityAccountActions manager={manager} id={account.id}
      label={uiText('client.app.moreActionsFor', { value1: email })} />
  </article>;
}
