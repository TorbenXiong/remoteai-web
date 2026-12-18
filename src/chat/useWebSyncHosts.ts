import { useEffect, useMemo } from 'react';
import { remoteSyncHost } from '../../../../shared/conversation/sync/remote';
import { webChatConnection } from './webChatConnection';
import type { AuthSession, RemoteDevice } from '../types';

import { syncHosts, notifySyncHosts } from '../../../../shared/conversation/sync/downloads';
import { downloadOwner } from '../../../../shared/downloads/manager';

export function useWebSyncHosts(session: AuthSession, devices: RemoteDevice[]) {
  const signature = JSON.stringify(devices.filter(device => device.online)
    .map(({ deviceId, name }) => ({ deviceId, name })));
  const hosts = useMemo(() => syncHosts(downloadOwner(session), (JSON.parse(signature) as Pick<RemoteDevice, 'deviceId' | 'name'>[])
    .map(device => ({ id: device.deviceId, create: () => remoteSyncHost({ id: device.deviceId, name: device.name,
      connect: events => webChatConnection(session, device.deviceId, events),
    }) }))), [session.baseUrl, session.email, signature]);
  useEffect(() => { notifySyncHosts(); }, [hosts]);
  return hosts;
}

export function WebSyncDownloads({ session, devices }: { session: AuthSession; devices: RemoteDevice[] }) {
  useWebSyncHosts(session, devices);
  return null;
}
