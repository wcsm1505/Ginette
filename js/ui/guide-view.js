// Le Lapin blanc : accueil, programme du jour, et présentation de chaque menu.
import { h, svg, ICON } from "./dom.js";
import { S, save } from "./store.js";
import { talker } from "./speak.js";
import { plate } from "./avatars.js";
import { mini } from "./parts.js";
import { RABBIT, HELLO } from "../../data/rabbit.js";
import { characterById } from "../core/characters.js";
import { plan, lower1 } from "./today.js";
import { sound } from "./sound.js";

let turn = Math.floor(Date.now() / 6e4);
/** Le Lapin en tête d'une page de menu. `advice` : conseil calculé d'après les résultats du joueur. */
export function guideHead(section, { image, advice, first } = {}) {
  const R = RABBIT[section], fresh = !S.seen[section], talk = talker("tom", { image: "tom-grand" });
  const el = h("header.guide", h("h1.sr", R.name), talk.el, image ? h("div.guide-art", plate(image)) : null);
  // La première visite explique le menu ; les suivantes vont droit au conseil.
  talk.say([R.react[fresh ? 0 : turn++ % R.react.length], fresh ? first ?? R.first : null, advice].filter(Boolean).reduce((a, x, i) => { if (!fresh && i) a[a.length - 1] += " " + x; else a.push(x); return a; }, []));
  if (fresh) { S.seen[section] = 1; save(); }
  return { el, talk, destroy: () => talk.stop() };
}
/** Choix qui mènent directement à un échiquier : diagramme, titre, une ligne. */
export const options = (list) => h("div.options", list.filter(Boolean).map((o, i) => h("button.option" + (i ? "" : ".first"), { onclick: () => { sound("tick"); o.go(); } }, o.fen ? mini(o.fen, o.side) : o.image ? h("span.opt-art", plate(o.image)) : null, h("span.lt", h("b", o.title), o.sub ? h("small", o.sub) : null), svg(ICON.arrow))));

const CHOICES = [["jouer", "jouer"], ["tactique", "prof-grand"], ["ouvertures", "ouvertures"], ["finales", "ravi-grand"], ["livres", "chenille-grand"]];
export function homeView(root) {
  const P = plan(), left = P.filter((p) => !p.done), hour = new Date().getHours(), fresh = !S.seen.accueil, talk = talker("tom", { image: "lapin-heraut", cls: ".big-talk" });
  const hello = hour < 5 ? HELLO.night : hour < 12 ? HELLO.morning : hour < 18 ? HELLO.day : HELLO.evening;
  const what = !left.length ? HELLO.done : left.length < P.length ? HELLO.half : S.current ? HELLO.game(lower1(characterById(S.current.opp).name)) : "Voici ce que je te conseille aujourd'hui.";
  const greet = () => talk.say(fresh ? HELLO.first : [`${hello} ${what}`]);
  root.append(h("header.guide", h("h1.sr", "Accueil"), talk.el),
    h("section.plan", h("ol", P.map((p) => h("li" + (p.done ? ".ok" : ""), h("button", { onclick: () => { sound("tick"); p.go(); } }, h("span.tick", { "aria-hidden": "true" }), h("span.lt", h("b", p.title), h("small", p.done ? "fait" : p.sub)))))), h("div.cta", h("button.primary.big", { onclick: () => { sound("start"); (left[0] ?? P.at(-1)).go(); } }, left.length ? "Suivre le Lapin" : "Encore une partie"))),
    h("div.choices", CHOICES.map(([id, img]) => h("a.choice", { href: "#" + id, onpointerenter: (e) => e.pointerType === "mouse" && hover(id), onpointerleave: (e) => e.pointerType === "mouse" && hover(null), onfocus: () => {} }, plate(img), h("b", RABBIT[id].name)))));
  // À la souris, le Lapin réagit dès qu'on s'arrête sur une gravure.
  let t = 0, on = null; function hover(id) { clearTimeout(t); if (id) t = setTimeout(() => { if (on !== id) { on = id; talk.say(RABBIT[id].react[0]); } }, 260); }
  greet(); if (fresh) { S.seen.accueil = 1; save(); }
  return () => { clearTimeout(t); talk.stop(); };
}
