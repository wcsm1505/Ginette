// Écran « Jouer » : choix du personnage puis partie avec indicateurs.
import { h, add, swap, dialog, plural } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { sound, moveSound } from "./sound.js";
import { CHARACTERS, characterById } from "../core/characters.js";
import { isError } from "../core/classify.js";
import { marksLegend } from "./method-view.js";
import { chooseMove, warm, cancelOpponent } from "../engine/opponent.js";
import { analyst } from "../engine/stockfish.js";
import { Track, whiteScore } from "./annotate.js";
import { openingBook } from "../core/openings.js";
import { update, expected, band } from "../core/elo.js";
import { san } from "../core/notation.js";
import { purpose, sanLine } from "../core/teach.js";
import { weak } from "../core/coach.js";
import { tell } from "../core/tell.js";
import { voiced } from "../core/speech.js";
import { LINES } from "../../data/lines.js";
import { Chess } from "../../vendor/chess.js";
import { talker, fold } from "./speak.js";
import { suggested, lower1, of } from "./today.js";
import { guideHead, options } from "./guide-view.js";
import { strip, evalBar, qualityBar, underBoard, chip, moveList, iconBtn, ruler, eloOf, eloErr, versusText, pct1, sect, ol } from "./parts.js";
import { MEASURED } from "../../data/measured.js";
import { recordGame } from "./games.js";
import { go } from "./router.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAMILY_FR = { "e4 e5": "1. e4 e5", "e4 c5": "Sicilienne", "e4 e6": "Française", "e4 c6": "Caro-Kann", "e4 d5": "Scandinave", "d4 d5": "1. d4 d5", "d4 Nf6": "Indienne", "d4 f5": "Hollandaise" };
const repertoire = (c) => ({ w: [...new Set((c.white ?? []).map((l) => "1. " + san(l.split(" ")[0])))], b: [...new Set((c.black ?? []).map((l) => FAMILY_FR[l.split(" ").slice(0, 2).join(" ")]).filter(Boolean))] });

