// Đổi số phiên bản mỗi khi sửa code để điện thoại tải bản mới
const CACHE = 'taphoa24h-v2';

const CORE_FILES = [
  './',
  './index.html',
  './products.html',
  './cart.html',
  './categories.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './data/seed.json',
  './bootstrap-5.0.2-dist/css/bootstrap.min.css',
  './bootstrap-5.0.2-dist/js/bootstrap.bundle.min.js',
  './css/site.css',
  './js/db.js',
  './js/layout.js',
  './js/cart.js',
  './js/page-dashboard.js',
  './js/page-products.js',
  './js/page-cart.js',
  './js/page-categories.js',
  './hinh_anh/no-image.svg',
  './hinh_anh/th_001.svg',
  './hinh_anh/th_002.svg',
  './hinh_anh/th_003.svg',
  './hinh_anh/th_004.svg',
  './hinh_anh/th_005.svg',
  './hinh_anh/th_006.svg',
  './hinh_anh/th_007.svg',
  './hinh_anh/th_008.svg',
  './hinh_anh/th_009.svg',
  './hinh_anh/th_010.svg',
  './hinh_anh/th_011.svg',
  './hinh_anh/th_012.svg',
  './hinh_anh/th_013.svg',
  './hinh_anh/th_014.svg',
  './hinh_anh/th_015.svg',
  './hinh_anh/th_016.svg',
  './hinh_anh/th_017.svg',
  './hinh_anh/th_018.svg',
  './hinh_anh/th_019.svg',
  './hinh_anh/th_020.svg',
  './hinh_anh/th_021.svg',
  './hinh_anh/th_022.svg',
  './hinh_anh/th_023.svg',
  './hinh_anh/th_024.svg',
  './hinh_anh/th_025.svg',
  './hinh_anh/th_026.svg',
  './hinh_anh/th_027.svg',
  './hinh_anh/th_028.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Cache icon/font CDN (Bootstrap Icons & Google Fonts) khi online để dùng offline được
  const isCdnAsset =
    url.origin === 'https://cdn.jsdelivr.net' ||
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com';

  if (isCdnAsset) {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        }).catch(() => cached || Response.error());
      })
    );
    return;
  }

  // Tài nguyên nội bộ: ưu tiên mạng (có bản mới nhất), mất mạng thì dùng cache
  if (url.origin !== location.origin) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => {
        // Khi mở trang HTML offline kèm query string (vd: products.html?cat=1), khớp bỏ query string
        return caches.match(req, { ignoreSearch: true }).then(cached => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return Response.error();
        });
      })
  );
});
