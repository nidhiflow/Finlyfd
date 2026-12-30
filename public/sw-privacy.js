/* Remove legacy API responses when the new worker activates. */
self.addEventListener('activate', event => {
  event.waitUntil(caches.delete('api-cache'));
});
