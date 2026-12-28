// Écran « Tactique » : cours en chapitres, exercices corrigés par la Reine rouge, et retour sur ses propres erreurs.
import { h, add, swap, plural, fmt } from "./dom.js";
import { S, save, tally } from "./store.js";
import { moveSound, sound } from "./sound.js";
import { Chess } from "../../vendor/chess.js";
import { san, prose, numbered } from "../core/notation.js";
import { update } from "../core/elo.js";
import { review } from "../core/srs.js";
import { winPct, negate, moveAccuracy } from "../core/evaluation.js";
import { whyGood, whyReply, whyBad, sanLine } from "../core/teach.js";
import { voiced, written } from "../core/speech.js";
import { analyst } from "../engine/stockfish.js";
import { iconBtn, sect, ol, ul, chapterLink } from "./parts.js";
import { PROF } from "../core/characters.js";
import { replay, correction } from "./stepper.js";
import { PARTS, CHAPTERS, chapterNo } from "../../data/tactics.js";
import { EXAMPLES } from "../../data/examples.js";
import { stage, scene, spoken } from "./scene.js";
import { fold } from "./speak.js";
import { guideHead, options } from "./guide-view.js";
import { SERIES, dueMistakes, nextChapter } from "./today.js";
import { go } from "./router.js";

let data = null;
export const loadPuzzles = () => (data ??= fetch(new URL("../../data/puzzles.json", import.meta.url)).then((r) => r.json()).then((d) => d.puzzles.map(([id, fen, moves, elo, t]) => ({ id, fen, moves: moves.split(" "), elo, themes: t.map((i) => d.themes[i]) }))).catch(() => { data = null; return null; }));
/** Note d'un chapitre : 20 × réussites / essais. */
export const markOf = (id) => { const s = S.themes[id]; return s?.[1] ? (20 * s[0]) / s[1] : null; };
export const mark = (x) => fmt(x, Number.isInteger(Math.round(x * 10) / 10) ? 0 : 1);
const GENERAL = new Set(["sacrifice", "opening", "exposedKing", "kingsideAttack", "mateIn2", "mateIn3", "advancedPawn"]);
const mainTheme = (p) => p.themes.find((t) => !GENERAL.has(t)) ?? p.themes[0];
const lower = (t) => t.replace(/^./, (x) => x.toLowerCase());
/** Exemple d'un chapitre : position après le dernier coup adverse, solution, camp de l'élève. */
export function example(id) { const [start, moves] = EXAMPLES[id], u = moves.split(" "), c = new Chess(start), pre = c.move({ from: u[0].slice(0, 2), to: u[0].slice(2, 4), promotion: u[0][4] }), fen = c.fen(); return { fen, pre, side: c.turn(), sans: sanLine(fen, u.slice(1), 20) }; }

export function tacticsView(root, param) {
  if (param === "erreurs") return trainer(root, { errors: true });
  if (param === "melange") return trainer(root, {});
  const [id, mode] = (param ?? "").split("-"), ch = CHAPTERS.find((c) => c.id === id);
  if (!ch) return programme(root);
  return mode === "exercices" ? trainer(root, { chapter: ch }) : lesson(root, ch);
}

// ---------- Programme ----------
function programme(root) {
  const ch = nextChapter(), n = dueMistakes().length, tried = S.themes[ch.id]?.[1], x = example(ch.id), m = dueMistakes()[0];
  const guide = guideHead("tactique", { image: "prof-grand", advice: n ? `${n > 1 ? `${n} de tes erreurs reviennent` : "Une de tes erreurs revient"} aujourd'hui. Rejoue-la d'abord.`.replace("Rejoue-la", n > 1 ? "Rejoue-les" : "Rejoue-la") : null });
  add(root, [guide.el, options([
    n ? { fen: m.fen, side: m.fen.split(" ")[1], title: "Mes erreurs", sub: `${plural(n, "position")} de tes parties`, go: () => go("tactique", "erreurs") } : null,
    { fen: x.fen, side: x.side, title: ch.name, sub: tried ? `Chapitre ${chapterNo(ch.id) + 1}, exercices` : `Chapitre ${chapterNo(ch.id) + 1}, avec la Reine rouge`, go: () => go("tactique", tried ? ch.id + "-exercices" : ch.id) },
    { image: "prof-grand", title: "Contrôle mélangé", sub: "Dix positions, sans savoir quoi chercher", go: () => go("tactique", "melange") }]),
    PARTS.map((p) => h("section.sect", h("h2", p.name.replace(/^.*? partie\. /, "")), h("ol.chapters.compact", CHAPTERS.filter((c) => c.part === p.id).map((c) => { const k = markOf(c.id); return h("li", h("button", { onclick: () => go("tactique", c.id) }, h("span.n", chapterNo(c.id) + 1 + "."), h("b", c.name), h("span.mark", k === null ? "" : `${mark(k)} / 20`))); })))),
    fold("Méthode : comment travailler", ol(["Ouvre un chapitre : la Reine rouge pose un exemple sur l'échiquier et l'explique.", `Fais un contrôle de ${SERIES} exercices. Chaque exercice réussi sans aide vaut 2 points, soit une note sur 20.`, "Calcule toute la suite dans ta tête avant de toucher une pièce.", "Passe au chapitre suivant à partir de 14/20. En dessous, refais un contrôle le lendemain."]), sect("Les cinq parties", h("dl.expl", PARTS.map((p) => h("div", h("dt", p.name), h("dd", p.why))))))]);
  return guide.destroy;
}

