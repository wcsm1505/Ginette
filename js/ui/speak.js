// Bulles de bande dessinée : un personnage parle, son texte s'écrit pendant qu'il marmonne.
import { h, svg, swap, ICON } from "./dom.js";
import { avatar, plate } from "./avatars.js";
import { syllable } from "./sound.js";
import { S } from "./store.js";
import { voiceOf, syllables } from "../core/voices.js";
import { pages } from "../core/speech.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/**
 * Personnage qui parle. `image` : gravure entière au lieu du portrait. `tail` : côté du portrait (« left » par défaut).
 * say(texte | [textes], { actions: [[libellé, fonction, classe]], mood, more, onend }) ; `more` : le personnage attend la suite, donnée par l'appelant.
 */
export function talker(id, { image, size = 72, cls = "", name, head, slot, max } = {}) {
  let who = id, list = [], at = 0, opt = {}, timer = 0, done = true, finish = null;
  const face = h("div.face"), text = h("p.say"), acts = slot ?? h("div.row.acts"), next = h("button.next", { "aria-label": "Suite", title: "Suite", onclick: (e) => { e.stopPropagation(); step(); } }, svg(ICON.play));
  const bubble = h("div.bubble", { onclick: () => step() }, name ? h("b.speaker", name) : null, text, slot ? null : acts, next), el = h("div.talk" + cls, face, h("div.words", head ?? null, h("div.bubble-slot", { "aria-live": "polite" }, bubble)));
  const draw = (img) => { swap(face); face.append(img ? plate(img) : h("span.pic", { html: avatar(who, size) })); }; draw(image);
  function type(t) {
    clearInterval(timer); done = false; const v = voiceOf(who), syl = syllables(t, v), on = document.createTextNode(""), off = h("span.hid"), quick = still(); let i = quick ? t.length : 0, k = 0, last = 0, clock = 0;
    const cps = 38 * v.rate, t0 = performance.now(); on.data = t.slice(0, i); off.textContent = t.slice(i); text.replaceChildren(on, off); el.classList.add("talking");
    finish = () => { clearInterval(timer); done = true; text.textContent = t; el.classList.remove("talking"); el.classList.toggle("more", at < list.length - 1 || !!opt.more); };
    timer = setInterval(() => {
      if (!el.isConnected && performance.now() - t0 > 400) return clearInterval(timer);
      clock = ((performance.now() - t0) / 1000) * cps; const n = Math.min(t.length, Math.floor(clock));
      if (!quick) { on.data = t.slice(0, n); off.textContent = t.slice(n); }
      while (k < syl.length && syl[k].at < n) { const s = syl[k++], now = performance.now(); if (now - last >= 88 / v.rate) { last = now; syllable(v, s.vowel, s.consonant, s.p, Math.min(0.15, 0.105 / v.rate)); } }
      if (n >= t.length) { finish(); if (at === list.length - 1) opt.onend?.(); }
    }, 24);
  }
  function page(n) {
    at = n; const last = n === list.length - 1; el.classList.remove("more"); el.dataset.mood = opt.mood ?? ""; el.classList.toggle("long", list[n].length > 100); type(list[n]);
    swap(acts, last || slot ? (opt.actions ?? []).map(([l, f, c]) => h("button.small" + (c ?? ""), { onclick: (e) => { e.stopPropagation(); f(); } }, l)) : null);
  }
  function step() { if (!done) { finish(); if (at === list.length - 1) opt.onend?.(); } else if (at < list.length - 1) page(at + 1); else opt.more?.(); }
  return {
    el, step, get busy() { return !done; }, get waiting() { return at < list.length - 1; },
    say(t, o = {}) { list = [t].flat().filter(Boolean).flatMap((x) => pages(x, innerWidth < 700 ? Math.min(max ?? 135, 112) : max)); opt = o; if (o.image !== undefined) draw(o.image); if (!list.length) return this.hush(); el.classList.remove("quiet"); page(0); return this; },
    /** Affiche un texte d'un coup, sans voix. */
    show(t) { clearInterval(timer); list = [t]; at = 0; opt = {}; done = true; text.textContent = t; swap(acts); el.classList.remove("talking", "more", "quiet"); return this; },
    /** Trois points : le personnage réfléchit. */
    think() { clearInterval(timer); done = true; list = []; opt = {}; swap(acts); el.classList.remove("talking", "more", "quiet"); el.dataset.mood = "think"; text.replaceChildren(h("span.dots3", { "aria-label": "réfléchit" }, h("i"), h("i"), h("i"))); return this; },
    /** Attend la fin de la phrase en cours, au plus `ms` millisecondes. */
    async spoken(ms = 2500) { const t0 = performance.now(); while (!done && el.isConnected && performance.now() - t0 < ms) await new Promise((r) => setTimeout(r, 60)); },
    as(newId, img) { who = newId; draw(img); return this; },
    hush() { clearInterval(timer); done = true; list = []; opt = {}; text.replaceChildren(); swap(acts); el.classList.remove("talking", "more"); el.classList.add("quiet"); return this; },
    /** Le texte reste affiché, sans suite à attendre. */
    rest() { opt = { ...opt, more: undefined }; el.classList.toggle("more", at < list.length - 1); },
    skip() { while (!done || at < list.length - 1) step(); },
    stop() { clearInterval(timer); done = true; el.classList.remove("talking"); },
  };
}
/** Contenu long, replié derrière un titre. */
export const fold = (title, ...body) => h("details.fold", h("summary", title), h("div.fold-in", body));
