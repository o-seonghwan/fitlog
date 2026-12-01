/* FitLog 서비스 워커
 * - 앱 화면(index.html)·아이콘·manifest를 저장해 두고 인터넷이 없어도 앱을 열 수 있게 함
 * - 화면은 "네트워크 먼저": 인터넷이 되면 항상 최신 버전을 받고, 안 되면 저장해 둔 버전을 씀
 * - 같은 주소(github.io)의 파일만 다루고, AI 서버·Gemini 요청은 건드리지 않음
 * - 기록 데이터(LocalStorage)는 서비스 워커와 관계없이 브라우저에 그대로 있음
 */
const CACHE = 'fitlog-shell-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('fitlog-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // 다른 주소(AI 서버 등)는 그대로 통과

  // 화면 이동(앱 열기): 네트워크 먼저, 실패하면 저장해 둔 index.html
  // 앱 화면(./ 또는 index.html)만 저장하고, 개인정보처리방침 등 다른 페이지는 그대로 통과
  const isApp = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (req.mode === 'navigate' && !isApp) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }
  // 아이콘·manifest 등: 저장본 먼저, 없으면 네트워크에서 받아 저장
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
