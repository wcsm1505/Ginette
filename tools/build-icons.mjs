// Dessine l'icône (SVG) et ses déclinaisons PNG. Nécessite Playwright : node tools/build-icons.mjs
import fs from "node:fs"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), css = fs.readFileSync(new URL("../vendor/chessground/chessground.css", import.meta.url), "utf8");
const piece = Buffer.from(css.match(/piece\.knight\.white \{\s*background-image: url\('data:image\/svg\+xml;base64,([^']+)/)[1], "base64").toString().replace(/^<svg[^>]*>|<\/svg>$/g, "");
const svg = (r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="c"><rect width="512" height="512" rx="${r}"/></clipPath></defs><g clip-path="url(#c)"><rect width="512" height="512" fill="#003b5c"/><g transform="translate(22 14) scale(10.4)">${piece}</g></g></svg>`;
const out = new URL("../icons/", import.meta.url); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(new URL("icon.svg", out), svg(112));
const b = await chromium.launch();
for (const n of [180, 192, 512, 1024]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px}</style>${svg(0)}`); await p.screenshot({ path: new URL(`icon-${n}.png`, out).pathname }); }
await b.close();
