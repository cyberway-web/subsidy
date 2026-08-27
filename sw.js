/* 出差补贴计算器 · Service Worker（PWA 渐进增强 · 在线优先） */
const CACHE = 'ta-calc-v1';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) =>
      Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// 在线优先（network-first）：
//  - 页面（导航/index.html）每次先请求网络，改了补贴标准重新部署后，用户再打开即见最新版；
//    仅当离线（网络失败）时才回退到缓存，保证"旧标准"仍可离线使用。
//  - 静态资源（图标、manifest 等）走缓存优先，节省流量、打开更快。
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isPage = e.request.mode === 'navigate'
    || url.pathname.endsWith('/index.html')
    || url.pathname.endsWith('/');

  if (isPage) {
    e.respondWith(
      fetch(e.request)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const cp = resp.clone();
            caches.open(CACHE).then((c) => c.put(e.request, cp));
          }
          return resp;
        })
        .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
    );
  } else {
    e.respondWith(
      caches.match(e.request).then((r) => {
        if (r) return r;
        return fetch(e.request)
          .then((resp) => {
            if (resp && resp.status === 200 && resp.type === 'basic') {
              const cp = resp.clone();
              caches.open(CACHE).then((c) => c.put(e.request, cp));
            }
            return resp;
          })
          .catch(() => caches.match('./index.html'));
      })
    );
  }
});
