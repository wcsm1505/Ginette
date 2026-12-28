// Page « Jouer » : choix du personnage, puis de la couleur, de l'aide et de la cadence.
import { h, plural, svg, swap, dialog, fold, type Child } from "../dom.ts";
import { S, save } from "../store.ts";
import { go } from "../router.ts";
import { sound } from "../sound.ts";
import { ICON } from "../icons.ts";
import { portrait } from "../avatars.ts";
import { Talker } from "../talker.ts";
import { greeting } from "../guide.ts";
import { suggested } from "../today.ts";
import { MENU } from "../menu-icons.ts";
import { iconOf, MODES } from "../sections.ts";
import { PlayerBar } from "../components/player-bar.ts";
import { Table } from "../components/table.ts";
import { lower, percent, segmented } from "../components/common.ts";
import { characterById } from "../../core/characters.ts";
import { eloError, eloOf, LEVEL_GROUPS } from "../../core/levels.ts";
import { band, expected } from "../../core/elo.ts";
import { CONTROLS, controlById, type Pace, type TimeControl } from "../../core/clock.ts";
import { inline, ofName } from "../../core/names.ts";
import { san } from "../../core/notation.ts";
import type { CurrentGame, Mode } from "../../core/state.ts";
import { LINES } from "../../data/lines.ts";
import { MEASURED } from "../../data/measured.ts";
import type { Character, Color } from "../../types.ts";

/** Signe moins typographique pour les niveaux négatifs. */
const eloText = (elo: number): string => String(elo).replace("-", "−");
const HELP: { id: Mode; name: string; text: string }[] = [
  { id: "guide", name: "Guidé", text: "Chaque coup est noté. La partie s'arrête après une gaffe pour te laisser la reprendre." },
  { id: "amical", name: "Amical", text: "Chaque coup est noté, sans arrêt. Indices et reprises possibles." },
  { id: "defi", name: "Défi", text: "Aucune aide. L'analyse arrive après la partie." },
];
const COLORS: [Color | "r", string][] = [["w", "Blancs"], ["r", "Hasard"], ["b", "Noirs"]];
const FAMILY: Record<string, string> = {
  "e4 e5": "1. e4 e5", "e4 c5": "Sicilienne", "e4 e6": "Française", "e4 c6": "Caro-Kann", "e4 d5": "Scandinave",
  "d4 d5": "1. d4 d5", "d4 Nf6": "Indienne", "d4 f5": "Hollandaise",
};
const START_LEVELS = [["Débutant", 500], ["Je connais les bases", 800], ["Je joue régulièrement", 1200], ["Joueur de club", 1600]] as const;

/** Commence une partie avec les choix enregistrés, ou avec `opp`. */
export function startGame(opp: string, color: Color | "r" = S.choice.color): void {
  S.choice.opp = opp;
  S.current = {
    opp, color: color === "r" ? (Math.random() < 0.5 ? "w" : "b") : color,
    moves: [], mode: S.choice.mode, control: S.choice.control, helped: false, at: Date.now(),
  } satisfies CurrentGame;
  save();
  sound("start");
  go("partie");
}

export function setElo(elo: number): void {
  S.elo = Math.max(100, Math.min(3000, Math.round(elo) || 800));
  if (!S.puzzleCount) S.puzzleElo = S.elo;
  S.setup = true;
  save();
}
/** Choix du niveau de départ, à la première partie ou depuis le bulletin. */
export function levelChooser(done: () => void): HTMLElement {
  const input = h("input", { type: "number", min: 100, max: 3000, step: 10, value: S.elo, "aria-label": "Mon Elo", inputMode: "numeric" });
  const choose = (elo: number): void => { setElo(elo); done(); };
  return h("section.level",
    h("h2", "Quel est ton niveau ?"), h("p.sub", "Il s'ajuste ensuite après chaque partie."),
    h("div.level-grid", START_LEVELS.map(([label, elo]) => h("button", { onclick: () => choose(elo) }, h("b", String(elo)), h("small", label)))),
    h("form.row", { onsubmit: (e) => { e.preventDefault(); choose(+input.value); } }, h("label", "Mon Elo exact ", input), h("button", "Valider")));
}

