// Pendule d'échecs : temps par camp, incrément Fischer, chute au temps. Aucune dépendance à l'affichage.
import type { Color } from "../types.ts";

export type Pace = "Sans pendule" | "Bullet" | "Blitz" | "Rapide";
/** Cadence : temps de base et incrément par coup, en secondes. */
export interface TimeControl {
  id: string;
  pace: Pace;
  label: string;
  base: number;
  inc: number;
}

const control = (minutes: number, inc: number): TimeControl => ({
  id: `${minutes}+${inc}`,
  pace: minutes < 3 ? "Bullet" : minutes < 10 ? "Blitz" : "Rapide",
  label: inc ? `${minutes} | ${inc}` : `${minutes} min`,
  base: minutes * 60,
  inc,
});
export const UNLIMITED: TimeControl = { id: "libre", pace: "Sans pendule", label: "Sans pendule", base: 0, inc: 0 };
export const CONTROLS: TimeControl[] = [
  UNLIMITED,
  control(1, 0), control(1, 1), control(2, 1),
  control(3, 0), control(3, 2), control(5, 0), control(5, 3),
  control(10, 0), control(15, 10), control(30, 0),
];
export const controlById = (id: string | undefined): TimeControl => CONTROLS.find((c) => c.id === id) ?? UNLIMITED;

const other = (c: Color): Color => (c === "w" ? "b" : "w");

/** État enregistrable : temps restants (ms) au départ puis après chaque demi-coup. */
export type ClockLog = Record<Color, number>[];

/**
 * Les temps sont en millisecondes. Chaque méthode reçoit l'instant présent, ce qui rend la pendule testable.
 * `log[n]` contient les temps restants après n demi-coups : reprendre un coup rend aussi son temps.
 */
export class Clock {
  readonly control: TimeControl;
  private log: ClockLog;
  private left: Record<Color, number>;
  private running: Color | null = null;
  private since = 0;

  constructor(control: TimeControl, log?: ClockLog) {
    this.control = control;
    this.log = log?.length ? log.map((x) => ({ ...x })) : [{ w: control.base * 1000, b: control.base * 1000 }];
    this.left = { ...this.log[this.log.length - 1] };
  }

  get turn(): Color | null { return this.running; }

  /** Temps restant d'un camp, jamais négatif. */
  remaining(color: Color, now: number): number {
    const spent = this.running === color ? now - this.since : 0;
    return Math.max(0, this.left[color] - spent);
  }

  start(color: Color, now: number): void {
    this.stop(now);
    this.running = color;
    this.since = now;
  }

  stop(now: number): void {
    if (!this.running) return;
    this.left[this.running] = this.remaining(this.running, now);
    this.running = null;
  }

  /** `color` vient de jouer : son incrément est ajouté et la pendule adverse démarre. */
  press(color: Color, now: number): void {
    this.stop(now);
    this.left[color] += this.control.inc * 1000;
    this.log.push({ ...this.left });
    this.start(other(color), now);
  }

  /** Annule les `plies` derniers demi-coups et rend le temps d'alors ; la pendule est arrêtée. */
  takeBack(plies: number): void {
    this.running = null;
    this.log.length = Math.max(1, this.log.length - plies);
    this.left = { ...this.log[this.log.length - 1] };
  }

  /** Camp tombé au temps, ou null. */
  flagged(now: number): Color | null {
    return this.running && this.remaining(this.running, now) === 0 ? this.running : null;
  }

  save(): ClockLog { return this.log.map((x) => ({ ...x })); }
}

/** 9:05, 1:02:07 ; les dixièmes apparaissent sous 20 secondes. Arrondi au-dessus : 0:00 signifie temps écoulé. */
export function formatClock(ms: number): string {
  if (ms < 20_000) {
    const tenths = Math.ceil(ms / 100);
    return `0:${String(Math.floor(tenths / 10)).padStart(2, "0")},${tenths % 10}`;
  }
  const total = Math.ceil(ms / 1000), hours = Math.floor(total / 3600), minutes = Math.floor(total / 60) % 60;
  const seconds = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/**
 * Un camp peut-il encore mater ? Roi seul, roi et cavalier, roi et fou : non.
 * Si l'adversaire tombe au temps dans ce cas, la partie est nulle.
 */
export function canMate(fen: string, color: Color): boolean {
  const own = [...fen.split(" ")[0]].filter((c) => /[a-z]/i.test(c) && (c === c.toUpperCase()) === (color === "w"));
  const army = own.map((c) => c.toLowerCase()).filter((c) => c !== "k");
  return army.length > 1 || (army.length === 1 && !"nb".includes(army[0]));
}
