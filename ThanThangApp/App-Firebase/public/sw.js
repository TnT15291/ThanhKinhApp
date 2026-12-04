// Service worker: lưu sẵn khung app để mở được khi mất mạng. Dữ liệu khách KHÔNG đi qua đây
// (Firestore tự lưu đệm trong IndexedDB).
// - File của app (cùng tên miền): lấy mạng trước, mất mạng thì dùng bản đã lưu → luôn mới khi có mạng.
// - Firebase SDK (phiên bản ghim) và font: lấy bản đã lưu trước, vì nội dung không đổi.
const CACHE = 'thanhkinh-v1';
const SDK = ['app', 'auth', 'firestore'].map(m => `https://www.gstatic.com/firebasejs/13.4.0/firebase-${m}.js`);
const SHELL = [
  './', 'index.html', 'app.css', 'manifest.webmanifest',
  'js/app.js', 'js/firebase.js', 'js/firebase-config.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...SHELL, ...SDK])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/__/')) return; // trang đăng nhập của Firebase Hosting: không đụng vào
    e.respondWith(networkFirst(req));
  } else if (SDK.includes(req.url) || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req));
  }
  // Còn lại (Firestore, Auth API…) để trình duyệt tự xử lý.
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await cache.match('index.html'));
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE), hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}
