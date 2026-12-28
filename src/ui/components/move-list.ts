// Historique des coups : une ligne par coup, Blancs puis Noirs, avec la marque de chacun.
import { h, swap } from "../dom.ts";
import { badgeSvg } from "../badges.ts";
import { san } from "../../core/notation.ts";
import type { Kind, Move } from "../../types.ts";

interface Row {
  moves: Pick<Move, "san">[];
  /** Marque de chaque coup ; absente si le coup n'est pas (encore) jugé. */
  kinds?: (Kind | null | undefined)[];
  /** Nombre de demi-coups joués dans la position affichée. */
  current: number;
}

export class MoveList {
  readonly el = h("ol.moves", { "aria-label": "Coups de la partie" });
  private readonly onPick: (ply: number) => void;
  private signature = "";

  constructor(onPick: (ply: number) => void) { this.onPick = onPick; }

  render({ moves, kinds = [], current }: Row): void {
    const signature = [moves.map((m) => m.san).join(" "), current, kinds.join()].join("|");
    if (signature === this.signature) return;
    this.signature = signature;
    const cell = (i: number): HTMLElement | null => {
      if (!moves[i]) return null;
      const kind = kinds[i];
      return h("button", { className: i + 1 === current ? "on" : "", onclick: () => this.onPick(i + 1) },
        kind ? h("span.mark", { html: badgeSvg(kind) }) : null, san(moves[i].san));
    };
    const rows = [];
    for (let i = 0; i < moves.length; i += 2) rows.push(h("li", h("span.n", `${i / 2 + 1}.`), cell(i), cell(i + 1)));
    swap(this.el, rows);
    // iOS présente la liste comme un seul élément : son nom donne le dernier coup.
    this.el.setAttribute("aria-label", moves.length ? `Coups de la partie : ${moves.length}, dernier ${san(moves[moves.length - 1].san)}` : "Coups de la partie");
    this.reveal();
  }
  /** Fait défiler la liste, et elle seule, jusqu'au coup affiché. */
  private reveal(): void {
    const on = this.el.querySelector<HTMLElement>(".on");
    if (!on) return;
    this.el.scrollTop = on.offsetTop - this.el.clientHeight / 2;
    this.el.scrollLeft = on.offsetLeft - this.el.clientWidth / 2;
  }
}
