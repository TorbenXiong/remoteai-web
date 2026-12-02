import { Button, Dropdown, Tag } from 'antd';
import { MoreHorizontal } from 'lucide-react';
import { claudeAccountError, type ClaudeAccountSummary } from '../../../../shared/accounts/claudeAccounts';
import { accountSourceLabel } from '../../../../shared/accounts/source';
import type { ClaudeManagement } from '../../../../shared/accounts/useClaudeAccounts';
import { uiText } from '../../../../shared/localization/uiText';
import { maskEmail } from './formatters';

export function ClaudeAccountCard({ account, privateMode, manager }: {
  account: ClaudeAccountSummary; privateMode: boolean; manager: ClaudeManagement;
}) {
  const { id, active } = account;
  const email = privateMode ? maskEmail(account.email) : account.email;
  const menu = { items: [
    { key: 'switch', label: active ? uiText('client.officialAccounts.deactivate') : uiText('client.accounts.switch'),
      onClick: () => void manager.perform(active ? 'deactivate' : 'activate', id) },
    { key: 'refresh', label: uiText('client.officialAccounts.refresh'), onClick: () => void manager.perform('refresh', id) },
    { key: 'login', label: uiText('client.officialAccounts.reauthorize'),
      onClick: () => manager.setDialog({ kind: 'login', id }) },
    { key: 'remove', danger: true, disabled: active, label: uiText('client.officialAccounts.remove'),
      onClick: () => manager.setDialog({ kind: 'remove', id }) },
  ] };
  return <article className="account-row" data-account-source={account.accountSource}>
    <div className="device-account-body">
      <div className="account-row-identity device-account-identity">
        {account.plan && <span className="plan-badge">{account.plan}</span>}
        <strong>{email}</strong>{active && <Tag>{uiText('client.officialAccounts.current')}</Tag>}
        <small>{uiText('client.officialAccounts.source')}: {accountSourceLabel(account)}</small>
      </div>
      {account.usage.error && <span className="account-row-error">{claudeAccountError(account.usage.error)}</span>}
    </div>
    <Dropdown trigger={['click']} placement="bottomRight" menu={menu} disabled={!manager.ready || manager.busy}>
      <Button size="small" disabled={!manager.ready || manager.busy} icon={<MoreHorizontal size={16} />}
        aria-label={uiText('client.app.moreActionsFor', { value1: email })} />
    </Dropdown>
  </article>;
}
