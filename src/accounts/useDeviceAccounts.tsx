import { Select } from 'antd';
import { Toast } from 'antd-mobile';
import { useEffect, useState } from 'react';
import { useAntigravityAccounts } from '../../../../shared/accounts/useAntigravityAccounts';
import { useClaudeAccounts } from '../../../../shared/accounts/useClaudeAccounts';
import type { OfficialAccountSource } from '../../../../shared/accounts/source';
import { uiText } from '../../../../shared/localization/uiText';
import { useAppDispatch } from '../hooks';
import { accountDeviceSelected } from '../store';
import { useChat } from '../chat/useChat';
import type { AuthSession, RemoteDevice } from '../types';
import { selectUsageDevice } from './remoteUsage';

type DeviceSource = Exclude<OfficialAccountSource, 'codex'>;

export function useDeviceAccounts(session: AuthSession, devices: RemoteDevice[], preferred: string | null) {
  const dispatch = useAppDispatch();
  const deviceId = selectUsageDevice(devices, preferred)?.deviceId ?? '';
  const { controller, state } = useChat(session, deviceId, false);
  const ready = state.ready && Boolean(deviceId);
  const claude = useClaudeAccounts(controller.claudeAccounts, ready);
  const antigravity = useAntigravityAccounts(controller.antigravityAccounts, ready);
  const [pending, setPending] = useState<{ controller: typeof controller; source: DeviceSource }>();
  const showClaude = claude.setDialog;
  const showAntigravity = antigravity.setDialog;
  useEffect(() => {
    if (!pending) return;
    if (pending.controller === controller) {
      if (!ready) return;
      const show = pending.source === 'claudeCode' ? showClaude : showAntigravity;
      show({ kind: 'login' });
    }
    setPending(undefined);
  }, [controller, pending, ready, showClaude, showAntigravity]);
  const openLogin = (source: DeviceSource) => {
    if (!deviceId) { Toast.show(uiText('client.officialAccounts.noDevice')); return; }
    if (!ready) Toast.show(uiText('client.settings.connecting'));
    setPending({ controller, source });
  };
  const online = devices.filter(device => device.online);
  const deviceSelector = online.length > 0 && <Select aria-label={uiText('client.officialAccounts.selectDevice')}
    className="accounts-device-selector" value={deviceId} onChange={id => dispatch(accountDeviceSelected(id))}
    options={online.map(device => ({ label: device.name, value: device.deviceId }))} />;
  return { claude, antigravity, deviceSelector, openLogin };
}