// ---------- Choix de l'adversaire ----------
export function playView(root, param) {
  if (S.current && param === "partie") return gameView(root, S.current);
  const s = suggested(), g = S.current, foe = g && characterById(g.opp); let sel = characterById(S.lastOpponent) ?? s, color = S.lastColor ?? "w";
  const guide = guideHead("jouer", { image: "jouer", advice: foe ? `Ta partie contre ${lower1(foe.name)} n'est pas finie.` : S.setup ? `À ton niveau, je te conseille ${lower1(s.name)}.` : "Dis-moi d'abord ton niveau." });
  const talk = talker(sel.id, { image: sel.id + "-grand", cls: ".fighter-talk", head: h("div.fighter-name") }), card = h("section.fighter");
  const scale = ruler(CHARACTERS, { selected: sel.id, me: S.elo, onSelect: (c) => choose(c) }), more = h("div.sheet-card");
  function choose(c) { sel = c; scale.select(c.id); draw(); guide.talk.skip(); sound("tick"); talk.say([LINES[c.id].hello, c.goal]); }
  function draw() {
    const m = MEASURED[sel.id], e = expected(S.elo, eloOf(sel)), rep = repertoire(sel); talk.as(sel.id, sel.id + "-grand");
    swap(talk.el.querySelector(".fighter-name"), h("h2", sel.name), h("span.elo", eloOf(sel), eloErr(sel) ? h("small", "± " + eloErr(sel)) : null), h("span.band", band(eloOf(sel))));
    swap(more, h("div.seg", { role: "radiogroup", "aria-label": "Ta couleur" }, [["w", "Blancs"], ["r", "Hasard"], ["b", "Noirs"]].map(([k, l]) => h("button", { role: "radio", "aria-checked": String(color === k), onclick: () => { color = k; draw(); } }, l))),
      h("div.cta", h("button.primary.big", { onclick: start }, "Jouer contre " + lower1(sel.name))),
      fold("Fiche " + of(sel.name), h("p", sel.bio), h("p", h("b", "Ce que tu travailles. "), sel.goal, " ", h("a", { href: "#" + sel.see }, "Voir la leçon"), "."),
        h("dl.facts",
          m ? [h("div", h("dt", "Précision"), h("dd", pct1(m.acc))), m.blunderEvery ? h("div", h("dt", "Une gaffe tous les"), h("dd", plural(m.blunderEvery, "coup"))) : h("div", h("dt", "Gaffes"), h("dd", `0 en ${plural(m.moves, "coup")}`))] : null,
          h("div", h("dt", "Ton espérance de score"), h("dd", Math.round(e * 100) + " %")), h("div", h("dt", "Ton bilan"), h("dd", versusText(sel.id))),
          rep.w.length ? h("div", h("dt", "Avec les Blancs"), h("dd", rep.w.join(", "))) : null, rep.b.length ? h("div", h("dt", "Avec les Noirs"), h("dd", rep.b.join(", "))) : null),
        h("label.switch", h("input", { type: "checkbox", checked: S.settings.live, onchange: (ev) => { S.settings.live = ev.target.checked; save(); } }), h("span", h("b", "Coups notés en direct"), h("small", "Sinon, l'analyse arrive après la partie.")))));
  }
  function start() {
    if (S.current?.moves.length && !start.sure) return dialog("Remplacer la partie en cours ?", h("p", "La partie commencée sera effacée, sans effet sur ton Elo."), { actions: [["Garder la partie"], ["Nouvelle partie", () => { start.sure = true; start(); }, ".primary"]] });
    S.lastOpponent = sel.id; S.lastColor = color;
    S.current = { opp: sel.id, color: color === "r" ? (Math.random() < 0.5 ? "w" : "b") : color, moves: [], helped: false, live: S.settings.live, at: Date.now() };
    save(); sound("start"); go("jouer", "partie");
  }
  draw(); talk.show(LINES[sel.id].hello); add(card, [talk.el, more]);
  const track = foe && Track.from(g.moves);
  add(root, [guide.el, foe ? options([{ fen: track.chess.fen(), side: g.color, title: `Reprendre contre ${lower1(foe.name)}`, sub: plural(Math.ceil(g.moves.length / 2), "coup") + (g.moves.length > 3 ? " joués" : " joué"), go: () => go("jouer", "partie") }]) : null,
    S.setup ? null : levelCard(() => go("jouer")), scale.el, card, fold("Méthode, échelle et marques", guideText())]);
  return () => { guide.destroy(); talk.stop(); };
}
function guideText() {
  const s = suggested(), e = expected(S.elo, eloOf(s)), d = eloOf(s) - S.elo;
  return h("div.sect", h("div.two",
    sect("Méthode pour choisir un coup", ol(["Regarde ce que le dernier coup adverse attaque, et ce qu'il ne défend plus.", "Liste tes échecs, puis tes prises, puis tes menaces.", "Pour le coup retenu, cherche la meilleure réponse adverse, pas celle qui t'arrange.", "Vérifie que la pièce jouée est en sécurité sur sa case d'arrivée, et qu'elle ne défendait rien d'important.", "Joue. Si le coup est mauvais, lis l'explication, puis reprends-le."])),
    sect("Comment lire l'échelle", h("p", "Le classement Elo mesure un écart de niveau. Si ton adversaire a Δ points de plus que toi, ton score moyen attendu par partie est :"), h("p.formula", "E = 1 / (1 + 10", h("sup", "Δ/400"), ")"), h("p", `Exemple avec ${s.name} : Δ = ${eloOf(s)} − ${S.elo} = ${d < 0 ? "−" + -d : d}, donc E = ${Math.round(100 * e)} %. Une victoire compte 1, une nulle 0,5, une défaite 0.`), h("p", "Après la partie, ton Elo varie de K × (résultat − E). K vaut 80 pour tes premières parties, puis descend jusqu'à 20. Pour progresser, choisis un adversaire contre lequel E est entre 30 et 60 %."))),
    sect("Signification des marques", h("p", "Pendant la partie, une marque apparaît sur la case d'arrivée du coup. Elle dépend de la perte, c'est-à-dire des points d'espérance de gain perdus par rapport au meilleur coup."), marksLegend()));
}
export function levelCard(done) {
  const input = h("input", { type: "number", min: 100, max: 3000, step: 10, value: S.elo, id: "elo-input", inputMode: "numeric" });
  const set = (v) => { S.elo = Math.max(100, Math.min(3000, Math.round(+v) || 800)); S.puzzleElo = S.elo; S.setup = true; save(); done(); };
  const exact = h("div.row", { hidden: true }, h("label", { htmlFor: "elo-input" }, "Mon Elo"), input, h("button.primary", { onclick: () => set(input.value) }, "Valider"));
  return h("section.level", h("p", h("b", "Ton niveau de départ. "), "Il s'ajuste après chaque partie."),
    h("div.levels", [["Débutant", 500], ["Bases", 800], ["Régulier", 1200]].map(([l, v]) => h("button", { onclick: () => set(v) }, h("b", v), h("small", l))), h("button", { onclick: () => { exact.hidden = false; input.focus(); input.select(); } }, h("b", "…"), h("small", "Autre"))), exact);
}

