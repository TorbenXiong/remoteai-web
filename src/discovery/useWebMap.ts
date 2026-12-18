import { useMemo } from 'react';
import { useBrowserLibrary } from '../../../../shared/mind-map/useBrowserMap';
import { catalogPath } from '../../../../shared/mind-map/library';
import type { MapSync } from '../../../../shared/mind-map/model';
import type { LoungeAttachmentManager } from '../../../../shared/lounge/attachmentManager';
import { authorizedFetch } from '../api';
import type { AuthSession } from '../types';

const owner = (session: AuthSession | null) => session ? JSON.stringify([session.baseUrl, session.email]) : '';
export function useWebMap(session: AuthSession | null, peers: LoungeAttachmentManager) {
  const scope = owner(session);
  const sync = useMemo<MapSync | undefined>(() => {
    if (!scope) return;
    async function request(path: string, options: RequestInit) {
      const response = await authorizedFetch(path, options, current => {
        if (owner(current) !== scope) throw new Error('client.mindMap.pending');
      });
      if (!response.ok) throw new Error('client.mindMap.pending');
      return response.json();
    }
    return {
      loadLimits: signal => request('/sync/mind-map/limits', { signal }),
      listFiles: () => request(catalogPath, {}),
      putTree: tree => request(catalogPath + '/tree', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tree),
      }),
      exchange: ({ fileId, ...input }) => request(fileId ? catalogPath + '/' + fileId : '/sync/mind-map', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
    };
  }, [scope]);
  return useBrowserLibrary(scope, peers, sync, 'Web');
}
