/* Service worker: de app-bestanden offline beschikbaar (snel openen).
   De klokstand zelf komt altijd live via MQTT en wordt nooit bewaard. */
const CACHE = "stataclock-v1.6.0";
const FILES = ["./", "index.html", "app.css", "manifest.webmanifest",
  "js/app.js", "js/face.js", "js/transport.js", "js/crypto.js",
  "js/vision.js", "js/fakecam.js", "js/autocal.js",
  "vendor/mqtt.min.js", "vendor/nacl-fast.min.js", "vendor/leaflet.js", "vendor/leaflet.css", "vendor/qrcode.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/dev/")) return;
  // Eerst netwerk (nieuwe versie meteen zichtbaar), anders de bewaarde kopie.
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone();
    if (r.ok) caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
