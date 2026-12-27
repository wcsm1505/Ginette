// Écran « Tactique » : cours en chapitres, exercices corrigés par la Reine rouge, et retour sur ses propres erreurs.
import { h, swap, plural, svg, ICON, fmt } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { moveSound, sound } from "./sound.js";
import { Chess } from "../../vendor/chess.js";
import { san, prose, numbered } from "../core/notation.js";
import { update } from "../core/elo.js";
import { review, isDue } from "../core/srs.js";
import { winPct, negate } from "../core/evaluation.js";
import { whyGood, whyReply, whyBad, candidates, sanLine } from "../core/teach.js";
import { analyst } from "../engine/stockfish.js";
import { iconBtn, pageHead, profCard, sect, ol, ul, chapterLink } from "./parts.js";
import { PROF } from "../core/characters.js";
import { avatar } from "./avatars.js";
import { stepper, replay, correction } from "./stepper.js";
import { PARTS, CHAPTERS, chapterNo } from "../../data/tactics.js";
import { go } from "./router.js";

const SERIES = 10; // un contrôle : dix exercices, deux points chacun
let data = null;
export const loadPuzzles = () => (data ??= fetch(new URL("../../data/puzzles.json", import.meta.url)).then((r) => r.json()).then((d) => d.puzzles.map(([id, fen, moves, elo, t]) => ({ id, fen, moves: moves.split(" "), elo, themes: t.map((i) => d.themes[i]) }))).catch(() => { data = null; return null; }));
const dueMistakes = () => S.mistakes.filter((m) => isDue(m));
/** Note d'un chapitre : 20 × réussites / essais. */
export const markOf = (id) => { const s = S.themes[id]; return s?.[1] ? (20 * s[0]) / s[1] : null; };
export const mark = (x) => fmt(x, Number.isInteger(Math.round(x * 10) / 10) ? 0 : 1);
const GENERAL = new Set(["sacrifice", "opening", "exposedKing", "kingsideAttack", "mateIn2", "mateIn3", "advancedPawn"]);
const mainTheme = (p) => p.themes.find((t) => !GENERAL.has(t)) ?? p.themes[0];
const lower = (t) => t.replace(/^./, (x) => x.toLowerCase());

export function tacticsView(root, param) {
  if (param === "erreurs") return trainer(root, { errors: true });
  if (param === "melange") return trainer(root, {});
  const [id, mode] = (param ?? "").split("-"), ch = CHAPTERS.find((c) => c.id === id);
  if (!ch) return programme(root);
  return mode === "exercices" ? trainer(root, { chapter: ch }) : lesson(root, ch);
}

// ---------- Programme ----------
function programme(root) {
  const next = CHAPTERS.find((c) => c.id !== "methode" && !(S.themes[c.id]?.[1] >= SERIES)) ?? CHAPTERS[1], first = !S.puzzleCount, start = first ? CHAPTERS[0] : next, n = dueMistakes().length;
  root.append(pageHead("Tactique", "Une tactique est une suite de coups forcés qui gagne du matériel ou qui mate. Ce cours présente chaque motif, puis te le fait pratiquer.", { image: "prof-grand" },
    h("div.row", h("button.primary", { onclick: () => go("tactique", start.id) }, `${first ? "Commencer" : "Continuer"} : chapitre ${chapterNo(start.id) + 1}`), n ? h("button", { onclick: () => go("tactique", "erreurs") }, `Revoir mes erreurs (${n})`) : null, h("button", { onclick: () => go("tactique", "melange") }, "Contrôle mélangé"))),
  h("section.prof", h("span.pic", { html: avatar(PROF.id, 62) }), h("div.prof-t", h("small", `${PROF.name}, professeur de tactique`),
    h("p", "Dans chaque chapitre, je donne la définition, les signes qui permettent de reconnaître le motif, la méthode pour le calculer et un exemple corrigé coup par coup."),
    h("p", "Ensuite tu passes aux exercices, tirés de parties réelles. Quand ton coup échoue, je joue la meilleure réponse adverse sur l'échiquier et je t'explique ce qui ne va pas. Quand il est juste, je t'explique pourquoi il marche."))),
  sect("Comment travailler", ol(["Lis le chapitre et parcours l'exemple corrigé avec les flèches.", `Fais un contrôle de ${SERIES} exercices. Chaque exercice réussi sans aide vaut 2 points, soit une note sur 20.`, "Calcule toute la suite dans ta tête avant de toucher une pièce.", "Relis la correction, même quand tu as trouvé.", "Passe au chapitre suivant à partir de 14/20. En dessous, refais un contrôle le lendemain."])));
  for (const p of PARTS) root.append(h("section.sect", h("h2", p.name), h("p.sub", p.why), h("ol.chapters", CHAPTERS.filter((c) => c.part === p.id).map((c) => { const s = S.themes[c.id], m = markOf(c.id);
    return h("li", h("button", { onclick: () => go("tactique", c.id) }, h("span.n", chapterNo(c.id) + 1 + "."), h("b", c.name), h("span.mark", m === null ? "" : `${mark(m)} / 20`), h("span.d", c.def, s?.[1] ? ` ${plural(s[0], "exercice réussi", "exercices réussis")} sur ${s[1]}.` : ""))); }))));
}

