// Accueil : le Lapin et son programme, bandeau pour jouer et s'exercer, historique, problème du jour.
import { Chess } from "chess.js";
import { add, h, plural, svg, type Child } from "../dom.ts";
import { dayKey, S, save } from "../store.ts";
import { go } from "../router.ts";
import { ICON } from "../icons.ts";
import { MENU, type MenuIcon } from "../menu-icons.ts";
import { iconOf, MODES } from "../sections.ts";
import { sound } from "../sound.ts";
import { emblem } from "../avatars.ts";
import { Talker } from "../talker.ts";
import { dailyPuzzle, dailySolved, loadPuzzles } from "../puzzles.ts";
import { titleOf } from "../games.ts";
import { dueMistakes, exercises, nextEndgame, nextLesson, plan, positionOf, SERIES, streak, suggested } from "../today.ts";
import { miniBoard, segmented, titled, type Card } from "../components/common.ts";
import { startGame } from "./setup.ts";
import { gamesTable } from "./games-list.ts";
import { contentOf } from "../../core/archive.ts";
import { characterById } from "../../core/characters.ts";
import { eloOf } from "../../core/levels.ts";
import { inline } from "../../core/names.ts";
import type { Mode } from "../../core/state.ts";
import { parseUci } from "../../core/uci.ts";
import type { Color } from "../../types.ts";
import { HELLO, RABBIT, type SectionId } from "../../data/rabbit.ts";

const SECTIONS: SectionId[] = ["jouer", "tactique", "ouvertures", "finales", "livres"];
const PACES: [control: string, label: string][] = [["5+0", "5 min"], ["10+0", "10 min"], ["libre", "Libre"]];
const RECENT = 8;
/** Temps d'arrêt de la souris avant que le Lapin réagisse, en ms. */
const HOVER = 260;

function hello(): string {
  const hour = new Date().getHours();
  return hour < 5 ? HELLO.night : hour < 12 ? HELLO.morning : hour < 18 ? HELLO.day : HELLO.evening;
}

// ---------- Bandeau ----------
/** Partie rapide : cadence, puis un seul bouton. */
function playBlock(): HTMLElement {
  const { current, choice } = S, foe = (current && characterById(current.opp)) || (choice.opp && characterById(choice.opp)) || suggested();
  const withMode = (mode: Mode) => (): void => { choice.mode = mode; save(); go("jouer"); };
  const option = (icon: MenuIcon, label: string, onclick: () => void): HTMLElement => h("button", { onclick }, svg(MENU[icon]), label);
  const modeOption = (mode: Mode): HTMLElement => option(MODES[mode].icon, MODES[mode].label, withMode(mode));
  const start = (): void => {
    if (current) go("partie");
    else if (S.setup) startGame(foe.id);
    else go("jouer");
  };
  return h("div.play",
    h("h2", `${current ? "Finir contre" : "Jouer contre"} ${inline(foe.name)} `, h("small.elo", `(${String(eloOf(foe.id)).replace("-", "−")})`)),
    current ? null : segmented("Cadence", PACES, () => choice.control, (id) => { choice.control = id; save(); }),
    h("button.primary.big", { onclick: start }, current ? "Reprendre la partie" : "Commencer la partie"),
    h("div.play-options", option(iconOf("jouer"), "Choisir l'adversaire", () => go("jouer")), modeOption("guide"), modeOption("defi")));
}
interface BoardCard extends Card { fen: string; icon: MenuIcon; button: string; meter?: number }
const boardCard = ({ fen, side, icon, title, sub, meter, button, go: open }: BoardCard): HTMLElement =>
  h("div.board-card", { onclick: () => { sound("tick"); open(); } }, miniBoard(fen, side),
    h("div.board-card-text", svg(MENU[icon]), h("span.card-text", h("b", title), sub ? h("small", sub) : null, meter === undefined ? null : h("span.meter", { style: { "--v": meter } }, h("i")))),
    h("button", button));

