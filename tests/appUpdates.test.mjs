import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchAppUpdates } from '../src/app/services/appUpdates.ts';

test('first service worker activation does not reload or prompt; a replacement prompts once', async () => {
  const worker = new EventTarget();
  worker.controller = null;
  let registered;
  worker.register = async (url, options) => {
    registered = {url, options};
    return {update: async () => {}};
  };
  const browser = new EventTarget();
  browser.navigator = {serviceWorker: worker, onLine: true};
  browser.document = new EventTarget();
  browser.document.visibilityState = 'visible';
  browser.setInterval = () => 1;
  browser.clearInterval = () => {};
  let prompts = 0;
  const cleanup = watchAppUpdates(() => prompts++, browser);
  await Promise.resolve();
  assert.deepEqual(registered, {url:'/sw.js',options:{scope:'/',updateViaCache:'none'}});
  worker.controller = {};
  worker.dispatchEvent(new Event('controllerchange'));
  assert.equal(prompts,0);
  worker.controller = {};
  worker.dispatchEvent(new Event('controllerchange'));
  assert.equal(prompts,1);
  worker.dispatchEvent(new Event('controllerchange'));
  assert.equal(prompts,1);
  cleanup();
  worker.controller = {};
  worker.dispatchEvent(new Event('controllerchange'));
  assert.equal(prompts,1);
});

test('failed lazy asset displays a refresh prompt, without a forced reload', () => {
  const browser = new EventTarget();
  browser.navigator = {};
  browser.document = new EventTarget();
  let prompts = 0;
  const cleanup = watchAppUpdates(() => prompts++, browser);
  browser.dispatchEvent(new Event('vite:preloadError'));
  assert.equal(prompts,1);
  cleanup();
});
