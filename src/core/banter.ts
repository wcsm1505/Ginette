// Ce que dit l'adversaire pendant une partie. Il parle à la première personne et tutoie le joueur.
import { isError } from "./classify.ts";
import { weak } from "./coach.ts";
import { san } from "./notation.ts";
import { voiced } from "./speech.ts";
import { purpose } from "./teach.ts";
import { tell } from "./tell.ts";
import type { Lines } from "../data/lines.ts";
import type { Color, Kind, Move, Verdict } from "../types.ts";

export interface Remark {
  text: string;
  loud?: boolean;
}
const LOUD = new Set<Kind>(["blunder", "miss", "brilliant"]);
const pick = (list: string[], n: number): string => list[n % list.length];
const join = (...parts: (string | null | undefined)[]): string => parts.filter(Boolean).join(" ");

export class Banter {
  private readonly lines: Lines;
  private readonly me: Color;
  private readonly foe: Color;
  private opening = "";

  /** `me` : camp du joueur. */
  constructor(lines: Lines, me: Color) {
    this.lines = lines;
    this.me = me;
    this.foe = me === "w" ? "b" : "w";
  }

  private summary(v: Verdict): string {
    return tell(v, { pov: this.me, speaker: this.foe }).pages[0] ?? "";
  }

  /** Réaction au coup du joueur ; null quand il n'y a rien d'utile à dire. */
  onPlayer(v: Verdict, ply: number): Remark | null {
    const n = ply >> 1, { good, bad, wow } = this.lines, loud = LOUD.has(v.kind);
    if (v.kind === "book") return this.nameOpening(v, ply);
    if (v.kind === "brilliant") return { text: join(wow, this.summary(v)), loud };
    if (v.kind === "great") return { text: join(pick(good, n), this.summary(v)) };
    if (weak(v.kind)) return { text: join(isError(v.kind) ? pick(bad, n) : null, this.summary(v)), loud };
    if (v.kind === "best" && n % 3 === 2) return { text: join(pick(good, n), this.summary(v)) };
    return null;
  }
  /** Chaque ouverture n'est nommée qu'une fois. */
  private nameOpening(v: Verdict, ply: number): Remark | null {
    const name = v.opening?.replace(/ \(.*/, "").split(":")[0].trim();
    if (!name || name === this.opening || ply < 2) return null;
    this.opening = name;
    return { text: `${name}. Je connais.` };
  }

  /** Le personnage vient de se tromper : il pousse le joueur à chercher, sans donner la réponse. */
  quiz(): Remark {
    return { text: join(this.lines.oops, "Qu'est-ce que je ne défends plus ? Cherche tes échecs, puis tes prises.") };
  }
  /** Le personnage explique son propre coup, sans le juger. */
  ownMove(fenBefore: string, move: Pick<Move, "san">): Remark {
    const [reason] = purpose(fenBefore, move.san, { pov: this.me });
    return { text: reason ? voiced(reason, { speaker: this.foe, actor: "je" }) : `Je joue ${san(move.san)}.` };
  }
  verdictOnOwn(v: Verdict): Remark { return { text: this.summary(v) }; }

  /** `score` : points du joueur. */
  end(score: number): string {
    return score === 1 ? this.lines.lose : score === 0 ? this.lines.win : this.lines.draw;
  }
}
