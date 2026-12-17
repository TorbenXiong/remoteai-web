import { useLayoutEffect, useRef, useState } from 'react';
import { Toast } from 'antd-mobile';
import { t } from '../../../../shared/localization/browserClient';
import { pollAccountOAuth, startAccountOAuth } from '../api';

interface AuthorizationOptions {
  open: boolean;
  onClose: () => void;
  onAdded: () => Promise<void>;
}

type Authorization = Awaited<ReturnType<typeof startAccountOAuth>>;
type Result = Awaited<ReturnType<typeof pollAccountOAuth>>;
const MIN_POLL_SECONDS = 2;

function checkError(error: unknown) {
  const content = error instanceof Error ? error.message : t('client.app.couldNotCheckAuthorization');
  Toast.show({ icon: 'fail', content });
}

// Schedule only after the previous response. A terminal result must stop polling before refreshing accounts.
function watchAuthorization(auth: Authorization, finish: (result: Result) => void) {
  const delay = Math.max(auth.interval, MIN_POLL_SECONDS) * 1000;
  let stopped = false;
  let timer: number | undefined;
  const poll = async () => {
    let result: Result | undefined;
    try {
      result = await pollAccountOAuth(auth.sessionId);
    } catch (error) {
      if (!stopped) checkError(error);
    }
    if (stopped) return;
    if (!result || result.status === 'pending') timer = window.setTimeout(poll, delay);
    else finish(result);
  };
  void poll();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}

export function useAccountAuthorization({ open, onAdded, onClose }: AuthorizationOptions) {
  const [oauth, setOauth] = useState<Authorization | null>(null);
  const [busy, setBusy] = useState(false);
  const starting = useRef<Promise<Authorization>>();
  const callbacks = useRef({ onAdded, onClose });
  useLayoutEffect(() => { callbacks.current = { onAdded, onClose }; }, [onAdded, onClose]);
  useLayoutEffect(() => {
    if (!open) {
      setOauth(null);
      setBusy(false);
    }
    return () => { starting.current = undefined; };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !oauth) return;
    return watchAuthorization(oauth, result => {
      setOauth(null);
      if (result.status === 'complete') {
        Toast.show({ icon: 'success', content: t('client.app.accountAdded') });
        const actions = callbacks.current;
        actions.onClose();
        void actions.onAdded().catch(checkError);
      } else {
        Toast.show({ icon: 'fail', content: result.message || t('client.app.authorizationFailedPleaseTryAgain') });
      }
    });
  }, [open, oauth]);

  const beginOAuth = async () => {
    if (!open || oauth || starting.current) return;
    const request = startAccountOAuth();
    starting.current = request;
    setBusy(true);
    try {
      const result = await request;
      if (starting.current === request) setOauth(result);
    } catch (error) {
      if (starting.current !== request) return;
      const content = error instanceof Error ? error.message : t('client.app.couldNotStartAuthorization');
      Toast.show({ icon: 'fail', content });
    } finally {
      if (starting.current === request) {
        starting.current = undefined;
        setBusy(false);
      }
    }
  };
  return { oauth, busy, beginOAuth };
}
