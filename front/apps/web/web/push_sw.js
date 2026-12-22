/*
 * Service worker of Web Push. It shows each push the server sends and reports
 * to the API, in the background and without a session, that the push arrived
 * and, on a click, that the person opened it. The page registers it with the
 * API origin in its `api` query parameter.
 */
const API = new URL(self.location.href).searchParams.get('api') || '';
const RECEIPTS_PATH = '/v1/notifications/push-receipts';
const APPROVAL = 'device_approval';
const PATHS = { [APPROVAL]: 'verifier', notification: 'notifications' };

function report(data, event) {
  if (!API || !data.tenantId || !data.userId || !data.deliveryId) {
    return Promise.resolve();
  }
  return fetch(new URL(RECEIPTS_PATH, API), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      tenantId: data.tenantId,
      userId: data.userId,
      deliveryId: data.deliveryId,
      event,
    }),
  }).catch(() => undefined);
}

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || '', {
        body: data.body || '',
        tag: data.notificationId,
        data,
      }),
      report(data, 'delivered'),
    ]),
  );
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  const root = new URL('..', self.registration.scope);
  const target = new URL(PATHS[data.kind] || PATHS.notification, root);
  event.waitUntil(
    Promise.all([
      report(data, 'opened'),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((windows) => {
          const open = windows.find((client) => new URL(client.url).origin === target.origin);
          return open ? open.focus().then(() => open.navigate(target.href)) : self.clients.openWindow(target.href);
        }),
    ]),
  );
});
