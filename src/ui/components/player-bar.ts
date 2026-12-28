// Bandeau d'un joueur, au-dessus ou au-dessous de l'échiquier : portrait, nom, niveau, prises et pendule.
import { h, swap } from "../dom.ts";
import { portrait } from "../avatars.ts";
import { PIECE_CLASS } from "../board.ts";
import { formatClock } from "../../core/clock.ts";
import { material } from "../../core/tactics.ts";
import type { Color, PieceSymbol } from "../../types.ts";

const START: [PieceSymbol, number][] = [["p", 8], ["n", 2], ["b", 2], ["r", 2], ["q", 1]];

/** Pièces adverses prises par `color`, puis son avance en points. */
function captures(fen: string, color: Color): (HTMLElement | null)[] {
  const placement = fen.split(" ")[0], them = color === "w" ? "black" : "white", balance = material(fen);
  const groups = START.map(([type, count]) => {
    const letter = color === "w" ? type : type.toUpperCase(), left = [...placement].filter((c) => c === letter).length;
    const taken = Math.max(0, count - left);
    return taken ? h("span", Array.from({ length: taken }, () => h(`piece.${PIECE_CLASS[type]}.${them}`))) : null;
  });
  const lead = color === "w" ? balance.w - balance.b : balance.b - balance.w;
  return [...groups, lead > 0 ? h("em", "+" + lead) : null];
}

export class PlayerBar {
  readonly el: HTMLElement;
  private readonly taken = h("span.taken");
  private readonly clock = h("span.clock", { role: "timer", hidden: true });

  constructor({ id, name, elo }: { id: string | null; name: string; elo?: number | string | null }) {
    this.el = h("div.player", portrait(id),
      h("div.player-id", h("span.player-name", h("b", name), elo ? h("span.elo", `(${String(elo).replace("-", "−")})`) : null), this.taken),
      this.clock);
  }
  captured(fen: string, color: Color): void {
    swap(this.taken, captures(fen, color));
  }
  /** Temps restant en ms ; null masque la pendule. `running` : ce camp réfléchit. */
  time(ms: number | null, running = false): void {
    this.clock.hidden = ms === null;
    if (ms === null) return;
    const text = formatClock(ms);
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle("running", running);
    this.clock.classList.toggle("low", ms < 20_000);
  }
}
