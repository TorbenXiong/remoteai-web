import { useEffect } from 'react';
import { updateAppBadge } from './appBadge';

export function useAppBadge(count: number, enabled: boolean) {
  useEffect(() => () => {
    // Signing out unmounts AppShell before it can render a zero-count session.
    if (enabled) void updateAppBadge(0);
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => { void updateAppBadge(count); };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [count, enabled]);
}
