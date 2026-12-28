// Gabarit des leçons et des exercices : un professeur parle à côté de l'échiquier.
import { h, swap, type Child } from "../dom.ts";
import { Talker } from "../talker.ts";
import { PlayerBar } from "./player-bar.ts";
import { Table, type Back } from "./table.ts";
import type { MenuIcon } from "../menu-icons.ts";
import type { Board } from "../board.ts";
import type { QualityBar } from "./bars.ts";
import type { Color } from "../../types.ts";

export interface Teacher { id: string; name: string }
export interface LessonTableOptions {
  teacher: Teacher;
  back: Back;
  title: string;
  icon: MenuIcon;
  side?: Color;
  /** Nombre maximal de caractères par bulle. */
  max?: number;
}
/** Une étape : faite ou non, et si elle est marquée comme réussie ou jouée par l'élève. */
export interface Dot { done: boolean; strong: boolean }

export class LessonTable {
  readonly table: Table;
  readonly talker: Talker;
  /** Contenu ajouté sous la bulle : méthode, correction… */
  readonly extras = h("div.extras");
  private readonly dots = h("div.dots", { "aria-hidden": "true" });

  constructor(root: HTMLElement, { teacher, back, title, icon, side = "w", max = 135 }: LessonTableOptions) {
    this.table = new Table(root, { kind: "lesson", title, icon, back, orientation: side, quality: true, top: new PlayerBar(teacher), bottom: new PlayerBar({ id: "me", name: "Toi" }) });
    this.talker = new Talker(teacher.id, { max, name: teacher.name });
    this.table.body.append(this.dots, this.talker.el, this.extras);
  }
  get board(): Board { return this.table.board; }
  get quality(): QualityBar { return this.table.quality; }

  progress(text: string, dots: Dot[] = []): void {
    this.table.info.textContent = text;
    swap(this.dots, dots.map(({ done, strong }) => h("i", { className: `${done ? "on" : ""}${strong ? " strong" : ""}` })));
  }
  tools(...buttons: Child[]): void { swap(this.table.foot, buttons); }
  destroy(): void {
    this.talker.stop();
    this.table.destroy();
  }
}
