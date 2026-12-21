import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChatConnectionHealth } from '../../../shared/remote-chat/views/ChatConnectionHealth';
import { ConnectionAttempts } from '../../../shared/remote-chat/connectionAttempts';
import { ApplicationTypography } from '../../../shared/appearance/ApplicationTypography';
import { saveGlobalFontSize } from '../../../shared/appearance/fontSize';
import { setLanguage } from '../../../shared/localization/browserLanguage';
import { initialChatState, type ChatState } from '../../../shared/remote-chat/client/types';
import { WebLocaleProvider } from '../src/i18n/WebLocaleProvider';
import { setThemeMode } from '../src/theme/preference';
import '../src/styles.css';

const params = new URLSearchParams(location.search);
setLanguage('zh');
setThemeMode(params.has('dark') ? 'dark' : 'light');
saveGlobalFontSize(Number(params.get('font') ?? 14));
const attempts = new ConnectionAttempts();
const address = { host: '2001:db8:1234:5678:abcd:ef01:2345:6789', port: 65535, protocol: 'tcp' } as const;

function addHistory() {
  attempts.openRelay('wss://example.test:9443/device-chat?token=private');
  attempts.beginDirect();
  attempts.mode('relay');
  for (let offset = 0; offset < 4; offset++) {
    const endpoints = { remote: { ...address, port: address.port - offset } };
    attempts.addressAttempt({ kind: 'checking', endpoints });
    attempts.addressAttempt({ kind: 'unreachable', endpoints });
  }
  attempts.mode('direct', { local: { host: '192.168.1.4', port: 45678, protocol: 'udp' },
    remote: { ...address, protocol: 'udp' } }, 'mesh');
}

Object.assign(window, { addHistory, setLanguage });

function Harness() {
  const direct = params.has('direct');
  const [state, setState] = useState<ChatState>({ ...initialChatState(), mode: direct ? 'direct' : 'relay', ready: true,
    directEndpoints: params.has('unknown') ? undefined : {
      local: { host: '192.168.1.4', port: 45678, protocol: 'udp' },
      localPublic: params.has('confirmed') ? { host: '203.0.113.8', port: 54321, protocol: 'udp' } : undefined,
      remote: { host: '2001:db8:1234:5678:abcd:ef01:2345:6789', port: 65535, protocol: 'udp' },
    },
    publicEndpoints: {
      local: [{ host: '203.0.113.8', port: 42123, protocol: 'udp' }],
      remote: [{ host: '2001:db8:1234:5678:abcd:ef01:2345:6789', port: 65535, protocol: 'tcp' }],
    } });
  return <ChatConnectionHealth attempts={attempts} state={state} device={{ online: true }}
    close={() => setState(direct ? { ...state, mode: 'relay' } : { ...initialChatState(), connecting: true })}
    reconnect={() => undefined} />;
}

createRoot(document.getElementById('root')!).render(<ApplicationTypography>
  <WebLocaleProvider><Harness /></WebLocaleProvider>
</ApplicationTypography>);
