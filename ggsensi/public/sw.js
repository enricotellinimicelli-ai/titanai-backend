// Bump VERSION when this file's strategy changes. Hashed build assets never go stale.
const VERSION = "gg-v1";
const PAGES = ["/", "/gerar", "/resultados", "/calibrar", "/teste", "/historico", "/hud", "/performance", "/configuracoes", "/metodologia", "/ajuda", "/assistente"];

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  const assets = new Set();
  await Promise.all(PAGES.map(async (p) => {
    const res = await fetch(p, { cache: "reload" });
    if (!res.ok) return;
    const html = await res.clone().text();
    for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) assets.add(m[0]);
    await cache.put(p, res);
  }));
  await Promise.all([...assets].map((a) => cache.add(a).catch(() => undefined)));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith((async () => {
      const hit = await caches.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) (await caches.open(VERSION)).put(e.request, res.clone());
      return res;
    })());
  } else if (e.request.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await fetch(e.request);
        if (res.ok && PAGES.includes(url.pathname)) (await caches.open(VERSION)).put(url.pathname, res.clone());
        return res;
      } catch { return (await caches.match(url.pathname)) ?? (await caches.match("/")) ?? Response.error(); }
    })());
  }
});
