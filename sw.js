/* Campus Market service worker — instant repeat visits + page jumps.
   Pages and static files: serve from cache immediately, refresh in the background.
   Database / auth / payment calls are never touched. */
const VERSION = "cm-v4";
const SHELL = [
  "index.html", "marketplace.html", "services.html", "vendor.html", "product-details.html", "service-details.html",
  "buyer-dashboard.html", "vendor-dashboard.html", "login.html", "signup.html",
  "cm-extras.css", "cm-extras.js", "lib/supabase.min.js", "IMAGES/LOGO.png", "IMAGES/favicon.ico"
];
const IMG_CACHE = "cm-img-v1";
const MAX_IMGS = 150;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== IMG_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function swr(req, cacheName, matchOpts) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, matchOpts);
  const net = fetch(req).then((res) => {
    if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  if (hit) { net.catch(() => {}); return hit; }
  const res = await net;
  return res || new Response("Offline", { status: 503, statusText: "Offline" });
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // fonts: cache forever-ish
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(swr(req, VERSION));
    return;
  }
  // uploaded listing images
  if (url.hostname.endsWith(".supabase.co") && url.pathname.startsWith("/storage/v1/object/public/")) {
    e.respondWith(swr(req, IMG_CACHE).then((r) => { trim(IMG_CACHE, MAX_IMGS); return r; }));
    return;
  }
  // everything else cross-origin (database, auth, functions, Paystack…) goes straight to the network
  if (url.origin !== self.location.origin) return;

  const isDoc = req.mode === "navigate" || url.pathname.endsWith(".html");
  if (isDoc) {
    // the page shell reads its data from the URL in JavaScript, so ?id=… variants share one cached shell
    e.respondWith(swr(req, VERSION, { ignoreSearch: true }));
    return;
  }
  if (/\.(css|js|png|jpg|jpeg|webp|svg|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(swr(req, VERSION));
  }
});
