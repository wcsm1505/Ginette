// Le Lapin blanc : il accueille le joueur dans chaque section et réagit à ses choix.
import { h } from "./dom.ts";
import { titled } from "./components/common.ts";
import { iconOf } from "./sections.ts";
import { S, save } from "./store.ts";
import { Talker } from "./talker.ts";
import { RABBIT, type SectionId } from "../data/rabbit.ts";

let turn = Math.floor(Date.now() / 60_000);

/** Paroles à l'ouverture d'une section : l'explication complète la première fois, puis une réaction et le conseil du moment. */
export function greeting(section: SectionId, advice?: string | null): (string | null | undefined)[] {
  const { react, first } = RABBIT[section], fresh = !S.seen[section];
  if (!fresh) return [[react[turn++ % react.length], advice].filter(Boolean).join(" ")];
  S.seen[section] = 1;
  save();
  return [react[0], first, advice];
}

/** Titre de section, avec le Lapin. */
export function guideHead(section: SectionId, advice?: string | null): { el: HTMLElement; destroy: () => void } {
  const talker = new Talker("tom");
  talker.say(greeting(section, advice));
  return { el: h("header.guide", titled("h1", iconOf(section), RABBIT[section].name), talker.el), destroy: () => talker.stop() };
}
