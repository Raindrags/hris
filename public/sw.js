// public/sw.js
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'HRIS Fleet Notification',
    body: 'Ada pembaruan status peminjaman kendaraan.',
    url: '/carfleet',
    tag: 'hris-fleet',
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: '/icon-192x192.png',
    badge: '/icon-192x192.png',
    tag: data.tag,
    renotify: true,
    requireInteraction: true, // Notifikasi tetap tampil sampai diklik/ditutup Admin GA atau Driver
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/carfleet',
    },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/carfleet';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Fokuskan tab yang sudah terbuka jika ada
        for (const client of clientList) {
          if ('focus' in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        // Buka jendela/tab baru jika semua tab sebelumnya sudah ditutup
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }),
  );
});