// Courbes simples : une série, une échelle, une info-bulle.
import { h } from "../dom.ts";
const SVG = "http://www.w3.org/2000/svg";

function node(tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  if (text !== undefined) el.textContent = text;
  return el;
}
const path = (points: [x: number, y: number][]): string => points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");
const clamp = (x: number, min: number, max: number): number => Math.max(min, Math.min(max, x));

/** Redessine quand la largeur change. */
function onResize(el: HTMLElement, draw: () => void): void {
  let width = 0;
  new ResizeObserver(() => {
    if (el.clientWidth === width) return;
    width = el.clientWidth;
    draw();
  }).observe(el);
}
function placeTip(tip: HTMLElement, el: HTMLElement, x: number, text: string): void {
  tip.hidden = false;
  tip.textContent = text;
  tip.style.left = clamp(x - tip.offsetWidth / 2, 0, el.clientWidth - tip.offsetWidth) + "px";
}

export interface GraphMark { ply: number; color: string }
export interface WinGraphOptions {
  /** Espérance de gain des Blancs après chaque demi-coup, en % ; null si elle n'est pas connue. */
  values: (number | null)[];
  marks: () => GraphMark[];
  label: (ply: number) => string;
  onPick: (ply: number) => void;
}

/** Espérance de gain des Blancs au fil de la partie : en clair, la part des Blancs. */
export function winGraph({ values, marks, label, onPick }: WinGraphOptions): { el: HTMLElement; update: (ply: number) => void } {
  const HEIGHT = 96, tip = h("div.tip", { hidden: true }), last = Math.max(1, values.length - 1);
  const el = h("div.wingraph", { role: "img", "aria-label": "Espérance de gain des Blancs au fil de la partie" }, tip);
  let current = 0;
  const draw = (): void => {
    const width = el.clientWidth || 300, x = (ply: number): number => (ply / last) * width, y = (v: number): number => 7 + (1 - v / 100) * (HEIGHT - 14);
    const chart = node("svg", { viewBox: `0 0 ${width} ${HEIGHT}`, width, height: HEIGHT });
    const known = values.flatMap((v, i): [number, number][] => (v === null ? [] : [[x(i), y(v)]]));
    if (known.length) chart.append(node("path", { class: "area", d: `M0 ${HEIGHT}L${path(known)}L${known[known.length - 1][0].toFixed(1)} ${HEIGHT}Z` }));
    chart.append(node("line", { class: "middle", x1: 0, x2: width, y1: HEIGHT / 2, y2: HEIGHT / 2 }), node("line", { class: "cursor", x1: x(current), x2: x(current), y1: 0, y2: HEIGHT }));
    for (const { ply, color } of marks()) {
      const v = values[ply];
      if (v !== null) chart.append(node("circle", { class: "dot", cx: x(ply), cy: y(v), r: 4.5, fill: color }));
    }
    el.replaceChildren(chart, tip);
  };
  const plyAt = (e: PointerEvent | MouseEvent): number => {
    const box = el.getBoundingClientRect();
    return clamp(Math.round(((e.clientX - box.left) / box.width) * last), 0, values.length - 1);
  };
  el.addEventListener("pointermove", (e) => {
    const ply = plyAt(e), v = values[ply];
    if (v !== null) placeTip(tip, el, e.clientX - el.getBoundingClientRect().left, `${label(ply)} · Blancs ${Math.round(v)} %`);
  });
  el.addEventListener("pointerleave", () => { tip.hidden = true; });
  el.addEventListener("click", (e) => onPick(plyAt(e)));
  onResize(el, draw);
  return { el, update(ply) { current = ply; draw(); } };
}

const STEPS = [10, 20, 50, 100, 200, 500];

/** Évolution d'une mesure. */
export function lineChart(points: { y: number; label: string }[], name: string, height = 180): HTMLElement {
  const tip = h("div.tip", { hidden: true }), values = points.map((p) => p.y), end = points[points.length - 1];
  const el = h("div.linechart", { role: "img", "aria-label": `${name} : de ${values[0]} à ${end.y}` }, tip);
  const min = Math.min(...values), max = Math.max(...values), gap = STEPS.find((k) => (max - min + 20) / k <= 4) ?? 1000;
  const low = Math.floor((min - 5) / gap) * gap, high = Math.max(low + gap, Math.ceil((max + 5) / gap) * gap);
  const LEFT = 42, RIGHT = 46, PAD = 10;
  let x = (_: number): number => 0, cross: SVGElement | null = null;
  onResize(el, () => {
    const width = el.clientWidth || 300, y = (v: number): number => PAD + (1 - (v - low) / (high - low)) * (height - 2 * PAD);
    x = (i) => LEFT + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (width - LEFT - RIGHT);
    const chart = node("svg", { viewBox: `0 0 ${width} ${height}`, width, height });
    for (let v = low; v <= high; v += gap) {
      chart.append(node("line", { class: "grid", x1: LEFT, x2: width - RIGHT, y1: y(v), y2: y(v) }), node("text", { class: "tick", x: LEFT - 8, y: y(v) + 4, "text-anchor": "end" }, String(v)));
    }
    cross = node("line", { class: "cross", y1: PAD, y2: height - PAD, x1: -9, x2: -9 });
    chart.append(node("path", { class: "serie", d: "M" + path(points.map((p, i) => [x(i), y(p.y)])) }), cross,
      node("circle", { class: "end", cx: x(points.length - 1), cy: y(end.y), r: 4.5 }), node("text", { class: "endlabel", x: x(points.length - 1) + 9, y: y(end.y) + 4 }, String(end.y)));
    el.replaceChildren(chart, tip);
  });
  const moveCross = (at: number): void => { for (const name of ["x1", "x2"]) cross?.setAttribute(name, String(at)); };
  el.addEventListener("pointermove", (e) => {
    const at = e.clientX - el.getBoundingClientRect().left;
    const nearest = points.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0);
    moveCross(x(nearest));
    placeTip(tip, el, x(nearest), `${points[nearest].label} · ${points[nearest].y}`);
  });
  el.addEventListener("pointerleave", () => { tip.hidden = true; moveCross(-9); });
  return el;
}

/** Courbe miniature, sans axe : la tendance seule. */
export function sparkline(values: number[]): HTMLElement {
  const WIDTH = 100, HEIGHT = 34, min = Math.min(...values), span = Math.max(...values) - min || 1, last = Math.max(1, values.length - 1);
  const points = (values.length > 1 ? values : [values[0], values[0]]).map((v, i): [number, number] => [(i / last) * WIDTH, 4 + (1 - (v - min) / span) * (HEIGHT - 12)]);
  const chart = node("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, preserveAspectRatio: "none" });
  chart.append(node("path", { class: "area", d: `M0 ${HEIGHT}L${path(points)}L${WIDTH} ${HEIGHT}Z` }), node("path", { class: "serie", d: "M" + path(points) }));
  return h("span.sparkline", { "aria-hidden": "true" }, chart);
}
