/* Service worker của bản web Kê khai TSTN. Chỉ đọc/ghi bộ nhớ đệm của chính trang này; không gọi mạng nào khác, không phân tích, không theo dõi. */
'use strict';
var BO_NHO = 'kktn-web-33c659e2fe1d31c9';
var TAI_NGUYEN = ["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-512-maskable.png","apple-touch-icon.png"];

self.addEventListener('install', function (e) {
  // Không skipWaiting ngay khi cài: trang (bản 2.0 trở đi) tự báo BO_QUA_CHO khi thấy bản mới (xem src/pwa/dangKy.ts).
  e.waitUntil(caches.open(BO_NHO).then(function (c) { return c.addAll(TAI_NGUYEN); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ds) {
      return Promise.all(ds.filter(function (k) { return k.indexOf('kktn-web-') === 0 && k !== BO_NHO; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.loai === 'BO_QUA_CHO') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // không đụng tới nơi khác
  // (2.0) Mở trang: lấy bản mới trên mạng trước (chờ tối đa 4 giây), lưu lại vào bộ nhớ đệm; mất mạng thì dùng bản đã lưu.
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.open(BO_NHO).then(function (c) {
        var tuMang = fetch(req, { cache: 'no-cache' }).then(function (r) {
          if (r && r.ok && r.type === 'basic') c.put('./index.html', r.clone());
          return r;
        });
        var hetGio = new Promise(function (giai) { setTimeout(giai, 4000); });
        return Promise.race([tuMang.catch(function () { return null; }), hetGio.then(function () { return null; })]).then(function (r) {
          if (r && r.ok) return r;
          return c.match('./index.html').then(function (cu) { return cu || tuMang; });
        });
      })
    );
    return;
  }
  e.respondWith(
    caches.open(BO_NHO).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (r) {
        if (r) return r;
        if (req.mode === 'navigate') return c.match('./index.html');
        return fetch(req);
      });
    })
  );
});
