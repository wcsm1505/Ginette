// Courbes simples (une série, une échelle) avec réticule et info-bulle.
import { h } from "./dom.ts";
const NS = "http://www.w3.org/2000/svg";
const s = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

/** Espérance de gain des Blancs au fil des coups ; `marks` : [{ i, color, label }] */
export function winGraph({ values, marks, label, onPick }) {
  const el = h("div.wingraph", { role: "img", "aria-label": "Espérance de gain des Blancs au fil de la partie" }), tip = h("div.tip", { hidden: true }); let cur = 0;
  const draw = () => {
    const W = el.clientWidth || 300, H = 92, n = Math.max(1, values.length - 1), x = (i) => (i / n) * W, y = (v) => 7 + (1 - v / 100) * (H - 14);
    const g = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H }), pts = values.map((v, i) => [i, v]).filter(([, v]) => v !== null);
    if (pts.length) g.append(s("path", { class: "wg-area", d: `M0 ${H}L${pts.map(([i, v]) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}L${x(pts.at(-1)[0]).toFixed(1)} ${H}Z` }));
    g.append(s("line", { class: "wg-mid", x1: 0, x2: W, y1: H / 2, y2: H / 2 }), s("line", { class: "wg-cur", x1: x(cur), x2: x(cur), y1: 0, y2: H }));
    for (const m of marks()) if (values[m.i] !== null) g.append(s("circle", { cx: x(m.i), cy: y(values[m.i]), r: 4.5, fill: m.color, class: "wg-dot" }));
    el.replaceChildren(g, tip);
  };
  const at = (e) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(values.length - 1, Math.round(((e.clientX - r.left) / r.width) * (values.length - 1)))); };
  el.addEventListener("pointermove", (e) => { const i = at(e), v = values[i]; if (v === null) return; tip.hidden = false; tip.textContent = `${label(i)} · Blancs ${Math.round(v)} %`; const r = el.getBoundingClientRect(); tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, e.clientX - r.left - tip.offsetWidth / 2)) + "px"; });
  el.addEventListener("pointerleave", () => { tip.hidden = true; }); el.addEventListener("click", (e) => onPick(at(e)));
  let w = 0; new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; draw(); } }).observe(el);
  return { el, update(i) { cur = i; draw(); } };
}

/** Évolution d'une mesure ; points [{ y, label }] */
export function lineChart(points, { name, height = 170 }) {
  const el = h("div.linechart", { role: "img", "aria-label": `${name} : de ${points[0].y} à ${points.at(-1).y}` }), tip = h("div.tip", { hidden: true });
  const lo0 = Math.min(...points.map((p) => p.y)), hi0 = Math.max(...points.map((p) => p.y)), step = [10, 20, 50, 100, 200, 500].find((k) => (hi0 - lo0 + 20) / k <= 4) ?? 1000, lo = Math.floor((lo0 - 5) / step) * step, hi = Math.max(lo + step, Math.ceil((hi0 + 5) / step) * step);
  let geo = null;
  const draw = () => {
    const W = el.clientWidth || 300, H = height, L = 42, R = 46, T = 10, B = 10, x = (i) => L + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - L - R), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const g = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H });
    for (let v = lo; v <= hi; v += step) { g.append(s("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) })); const t = s("text", { class: "tick", x: L - 8, y: y(v) + 4, "text-anchor": "end" }); t.textContent = v; g.append(t); }
    g.append(s("path", { class: "serie", d: "M" + points.map((p, i) => `${x(i).toFixed(1)} ${y(p.y).toFixed(1)}`).join("L") }));
    const last = points.at(-1); g.append(s("circle", { class: "end", cx: x(points.length - 1), cy: y(last.y), r: 4.5 })); const t = s("text", { class: "endlabel", x: x(points.length - 1) + 9, y: y(last.y) + 4 }); t.textContent = last.y; g.append(t);
    const c = s("line", { class: "cross", y1: T, y2: H - B, x1: -9, x2: -9 }); g.append(c); el.replaceChildren(g, tip); geo = { x, c };
  };
  el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); let k = 0; points.forEach((_, i) => { if (Math.abs(geo.x(i) - (e.clientX - r.left)) < Math.abs(geo.x(k) - (e.clientX - r.left))) k = i; }); geo.c.setAttribute("x1", geo.x(k)); geo.c.setAttribute("x2", geo.x(k)); tip.hidden = false; tip.textContent = `${points[k].label} · ${points[k].y}`; tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, geo.x(k) - tip.offsetWidth / 2)) + "px"; });
  el.addEventListener("pointerleave", () => { tip.hidden = true; geo?.c.setAttribute("x1", -9); geo?.c.setAttribute("x2", -9); });
  let w = 0; new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; draw(); } }).observe(el);
  return el;
}
