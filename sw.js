const CACHE_NAME = 'gewrad-v1';
const ASSETS = [
    './',
    './index.html',
    './style.css',
    './app.js',
    './icon-192.png',
    './icon-512.png',
    './proxy.php',
    'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600&display=swap',
    'https://fonts.googleapis.com/icon?family=Material+Icons+Round'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('fetch', (event) => {
    // Basic Stale-While-Revalidate or Network-First for API calls would be better?
    // For simplicity: Cache First, falling back to network
    // BUT for RSS feeds (proxy.php), we want Network First.

    if (event.request.url.includes('proxy.php')) {
        event.respondWith(
            fetch(event.request)
                .catch(() => caches.match(event.request))
        );
    } else {
        event.respondWith(
            caches.match(event.request)
                .then((response) => response || fetch(event.request))
        );
    }
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            );
        })
    );
});
