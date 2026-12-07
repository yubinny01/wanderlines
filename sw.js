/* Wanderlines 서비스 워커: 앱으로 설치했을 때 인터넷이 없어도 열리게 해요.
   - 화면·코드(html, css, js): 인터넷이 되면 새 버전을 받고, 안 되면 저장해 둔 것으로
   - 지도·국기·글꼴 데이터: 한 번 받은 건 저장해 두고 그대로 써요
   - 환율 같은 바깥 주소는 건드리지 않아요 */
const V = 'wl-v2';
const CORE = ['./', 'index.html', 'css/app.css', 'js/vendor.js', 'js/app.js', 'data/world.json', 'data/korea.json', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const isAsset = /\/(data|flags|fonts|icons)\//.test(url.pathname);
  if (isAsset) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(req, cp)); } return res; })));
  } else {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(req, cp)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
  }
});