// ---------- Partie ----------
const pick = (x, n) => (Array.isArray(x) ? x[n % x.length] : x);
function gameView(root, g) {
  const ch = characterById(g.opp), me = g.color, opp = me === "w" ? "b" : "w", track = Track.from(g.moves, S.settings.level), L = LINES[ch.id];
  let alive = true, gen = 0, over = false, view = null, paused = false, named = "", lastMine = null, lastOpp = null, shown = null, demo = 0;
  const board = new Board({ orientation: me, onMove: userMove }), bar = evalBar(), q = qualityBar(); bar.flip(me);
  const top = strip({ id: ch.id, name: ch.name, sub: String(eloOf(ch)), pic: false }), bottom = strip({ id: "me", name: "Toi", sub: String(S.elo), pic: false });
  const acts = h("div.row.acts"), chips = h("div.chips"), openEl = h("p.opening"), list = moveList((p) => browse(p));
  const talk = talker(ch.id, { cls: ".lead", head: top.el, slot: acts, max: 125, size: 84 });
  const tools = h("div.tools", iconBtn("prev", "Menu", () => go("jouer"), ".quit"), iconBtn("bulb", "Indice", hint), iconBtn("undo", "Reprendre", takeback), iconBtn("flip", "Tourner", () => { board.flip(); bar.flip(board.orientation); }), iconBtn("flag", "Abandonner", resign));
  const el = h("section.game.talking-game", talk.el, h("div.col-board", h("div.board-row" + (g.live && S.settings.evalBar ? "" : ".nobar"), bar.el, h("div.holder", board.el)), g.live ? underBoard(q.el, S.settings.evalBar) : null, bottom.el), h("aside.col-side", chips, acts, openEl, list.el, tools));
  root.append(el); document.body.classList.add("in-game", "in-play");
  warm(ch); refresh(); if (track.ply) { talk.say(track.turn === me ? "Te revoilà. C'est à toi de jouer." : "Te revoilà. C'est à moi."); replayVerdicts(); } else talk.say([L.hello, me === "w" ? "À toi de commencer." : "Je commence."].join(" "));
  const keys = (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === "ArrowLeft") browse((view ?? track.ply) - 1); if (e.key === "ArrowRight") browse((view ?? track.ply) + 1); };
  addEventListener("keydown", keys);
  turn();

  const spoken = { pov: me, speaker: opp };
  function drawChips() { const i = view ?? track.ply, v = (k) => (g.live || over ? track.verdicts[k] : null), a = view !== null || track.turn !== me || over ? i - 1 : i - 2; swap(chips, [a, a + 1].filter((k) => k >= 0 && k < i).map((k) => v(k) && chip(v(k), () => explain(v(k), k), shown === k))); }
  /** La barre montre la qualité du dernier coup du joueur, ou du coup consulté. */
  function drawQuality() { const i = view ?? track.ply; let k = i - 1; if (view === null) while (k >= 0 && track.moves[k].color !== me) k--; const v = track.verdicts[k]; if (k < 0) q.clear(); else if (v) q.set(v); else q.wait(); }
  function refresh() {
    const i = view ?? track.ply, m = track.moves[i - 1], canMove = !over && !paused && view === null && track.turn === me;
    board.set({ fen: track.fens[i], lastMove: m && [m.from, m.to], movable: canMove ? me : null });
    top.captured(track.fens[i], opp); bottom.captured(track.fens[i], me);
    list.render(track, i, { hide: !g.live && !over }); drawChips(); drawQuality();
    openingBook().then((b) => { if (!alive || !b) return; const n = b.nameOf(track.fens.slice(0, i + 1)); openEl.textContent = n ? `${n[1]} · ${n[0]}` : ""; });
    if (view !== null) { board.clearBadges(); board.arrows([]); const v = track.verdicts[i - 1]; if (v && (g.live || over)) { board.badge(v.to, v.kind, { quiet: true }); explain(v, i - 1); } else talk.hush(); }
  }
  async function browse(p) { demo++; p = Math.max(0, Math.min(track.ply, p)); view = p === track.ply ? null : p; board.clearBadges(); refresh(); if (view === null) showLast(); }
  function showLast() { board.arrows([]); const v = track.verdicts[track.ply - 1]; if (g.live && v) { board.badge(v.to, v.kind, { quiet: true }); speak(v, track.ply - 1); } else talk.hush(); }
  async function replayVerdicts() { if (!g.live) return; const t = ++gen; gen = t; for (let i = 0; i < track.ply && alive; i++) await track.verdict(i); if (alive) { list.render(track, track.ply); drawChips(); drawQuality(); const v = track.verdicts[track.ply - 1]; if (v && view === null) board.badge(v.to, v.kind, { quiet: true }); evalNow(); } }
  function persist() { g.moves = track.sans; S.current = over ? null : g; save(); }
  async function evalNow() { const k = track.ply, l = await track.lines(k); if (alive && k === track.ply && l?.length) bar.set(whiteScore(l, track.fens[k])); }

  function userMove(m) {
    if (!alive || over || paused || track.turn !== me) return;
    demo++; board.clearBadges(); board.arrows([]); shown = null; talk.think();
    track.push(m.san); moveSound(m); persist(); refresh(); after(track.ply - 1);
  }
  async function after(i) {
    const t = ++gen, mine = track.moves[i].color === me;
    if (track.chess.isGameOver()) { if (g.live) { const v = await track.verdict(i); if (v && t === gen && alive) show(v, i, { mute: true }); } return finish(); }
    if (g.live) {
      const pending = track.verdict(i);
      if (mine) {
        // Le personnage réagit au coup du joueur avant de répondre.
        const v = await Promise.race([pending, wait(4000)]);
        if (t !== gen || !alive) return;
        if (v) {
          show(v, i);
          if (S.settings.pause && (v.kind === "blunder" || v.kind === "miss")) { paused = true; refresh(); return; }
          await wait(["brilliant", "great"].includes(v.kind) ? 900 : 350); await talk.spoken(2600); if (t !== gen || !alive) return;
        } else pending.then((x) => x && alive && show(x, i));
      } else {
        const v = await Promise.race([pending, wait(1600)]); if (!alive || t !== gen) return;
        if (v && S.settings.opponentBadges) show(v, i); else { effect(i); pending.then((x) => { if (!x || !alive) return; if (t === gen && S.settings.opponentBadges && isError(x.kind)) show(x, i); else { list.render(track, view ?? track.ply); drawChips(); } }); }
      }
      evalNow();
    } else { if (!mine) effect(i); analyst().get(track.fens[i], S.settings.level); }
    turn();
  }
  /** Le personnage commente son propre coup, sans le juger. */
  function effect(i) { const m = track.moves[i], e = purpose(track.fens[i], m.san, { pov: me }).map((x) => voiced(x, { speaker: opp, actor: "je" })); talk.say(e[0] ?? `Je joue ${san(m.san)}.`); }
  // Après une faute adverse, l'élève cherche d'abord ; l'explication complète s'ouvre à sa demande.
  const quizOf = (v) => v.color !== me && isError(v.kind) && !over && track.turn === me && !g.shown?.includes(track.ply);
  const reveal = () => { g.helped = true; (g.shown ??= []).push(track.ply); explain(track.verdicts[track.ply - 1], track.ply - 1); };
  /** Explication complète d'un coup, page par page. */
  function explain(v, i) {
    if (quizOf(v) && i === track.ply - 1) return speak(v, i);
    const x = tell(v, { ...spoken, full: true }); shown = i; drawChips(); talk.say(x.pages, { actions: actionsFor(v, i, x.chapter) });
  }
  function actionsFor(v, i, chapter) {
    const a = [], mine = v.color === me, last = i === track.ply - 1;
    if (quizOf(v) && last) return [["Donner la réponse", reveal]];
    if (paused && last) a.push(["Réessayer", () => { paused = false; takeback(); }, ".primary"], ["Continuer", () => { paused = false; talk.think(); refresh(); turn(); }]);
    if (mine && weak(v.kind) && v.best) a.push(["Montre-moi", () => play(v)]);
    if (chapter !== undefined) { if (chapter) a.push(["La leçon", () => go("tactique", chapter)]); } else if (weak(v.kind)) a.push(["Pourquoi ?", () => explain(v, i)]);
    return a;
  }
  /** Le meilleur coup et sa suite se jouent sur l'échiquier, puis la partie revient. */
  async function play(v) {
    const n = ++demo, c = new Chess(v.fenBefore), l = sanLine(v.fenBefore, v.pv, 4), at = track.ply, go2 = () => alive && demo === n && track.ply === at; if (!over) g.helped = true;
    board.clearBadges(); board.arrows([]); board.set({ fen: v.fenBefore, movable: null }); talk.say(`Regarde : ${san(l[0])}.`);
    for (const s of l) { await wait(900); if (!go2()) return; const m = c.move(s); moveSound(m); board.set({ fen: c.fen(), lastMove: [m.from, m.to], movable: null }); }
    await wait(1500); if (!go2()) return; refresh(); if (view === null) { board.badge(v.to, v.kind, { quiet: true }); const x = tell(v, { ...spoken, full: true }); talk.say(x.pages.find((p) => /^Il fallait/.test(p)) ?? x.pages[0], { actions: actionsFor(v, track.verdicts.indexOf(v), x.chapter) }); }
  }
  /** Réaction parlée à un coup qui vient d'être joué. */
  function speak(v, i) {
    const n = i >> 1, short = () => tell(v, spoken).pages[0] ?? "", mood = { blunder: "shout", brilliant: "shout", miss: "shout" }[v.kind];
    if (v.color !== me) {
      if (quizOf(v)) return talk.say([L.oops, "Qu'est-ce que je ne défends plus ? Cherche tes échecs, puis tes prises."].join(" "), { actions: actionsFor(v, i) });
      return isError(v.kind) ? explain(v, i) : weak(v.kind) ? effect(i) : talk.say(short());
    }
    if (v.kind === "book") { const o = v.opening?.replace(/ \(.*/, "").split(":")[0].trim(); if (o && o !== named && i > 1) { named = o; return talk.say(`${o}. Je connais.`); } return; }
    if (v.kind === "brilliant") return talk.say(`${L.wow} ${short()}`, { mood });
    if (v.kind === "great") return talk.say(`${pick(L.good, n)} ${short()}`);
    if (weak(v.kind)) return talk.say(`${isError(v.kind) ? pick(L.bad, n) + " " : ""}${short()}`, { mood, actions: actionsFor(v, i) });
    if (v.kind === "best" && n % 3 === 2) return talk.say(`${pick(L.good, n)} ${short()}`);
  }
  function show(v, i, { mute } = {}) {
    if (view !== null) { list.render(track, view); return; }
    board.clearBadges(v.color === me ? 0 : 1); board.badge(v.to, v.kind); sound(v.kind, 0.12);
    paused = S.settings.pause && v.color === me && (v.kind === "blunder" || v.kind === "miss") && !track.chess.isGameOver();
    drawChips(); drawQuality(); if (!mute) speak(v, i); list.render(track, track.ply);
  }
  async function turn() {
    if (over || paused || !alive) return;
    if (track.turn === me) { if (g.live) { evalNow(); } else analyst().get(track.fens[track.ply], S.settings.level); return; }
    const t = gen, t0 = Date.now(); top.status.textContent = "réfléchit"; top.el.classList.add("thinking");
    const m = await chooseMove(ch, track.chess, track.fens, track.sans);
    await wait(Math.max(0, 480 + Math.random() * 500 - (Date.now() - t0)));
    top.status.textContent = ""; top.el.classList.remove("thinking");
    if (!m || t !== gen || !alive || over || track.turn === me) return;
    demo++; track.push(m.san); moveSound(m); shown = null; persist(); refresh(); after(track.ply - 1);
  }
  async function hint() {
    if (over || paused || track.turn !== me || view !== null) return;
    g.helped = true; const k = track.ply, l = await track.lines(k); if (!l?.length || k !== track.ply) return;
    const u = l[0].uci, stage = g.hint === k ? 2 : 1; g.hint = k; const c = new Chess(track.fens[k]), m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    board.arrows([stage === 1 ? [u.slice(0, 2), undefined, "plan"] : [u.slice(0, 2), u.slice(2, 4)]]);
    talk.say(stage === 1 ? "Un indice ? Bon. Regarde la pièce entourée." : `D'accord : ${san(m.san)}. ${purpose(track.fens[k], m.san, { pov: me }).slice(0, 1).map((x) => voiced(x, { speaker: opp, actor: "il" })).join("")}`, { actions: stage === 1 ? [["Le coup complet", hint]] : [] }); persist();
  }
  function takeback() {
    if (over || !track.ply) return; g.helped = true; gen++; demo++; cancelOpponent(); paused = false; view = null; shown = null;
    track.pop(track.turn === me ? 2 : 1); if (track.turn !== me && track.ply) track.pop(1);
    board.clearBadges(); board.arrows([]); top.status.textContent = ""; top.el.classList.remove("thinking"); sound("move"); persist(); refresh(); talk.say("D'accord, reprends ce coup."); turn();
  }
  function resign() { if (over) return; if (!track.ply) { S.current = null; save(); return go("jouer"); } dialog("Abandonner la partie ?", h("p", `${ch.name} gagne et ton Elo est ajusté.`), { actions: [["Continuer la partie"], ["Abandonner", () => finish("resign"), ".danger"]] }); }

  async function finish(why) {
    if (over) return; over = true; gen++; paused = false; cancelOpponent();
    const c = track.chess; let result = 0.5, reason = "Partie nulle";
    if (why === "resign") { result = 0; reason = "Abandon"; } else if (c.isCheckmate()) { result = c.turn() === me ? 0 : 1; reason = "Échec et mat"; }
    else if (c.isStalemate()) reason = "Pat"; else if (c.isInsufficientMaterial()) reason = "Matériel insuffisant pour mater"; else if (c.isThreefoldRepetition()) reason = "Position répétée trois fois"; else reason = "Règle des cinquante coups";
    const before = S.elo, counted = !g.helped && track.ply >= 6;
    if (counted) { S.elo = update(S.elo, eloOf(ch), result, S.eloGames); S.eloGames++; S.eloLog.push([Date.now(), S.elo]); }
    const v = (S.versus[ch.id] ??= [0, 0, 0]); v[result === 1 ? 0 : result === 0.5 ? 1 : 2]++;
    const rec = { id: Date.now().toString(36), date: Date.now(), opp: ch.id, color: me, res: result, why: reason, moves: track.sans, elo: [before, S.elo] };
    bar.final(result === 0.5 ? 50 : (result === 1) === (me === "w") ? 100 : 0);
    S.current = null; S.setup = true; recordGame(rec, null); tally("games");
    refresh(); setTimeout(() => sound(result === 1 ? "win" : result === 0 ? "lose" : "draw"), 650); setTimeout(() => alive && talk.say(result === 1 ? L.lose : result === 0 ? L.win : L.draw), 1300);
    const acc = h("p.sub", "Calcul de la précision…"), title = result === 1 ? `Victoire contre ${ch.name}` : result === 0 ? `${ch.name} gagne` : `Nulle contre ${ch.name}`;
    swap(tools, h("button.primary", { onclick: () => go("analyse", rec.id) }, "Analyser la partie"), h("button", { onclick: () => { S.current = { opp: ch.id, color: opp, moves: [], helped: false, live: S.settings.live, at: Date.now() }; save(); go("jouer", "partie"); } }, "Revanche"), h("button", { onclick: () => go("jouer") }, "Changer d'adversaire"));
    el.querySelector(".col-side").prepend(h("div.result", h("h2", title), h("p", reason, counted ? `. Ton Elo : ${before} → ${S.elo}.` : ". Partie avec aide : Elo inchangé."), acc));
    for (let i = 0; i < track.ply && alive; i++) await track.verdict(i);
    if (!alive) return;
    const a = track.accuracy(me), b = track.accuracy(opp); acc.textContent = `Précision : toi ${pct1(a)}, ${ch.name} ${pct1(b)}.`;
    list.render(track, view ?? track.ply); recordGame(rec, track);
  }
  return () => { alive = false; gen++; removeEventListener("keydown", keys); document.body.classList.remove("in-game", "in-play"); analyst().cancel(); cancelOpponent(); board.destroy(); talk.stop(); };
}
