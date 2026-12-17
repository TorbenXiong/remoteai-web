import { useMemo } from 'react';
import { directoryPath, type NoteDirectory, type NoteOptions } from '../../../../shared/notes/model';
import { boardsPath, type BoardOptions } from '../../../../shared/boards/library';
import { useBrowserBoards } from '../../../../shared/boards/useBrowserBoards';
import { useBrowserNotes } from '../../../../shared/notes/useBrowserNotes';
import { useBrowserWorkbooks } from '../../../../shared/workbooks/useBrowserWorkbooks';
import { workbooksPath } from '../../../../shared/workbooks/sync';
import type { WorkbookPeers } from '../../../../shared/workbooks/transfer';
import { authorizedFetch } from '../api';
import type { AuthSession } from '../types';

const owner = (session: AuthSession | null) =>
  session ? JSON.stringify([session.baseUrl, session.profile?.id || session.email]) : '';

function useDirectory(scope: string, base: string, offline: string) {
  return useMemo<NoteDirectory | undefined>(() => {
    if (!scope) return;
    async function request(path: string, init: RequestInit) {
      const response = await authorizedFetch(path, init, current => {
        if (owner(current) !== scope) throw new Error(offline);
      });
      if (!response.ok) throw new Error(offline);
      return response.json();
    }
    return {
      list: () => request(base, { cache: 'no-store' }),
      put: (id, change) => request(base + '/' + id, { method: 'PUT', body: JSON.stringify(change) }),
      putTree: base === directoryPath
        ? tree => request(base + '/tree', { method: 'PUT', body: JSON.stringify(tree) }) : undefined,
    };
  }, [scope, base, offline]);
}

export function useWebLibraries(session: AuthSession | null,
  peers: NoteOptions['peers'] & BoardOptions['peers'] & WorkbookPeers, downloadOwner: string) {
  const scope = owner(session);
  const notes = useDirectory(scope, directoryPath, 'client.notes.offline');
  const boards = useDirectory(scope, boardsPath, 'client.boards.offline');
  const workbooks = useDirectory(scope, workbooksPath, 'client.workbooks.offline');
  return { notes: useBrowserNotes(scope, peers, notes), boards: useBrowserBoards(scope, peers, boards),
    workbooks: useBrowserWorkbooks(scope, downloadOwner, peers, workbooks) };
}
