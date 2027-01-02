// えいたんごマスター Service Worker
const CACHE_NAME = 'eitango-v27';

// キャッシュするリソース（初回インストール時）
const PRECACHE_URLS = [
  './',
  './index.html',
  './typing/index.html',
  './ruby-dict.js',
  './lock.js',
  './kana.js',
  './pdfprint.js',
  './sfx.js',
  './vendor/html2canvas.min.js',
  './vendor/jspdf.umd.min.js',
  './tantanjukugo/index.html',
  './drill/grade-3.json?v=1',
];

// 暗号化した単語データもまとめて保存（オフライン用）。取れなくてもインストールは続ける
async function cacheData(cache) {
  try {
    const res = await fetch('./words/lock.json', { cache: 'no-cache' });
    if (!res.ok) return;
    await cache.put('./words/lock.json', res.clone());
    const { files } = await res.json();
    await Promise.allSettled(Object.entries(files).map(([n, v]) => cache.add(`./words/${n}.enc?v=${v}`)));
  } catch (e) {}
}

// ── インストール：静的リソースを事前キャッシュ ──
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(PRECACHE_URLS.map(u => new Request(u, { cache: 'no-cache' }))).then(() => cacheData(cache));
    }).then(() => self.skipWaiting())
  );
});

// ── アクティベート：古いキャッシュを削除 ──
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// HTMLドキュメントへのリクエストか判定（ナビゲーション or .html）
function isHtmlRequest(request) {
  if (request.mode === 'navigate') return true;
  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/html')) return true;
  return new URL(request.url).pathname.endsWith('.html');
}

// ── フェッチ ──
self.addEventListener('fetch', event => {
  // GETリクエストのみ対象
  if (event.request.method !== 'GET') return;

  // HTML（index.html等）はネットワーク優先：更新を即反映、オフライン時のみキャッシュ
  const isLock = new URL(event.request.url).pathname.endsWith('/words/lock.json');
  // アプリ本体のJS（ふりがな辞書など）もネットワーク優先：画面と辞書の版がずれないようにする
  const path = new URL(event.request.url).pathname;
  const isAppJs = path.endsWith('.js') && !path.includes('/vendor/');
  if (isLock || isAppJs || isHtmlRequest(event.request)) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' }).then(response => {  // 毎回サーバーに更新を確認する
        if (response && response.status === 200 && response.type !== 'opaque') {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, cloned));
        }
        return response;
      }).catch(() =>
        caches.match(event.request, { ignoreSearch: true }).then(cached => cached || (isLock || isAppJs ? Response.error() : caches.match('./index.html')))
      )
    );
    return;
  }

  // その他リソース（単語データ等）はキャッシュ優先（オフライン対応）
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const cloned = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, cloned));
        return response;
      }).catch(() => Response.error());
    })
  );
});
