'use strict';

const CACHE_NAME = 'sabor-nordeste-pizzaria-v47';
const APP_FILES = ['./', './index.html', './styles.css', './settings.css', './app.js', './manifest.webmanifest', './icon.ico', './capa-whatsapp.jpg'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

// Recebe mensagens enviadas pelo serviço Web Push associado à inscrição do
// navegador. O payload pode conter title, body, icon, badge, tag e url.
self.addEventListener('push', event => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (error) {
      payload = { body: event.data.text() };
    }
  }
  const title = typeof payload.title === 'string' && payload.title.trim()
    ? payload.title.trim()
    : 'Assis Serviços Digitais';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : 'Há uma novidade na vitrine.',
    icon: typeof payload.icon === 'string' ? payload.icon : './icon.ico',
    badge: typeof payload.badge === 'string' ? payload.badge : './icon.ico',
    tag: typeof payload.tag === 'string' ? payload.tag : 'assis-notification',
    data: { url: typeof payload.url === 'string' ? payload.url : './' },
    renotify: Boolean(payload.renotify)
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const requestedUrl = event.notification.data && event.notification.data.url;
  let targetUrl = self.registration.scope;
  if (typeof requestedUrl === 'string') {
    try {
      const parsed = new URL(requestedUrl, self.registration.scope);
      if (parsed.origin === self.location.origin && parsed.href.startsWith(self.registration.scope)) {
        targetUrl = parsed.href;
      }
    } catch (error) {
      // Use the app home page when a payload contains a malformed URL.
    }
  }
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
    for (const client of windowClients) {
      if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
        return client.navigate(targetUrl).then(() => client.focus());
      }
    }
    return clients.openWindow(targetUrl);
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
      return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Prioriza a versão publicada para que alterações apareçam logo; mantém
  // a cópia local como alternativa quando o aparelho estiver sem conexão.
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)));
    }
    return response;
  }).catch(() => caches.match(event.request)));
});
