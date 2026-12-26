// Généré par tools/build-sw.mjs. Ne pas modifier à la main.
const VERSION = "ginette-f68802fb1712";
const CORE = ["./","css/app.css","data/calibration.js","data/endgames.js","data/lessons.js","data/measured.js","data/openings.json","data/puzzles.json","data/themes.js","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","index.html","js/core/characters.js","js/core/classify.js","js/core/elo.js","js/core/evaluation.js","js/core/explain.js","js/core/judge.js","js/core/lesson-parse.js","js/core/maia-encode.js","js/core/maia-net.js","js/core/notation.js","js/core/openings.js","js/core/opponent.js","js/core/poskey.js","js/core/srs.js","js/core/tactics.js","js/engine/maia-worker.js","js/engine/opponent.js","js/engine/stockfish.js","js/engine/uci-parse.js","js/main.js","js/ui/annotate.js","js/ui/avatars.js","js/ui/badges.js","js/ui/board.js","js/ui/chart.js","js/ui/dom.js","js/ui/endgames-view.js","js/ui/games.js","js/ui/method-view.js","js/ui/native.js","js/ui/openings-view.js","js/ui/parts.js","js/ui/play.js","js/ui/progress-view.js","js/ui/review.js","js/ui/router.js","js/ui/settings.js","js/ui/sound.js","js/ui/store.js","js/ui/tactics-view.js","js/ui/tint.js","manifest.webmanifest","vendor/chess.js","vendor/chessground/chessground.css","vendor/chessground/chessground.min.js","vendor/fonts/figtree-latin-wght-normal.woff2","vendor/stockfish/stockfish-19-lite-single.js","vendor/stockfish/stockfish-19-lite-single.wasm"];
// Les réseaux Maia ne changent pas : leur cache survit aux mises à jour.
const NETS = ["vendor/maia/maia-1100.pb.gz","vendor/maia/maia-1200.pb.gz","vendor/maia/maia-1300.pb.gz","vendor/maia/maia-1400.pb.gz","vendor/maia/maia-1500.pb.gz","vendor/maia/maia-1600.pb.gz","vendor/maia/maia-1700.pb.gz","vendor/maia/maia-1800.pb.gz","vendor/maia/maia-1900.pb.gz"], NET_CACHE = "ginette-reseaux-1";
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("ginette-") && k !== VERSION && k !== NET_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", (e) => { if (e.data === "reseaux") e.waitUntil((async () => { const c = await caches.open(NET_CACHE); for (const u of NETS) if (!(await c.match(u))) await c.add(u).catch(() => {}); })()); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const net = u.pathname.includes("/vendor/maia/");
  e.respondWith((async () => {
    const c = await caches.open(net ? NET_CACHE : VERSION), hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok && net) c.put(e.request, r.clone()); return r;
  })());
});
