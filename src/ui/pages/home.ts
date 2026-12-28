// Accueil : programme du jour proposé par le Lapin, sections, dernières parties et niveaux.
import { add, h, plural, svg } from "../dom.ts";
import { S, save } from "../store.ts";
import { ICON } from "../icons.ts";
import { sound } from "../sound.ts";
import { plate } from "../avatars.ts";
import { Talker } from "../talker.ts";
import { plan } from "../today.ts";
import { cards } from "../components/common.ts";
import { gamesTable } from "./games-list.ts";
import { characterById } from "../../core/characters.ts";
import { inline } from "../../core/names.ts";
import { ENDGAMES } from "../../data/endgames.ts";
import { HELLO, RABBIT, type SectionId } from "../../data/rabbit.ts";

const SECTIONS: [SectionId, image: string][] = [["jouer", "jouer"], ["tactique", "prof-grand"], ["ouvertures", "ouvertures"], ["finales", "ravi-grand"], ["livres", "chenille-grand"]];
const RECENT = 5;
/** Temps d'arrêt de la souris avant que le Lapin réagisse, en ms. */
const HOVER = 260;

function hello(): string {
  const hour = new Date().getHours();
  return hour < 5 ? HELLO.night : hour < 12 ? HELLO.morning : hour < 18 ? HELLO.day : HELLO.evening;
}

const stat = (label: string, value: string | number, page: string): HTMLElement =>
  h("a.stat", { href: "#" + page }, h("span", label), h("b", String(value)));

export function homePage(root: HTMLElement): () => void {
  const today = plan(), left = today.filter((c) => !c.done), fresh = !S.seen.accueil, foe = S.current && characterById(S.current.opp);
  const talker = new Talker("tom", { image: "lapin-heraut" });
  const advice = !left.length ? HELLO.done : left.length < today.length ? HELLO.half : foe ? HELLO.game(inline(foe.name)) : "Voici ce que je te conseille aujourd'hui.";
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

  const known = Object.values(S.lines).filter((c) => c.box > 0).length, endgames = ENDGAMES.filter((g) => S.endgames[g.id]).length;
  const follow = (): void => { sound("start"); (left[0] ?? today[today.length - 1]).go(); };
  add(root, [h("h1.sr", "Accueil"), h("div.home",
    h("div.home-main",
      h("div.welcome", talker.el),
      h("section.today", h("header.sect-head", h("h2", "Aujourd'hui"), h("span.sub", `${today.length - left.length} sur ${today.length}`)), cards(today),
        h("button.primary.big", { onclick: follow }, left.length ? "Suivre le Lapin" : "Encore une partie", svg(ICON.next))),
      h("section.sect", h("h2", "Sections"), h("div.sections", SECTIONS.map(([id, image]) => h("a.tile-link", { href: "#" + id, "data-section": id }, plate(image), h("b", RABBIT[id].name)))))),
    h("aside.home-side",
      h("section.box", h("h2", "Tes niveaux"),
        stat("Elo estimé", S.elo, "progres"), stat("Tactique", S.puzzleElo, "tactique"), stat("Lignes d'ouverture sues", known, "ouvertures"), stat("Finales réussies", `${endgames} / ${ENDGAMES.length}`, "finales")),
      S.games.length ? h("section.box.recent", h("header.sect-head", h("h2", "Dernières parties"), h("a", { href: "#parties" }, plural(S.games.length, "partie"))), gamesTable(S.games.slice(0, RECENT))) : null))]);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("pointerover", react);
    talker.stop();
  };
}
