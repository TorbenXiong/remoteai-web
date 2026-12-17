// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useMobileTabNavigation, type MobileTab } from '../../../../shared/navigation/useMobileTabNavigation';
import type { AppPage } from '../types';

let root: Root;
let navigation: ReturnType<typeof useMobileTabNavigation<AppPage>>;
const navigate = vi.fn<(page: AppPage) => void>();

function Host({ page, scope }: { page: AppPage; scope?: string }) {
  navigation = useMobileTabNavigation(page, scope, navigate);
  return null;
}

function render(page: AppPage, scope?: string) {
  act(() => root.render(<Host page={page} scope={scope} />));
}
function select(tab: MobileTab) {
  act(() => navigation.selectTab(tab));
  return navigate.mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  navigate.mockClear();
  root = createRoot(document.createElement('div'));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it.each(['other-account', undefined])('drops the saved page after the scope changes to %s', scope => {
  render('mind-map', 'account');
  expect(select('accounts')).toBe('accounts');
  render('accounts', 'account');
  expect(navigation.suspended).toBe('mind-map');
  render('accounts', scope);
  expect(navigation.suspended).toBeUndefined();
  render('accounts', 'account');
  expect(select('discover')).toBe('discover');
});

it('treats Browser as an independent tab and drops the old tool on direct navigation to a new one', () => {
  render('browser', 'account');
  expect(select('discover')).toBe('discover');
  render('files', 'account');
  expect(select('browser')).toBe('browser');
  render('browser', 'account');
  expect(navigation.suspended).toBe('files');
  render('mailbox', 'account');
  expect(navigation.suspended).toBeUndefined();
  expect(select('discover')).toBe('discover');
  render('discover', 'account');
  expect(select('settings')).toBe('settings');
  render('settings', 'account');
  expect(select('discover')).toBe('discover');
});
