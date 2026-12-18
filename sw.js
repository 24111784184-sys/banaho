// Service Worker untuk PWA Offline-First SIM Banaho
const CACHE_NAME = 'banaho-v2';

const APP_SHELL = [
    './',
    './index.html',
    './manifest.webmanifest'
];

const CDN_ASSETS = [
    'https://cdn.tailwindcss.com',
    'https://cdn.jsdelivr.net/npm/chart.js',
    'https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
    'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            await cache.addAll(APP_SHELL);
            await Promise.allSettled(
                CDN_ASSETS.map(async (url) => {
                    try {
                        const res = await fetch(new Request(url, { mode: 'no-cors' }));
                        if (res && (res.ok || res.type === 'opaque')) {
                            await cache.put(url, res);
                        }
                    } catch (_) {
                        // Abaikan kegagalan satu URL agar install tidak batal
                    }
                })
            );
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.map((key) => {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // Jangan cache permintaan ke Google Apps Script atau Google Sheets CSV
    if (
        url.hostname.includes('script.google.com') ||
        url.hostname.includes('script.googleusercontent.com') ||
        url.hostname.includes('docs.google.com') ||
        url.searchParams.get('output') === 'csv'
    ) {
        return;
    }

    // Network-first dengan fallback ke cache untuk index.html / navigasi
    const isDocument =
        req.mode === 'navigate' ||
        url.pathname === '/' ||
        url.pathname.endsWith('/index.html');

    if (isDocument) {
        event.respondWith(
            fetch(req)
                .then((networkRes) => {
                    if (networkRes && networkRes.ok) {
                        const resClone = networkRes.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', resClone));
                    }
                    return networkRes;
                })
                .catch(() =>
                    caches.match(req).then((cached) => cached || caches.match('./index.html'))
                )
        );
        return;
    }

    // Cache-first untuk library CDN, font, dan aset statis lainnya
    const isCrossOrigin = url.origin !== self.location.origin;

    event.respondWith(
        caches.match(req).then((cached) => {
            if (cached) {
                return cached;
            }
            const fetchReq = isCrossOrigin
                ? new Request(req.url, { mode: 'no-cors' })
                : req;

            return fetch(fetchReq).then((networkRes) => {
                if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
                    const resClone = networkRes.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
                }
                return networkRes;
            });
        })
    );
});
