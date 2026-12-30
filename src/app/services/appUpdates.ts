// Update the service worker while Finly is open. Never force a reload while
// somebody may be entering a transaction, and never clear the user's data.
export function watchAppUpdates(onUpdate: () => void, browser: Window = window): () => void {
  const worker = browser.navigator.serviceWorker;
  let registration: ServiceWorkerRegistration | undefined;
  let disposed = false;
  let currentController = worker?.controller;
  let lastCheck = 0;

  const showUpdate = () => { if (!disposed) onUpdate(); };
  const controllerChanged = () => {
    const next = worker.controller;
    if (currentController && next && next !== currentController) showUpdate();
    currentController = next;
  };
  const check = () => {
    if (disposed || !registration || browser.document.visibilityState !== 'visible' || !browser.navigator.onLine) return;
    const now = Date.now();
    // Focus and visibility events often occur together. Avoid duplicate checks.
    if (now - lastCheck < 60_000) return;
    lastCheck = now;
    void registration.update().catch(() => {});
  };

  // A prior release's lazy chunk may no longer exist after a deployment.
  browser.addEventListener('vite:preloadError', showUpdate);
  if (worker) {
    worker.addEventListener('controllerchange', controllerChanged);
    void worker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(reg => {
      if (disposed) return;
      registration = reg;
      lastCheck = Date.now();
    }).catch(() => {});
    browser.document.addEventListener('visibilitychange', check);
    browser.addEventListener('focus', check);
  }
  const timer = worker ? browser.setInterval(check, 120_000) : undefined;
  return () => {
    disposed = true;
    browser.removeEventListener('vite:preloadError', showUpdate);
    worker?.removeEventListener('controllerchange', controllerChanged);
    browser.document.removeEventListener('visibilitychange', check);
    browser.removeEventListener('focus', check);
    if (timer !== undefined) browser.clearInterval(timer);
  };
}
