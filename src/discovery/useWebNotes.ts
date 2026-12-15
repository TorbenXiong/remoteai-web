import { useMemo } from 'react';
import { directoryPath, type NoteDirectory, type NoteOptions } from '../../../../shared/notes/model';
import { useBrowserNotes } from '../../../../shared/notes/useBrowserNotes';
import { authorizedFetch } from '../api';
import type { AuthSession } from '../types';

const owner = (session: AuthSession | null) =>
  session ? JSON.stringify([session.baseUrl, session.profile?.id || session.email]) : '';

export function useWebNotes(session: AuthSession | null, peers: NoteOptions['peers']) {
  const scope = owner(session);
  const directory = useMemo<NoteDirectory | undefined>(() => {
    if (!scope) return;
    async function request(path: string, init: RequestInit) {
      const response = await authorizedFetch(path, init, current => {
        if (owner(current) !== scope) throw new Error('client.notes.offline');
      });
      if (!response.ok) throw new Error('client.notes.offline');
      return response.json();
    }
    return {
      list: () => request(directoryPath, { cache: 'no-store' }),
      put: (id, change) => request(directoryPath + '/' + id, { method: 'PUT', body: JSON.stringify(change) }),
    };
  }, [scope]);
  return useBrowserNotes(scope, peers, directory);
}