// ---------- Leçon : l'exemple se joue sur l'échiquier ----------
function lesson(root, ch) {
  const no = chapterNo(ch.id), next = CHAPTERS[no + 1], ex = ch.id === "methode" ? "melange" : ch.id + "-exercices", x = example(ch.id), steps = replay(x.fen, x.sans).map((s) => ({ ...s, glyph: "", comment: "" })), train = ["Dix exercices", () => go("tactique", ex), ".primary"];
  return scene(root, { who: PROF.id, name: PROF.name, back: ["Tactique", () => go("tactique")], title: ch.name, fen: x.fen, last: [x.pre.from, x.pre.to], side: x.side, steps, max: 150,
    intro: [prose(ch.def), `${prose(ch.note)} À toi de jouer.`],
    say: (s, i) => (s.color === x.side ? spoken(whyGood(s.before, s.san, { pov: x.side, rest: x.sans.slice(i + 1) }).filter((t) => !written(t)).slice(0, 2), s, x.side) : spoken([whyReply(s.before, s.san, { pov: x.side })], s, x.side)),
    outro: [`À retenir : ${lower(prose(ch.retenir))}`, "Maintenant, dix positions de vraies parties."], done: () => [train],
    aside: [h("button.link", { onclick: train[1] }, "Passer aux exercices"), fold("Comment le reconnaître", ul(ch.voir.map(prose))), fold("Méthode", ol(ch.methode.map(prose))), fold("Erreurs fréquentes", ul(ch.pieges.map(prose))), next ? h("button.link", { onclick: () => go("tactique", next.id) }, `Chapitre ${no + 2} : ${lower(next.name)}`) : null] }).destroy;
}

