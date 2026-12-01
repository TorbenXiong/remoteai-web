import { useState } from 'react';
import { Select } from 'antd';
import { AntigravityAccountsPanel } from '../../../../shared/accounts/AntigravityAccountsPanel';
import { uiText } from '../../../../shared/localization/uiText';
import type { AuthSession, RemoteDevice } from '../types';
import { useChat } from '../chat/useChat';

export function AntigravityAccounts({ session, devices, preferredDevice, add, onAdded, privacyMode }: {
  session: AuthSession; devices: RemoteDevice[]; preferredDevice?: string | null;
  add: boolean; onAdded: () => void; privacyMode: boolean;
}) {
  const [selected, setSelected] = useState<string>();
  const online = devices.filter(device => device.online);
  const deviceId = online.find(device => device.deviceId === (selected ?? preferredDevice))?.deviceId
    ?? online[0]?.deviceId ?? '';
  return <section className="claude-accounts-section">
    <Select aria-label={uiText('client.antigravity.selectDevice')} value={deviceId || undefined}
      placeholder={uiText('client.officialAccounts.selectDevice')} onChange={setSelected} style={{ minWidth: 220 }}
      options={online.map(device => ({ label: device.name, value: device.deviceId }))} />
    <Connected key={deviceId} session={session} deviceId={deviceId} add={add}
      onAdded={onAdded} privacyMode={privacyMode} />
  </section>;
}

function Connected({ session, deviceId, ...props }: {
  session: AuthSession; deviceId: string; add: boolean; onAdded: () => void; privacyMode: boolean;
}) {
  const chat = useChat(session, deviceId, false);
  return <AntigravityAccountsPanel {...props} transport={chat.controller.antigravityAccounts}
    ready={chat.state.ready && Boolean(deviceId)} />;
}
