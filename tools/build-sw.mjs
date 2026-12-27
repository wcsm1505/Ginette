// Génère sw.js : liste des fichiers de l'application et empreinte de version. À relancer après toute modification.
//   node tools/build-sw.mjs          écrit sw.js
//   node tools/build-sw.mjs check    échoue si sw.js n'est pas à jour
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url)), walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const all = ["index.html", "manifest.webmanifest", ...["css", "js", "data", "vendor", "icons"].flatMap(walk)].filter((f) => !/LICENSE|Copying|SOURCE\.md|icon-1024/.test(f)).sort();
const nets = all.filter((f) => f.startsWith("vendor/maia/")), core = all.filter((f) => !nets.includes(f)), hash = createHash("sha256"); for (const f of all) hash.update(f).update(fs.readFileSync(path.join(root, f)));
const out = `// Généré par tools/build-sw.mjs. Ne pas modifier à la main.
const VERSION = "ginette-${hash.digest("hex").slice(0, 12)}";
const CORE = ${JSON.stringify(["./", ...core])};
// Les réseaux Maia ne changent pas : leur cache survit aux mises à jour.
const NETS = ${JSON.stringify(nets)}, NET_CACHE = "ginette-reseaux-1";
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
`, file = path.join(root, "sw.js");
if (process.argv[2] === "check") { if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== out) { console.error("sw.js n'est pas à jour : lancer node tools/build-sw.mjs"); process.exit(1); } } else { fs.writeFileSync(file, out); console.log(core.length, "fichiers,", nets.length, "réseaux"); }