// ---------- Leçon ----------
function lesson(root, ch) {
  const no = chapterNo(ch.id), next = CHAPTERS[no + 1], slot = h("div", h("p.sub", "Chargement de l'exemple…")), ex = ch.id === "methode" ? "melange" : ch.id + "-exercices", m = markOf(ch.id); let demo = null, alive = true;
  const train = (cls = "") => h("button" + cls, { onclick: () => go("tactique", ex) }, `Faire les exercices du chapitre ${no + 1}`);
  root.append(pageHead(ch.name, null, { no: `Chapitre ${no + 1}`, back: h("button.back", { onclick: () => go("tactique") }, svg(ICON.prev), "Programme") }),
    sect("1. Définition", h("p.def", prose(ch.def))), h("div.two", sect("2. Comment le reconnaître", ul(ch.voir.map(prose))), sect("3. Méthode", ol(ch.methode.map(prose)))),
    sect("4. Exemple corrigé", slot), sect("5. Erreurs fréquentes", ul(ch.pieges.map(prose))), sect("6. À retenir", h("p.keep", prose(ch.retenir))),
    sect("7. Exercices", h("p", ch.id === "methode" ? "Pour ce chapitre, les exercices mélangent tous les motifs : c'est à toi de trouver lequel s'applique." : `Dix positions de parties réelles contiennent ce motif. ${m === null ? "Aucun exercice fait pour l'instant." : `Ta note actuelle : ${mark(m)} / 20.`}`), h("div.row", train(".primary"), next ? h("button", { onclick: () => go("tactique", next.id) }, `Chapitre ${no + 2} : ${lower(next.name)}`) : null)));
  loadPuzzles().then((all) => {
    if (!alive) return; const p = all?.find((x) => x.id === ch.ex); if (!p) return swap(slot, h("p.err", "L'exemple n'a pas pu être chargé. Vérifie la connexion puis recharge la page."));
    const c = new Chess(p.fen), pre = c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] }), fen = c.fen(), pov = c.turn(), sans = sanLine(fen, p.moves.slice(1), 20), side = pov === "w" ? "Blancs" : "Noirs";
    demo = stepper({ fen, sans, pov, last: [pre.from, pre.to], note: (s, i) => (s.color === pov ? whyGood(s.before, s.san, { pov, rest: sans.slice(i + 1) }) : [whyReply(s.before, s.san, { pov })]),
      intro: [h("p", `Tu as les ${side}. Le dernier coup adverse est ${san(pre.san)}.`), h("p", ch.note), h("p", "Cherche le coup, puis avance avec la flèche pour lire la correction.")] });
    swap(slot, demo.el);
  });
  return () => { alive = false; demo?.destroy(); };
}

