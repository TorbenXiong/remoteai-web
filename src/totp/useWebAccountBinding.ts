import { useEffect, useMemo, useRef, useState } from 'react';
import { Toast } from 'antd-mobile';
import { t } from '../../../../shared/localization/browserClient';
import { accountEmail, isAccountKey, matchingAccount, type TotpAccount } from '../../../../shared/totp/accountBinding';
import { useAccountBinding } from '../../../../shared/totp/useAccountBinding';
import { fetchAccountDetails, getActiveSession, updateAccountDetails } from '../api';
import type { AccountSummary, AuthSession, TotpEntry } from '../types';
import type { useTotpVault } from '../useTotpVault';

const scopeKey = (session: AuthSession | null) => JSON.stringify([session?.baseUrl, session?.email]);
const noAccounts: AccountSummary[] = [];

function preview(account: AccountSummary): TotpAccount {
  const { id, email, metadataEditable, accountSource, agentIdentity } = account;
  return { id, email, metadataEditable, accountSource, agentIdentity,
    privateDetails: { totpSecret: account.privateDetails?.totpSecret } };
}

function lookupTargets(scope: string, entries: TotpEntry[], summaries: AccountSummary[]) {
  const keys = entries.filter(isAccountKey);
  const matches = summaries.filter(account => keys.some(entry => matchingAccount(entry, account)));
  return matches.map(summary => ({
    summary,
    key: JSON.stringify([scope, summary.id, summary.email, summary.lastModifiedAt, summary.metadataEditable]),
    ambiguous: matches.some(other => other.id !== summary.id
      && accountEmail(other.email) === accountEmail(summary.email)),
  }));
}

async function loadDetails(summary: AccountSummary) {
  const details = await fetchAccountDetails(summary.id);
  if (details.id !== summary.id || accountEmail(details.email) !== accountEmail(summary.email)) {
    throw new Error('account-changed');
  }
  return preview({ ...summary, ...details });
}

// Web summaries omit private details. Only look up unambiguous matches and discard unrelated fields immediately.
function useMatchedAccounts(scope: string, entries: TotpEntry[], summaries: AccountSummary[]) {
  const targets = useMemo(() => lookupTargets(scope, entries, summaries), [scope, summaries, entries]);
  const requests = useRef(new Map<string, Promise<TotpAccount>>());
  const [checked, setChecked] = useState(new Map<string, TotpAccount>());
  useEffect(() => {
    let active = true;
    const pending = new Map<string, Promise<TotpAccount>>();
    for (const { key, summary, ambiguous } of targets) {
      if (!ambiguous) pending.set(key, requests.current.get(key) ?? loadDetails(summary));
    }
    requests.current = pending;
    void Promise.allSettled(pending.values()).then(results => {
      if (!active) return;
      const next = new Map<string, TotpAccount>();
      const keys = [...pending.keys()];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') next.set(keys[index], result.value);
        else pending.delete(keys[index]);
      });
      setChecked(next);
      if (next.size < results.length) Toast.show({ icon: 'fail', content: t('client.app.couldNotLoadAccountDetails') });
    });
    return () => { active = false; };
  }, [targets]);

  const accounts = useMemo(() => targets.flatMap(({ key, summary, ambiguous }) => {
    const account = ambiguous ? preview(summary) : checked.get(key);
    return account ? [account] : [];
  }), [checked, targets]);

  const update = (account: AccountSummary) => {
    const target = targets.find(item => item.summary.id === account.id);
    if (!target || !requests.current.has(target.key)) return;
    const value = preview(account);
    requests.current.set(target.key, Promise.resolve(value));
    setChecked(current => new Map(current).set(target.key, value));
  };
  return { accounts, update };
}

export function useWebAccountBinding(session: AuthSession | null, summaries: AccountSummary[],
  manager: Pick<ReturnType<typeof useTotpVault>, 'entries' | 'saveEntry'>) {
  const scope = scopeKey(session);
  const matched = useMatchedAccounts(scope, manager.entries, session ? summaries : noAccounts);
  return useAccountBinding({
    accounts: matched.accounts,
    entries: manager.entries,
    scope,
    updateEntry: (id, draft) => manager.saveEntry(draft, id),
    refresh: async id => {
      if (scope !== scopeKey(getActiveSession())) return null;
      const current = await fetchAccountDetails(id);
      matched.update(current);
      return current;
    },
    save: async (id, details) => {
      if (scope !== scopeKey(getActiveSession())) return false;
      const saved = await updateAccountDetails(id, details);
      if (saved.id !== id || saved.privateDetails?.totpSecret !== details.privateDetails.totpSecret) return false;
      matched.update(saved);
      return true;
    },
    onLinked: () => Toast.show({ icon: 'success', content: t('client.totpBinding.saved') }),
  });
}