function reviewCard(): BoardCard {
  const mistakes = dueMistakes(), [game] = S.games;
  if (mistakes.length) {
    const [{ fen }] = mistakes;
    return { icon: iconOf("tactique-erreurs"), title: plural(mistakes.length, "erreur"), sub: "de tes propres parties", fen, side: fen.split(" ")[1] as Color, button: "Revoir mes erreurs", go: () => go("tactique", "erreurs") };
  }
  if (game) return { icon: iconOf("parties"), title: titleOf(game), fen: positionOf(contentOf(game).moves, contentOf(game).start ?? undefined), side: game.color ?? "w", button: "Revoir la partie", go: () => go("analyse", game.id) };
  const g = nextEndgame();
  return { icon: iconOf("finales-" + g.id), title: g.name, sub: "Finale", fen: g.fen, side: g.side, button: "Étudier la finale", go: () => go("finales", g.id) };
}
function hub(): HTMLElement {
  const work = exercises(), lesson = nextLesson(), done = S.days[dayKey()]?.puzzles ?? 0;
  return h("section.hub", { "aria-label": "Commencer" }, playBlock(),
    boardCard({ ...work, fen: work.fen!, icon: iconOf("tactique"), title: `Niveau ${S.puzzleElo}`, sub: work.sub, meter: Math.min(1, done / SERIES), button: "Résoudre des problèmes" }),
    boardCard({ ...lesson, fen: lesson.fen!, icon: lesson.icon!, button: "Leçon suivante" }), boardCard(reviewCard()));
}

// ---------- Problème du jour ----------
function dailyBox(): HTMLElement {
  const board = h("div.daily-board", miniBoard("8/8/8/8/8/8/8/8")), title = h("b", "Trouve le meilleur coup"), level = h("small");
  const el = h("section.box.daily", titled("h2", iconOf("tactique-jour"), "Problème du jour"), board, h("span.card-text", title, level),
    h("button.primary", { onclick: () => go("tactique", "jour") }, dailySolved() ? "Revoir le problème" : "Résoudre le problème"));
  void loadPuzzles().then((all) => {
    if (!all) return el.remove();
    const { fen, moves, elo } = dailyPuzzle(all), chess = new Chess(fen);
    chess.move(parseUci(moves[0]));
    board.replaceChildren(miniBoard(chess.fen(), chess.turn()));
    title.textContent = chess.turn() === "w" ? "Les Blancs jouent" : "Les Noirs jouent";
    level.textContent = `Niveau ${elo}${dailySolved() ? ", résolu" : ""}`;
  });
  return el;
}

export function homePage(root: HTMLElement): () => void {
  const today = plan(), left = today.filter((c) => !c.done), fresh = !S.seen.accueil, foe = S.current && characterById(S.current.opp), days = streak();
  const talker = new Talker("tom", { image: "lapin-heraut" }), next = left[0]?.title.replace(/^./, (c) => c.toLowerCase());
  const advice = !left.length ? HELLO.done : foe ? HELLO.game(inline(foe.name)) : `${left.length < today.length ? "Tu avances bien. Ensuite" : "Pour commencer"} : ${next}.`;
  talker.say(fresh ? HELLO.first : `${hello()} ${advice}`);
  if (fresh) {
    S.seen.accueil = 1;
    save();
  }

  // À la souris, le Lapin réagit dès qu'on s'arrête sur une section, dans la page ou dans le menu.
  let timer = 0, shown = "";
  const react = (e: PointerEvent): void => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer);
    const page = (e.target as Element).closest<HTMLElement>("a[data-page], a[data-section]"), id = page?.dataset.section ?? page?.dataset.page;
    if (!id || id === shown || !(id in RABBIT)) return;
    timer = window.setTimeout(() => { shown = id; talker.say(RABBIT[id as SectionId].react[0]); }, HOVER);
  };
  document.addEventListener("pointerover", react);

  const follow = (): void => { sound("start"); (left[0] ?? today[today.length - 1]).go(); };
  const history: Child = S.games.length
    ? [gamesTable(S.games.slice(0, RECENT)), S.games.length > RECENT ? h("a.button", { href: "#parties" }, `Voir les ${S.games.length} parties`) : null]
    : h("p.empty", "Tes parties s'affichent ici, avec leur bilan.");
  add(root, [h("h1.sr", "Accueil"),
    h("header.home-head", h("div.welcome", talker.el),
      h("div.home-today", h("a.streak", { href: "#progres", title: "Jours de travail d'affilée" }, svg(MENU.flame), h("b", plural(days, "jour"))),
        h("button.primary", { onclick: follow }, left.length ? "Suivre le Lapin" : "Encore une partie", svg(ICON.next)), h("small", `Programme : ${today.length - left.length} sur ${today.length}`))),
    hub(),
    h("div.home",
      h("div.home-main",
        h("section.box.recent", titled("h2", iconOf("parties"), "Historique des parties"), history),
        h("section.sect", h("h2", "Sections"), h("div.sections", SECTIONS.map((id) => h("a.tile-link", { href: "#" + id, "data-section": id }, emblem(id), titled("b", iconOf(id), RABBIT[id].name)))))),
      h("aside.home-side", dailyBox()))]);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("pointerover", react);
    talker.stop();
  };
}
