// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Toast } from 'antd-mobile';
import { pollAccountOAuth, startAccountOAuth } from '../api';
import { useAccountAuthorization } from './useAccountAuthorization';

vi.mock('../api', () => ({ startAccountOAuth: vi.fn(), pollAccountOAuth: vi.fn() }));
vi.mock('antd-mobile', () => ({ Toast: { show: vi.fn() } }));

const auth = { sessionId: 'a', interval: 2, userCode: 'demo', verificationUrl: 'https://example.test', expiresIn: 600 };
const start = vi.mocked(startAccountOAuth);
const poll = vi.mocked(pollAccountOAuth);
const actions = () => ({ onAdded: vi.fn(async () => {}), onClose: vi.fn() });
let callbacks: ReturnType<typeof actions>;
let root: Root;
let sheet: ReturnType<typeof useAccountAuthorization>;

function Probe(props: Parameters<typeof useAccountAuthorization>[0]) {
  sheet = useAccountAuthorization(props);
  return null;
}

async function render(open = true) {
  await act(async () => root.render(<Probe open={open} {...callbacks} />));
}

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  callbacks = actions();
  root = createRoot(document.createElement('div'));
  start.mockResolvedValue(auth);
  poll.mockResolvedValue({ status: 'pending' });
  await render();
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('keeps one request in flight and finishes once when the account list rerenders', async () => {
  let respond!: (value: { status: 'pending' }) => void;
  poll.mockReturnValueOnce(new Promise(resolve => { respond = resolve; }));
  poll.mockResolvedValueOnce({ status: 'complete' });
  await act(async () => { await Promise.all([sheet.beginOAuth(), sheet.beginOAuth()]); });
  expect(start).toHaveBeenCalledOnce();
  const previous = callbacks;
  callbacks = actions();
  await render();
  await advance(6000);
  expect(poll).toHaveBeenCalledExactlyOnceWith(auth.sessionId);
  await act(async () => respond({ status: 'pending' }));
  await advance(1999);
  expect(poll).toHaveBeenCalledOnce();
  await advance(1);
  await render();
  await advance(6000);
  expect(poll).toHaveBeenCalledTimes(2);
  expect(previous.onAdded).not.toHaveBeenCalled();
  expect(callbacks.onClose).toHaveBeenCalledOnce();
  expect(callbacks.onAdded).toHaveBeenCalledOnce();
  expect(Toast.show).toHaveBeenCalledOnce();
  expect(sheet.oauth).toBeNull();
});

it('discards a late start when the sheet has been closed and opened again', async () => {
  let respond!: (value: typeof auth) => void;
  start.mockReturnValueOnce(new Promise(resolve => { respond = resolve; }));
  await act(async () => { void sheet.beginOAuth(); });
  expect(sheet.busy).toBe(true);
  await render(false);
  await render();
  expect(sheet.busy).toBe(false);
  start.mockResolvedValueOnce({ ...auth, sessionId: 'new' });
  await act(async () => sheet.beginOAuth());
  await act(async () => respond(auth));
  expect(sheet.oauth?.sessionId).toBe('new');
  expect(poll).toHaveBeenCalledExactlyOnceWith('new');
});

it('ignores a completed login after dismissal without refreshing or triggering a binding', async () => {
  let respond!: (value: { status: 'complete' }) => void;
  poll.mockReturnValueOnce(new Promise(resolve => { respond = resolve; }));
  await act(async () => sheet.beginOAuth());
  await render(false);
  await render();
  await act(async () => respond({ status: 'complete' }));
  await advance(6000);
  expect(poll).toHaveBeenCalledOnce();
  expect(callbacks.onClose).not.toHaveBeenCalled();
  expect(callbacks.onAdded).not.toHaveBeenCalled();
  expect(Toast.show).not.toHaveBeenCalled();
});

it('stops on failure, allows a fresh attempt and clears its timer on dismissal', async () => {
  poll.mockResolvedValueOnce({ status: 'failed' });
  await act(async () => sheet.beginOAuth());
  await advance(6000);
  expect(sheet.oauth).toBeNull();
  expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ icon: 'fail' }));
  expect(poll).toHaveBeenCalledOnce();
  await act(async () => sheet.beginOAuth());
  await render(false);
  await advance(6000);
  expect(poll).toHaveBeenCalledTimes(2);
  expect(callbacks.onAdded).not.toHaveBeenCalled();
});