// ---------- Exercices ----------
function trainer(root, { chapter = null, errors = false }) {
  let alive = true, pz = null, k = 0, c = null, failed = false, solved = false, hints = 0, token = 0, results = [], used = [];
  const board = new Board({ onMove: played }), card = h("div.verdict-slot", { "aria-live": "polite" }), nav = h("div.tools"), stat = h("div.pstats"), title = errors ? "Mes erreurs" : chapter ? chapter.name : "Contrôle mélangé";
  root.append(h("section.game.trainer", h("div.col-board", h("div.crumb", h("button.back", { onclick: () => go("tactique", chapter?.id) }, svg(ICON.prev), chapter ? `Chapitre ${chapterNo(chapter.id) + 1}` : "Programme"), h("b", title), stat), h("div.board-row.nobar", h("div.holder", board.el))), h("aside.col-side", card, nav)));
  document.body.classList.add("in-game");
  const say = (t, ...body) => swap(card, profCard(t, ...body)), paras = (a) => a.map((t) => h("p", t));
  const stats = () => swap(stat, errors ? h("span", plural(dueMistakes().length, "position")) : [h("span", "Exercice ", h("b", `${Math.min(results.length + 1, SERIES)} / ${SERIES}`)), h("span", "Niveau ", h("b", S.puzzleElo))]);
  const move = (u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

  async function next() {
    token++; k = 0; failed = solved = false; hints = 0; board.arrows([]); board.clearBadges(); swap(nav);
    if (errors) {
      const m = dueMistakes()[0]; stats();
      if (!m) { board.set({ fen: new Chess().fen() }); say(S.mistakes.length ? "Toutes tes erreurs sont revues" : "Aucune erreur enregistrée", h("p", S.mistakes.length ? "Elles reviendront plus tard, à intervalles croissants : 1, 3, 7, 16, puis 35 jours." : "Joue une partie. Chaque position où tu perds au moins 10 points d'espérance de gain arrivera ici, pour que tu la rejoues.")); swap(nav, h("button.primary", { onclick: () => go(S.mistakes.length ? "tactique" : "jouer") }, S.mistakes.length ? "Retour au programme" : "Jouer une partie")); return; }
      pz = { mistake: m, fen: m.fen, moves: [null, m.best], themes: [] }; c = new Chess(m.fen); return ready();
    }
    if (results.length >= SERIES) return report();
    stats(); const all = await loadPuzzles(); if (!alive) return;
    if (!all) return swap(card, h("p.err", "Les exercices n'ont pas pu être chargés. Vérifie la connexion puis recharge la page."));
    const seen = new Set(S.puzzleSeen), pool = all.filter((p) => (!chapter || p.themes.includes(chapter.id)) && !used.includes(p.id)), fresh = pool.filter((p) => !seen.has(p.id) && p.id !== chapter?.ex), goal = S.puzzleElo + (Math.random() * 160 - 90);
    const near = (fresh.length ? fresh : pool).sort((a, b) => Math.abs(a.elo - goal) - Math.abs(b.elo - goal)).slice(0, 12); pz = near[Math.floor(Math.random() * near.length)]; used.push(pz.id);
    c = new Chess(pz.fen); board.flip(c.turn() === "w" ? "b" : "w"); board.set({ fen: pz.fen }); swap(card);
    setTimeout(() => { if (!alive) return; const m = move(pz.moves[0]); moveSound(m); ready(m); }, 550);
  }
  /** Énoncé : camp, objectif, nombre de coups à examiner. */
  function ready(last) {
    k = 1; pz.start = c.fen(); pz.pov = c.turn(); pz.last = last; board.flip(c.turn()); show();
    const n = candidates(c.fen()), mate = pz.themes.includes("mateIn1") ? 1 : pz.themes.includes("mateIn2") ? 2 : pz.themes.includes("mateIn3") ? 3 : 0, side = pz.pov === "w" ? "Blancs" : "Noirs";
    say(`Trait aux ${side}`, h("p", pz.mistake ? `Dans cette position, tu avais joué ${san(pz.mistake.played)}. Trouve mieux.` : `${last ? `Le dernier coup adverse est ${san(last.san)}. ` : ""}${mate ? `Trouve le mat en ${mate} ${mate > 1 ? "coups" : "coup"}.` : "Trouve le coup qui gagne."}`),
      h("p", `Tu as ${plural(n.checks.length, "échec possible", "échecs possibles")} et ${plural(n.captures.length, "prise possible", "prises possibles")}, sur ${plural(n.total, "coup")}. ${n.checks.length + n.captures.length ? "Examine-les en premier." : "Il faut donc chercher une menace."}`));
    ask();
  }
  const show = (l = pz.last) => board.set({ fen: c.fen(), lastMove: l && [l.from, l.to], movable: c.turn() });
  const ask = () => swap(nav, iconBtn("bulb", "Indice", hint), h("button", { onclick: solution }, "Voir la correction"));
  function fail() { if (failed) return; failed = true; if (!pz.mistake) score(false); }
  function score(ok) {
    S.puzzleElo = update(S.puzzleElo, pz.elo, ok ? 1 : 0, S.puzzleCount); S.puzzleCount++; if (ok) S.puzzleOk++; S.puzzleSeen.push(pz.id); if (S.puzzleSeen.length > 3000) S.puzzleSeen.splice(0, 500);
    for (const t of pz.themes) { const s = (S.themes[t] ??= [0, 0]); s[1]++; if (ok) s[0]++; } save(); tally("puzzles");
  }
  /** Indices gradués : nature du coup (gratuit), pièce, coup complet. */
  function hint() {
    const m = new Chess(c.fen()).move({ from: pz.moves[k].slice(0, 2), to: pz.moves[k].slice(2, 4), promotion: pz.moves[k][4] }), name = { p: "un pion", n: "un cavalier", b: "un fou", r: "une tour", q: "la dame", k: "le roi" }[m.piece]; hints++;
    if (hints === 1) { const t = pz.themes.length && !chapter ? CHAPTERS.find((x) => x.id === mainTheme(pz)) : null, kind = [/[+#]/.test(m.san) ? "un échec" : null, m.captured ? "une prise" : null, m.promotion ? "une promotion" : null].filter(Boolean).join(" et ") || "un coup sans échec ni prise"; return say("Indice 1 sur 3", h("p", `Le coup à trouver est ${kind}.`), t ? h("p", h("b", t.name + ". "), t.def) : chapter ? h("p", prose(chapter.methode[0])) : null, h("p.sub", "Cet indice est gratuit. Les deux suivants comptent comme un exercice non réussi.")); }
    fail(); board.arrows([hints === 2 ? [m.from, undefined, "plan"] : [m.from, m.to]]);
    say(`Indice ${Math.min(hints, 3)} sur 3`, h("p", hints === 2 ? `C'est ${name} en ${m.from} qui joue. Cherche sa case d'arrivée.` : `Le coup est ${san(m.san)}. Joue-le sur l'échiquier pour lire l'explication.`));
  }
  async function played(m) {
    if (solved) return; const t = ++token, u = m.from + m.to + (m.promotion || ""), good = u === pz.moves[k] || m.san.endsWith("#"), before = c.fen();
    if (good) {
      const why = whyGood(before, m.san, { pov: pz.pov }); c.move(m.san); moveSound(m); k++; board.arrows([]); board.clearBadges(); board.set({ fen: c.fen(), lastMove: [m.from, m.to] }); board.badge(m.to, "best"); swap(nav);
      if (k >= pz.moves.length || m.san.endsWith("#")) return finish();
      say(`${san(m.san)} : juste`, ...paras(why.slice(0, 3)));
      return void setTimeout(() => { if (!alive || solved || t !== token) return; const b = c.fen(), r = move(pz.moves[k]), rep = whyReply(b, r.san, { pov: pz.pov }); moveSound(r); k++; hints = 0; pz.last = r; board.clearBadges(); show(r); say(`${san(m.san)} : juste`, ...paras(why.slice(0, 3)), h("p", rep, " ", h("b", "Trouve la suite."))); ask(); }, 900);
    }
    // Coup différent de la solution : le moteur le vérifie avant que le professeur ne se prononce.
    const d = new Chess(before); d.move(m.san); moveSound(m); board.arrows([]); board.clearBadges(); board.set({ fen: d.fen(), lastMove: [m.from, m.to] }); swap(nav); say(`${san(m.san)} : vérification`, h("p", "Je calcule la meilleure réponse adverse."));
    const [a, b] = await Promise.all([analyst().get(before, "normal"), d.isGameOver() ? [] : analyst().get(d.fen(), "normal")]); if (!alive || t !== token || solved) return;
    const pct = a?.[0] ? winPct(a[0].score) : null, now = d.isGameOver() ? (d.isCheckmate() ? 100 : 50) : b?.[0] ? winPct(negate(b[0].score)) : null, back = () => { token++; board.arrows([]); board.clearBadges(); show(); };
    const inN = +(pz.themes.find((x) => x.startsWith("mateIn"))?.slice(6) ?? 0), equal = inN ? b?.[0]?.score.mate < 0 && -b[0].score.mate < inN : pct !== null && now !== null && pct - now <= 2;
    if (equal) {
      say(`${san(m.san)} : bon coup, mais pas celui de l'exercice`, h("p", `${inN ? "Il force le mat dans le même délai que la solution." : `Il conserve ${Math.round(now)} % d'espérance de gain, comme la solution.`} Il n'est donc pas compté comme une erreur. Cherche l'autre coup.`)); swap(nav, h("button.primary", { onclick: () => { back(); ask(); } }, "Chercher l'autre coup")); return;
    }
    fail(); sound("miss"); board.badge(m.to, "miss");
    const w = whyBad(before, m.san, b ?? [], { pov: pz.pov, good: pct === null || now === null ? undefined : { pct, now, name: "le bon coup" } }); if (w.reply) board.arrows([[w.reply.from, w.reply.to, "threat"]]);
    say(`${san(m.san)} : pourquoi ça ne marche pas`, ...paras(w.text), h("p.keep", h("b", "Règle. "), w.rule[0], w.rule[1] && w.rule[1] !== chapter?.id ? [" ", chapterLink(w.rule[1]), "."] : null));
    const retry = h("button.primary", { onclick: () => { back(); ask(); say("À toi de reprendre", h("p", "La position est revenue avant ton coup."), h("p", w.rule[0])); } }, "Réessayer");
    swap(nav, retry, w.line.length ? h("button", { onclick: () => refute(d.fen(), w.line, m, token) }, "Rejouer la réfutation") : null);
  }
  /** Joue la réfutation sur l'échiquier, coup après coup. */
  async function refute(fen, line, m, t) {
    board.arrows([]); board.clearBadges(); board.set({ fen, lastMove: [m.from, m.to] });
    for (const s of replay(fen, line)) { await new Promise((r) => setTimeout(r, 850)); if (!alive || t !== token || solved) return; moveSound(new Chess(s.before).move(s.san)); board.set({ fen: s.fen, lastMove: [s.from, s.to] }); }
  }
  function finish() {
    solved = true; if (!failed && !pz.mistake) score(true); if (!failed) sound("great", 0.1);
    if (pz.mistake) { Object.assign(pz.mistake, review(pz.mistake, !failed)); save(); }
    correct(failed ? "Correction" : "Exercice réussi");
  }
  function solution() { token++; fail(); solved = true; board.arrows([]); while (k < pz.moves.length) move(pz.moves[k++]); if (pz.mistake) { Object.assign(pz.mistake, review(pz.mistake, false)); pz.mistake.due = Date.now() + 36e5; save(); } correct("Correction"); }
  /** Correction écrite : chaque coup expliqué, autres défenses, ce qu'il faut retenir. */
  async function correct(titleText) {
    const t = ++token, hist = c.history(), sans = hist.slice(pz.mistake ? 0 : 1), steps = replay(pz.start, sans).map((s) => ({ ...s, mine: s.color === pz.pov })), other = h("div.expl"), tail = h("div.expl");
    const list = correction(steps, (s, i) => (s.mine ? whyGood(s.before, s.san, { pov: pz.pov, rest: sans.slice(i + 1) }) : [whyReply(s.before, s.san, { pov: pz.pov })]), (s) => { board.clearBadges(); board.arrows([]); board.set({ fen: s.fen, lastMove: [s.from, s.to] }); if (s.mine) board.badge(s.to, "best", { quiet: true }); });
    if (!pz.mistake && results.length < used.length) results.push(!failed);
    const ch = chapter ?? CHAPTERS.find((x) => x.id === mainTheme(pz)), more = pz.themes.filter((x) => x !== ch?.id).map((x) => CHAPTERS.find((y) => y.id === x)).filter(Boolean);
    say(titleText, h("p.sub", "Touche une ligne pour revoir la position."));
    card.append(list.el, other, tail); const last = steps.at(-1); list.pick(steps.length - 1, true); board.clearBadges(); board.set({ fen: last.fen, lastMove: [last.from, last.to] }); board.badge(last.to, "best", { quiet: true });
    if (ch) add(tail, h("p.keep", h("b", "À retenir. "), prose(ch.retenir), chapter ? null : [" ", chapterLink(ch.id), "."]));
    if (pz.mistake) { const m = pz.mistake; analyst().get(m.fen, "normal").then(async (a) => { const d = new Chess(m.fen); d.move(m.played); const b = d.isGameOver() ? [] : await analyst().get(d.fen(), "normal"); if (!alive || t !== token) return; const w = whyBad(m.fen, m.played, b ?? [], { pov: pz.pov, good: a?.[0] && b?.[0] ? { pct: winPct(a[0].score), now: winPct(negate(b[0].score)), name: san(m.san) } : undefined }); add(tail, h("div.sect", h("h3", `Pourquoi ${san(m.played)} échouait`), paras(w.text), h("p.keep", h("b", "À retenir. "), w.rule[0], w.rule[1] ? [" ", chapterLink(w.rule[1]), "."] : null))); }).catch(() => {}); }
    else add(tail, h("p.note", more.length ? `Autres motifs présents : ${more.map((x) => lower(x.name)).join(", ")}. ` : "", `Exercice de niveau ${pz.elo}. `, h("a", { href: "https://lichess.org/training/" + pz.id, target: "_blank", rel: "noopener" }, "Source Lichess")));
    swap(nav, h("button.primary", { onclick: next }, errors ? "Position suivante" : results.length >= SERIES ? "Voir ma note" : "Exercice suivant"), pz.mistake ? h("button", { onclick: () => go("analyse", pz.mistake.gid) }, "Revoir la partie") : null);
    // Autres défenses que celle de la solution.
    const lines = []; for (const [i, s] of steps.entries()) { if (s.mine || lines.length >= 2) continue; const l = await analyst().get(s.before, "normal"); if (!alive || t !== token) return; for (const x of (l ?? []).slice(0, 3)) { const seq = sanLine(s.before, x.pv, 3); if (!seq.length || seq[0] === s.san || lines.length >= 2) continue; const e = replay(s.before, seq.slice(0, 2)), end = new Chess(e.at(-1).fen); lines.push(`${numbered([seq[0]], s.ply)} est suivi de ${seq[1] ? san(seq[1]) : "rien"}${end.isCheckmate() ? ", mat" : seq[1] ? ` : ${lower(whyGood(e[1].before, e[1].san, { pov: pz.pov })[0])}` : ""}`); } }
    if (lines.length) add(other, h("h3", "Et si l'adversaire répond autrement ?"), lines.map((x) => h("p", x.replace(/[.]?$/, "."))));
  }
  function add(el, ...kids) { for (const x of kids.flat(3)) if (x) el.append(x); }
  function report() {
    const n = results.filter(Boolean).length, note = (20 * n) / SERIES, no = chapter ? chapterNo(chapter.id) : -1, following = CHAPTERS[no + 1]; swap(stat); board.set({ fen: c.fen() });
    say(`Contrôle terminé : ${mark(note)} / 20`, h("p", `${plural(n, "exercice réussi", "exercices réussis")} sur ${SERIES}, à 2 points chacun.`), h("ol.marks", results.map((x, i) => h("li", { "aria-label": `Exercice ${i + 1} : ${x ? "réussi" : "à revoir"}` }, h("small", i + 1), h("b", x ? "2" : "0")))),
      h("p", note >= 14 ? "Le motif est acquis. Passe au chapitre suivant et reviens faire un contrôle dans quelques jours." : note >= 10 ? "La moitié est acquise. Relis la méthode du chapitre, puis refais un contrôle." : "Reprends l'exemple corrigé et la méthode avant de refaire un contrôle."), h("p.sub", `Ton niveau tactique est maintenant de ${S.puzzleElo}. Les prochains exercices seront choisis autour de ce niveau.`));
    swap(nav, h("button" + (note >= 14 ? "" : ".primary"), { onclick: () => { results = []; next(); } }, "Nouveau contrôle"), chapter && following ? h("button" + (note >= 14 ? ".primary" : ""), { onclick: () => go("tactique", following.id) }, `Chapitre ${no + 2}`) : h("button", { onclick: () => go("tactique") }, "Programme"));
  }
  next();
  return () => { alive = false; token++; document.body.classList.remove("in-game"); analyst().cancel(); board.destroy(); };
}
