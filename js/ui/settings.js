// Réglages, ouverts depuis l'en-tête.
import { h, dialog, swap } from "./dom.js";
import { S, save } from "./store.js";
import { sound } from "./sound.js";
import { setFrench } from "../core/notation.js";
import { LEVELS } from "../engine/stockfish.js";
import { native, post } from "./native.js";

export function applySettings() {
  const t = S.settings.theme; document.documentElement.dataset.theme = t === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t;
  document.querySelector('meta[name="theme-color"]').content = document.documentElement.dataset.theme === "dark" ? "#121212" : "#ffffff";
  post({ theme: t }); setFrench(S.settings.french);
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
    seg("Précision de l'analyse", "level", Object.entries(LEVELS).map(([k, l]) => [k, l.label])),
    seg("Apparence", "theme", [["auto", "Auto"], ["light", "Claire"], ["dark", "Sombre"]])), { onclose: refresh });
}
