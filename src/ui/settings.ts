// Réglages : sons, notation et précision de l'analyse.
import { dialog, h } from "./dom.ts";
import { S, save } from "./store.ts";
import { native, post } from "./native.ts";
import { sound } from "./sound.ts";
import { segmented } from "./components/common.ts";
import { setFrench } from "../core/notation.ts";
import type { Settings } from "../core/state.ts";
import { LEVELS } from "../engine/stockfish.ts";
import type { Level } from "../types.ts";

type Toggle = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

export function applySettings(): void {
  post({ theme: "dark" });
  setFrench(S.settings.french);
}

/** `refresh` : appelée à la fermeture, pour redessiner la page avec les nouveaux réglages. */
export function openSettings(refresh?: () => void): void {
  const { settings } = S, french = settings.french;
  const apply = (): void => { save(); applySettings(); };
  const toggle = (key: Toggle, title: string, text: string, after?: () => void): HTMLElement =>
    h("label.switch",
      h("input", { type: "checkbox", checked: settings[key], onchange: (e) => { settings[key] = (e.target as HTMLInputElement).checked; apply(); after?.(); } }),
      h("span", h("b", title), h("small", text)));
  const levels = Object.entries(LEVELS).map(([id, { label }]) => [id as Level, label] as [Level, string]);

  dialog("Réglages", h("div.settings",
    toggle("sound", "Effets sonores", "Coups, prises, échecs et verdicts. Ils suivent le bouton silencieux de l'iPhone.", () => sound("start")),
    toggle("voices", "Voix des personnages", "Ils marmonnent pendant que leur texte s'écrit. Ce ne sont pas de vrais mots."),
    native ? toggle("haptics", "Vibrations", "Une vibration par coup, plus forte sur une gaffe ou un coup brillant.") : null,
    toggle("opponentBadges", "Noter aussi les coups adverses", "Affiche la marque sur les coups du personnage."),
    toggle("french", "Notation française", "C, F, T, D, R au lieu de N, B, R, Q, K."),
    h("div.field", h("b", "Précision de l'analyse"), segmented("Précision de l'analyse", levels, () => settings.level, (v) => { settings.level = v; apply(); })),
  ), { onclose: () => { if (settings.french !== french) refresh?.(); } });
}