/** Position du personnage et du joueur sur l'échelle Elo. */
function eloScale(character: Character): HTMLElement {
  const LOW = -100, HIGH = 3100, at = (elo: number): string => `${(100 * (elo - LOW)) / (HIGH - LOW)}%`, elo = eloOf(character.id);
  return h("div.scale", { role: "img", "aria-label": `${character.name} : ${elo}. Toi : ${S.elo}.` },
    h("i.track"), h("i.done", { style: { width: at(S.elo) } }),
    [0, 500, 1000, 1500, 2000, 2500, 3000].map((n) => h("span.tick", { style: { left: at(n) } }, String(n))),
    h("b.me", { style: { left: at(S.elo) }, title: "Ton niveau" }), h("b.foe", { style: { left: at(elo) } }));
}

function facts(c: Character): HTMLElement {
  const m = MEASURED[c.id], record = S.versus[c.id], openings = (lines: string[] | undefined, name: (line: string) => string | undefined): string =>
    [...new Set((lines ?? []).map(name).filter(Boolean))].join(", ");
  const white = openings(c.white, (l) => "1. " + san(l.split(" ")[0])), black = openings(c.black, (l) => FAMILY[l.split(" ").slice(0, 2).join(" ")]);
  const row = (label: string, value: Child): HTMLElement | null => (value ? h("div", h("dt", label), h("dd", value)) : null);
  const error = eloError(c.id);
  return h("dl.facts",
    row("Niveau", `${band(eloOf(c.id))}${error ? `, ± ${error}` : ""}`),
    row("Ton espérance de score", percent(100 * expected(S.elo, eloOf(c.id)))),
    row("Ton bilan", record ? `${plural(record[0], "victoire")}, ${plural(record[1], "nulle")}, ${plural(record[2], "défaite")}` : "jamais affronté"),
    m && row("Précision moyenne", percent(m.acc)),
    m && row("Une gaffe tous les", m.blunderEvery ? plural(m.blunderEvery, "coup") : `0 en ${plural(m.moves, "coup")}`),
    row("Avec les Blancs", white), row("Avec les Noirs", black));
}

