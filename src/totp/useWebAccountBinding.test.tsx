// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ACCOUNT_TOTP, CHATGPT_ISSUER } from '../../../../shared/totp/accountBinding';
import type { AccountSummary, AuthSession, TotpEntry } from '../types';
import { useWebAccountBinding } from './useWebAccountBinding';

const api = vi.hoisted(() => ({
  getActiveSession: vi.fn(), fetchAccountDetails: vi.fn(), updateAccountDetails: vi.fn(),
}));
vi.mock('../api', () => api);
vi.mock('antd-mobile', () => ({ Toast: { show: vi.fn() } }));
const session: AuthSession = {
  email: 'owner@example.test', baseUrl: 'https://fixture.test', accessToken: 'test', refreshToken: 'test',
};
const account: AccountSummary = {
  id: 'a', email: 'alex@example.test', note: '', expiresAt: '', active: false, usage: {}, plan: 'Plus',
  lastModifiedAt: '2026-01-01T00:00:00Z',
};
const entry: TotpEntry = { ...ACCOUNT_TOTP, id: 'key', issuer: CHATGPT_ISSUER,
  accountName: account.email, secret: 'JBSWY3DPEHPK3PXP', chatGptBinding: 'pending',
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
const manager = { entries: [entry], saveEntry: vi.fn() };
let root: Root;
let binding: ReturnType<typeof useWebAccountBinding>;
function Probe({ accounts, entries, signedOut }: {
  accounts: AccountSummary[]; entries: TotpEntry[]; signedOut?: boolean;
}) {
  binding = useWebAccountBinding(signedOut ? null : session, accounts, { ...manager, entries });
  return null;
}

const render = async (accounts: AccountSummary[], entries = [entry]) => {
  await act(async () => root.render(<Probe accounts={accounts} entries={entries} />));
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  api.getActiveSession.mockReturnValue(session);
  api.fetchAccountDetails.mockResolvedValue(account);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('only fetches the matching account and rechecks a changed revision', async () => {
  await render([{ ...account, id: 'other', email: 'work@example.test' }, account]);
  expect(binding.prompt?.email).toBe(account.email);
  await render([{ ...account, active: true }]);
  expect(api.fetchAccountDetails).toHaveBeenCalledExactlyOnceWith(account.id);
  api.fetchAccountDetails.mockResolvedValue({ ...account, privateDetails: { totpSecret: 'OTHER' } });
  await render([{ ...account, lastModifiedAt: '2026-01-02T00:00:00Z' }]);
  expect(binding.prompt).toBeNull();
  expect(binding.badges.get(entry.id)).toBe('occupied');
});

it('hides stale matches immediately and does not fetch details of ambiguous accounts', async () => {
  await render([account]);
  const stale = binding.prompt!;
  await render([account, { ...account, id: 'other' }]);
  expect(binding.prompt).toBeNull();
  expect(binding.badges.get(entry.id)).toBe('ambiguous');
  await act(async () => stale.confirm());
  expect(api.fetchAccountDetails).toHaveBeenCalledTimes(1);
  expect(api.updateAccountDetails).not.toHaveBeenCalled();
});

it('does not block an unrelated match if a detail lookup fails', async () => {
  const second = { ...account, id: 'other', email: 'work@example.test' };
  api.fetchAccountDetails.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(second);
  await render([account, second], [entry, { ...entry, id: 'work', accountName: second.email }]);
  expect(binding.prompt?.email).toBe(second.email);
});

it('discards matched details when signing out, even before account summaries are cleared', async () => {
  await render([account]);
  const previous = binding.prompt!;
  await act(async () => root.render(<Probe accounts={[account]} entries={[entry]} signedOut />));
  expect(binding.prompt).toBeNull();
  await act(async () => previous.confirm());
  expect(api.fetchAccountDetails).toHaveBeenCalledTimes(1);
  expect(api.updateAccountDetails).not.toHaveBeenCalled();
});

it('does not issue reads for custom keys or write after changing users', async () => {
  await render([account], [{ ...entry, chatGptBinding: undefined }]);
  expect(api.fetchAccountDetails).not.toHaveBeenCalled();
  await render([account]);
  api.getActiveSession.mockReturnValue({ ...session, email: 'new@example.test' });
  await act(async () => binding.prompt!.confirm());
  expect(api.updateAccountDetails).not.toHaveBeenCalled();
  expect(manager.saveEntry).not.toHaveBeenCalled();
});
