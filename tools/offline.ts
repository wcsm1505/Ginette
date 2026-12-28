// Extension Vite : génère sw.js, qui met l'application en cache pour l'usage hors connexion.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const NETS = "vendor/maia/";
const IGNORED = /package\.json|LICENSE|Copying|SOURCE\.md|icon-1024|^sw\.js$/;

const listFiles = (root: string, dir = ""): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(root, file) : [file];
  });

/** `core` est téléchargé à l'installation ; `nets` (réseaux Maia, stables) garde son cache entre deux versions. */
const serviceWorker = (version: string, core: string[], nets: string[]): string => `// Généré par tools/offline.ts.
const VERSION = "ginette-${version}";
const CORE = ${JSON.stringify(["./", ...core])};
const NETS = ${JSON.stringify(nets)};
const NET_CACHE = "ginette-reseaux-1";

async function install() {
  const cache = await caches.open(VERSION);
  await cache.addAll(CORE.map((url) => new Request(url, { cache: "reload" })));
  await self.skipWaiting();
}
async function activate() {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith("ginette-") && k !== VERSION && k !== NET_CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
}
async function storeNets() {
  const cache = await caches.open(NET_CACHE);
  for (const url of NETS) if (!(await cache.match(url))) await cache.add(url).catch(() => {});
}
async function respond(request, isNet) {
  const cache = await caches.open(isNet ? NET_CACHE : VERSION);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && isNet) cache.put(request, response.clone());
  return response;
}

self.addEventListener("install", (e) => e.waitUntil(install()));
self.addEventListener("activate", (e) => e.waitUntil(activate()));
self.addEventListener("message", (e) => { if (e.data === "reseaux") e.waitUntil(storeNets()); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(respond(e.request, url.pathname.includes("/${NETS}")));
});
`;

export function offline(): Plugin {
  let out = "";
  return {
    name: "ginette-offline",
    apply: "build",
    configResolved(config) { out = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      const files = listFiles(out).filter((f) => !IGNORED.test(f)).sort();
      const nets = files.filter((f) => f.startsWith(NETS));
      const hash = createHash("sha256");
      for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
      fs.writeFileSync(path.join(out, "sw.js"), serviceWorker(hash.digest("hex").slice(0, 12), files.filter((f) => !nets.includes(f)), nets));
    },
  };
}
