// Création d'éléments : h("button.primary", { onclick }, "Texte", enfant…).
import { native, post } from "./native.ts";
import { ICON } from "./icons.ts";

export type Child = Node | string | number | null | undefined | false | Child[];
type Handlers = { [K in keyof HTMLElementEventMap as `on${K}`]?: (event: HTMLElementEventMap[K]) => void };
export interface Attrs extends Handlers {
  style?: Record<string, string | number>;
  /** SVG produit par l'application, jamais un texte extérieur. */
  html?: string;
  [name: string]: unknown;
}
type TagOf<S extends string> = S extends `${infer T}.${string}` ? T : S;
type ElementOf<S extends string> = TagOf<S> extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[TagOf<S>] : HTMLElement;

const isAttrs = (x: unknown): x is Attrs => typeof x === "object" && x !== null && !(x instanceof Node) && !Array.isArray(x);
/** Attributs qui n'ont pas de propriété équivalente en écriture. */
const ATTRIBUTE_ONLY = new Set(["list", "role", "form"]);

function setAttr(el: HTMLElement, name: string, value: unknown): void {
  if (value === undefined || value === null || value === false) return;
  if (name.startsWith("on")) el.addEventListener(name.slice(2), value as EventListener);
  else if (name === "style") for (const [k, v] of Object.entries(value as Record<string, string | number>)) el.style.setProperty(k, String(v));
  else if (name === "html") el.innerHTML = String(value);
  else if (name in el && !ATTRIBUTE_ONLY.has(name)) (el as unknown as Record<string, unknown>)[name] = value;
  else el.setAttribute(name, value === true ? "" : String(value));
}

export function h<S extends string>(selector: S, attrs?: Attrs | Child, ...children: Child[]): ElementOf<S> {
  const [tag, ...classes] = selector.split("."), el = document.createElement(tag || "div");
  if (classes.length) el.className = classes.join(" ");
  if (isAttrs(attrs)) for (const [name, value] of Object.entries(attrs)) setAttr(el, name, value);
  else children.unshift(attrs);
  add(el, children);
  return el as ElementOf<S>;
}

// Typographie française : espace insécable avant « : ; ? ! % », pour qu'un signe ne parte jamais seul à la ligne.
// Un champ de texte garde son contenu exact, car il sert à copier des données.
const typography = (el: Element, text: string): string =>
  el.localName === "textarea" ? text : text.replace(/ (?=[:;?!%](\s|$)|»)|(?<=«) /g, "\u00a0");

export function add<E extends Element>(el: E, children: Child): E {
  if (Array.isArray(children)) for (const child of children) add(el, child);
  else if (children instanceof Node) el.append(children);
  else if (children !== null && children !== undefined && children !== false) el.append(typography(el, String(children)));
  return el;
}

/** Remplace tout le contenu de `el`. */
export function swap<E extends Element>(el: E, ...children: Child[]): E {
  el.replaceChildren();
  return add(el, children);
}

export function svg(source: string): SVGElement {
  const template = document.createElement("template");
  template.innerHTML = source.trim();
  return template.content.firstChild as SVGElement;
}

export const fmt = (n: number, digits = 0): string => n.toFixed(digits).replace(".", ",");
export const plural = (n: number, one: string, many = one + "s"): string => `${n} ${n > 1 ? many : one}`;
export const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
/** Vrai quand le clavier sert à écrire : les raccourcis de l'échiquier doivent alors se taire. */
export const isTyping = (event: Event): boolean => event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);

export function toast(message: string): void {
  document.querySelector(".toast")?.remove();
  const el = h("div.toast", { role: "status" }, message);
  document.body.append(el);
  setTimeout(() => el.remove(), 3200);
}

/** Copie un texte ; sans accès au presse-papiers, l'affiche pour une copie manuelle. */
export async function copy(text: string, title: string, done: string): Promise<void> {
  if (native) {
    post({ copy: text });
    return toast(done);
  }
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    dialog(title, h("textarea", { rows: 9, readOnly: true, onfocus: (e) => (e.target as HTMLTextAreaElement).select() }, text));
  }
}

/** Enregistre un fichier texte ; l'application iPhone, qui n'a pas de téléchargement, le copie. */
export function download(name: string, text: string): void {
  if (native) return void copy(text, name, "Copié.");
  const url = URL.createObjectURL(new Blob([text], { type: "application/x-chess-pgn" }));
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export interface Action {
  label: string;
  run?: () => void;
  primary?: boolean;
}

export const actionButton = ({ label, run, primary }: Action, before?: () => void): HTMLButtonElement =>
  h("button", { className: primary ? "primary" : "", onclick: () => { before?.(); run?.(); } }, label);

export function dialog(title: string, body: Child, { actions = [], onclose }: { actions?: Action[]; onclose?: () => void } = {}): HTMLDialogElement {
  const close = (): void => el.close();
  const el: HTMLDialogElement = h("dialog", {
    onclose: () => { el.remove(); onclose?.(); },
    onclick: (event) => { if (event.target === el) close(); },
  },
    h("div.dialog-in",
      h("header", h("h2", title), h("button.icon", { onclick: close, "aria-label": "Fermer" }, svg(ICON.close))),
      body,
      actions.length ? h("div.row.end", actions.map((a) => actionButton(a, close))) : null));
  document.body.append(el);
  el.showModal();
  return el;
}

/** Contenu long, replié derrière un titre. */
export const fold = (title: string, ...body: Child[]): HTMLElement => h("details.fold", h("summary", title), h("div.fold-in", body));