export function setupPage(root: HTMLElement): () => void {
  const advised = suggested(), { choice } = S;
  let character = characterById(choice.opp ?? "") ?? advised;
  const top = h("div.board-player"), talker = new Talker("tom"), bottom = new PlayerBar({ id: "me", name: "Toi", elo: S.elo });
  const table = new Table(root, { kind: "setup", title: "Jouer", icon: iconOf("jouer"), bottom });
  table.board.el.closest(".board-side")?.prepend(top);

  const tiles = new Map<string, HTMLElement>();
  const list = h("div.roster", LEVEL_GROUPS.map((group) =>
    h("section", h("h2", group.name, h("small", group.range)), h("div.roster-row", { role: "listbox", "aria-label": group.name }, group.characters.map((c) => {
      const el = h("button.tile", { role: "option", "aria-label": `${c.name}, ${eloOf(c.id)}`, title: c.name, onclick: () => choose(c) }, portrait(c.id), h("span", eloText(eloOf(c.id))));
      tiles.set(c.id, el);
      return el;
    })))));
  const name = h("div.profile-name"), profile = h("div.profile");

  function drawCharacter(): void {
    for (const [id, el] of tiles) el.setAttribute("aria-selected", String(id === character.id));
    swap(top, new PlayerBar({ id: character.id, name: character.name, elo: eloOf(character.id) }).el);
    swap(name, h("h2", character.name), h("b", eloText(eloOf(character.id))));
    swap(profile, eloScale(character),
      fold(`Fiche ${ofName(character.name)}`, h("p", character.bio), h("p", h("b", "Ce que tu travailles. "), character.goal, " ", h("a", { href: "#" + character.see }, "Voir la leçon"), "."), facts(character)));
  }
  function choose(c: Character): void {
    character = c;
    choice.opp = c.id;
    save();
    sound("tick");
    drawCharacter();
    talker.as(c.id).say([LINES[c.id].hello, c.goal]);
  }

  /** Première étape : le personnage. */
  function showRoster(): void {
    const { current } = S, foe = current && characterById(current.opp);
    table.rename("Jouer");
    swap(table.body, h("div.who", talker.el, S.setup ? name : null), S.setup ? profile : null,
      S.setup && foe ? h("button.resume", { onclick: () => go("partie") }, portrait(foe.id), h("span.card-text", h("b", `Reprendre contre ${inline(foe.name)}`), h("small", plural(Math.ceil(current.moves.length / 2), "coup"))), svg(ICON.next)) : null,
      S.setup ? list : levelChooser(() => go("jouer")));
    swap(table.foot, S.setup ? [
      h("button.options", { onclick: showOptions, "aria-label": "Changer la couleur, l'aide et la cadence" }, svg(MENU[MODES[choice.mode].icon]), h("span", summary()), svg(ICON.gear)),
      h("button.primary.big", { onclick: play }, "Jouer")] : null);
  }
  const summary = (): string =>
    [HELP.find((m) => m.id === choice.mode)!.name, COLORS.find(([c]) => c === choice.color)![1], controlById(choice.control).label].map((t, i) => (i ? lower(t) : t)).join(" · ");

  /** Deuxième étape : couleur, aide et cadence. */
  function showOptions(): void {
    const paces = new Map<Pace, TimeControl[]>();
    for (const c of CONTROLS) paces.set(c.pace, [...(paces.get(c.pace) ?? []), c]);
    const update = (): void => { save(); sound("tick"); };
    const modes = h("div.modes", { role: "radiogroup", "aria-label": "Aide pendant la partie" }), times = h("div.times");
    const drawModes = (): void => { swap(modes, HELP.map((m) => h("button.mode", { role: "radio", "aria-checked": String(choice.mode === m.id), onclick: () => { choice.mode = m.id; update(); drawModes(); } }, svg(MENU[MODES[m.id].icon]), h("b", m.name), h("small", m.text)))); };
    const drawTimes = (): void => {
      swap(times, [...paces].map(([pace, controls]) => h("div.pace", h("span", pace === "Sans pendule" ? "Libre" : pace), h("div.pace-row", controls.map((c) =>
        h("button", { "aria-pressed": String(choice.control === c.id), onclick: () => { choice.control = c.id; update(); drawTimes(); } }, c.label))))));
    };
    drawModes();
    drawTimes();
    table.rename("Options de la partie");
    swap(table.body,
      h("section.option-group", h("h2", "Je joue"), segmented("Ta couleur", COLORS, () => choice.color, (c) => { choice.color = c; update(); })),
      h("section.option-group", h("h2", "Aide"), modes),
      h("section.option-group", h("h2", "Cadence"), h("p.sub", "3 | 2 : trois minutes chacun, plus deux secondes par coup joué."), times));
    swap(table.foot, h("button.options", { onclick: showRoster }, svg(ICON.prev), h("span", "Personnages")), h("button.primary.big", { onclick: play }, "Jouer"));
    table.body.scrollTop = 0;
  }
  function play(): void {
    if (!S.current?.moves.length) return startGame(character.id);
    dialog("Remplacer la partie en cours ?", h("p", "La partie commencée sera effacée, sans effet sur ton Elo."),
      { actions: [{ label: "Garder la partie" }, { label: "Nouvelle partie", primary: true, run: () => startGame(character.id) }] });
  }

  drawCharacter();
  showRoster();
  const foe = S.current && characterById(S.current.opp);
  talker.say(greeting("jouer", foe ? `Ta partie contre ${inline(foe.name)} n'est pas finie.` : S.setup ? `À ton niveau, je te conseille ${inline(advised.name)}.` : "Dis-moi d'abord ton niveau."));
  return () => { talker.stop(); table.destroy(); };
}
