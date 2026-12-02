import { AntigravityUsageDetails } from '../../../../shared/accounts/AntigravityUsage';
import type { AntigravityManagement } from '../../../../shared/accounts/useAntigravityAccounts';
import { AntigravityAccountActions } from '../../../../shared/accounts/AntigravityAccountActions';
import { antigravityPlan, type AntigravityAccount } from '../../../../shared/accounts/antigravityAccounts';
import { accountSourceLabel } from '../../../../shared/accounts/source';
import { uiText } from '../../../../shared/localization/uiText';
import { maskEmail } from './formatters';

export function AntigravityAccountCard({ account, privateMode, manager }: {
  account: AntigravityAccount; privateMode: boolean; manager: AntigravityManagement;
}) {
  const email = privateMode ? maskEmail(account.email) : account.email;
  return <article className="account-row" data-account-source="antigravity">
    <div className="device-account-body">
      <div className="account-row-identity device-account-identity">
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
