// 서비스 워커 — 앱 설치(PWA/APK)와 오프라인 지원
// 화면 파일: 미리 저장해 두고 먼저 꺼내 씀(cache-first), 새 버전은 뒤에서 받아 둠
// 성경 데이터(/api/*): 인터넷 우선, 끊기면 전에 읽었던 내용을 보여 줌(network-first)
const VERSION = "bible-v6";
const SHELL = [
  "/", "/index.html", "/style.css", "/app.js", "/study.js", "/hebrew.js", "/atlas-data.js", "/atlas.js",
  "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png",
  "/vendor/page-flip.browser.js", "/vendor/leaflet/leaflet.js", "/vendor/leaflet/leaflet.css",
  "/img/jerusalem-roberts-1839.jpg", "/img/bible-lands-relief.jpg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;            // 글꼴 등 외부 주소는 브라우저에 맡김

  if (url.pathname.startsWith("/api/")) {
    if (url.pathname === "/api/random" || url.pathname === "/api/meaning") return;   // 매번 새로
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION + "-data").then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || new Response(
      JSON.stringify({ error: "인터넷에 연결되어 있지 않아요" }),
      { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } }))));
    return;
  }

  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => hit || caches.match("/index.html"));
    return hit || net;
  }));
});
