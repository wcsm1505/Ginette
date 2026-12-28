// Réglages, ouverts depuis l'en-tête.
import { h, dialog, swap } from "./dom.ts";
import { S, save } from "./store.ts";
import { sound } from "./sound.ts";
import { setFrench } from "../core/notation.ts";
import { LEVELS } from "../engine/stockfish.ts";
import { native, post } from "./native.ts";

export function applySettings() {
  post({ theme: "dark" }); setFrench(S.settings.french);
}
export function settingsDialog(refresh) {
  const st = S.settings, apply = () => { save(); applySettings(); };
  const check = (k, t, sub, after) => h("label.switch", h("input", { type: "checkbox", checked: st[k], onchange: (e) => { st[k] = e.target.checked; apply(); after?.(); } }), h("span", h("b", t), h("small", sub)));
  const seg = (label, k, opts) => { const el = h("div.seg", { role: "radiogroup", "aria-label": label }), draw = () => swap(el, opts.map(([v, l]) => h("button", { role: "radio", "aria-checked": String(st[k] === v), onclick: () => { st[k] = v; apply(); draw(); } }, l))); draw(); return h("div.field", h("b", label), el); };
  dialog("Réglages", h("div.settings",
    check("sound", "Effets sonores", "Coups, prises, échecs et verdicts. Ils suivent le bouton silencieux de l'iPhone.", () => sound("start")),
    check("voices", "Voix des personnages", "Ils marmonnent pendant que leur texte s'écrit. Ce ne sont pas de vrais mots."),
    native ? check("haptics", "Vibrations", "Une vibration par coup, plus forte sur une gaffe ou un coup brillant.") : null,
    check("live", "Indicateurs en direct", "Note chaque coup pendant la partie. S'applique à la prochaine partie."),
    check("opponentBadges", "Noter aussi les coups adverses", "Affiche la pastille sur les coups du personnage."),
    check("pause", "Pause après une gaffe", "Propose de reprendre le coup avant la réponse adverse."),
    check("evalBar", "Barre d'évaluation", "S'applique à la prochaine partie."),
    check("french", "Notation française", "C F T D R au lieu de N B R Q K."),
    seg("Précision de l'analyse", "level", Object.entries(LEVELS).map(([k, l]) => [k, l.label]))), { onclose: refresh });
}
