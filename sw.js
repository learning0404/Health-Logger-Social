// Service Worker — Health Logger Social
const CACHE_NAME = 'health-logger-social-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
];

// Install — cache core assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch — network first, fall back to cache
self.addEventListener('fetch', (event) => {
  // Skip non-GET and API requests
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api/')) return;
  if (event.request.url.includes('supabase')) return;
  if (event.request.url.includes('esm.sh')) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        // Cache successful responses
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

// Push notification reminders
let reminderTimes = { morning: '07:30', evening: '22:00' };
let lastNotified = { morning: '', evening: '' };

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SET_REMINDERS') {
    reminderTimes.morning = event.data.morning || '07:30';
    reminderTimes.evening = event.data.evening || '22:00';
  }
});

// Check reminders every 30 seconds
setInterval(() => {
  const now = new Date();
  const hhmm = now.toTimeString().slice(0, 5);
  const dateKey = now.toISOString().split('T')[0];

  if (hhmm === reminderTimes.morning && lastNotified.morning !== dateKey) {
    lastNotified.morning = dateKey;
    showReminder('morning');
  }
  if (hhmm === reminderTimes.evening && lastNotified.evening !== dateKey) {
    lastNotified.evening = dateKey;
    showReminder('evening');
  }
}, 30000);

function showReminder(type) {
  const title = type === 'morning' ? '🌅 Morning Check-in' : '🌙 Evening Review';
  const body = type === 'morning'
    ? 'Time to log how you slept and set your intention!'
    : 'Time to reflect on your day and log your activities.';

  self.registration.showNotification(title, {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: `health-logger-${type}`,
    data: { type },
    requireInteraction: true
  });
}

// Handle notification click — open app
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      if (clients.length > 0) {
        clients[0].focus();
        clients[0].postMessage({ type: 'OPEN_FLOW', flow: event.notification.data?.type });
      } else {
        self.clients.openWindow('/');
      }
    })
  );
});
