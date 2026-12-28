// Bulle de bande dessinée : un personnage parle, son texte s'écrit pendant qu'il marmonne.
import { actionButton, h, svg, swap, wait, type Action } from "./dom.ts";
import { ICON } from "./icons.ts";
import { plate, portrait } from "./avatars.ts";
import { mumble } from "./voice.ts";
import { syllables, voiceOf } from "../core/voices.ts";
import { pages } from "../core/speech.ts";

const LETTERS_PER_SECOND = 42;
/** Durée minimale entre deux syllabes, en ms, pour une voix de débit 1. */
const SYLLABLE_GAP = 88;
const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Mood = "" | "shout" | "think";
export interface Say {
  actions?: Action[];
  mood?: Mood;
  /** Le personnage attend la suite : elle vient de l'appelant quand le joueur touche la bulle. */
  more?: () => void;
}
export interface TalkerOptions {
  /** Gravure entière au lieu du portrait. */
  image?: string;
  /** Nombre maximal de caractères par bulle. */
  max?: number;
  name?: string;
}

export class Talker {
  readonly el: HTMLElement;
  private who: string;
  private readonly max: number;
  private readonly face = h("div.face");
  private readonly label = h("b.speaker");
  private readonly text = h("p.say");
  private readonly actions = h("div.row.acts");
  private queue: string[] = [];
  private index = 0;
  private options: Say = {};
  private timer = 0;
  private finished = true;

  constructor(who: string, { image, max = 135, name }: TalkerOptions = {}) {
    this.who = who;
    this.max = max;
    this.draw(image);
    this.label.textContent = name ?? "";
    const next = h("button.next", { "aria-label": "Suite", onclick: (e) => { e.stopPropagation(); this.step(); } }, svg(ICON.play));
    const bubble = h("div.bubble", { onclick: () => this.step() }, this.label, this.text, this.actions, next);
    this.el = h("div.talk", this.face, h("div.bubble-slot", { "aria-live": "polite" }, bubble));
  }

  get busy(): boolean { return !this.finished; }
  /** Il reste des bulles à lire. */
  get waiting(): boolean { return this.index < this.queue.length - 1; }

  private draw(image?: string): void {
    swap(this.face, image ? plate(image) : portrait(this.who));
  }
  /** Change de personnage. */
  as(who: string, { image, name = "" }: TalkerOptions = {}): this {
    this.who = who;
    this.label.textContent = name;
    this.draw(image);
    return this;
  }

  say(text: string | (string | null | undefined | false)[], options: Say = {}): this {
    const max = innerWidth < 700 ? Math.min(this.max, 112) : this.max;
    this.queue = [text].flat().filter((t): t is string => !!t).flatMap((t) => pages(t, max));
    this.options = options;
    if (!this.queue.length) return this.hush();
    this.el.classList.remove("quiet");
    this.page(0);
    return this;
  }
  /** Affiche un texte d'un coup, sans voix. */
  show(text: string): this {
    this.reset("");
    this.text.textContent = text;
    return this;
  }
  /** Trois points : le personnage réfléchit. */
  think(): this {
    this.reset("think");
    this.text.replaceChildren(h("span.dots3", { "aria-label": "réfléchit" }, h("i"), h("i"), h("i")));
    return this;
  }
  hush(): this {
    this.reset("");
    this.text.replaceChildren();
    this.el.classList.add("quiet");
    return this;
  }
  /** La phrase affichée n'attend plus de suite. */
  rest(): void {
    this.options = { ...this.options, more: undefined };
    this.el.classList.toggle("more", this.waiting);
  }
  /** Attend la fin de la phrase en cours, au plus `ms` millisecondes. */
  async spoken(ms = 2500): Promise<void> {
    const start = performance.now();
    while (!this.finished && this.el.isConnected && performance.now() - start < ms) await wait(60);
  }
  /** Termine la phrase en cours, puis passe à la suivante. */
  step(): void {
    if (!this.finished) this.finish();
    else if (this.waiting) this.page(this.index + 1);
    else this.options.more?.();
  }
  stop(): void {
    clearInterval(this.timer);
    this.finished = true;
    this.el.classList.remove("talking");
  }

  private reset(mood: Mood): void {
    this.stop();
    this.queue = [];
    this.index = 0;
    this.options = {};
    swap(this.actions);
    this.el.classList.remove("more", "quiet");
    this.el.dataset.mood = mood;
  }
  private page(index: number): void {
    this.index = index;
    this.el.classList.remove("more");
    this.el.dataset.mood = this.options.mood ?? "";
    swap(this.actions, this.waiting ? null : (this.options.actions ?? []).map((a) => this.button(a)));
    this.type(this.queue[index]);
  }
  private button(action: Action): HTMLButtonElement {
    const el = actionButton(action);
    el.classList.add("small");
    el.addEventListener("click", (e) => e.stopPropagation());
    return el;
  }
  private finish(): void {
    this.stop();
    this.text.textContent = this.queue[this.index];
    this.el.classList.toggle("more", this.waiting || !!this.options.more);
  }
  private type(text: string): void {
    this.stop();
    if (reducedMotion()) return this.finish();
    this.finished = false;
    this.el.classList.add("talking");
    const voice = voiceOf(this.who), sounds = syllables(text, voice), start = performance.now();
    // Le texte entier occupe sa place dès le début : la bulle ne grandit pas en s'écrivant.
    const written = document.createTextNode(""), hidden = h("span.hid", text);
    this.text.replaceChildren(written, hidden);
    let next = 0, last = 0;
    this.timer = window.setInterval(() => {
      const now = performance.now(), n = Math.min(text.length, Math.floor(((now - start) / 1000) * LETTERS_PER_SECOND * voice.rate));
      if (!this.el.isConnected && now - start > 400) return clearInterval(this.timer);
      written.data = text.slice(0, n);
      hidden.textContent = text.slice(n);
      for (; next < sounds.length && sounds[next].at < n; next++) {
        if (now - last < SYLLABLE_GAP / voice.rate) continue;
        last = now;
        mumble(voice, sounds[next], Math.min(0.15, 0.105 / voice.rate));
      }
      if (n >= text.length) this.finish();
    }, 24);
  }
}
