interface BadgeNavigator {
  setAppBadge?: (count: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

let operation = Promise.resolve();

/** Installed web apps can expose a system badge; unsupported browsers keep their existing UI. */
export function updateAppBadge(count: number): Promise<void> {
  const next = operation.then(async () => {
    const api = navigator as BadgeNavigator;
    if (!count && api.clearAppBadge) await api.clearAppBadge();
    else await api.setAppBadge?.(count);
  });
  // Browsers can expose the API but reject it without installation or notification permission.
  operation = next.catch(() => undefined);
  return operation;
}
