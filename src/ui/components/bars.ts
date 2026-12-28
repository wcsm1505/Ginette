// Barre d'évaluation (à gauche de l'échiquier) et barre de qualité du coup (dessous).
import { h } from "../dom.ts";
import { CLASSES } from "../../core/classify.ts";
import { formatScore, winPct } from "../../core/evaluation.ts";
import { san } from "../../core/notation.ts";
import type { Color, Kind, Score, Verdict } from "../../types.ts";

export class EvalBar {
  private readonly value = h("span");
  readonly el = h("div.evalbar", { role: "img", "aria-label": "Évaluation" }, h("i"), this.value);

  private put(whitePercent: number, text: string): void {
    this.el.style.setProperty("--p", whitePercent.toFixed(1));
    this.el.classList.toggle("black-up", whitePercent < 50);
    this.value.textContent = text;
  }
  /** `score` : du point de vue des Blancs. Le chiffre est écrit du côté du camp qui a l'avantage, donc sans signe. */
  set(score: Score | null): void {
    if (!score) return;
    const percent = winPct(score);
    this.put(percent, formatScore(score).replace(/[+\-−]/, ""));
    this.el.setAttribute("aria-label", `Évaluation ${formatScore(score)}, espérance de gain des Blancs ${Math.round(percent)} %`);
  }
  /** Résultat : 1 si les Blancs gagnent, 0 si les Noirs gagnent, 0,5 pour une nulle. */
  final(whiteScore: number): void {
    this.put(whiteScore * 100, whiteScore === 0.5 ? "½" : whiteScore ? "1-0" : "0-1");
  }
  flip(bottom: Color): void {
    this.el.classList.toggle("flipped", bottom === "b");
  }
}

/** Qualité d'un coup de 0 à 100 : 100 pour le meilleur coup, sinon la précision tirée de l'espérance de gain perdue. */
export const quality = (v: Verdict): number => (v.isBest || v.kind === "forced" ? 100 : Math.min(99, Math.round(v.accuracy)));

/** Barre horizontale de la largeur de l'échiquier, remplie selon la qualité du dernier coup. */
export class QualityBar {
  private readonly bar = h("div.qbar", { role: "meter", "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": "Qualité du coup" }, h("i"));
  private readonly label = h("span");
  private readonly value = h("b");
  readonly el = h("div.quality", this.bar, h("div.qtext", this.label, this.value));

  constructor() { this.clear(); }

  private put(percent: number, color: string, label: string, value: string): void {
    this.el.classList.remove("wait");
    this.bar.style.setProperty("--q", String(percent));
    this.bar.style.setProperty("--c", color);
    this.bar.setAttribute("aria-valuenow", String(percent));
    this.bar.setAttribute("aria-valuetext", value ? `${label}, ${value}` : "aucun coup");
    this.label.textContent = label;
    this.value.textContent = value;
  }
  clear(): void { this.put(0, "transparent", "Qualité de ton coup", ""); }
  wait(): void {
    this.put(0, "transparent", "Je mesure ton coup", "");
    this.el.classList.add("wait");
  }
  set(v: Verdict | null | undefined, label?: string): void {
    if (!v) return this.clear();
    this.raw(quality(v), v.kind, label ?? `${san(v.san)}, ${CLASSES[v.kind].label.toLowerCase()}`);
  }
  raw(percent: number, kind: Kind, label: string): void {
    const p = Math.round(percent);
    this.put(p, CLASSES[kind].color, label, `${p}\u00a0%`);
  }
}
