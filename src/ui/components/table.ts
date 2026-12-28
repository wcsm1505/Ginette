// Gabarit commun à toutes les pages avec échiquier : l'échiquier à gauche, un panneau à droite.
import { h, svg } from "../dom.ts";
import { ICON } from "../icons.ts";
import { MENU, type MenuIcon } from "../menu-icons.ts";
import { Board, type BoardOptions } from "../board.ts";
import { EvalBar, QualityBar } from "./bars.ts";
import type { PlayerBar } from "./player-bar.ts";
import { analyst } from "../../engine/stockfish.ts";

export interface Back { label: string; go: () => void }
export interface TableOptions extends BoardOptions {
  title: string;
  /** Icône du menu, devant le titre. */
  icon: MenuIcon;
  back?: Back;
  /** Joueurs affichés au-dessus et au-dessous de l'échiquier. */
  top?: PlayerBar;
  bottom?: PlayerBar;
  evaluation?: boolean;
  quality?: boolean;
  /** Classe de la page, pour ses réglages de mise en page. */
  kind: string;
}

export class Table {
  readonly board: Board;
  readonly evalBar = new EvalBar();
  readonly quality = new QualityBar();
  readonly body = h("div.panel-body");
  readonly foot = h("footer.panel-foot");
  readonly title = h("h1");
  readonly info = h("span.panel-info");
  readonly el: HTMLElement;

  constructor(root: HTMLElement, { title, icon, back, top, bottom, evaluation = false, quality = false, kind, ...board }: TableOptions) {
    this.board = new Board(board);
    this.evalBar.flip(this.board.orientation);
    this.title.append(svg(MENU[icon]), h("span", title));
    const head = h("header.panel-head", back ? h("button.icon", { onclick: back.go, "aria-label": `Retour : ${back.label}`, title: back.label }, svg(ICON.prev)) : null, this.title, this.info);
    this.el = h("section", { className: `table ${kind}` },
      h("div.board-side", top?.el ?? null,
        h("div.board-row", { className: `board-row${evaluation ? " with-eval" : ""}` }, evaluation ? this.evalBar.el : null, h("div.holder", this.board.el)),
        quality ? this.quality.el : null, bottom?.el ?? null),
      h("aside.panel", head, this.body, this.foot));
    root.append(this.el);
    document.body.classList.add("at-table");
  }
  /** Change le titre ; l'icône reste. */
  rename(title: string): void { this.title.querySelector("span")!.textContent = title; }
  flip(): void {
    this.board.flip();
    this.evalBar.flip(this.board.orientation);
    this.el.classList.toggle("turned");
  }
  destroy(): void {
    document.body.classList.remove("at-table");
    analyst().cancel();
    this.board.destroy();
  }
}