// ---------- Exercices ----------
function trainer(root, { chapter = null, errors = false }) {
  let alive = true, pz = null, k = 0, c = null, failed = false, solved = false, hints = 0, token = 0, results = [], used = [];
  const st = stage(root, { who: PROF.id, name: PROF.name, back: [chapter ? `Chapitre ${chapterNo(chapter.id) + 1}` : "Tactique", () => go("tactique", chapter?.id)], title: errors ? "Mes erreurs" : chapter ? chapter.name : "Contrôle mélangé", max: 140 }), { board, talk, nav, q } = st, more = h("div.drawer");
  board.onMove = played; st.aside.append(more);
  const foe = () => (pz.pov === "w" ? "b" : "w"), tu = (a) => a.filter((t) => !written(t)).map((t) => voiced(t, { speaker: foe(), actor: "tu" })), moi = (t) => voiced(t, { speaker: foe(), actor: "je" });
  const say = (t, actions, mood) => talk.say(t, { actions, mood });
  const stats = () => { st.stat.textContent = errors ? plural(dueMistakes().length, "position") : `${Math.min(results.length + 1, SERIES)} / ${SERIES}`; swap(st.dots, errors ? null : Array.from({ length: SERIES }, (_, i) => h("i" + (i < results.length ? (results[i] ? ".on.me" : ".on") : "")))); };
  const move = (u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

  async function next() {
    token++; k = 0; failed = solved = false; hints = 0; board.arrows([]); board.clearBadges(); swap(nav); swap(more); q.clear(); stats();
    if (errors) {
      const m = dueMistakes()[0];
      if (!m) { board.set({ fen: new Chess().fen() }); return say(S.mistakes.length ? "Tout est revu ! Ces positions reviendront plus tard, à intervalles de plus en plus longs." : "Aucune erreur enregistrée. Joue une partie : je garderai chaque position où tu perds pied.", [S.mistakes.length ? ["Retour", () => go("tactique"), ".primary"] : ["Jouer une partie", () => go("jouer"), ".primary"]]); }
      pz = { mistake: m, fen: m.fen, moves: [null, m.best], themes: [] }; c = new Chess(m.fen); return ready();
    }
    if (results.length >= SERIES) return report();
    const all = await loadPuzzles(); if (!alive) return;
    if (!all) return say("Les exercices ne sont pas arrivés. Vérifie la connexion, puis réessaie.", [["Réessayer", next, ".primary"]]);
    const seen = new Set(S.puzzleSeen), pool = all.filter((p) => (!chapter || p.themes.includes(chapter.id)) && !used.includes(p.id)), fresh = pool.filter((p) => !seen.has(p.id) && p.id !== chapter?.ex), goal = S.puzzleElo + (Math.random() * 160 - 90);
    const near = (fresh.length ? fresh : pool).sort((a, b) => Math.abs(a.elo - goal) - Math.abs(b.elo - goal)).slice(0, 12); pz = near[Math.floor(Math.random() * near.length)]; used.push(pz.id);
    c = new Chess(pz.fen); board.flip(c.turn() === "w" ? "b" : "w"); board.set({ fen: pz.fen }); talk.think();
    setTimeout(() => { if (!alive) return; const m = move(pz.moves[0]); moveSound(m); ready(m); }, 550);
  }
  /** Énoncé, en une phrase. */
  function ready(last) {
    k = 1; pz.start = c.fen(); pz.pov = c.turn(); pz.last = last; board.flip(c.turn()); show();
    const mate = pz.themes.includes("mateIn1") ? 1 : pz.themes.includes("mateIn2") ? 2 : pz.themes.includes("mateIn3") ? 3 : 0;
    say(pz.mistake ? `Tu te souviens ? Tu avais joué ${san(pz.mistake.played)}. Trouve mieux.` : `Je joue ${san(last.san)}. ${mate ? `Mate-moi en ${mate} ${mate > 1 ? "coups" : "coup"}.` : "Trouve le coup qui gagne."}`); ask();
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
    if (hints === 1) { const t = pz.themes.length && !chapter ? CHAPTERS.find((x) => x.id === mainTheme(pz)) : null, kind = [/[+#]/.test(m.san) ? "un échec" : null, m.captured ? "une prise" : null, m.promotion ? "une promotion" : null].filter(Boolean).join(" et ") || "un coup calme, sans échec ni prise"; return say(`Cherche ${kind}.${t ? ` Le motif : ${lower(t.name)}.` : ""} Cet indice est gratuit, pas le suivant.`); }
    fail(); board.arrows([hints === 2 ? [m.from, undefined, "plan"] : [m.from, m.to]]); say(hints === 2 ? `C'est ${name} en ${m.from}. Où va-t-${name.startsWith("un ") || name === "le roi" ? "il" : "elle"} ?` : `Joue ${san(m.san)}.`);
  }
  async function played(m) {
    if (solved) return; const t = ++token, u = m.from + m.to + (m.promotion || ""), good = u === pz.moves[k] || m.san.endsWith("#"), before = c.fen();
    if (good) {
      const why = tu(whyGood(before, m.san, { pov: pz.pov })); c.move(m.san); moveSound(m); k++; board.arrows([]); board.clearBadges(); board.set({ fen: c.fen(), lastMove: [m.from, m.to] }); board.badge(m.to, "best"); q.raw(100, "best", `${san(m.san)}, le meilleur coup`); swap(nav);
      if (k >= pz.moves.length || m.san.endsWith("#")) return finish();
      say(`Oui ! ${why[0] ?? ""}`); await talk.spoken(3500);
      return void setTimeout(() => { if (!alive || solved || t !== token) return; const b = c.fen(), r = move(pz.moves[k]), rep = moi(whyReply(b, r.san, { pov: pz.pov })); moveSound(r); k++; hints = 0; pz.last = r; board.clearBadges(); show(r); say(`${rep} Et maintenant ?`); ask(); }, 500);
    }
    // Coup différent de la solution : le moteur le vérifie avant que la Reine ne se prononce.
    const d = new Chess(before); d.move(m.san); moveSound(m); board.arrows([]); board.clearBadges(); board.set({ fen: d.fen(), lastMove: [m.from, m.to] }); swap(nav); talk.think(); q.wait();
    const [a, b] = await Promise.all([analyst().get(before, "normal"), d.isGameOver() ? [] : analyst().get(d.fen(), "normal")]); if (!alive || t !== token || solved) return;
    const pct = a?.[0] ? winPct(a[0].score) : null, now = d.isGameOver() ? (d.isCheckmate() ? 100 : 50) : b?.[0] ? winPct(negate(b[0].score)) : null, back = () => { token++; board.arrows([]); board.clearBadges(); show(); ask(); };
    const inN = +(pz.themes.find((x) => x.startsWith("mateIn"))?.slice(6) ?? 0), equal = inN ? b?.[0]?.score.mate < 0 && -b[0].score.mate < inN : pct !== null && now !== null && pct - now <= 2;
    if (pct !== null && now !== null) q.raw(equal ? 100 : moveAccuracy(pct - now), equal ? "excellent" : "miss", san(m.san)); else q.clear();
    if (equal) return say(`${san(m.san)} est tout aussi bon ! ${inN ? "Il mate aussi vite." : ""} Ce n'est pas une erreur. Cherche l'autre coup.`, [["L'autre coup", () => { back(); say("À toi."); }, ".primary"]]);
    fail(); sound("miss"); board.badge(m.to, "miss");
    const w = whyBad(before, m.san, b ?? [], { pov: pz.pov, good: pct === null || now === null ? undefined : { pct, now, name: "le bon coup" } }); if (w.reply) board.arrows([[w.reply.from, w.reply.to, "threat"]]);
    say([...tu(w.text).slice(0, 3).map((x, i) => (i ? x : `Non. ${x}`)), `La règle : ${lower(w.rule[0])}`], [["Réessayer", () => { back(); say("La position est revenue. À toi."); }, ".primary"], w.line.length ? ["Montre-moi", () => refute(d.fen(), w.line, m, token)] : null].filter(Boolean));
  }
  /** Joue la réfutation sur l'échiquier, coup après coup. */
  async function refute(fen, line, m, t) {
    board.arrows([]); board.clearBadges(); board.set({ fen, lastMove: [m.from, m.to] });
    for (const s of replay(fen, line)) { await new Promise((r) => setTimeout(r, 850)); if (!alive || t !== token || solved) return; moveSound(new Chess(s.before).move(s.san)); board.set({ fen: s.fen, lastMove: [s.from, s.to] }); }
  }
  function finish() {
    solved = true; if (!failed && !pz.mistake) score(true); if (!failed) sound("great", 0.1);
    if (pz.mistake) { Object.assign(pz.mistake, review(pz.mistake, !failed)); save(); }
    correct(!failed);
  }
  function solution() { token++; fail(); solved = true; board.arrows([]); q.clear(); while (k < pz.moves.length) move(pz.moves[k++]); if (pz.mistake) { Object.assign(pz.mistake, review(pz.mistake, false)); pz.mistake.due = Date.now() + 36e5; save(); } correct(false); }
  /** Fin de l'exercice : la Reine conclut ; la correction coup par coup est repliée dessous. */
  async function correct(ok) {
    const t = ++token, sans = c.history().slice(pz.mistake ? 0 : 1), steps = replay(pz.start, sans).map((s) => ({ ...s, mine: s.color === pz.pov })), other = h("div.expl"), ch = chapter ?? CHAPTERS.find((x) => x.id === mainTheme(pz));
    const words = (s, i) => (s.mine ? tu(whyGood(s.before, s.san, { pov: pz.pov, rest: sans.slice(i + 1) })) : [moi(whyReply(s.before, s.san, { pov: pz.pov }))]);
    const list = correction(steps, words, (s) => { board.clearBadges(); board.arrows([]); board.set({ fen: s.fen, lastMove: [s.from, s.to] }); if (s.mine) board.badge(s.to, "best", { quiet: true }); });
    if (!pz.mistake && results.length < used.length) results.push(!failed); if (!errors) swap(st.dots, Array.from({ length: SERIES }, (_, i) => h("i" + (i < results.length ? (results[i] ? ".on.me" : ".on") : ""))));
    const last = steps.at(-1), idx = Math.max(0, steps.findLastIndex((s) => s.mine)), key = steps[ok ? idx : 0]; list.pick(steps.length - 1, true); board.clearBadges(); board.set({ fen: last.fen, lastMove: [last.from, last.to] }); board.badge(last.to, "best", { quiet: true });
    const go2 = [errors ? "Suivante" : results.length >= SERIES ? "Ma note" : "Suivant", next, ".primary"], first = words(key, steps.indexOf(key)).slice(0, 2).join(" ");
    say(ok ? [`Bravo ! ${first}`] : [`La réponse : ${numbered([sans[0]], steps[0].ply)}. ${first}`, ch ? `À retenir : ${lower(prose(ch.retenir))}` : null], [go2]);
    swap(nav, h("button.primary", { onclick: next }, errors ? "Position suivante" : results.length >= SERIES ? "Voir ma note" : "Exercice suivant"), pz.mistake ? h("button", { onclick: () => go("analyse", pz.mistake.gid) }, "Revoir la partie") : null); swap(st.acts);
    const extra = pz.themes.filter((x) => x !== ch?.id).map((x) => CHAPTERS.find((y) => y.id === x)).filter(Boolean);
    swap(more, fold("Correction coup par coup", list.el, other, ch ? h("p.keep", h("b", "À retenir. "), prose(ch.retenir), chapter ? null : [" ", chapterLink(ch.id), "."]) : null, pz.mistake ? null : h("p.note", extra.length ? `Autres motifs présents : ${extra.map((x) => lower(x.name)).join(", ")}. ` : "", `Exercice de niveau ${pz.elo}. `, h("a", { href: "https://lichess.org/training/" + pz.id, target: "_blank", rel: "noopener" }, "Source Lichess"))));
    if (pz.mistake) { const m = pz.mistake, pov = pz.pov; analyst().get(m.fen, "normal").then(async (a) => { const d = new Chess(m.fen); d.move(m.played); const b = d.isGameOver() ? [] : await analyst().get(d.fen(), "normal"); if (!alive || t !== token) return; const w = whyBad(m.fen, m.played, b ?? [], { pov, good: a?.[0] && b?.[0] ? { pct: winPct(a[0].score), now: winPct(negate(b[0].score)), name: san(m.san) } : undefined }); add(more, fold(`Pourquoi ${san(m.played)} échouait`, w.text.map((x) => h("p", x)), h("p.keep", h("b", "À retenir. "), w.rule[0], w.rule[1] ? [" ", chapterLink(w.rule[1]), "."] : null))); }).catch(() => {}); }
    // Autres défenses que celle de la solution.
    const lines = []; for (const s of steps) { if (s.mine || lines.length >= 2) continue; const l = await analyst().get(s.before, "normal"); if (!alive || t !== token) return; for (const x of (l ?? []).slice(0, 3)) { const seq = sanLine(s.before, x.pv, 3); if (!seq.length || seq[0] === s.san || lines.length >= 2) continue; const e = replay(s.before, seq.slice(0, 2)), end = new Chess(e.at(-1).fen); lines.push(`${numbered([seq[0]], s.ply)} est suivi de ${seq[1] ? san(seq[1]) : "rien"}${end.isCheckmate() ? ", mat" : seq[1] ? ` : ${lower(whyGood(e[1].before, e[1].san, { pov: pz.pov })[0])}` : ""}`); } }
    if (lines.length) add(other, [h("h3", "Et si l'adversaire répond autrement ?"), lines.map((x) => h("p", x.replace(/[.]?$/, ".")))]);
  }
  function report() {
    const n = results.filter(Boolean).length, note = (20 * n) / SERIES, no = chapter ? chapterNo(chapter.id) : -1, following = CHAPTERS[no + 1]; st.stat.textContent = ""; board.set({ fen: c.fen() });
    swap(more, h("ol.marks", results.map((x, i) => h("li", { "aria-label": `Exercice ${i + 1} : ${x ? "réussi" : "à revoir"}` }, h("small", i + 1), h("b", x ? "2" : "0")))));
    const again = ["Nouveau contrôle", () => { results = []; next(); }, note >= 14 ? "" : ".primary"];
    say([`${mark(note)} sur 20. ${note >= 14 ? "Le motif est acquis !" : note >= 10 ? "La moitié est acquise. Un autre contrôle demain." : "On reprend l'exemple, puis on recommence."}`, `Ton niveau tactique : ${S.puzzleElo}.`], [again, chapter && following && note >= 14 ? [`Chapitre ${no + 2}`, () => go("tactique", following.id), ".primary"] : note < 10 && chapter ? ["Revoir l'exemple", () => go("tactique", chapter.id)] : ["Retour", () => go("tactique")]]);
  }
  next();
  return () => { alive = false; token++; st.destroy(); };
}
