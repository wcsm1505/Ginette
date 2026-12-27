// Écran « Jouer » : choix du personnage puis partie avec indicateurs.
import { h, add, swap, dialog, toast, plural } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { sound, moveSound } from "./sound.js";
import { avatar, portrait } from "./avatars.js";
import { CHARACTERS, characterById } from "../core/characters.js";
import { isError } from "../core/classify.js";
import { marksLegend } from "./method-view.js";
import { chooseMove, warm, cancelOpponent } from "../engine/opponent.js";
import { analyst } from "../engine/stockfish.js";
import { Track, whiteScore } from "./annotate.js";
import { openingBook } from "../core/openings.js";
import { update, expected, band } from "../core/elo.js";
import { san } from "../core/notation.js";
import { strip, evalBar, verdictCard, moveList, iconBtn, ruler, eloOf, eloErr, versusText, pageHead, pct1, sect, ol, profCard } from "./parts.js";
import { MEASURED } from "../../data/measured.js";
import { recordGame } from "./games.js";
import { go } from "./router.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAMILY_FR = { "e4 e5": "1. e4 e5", "e4 c5": "Sicilienne", "e4 e6": "Française", "e4 c6": "Caro-Kann", "e4 d5": "Scandinave", "d4 d5": "1. d4 d5", "d4 Nf6": "Indienne", "d4 f5": "Hollandaise" };
const repertoire = (c) => ({ w: [...new Set((c.white ?? []).map((l) => "1. " + san(l.split(" ")[0])))], b: [...new Set((c.black ?? []).map((l) => FAMILY_FR[l.split(" ").slice(0, 2).join(" ")]).filter(Boolean))] });
const suggested = () => [...CHARACTERS].sort((a, b) => Math.abs(eloOf(a) - S.elo - 40) - Math.abs(eloOf(b) - S.elo - 40))[0];

// ---------- Choix de l'adversaire ----------
export function playView(root, param) {
  if (S.current && param === "partie") return gameView(root, S.current);
  let sel = characterById(S.lastOpponent) ?? suggested(), color = S.lastColor ?? "w";
  const card = h("section.fighter"), scale = ruler(CHARACTERS, { selected: sel.id, me: S.elo, onSelect: (c) => { sel = c; scale.select(c.id); draw(); sound("tick"); } });
  function draw() {
    const m = MEASURED[sel.id], e = expected(S.elo, eloOf(sel)), rep = repertoire(sel);
    swap(card, h("div.hero", portrait(sel.id), h("div.hero-text", h("h2", sel.name), h("span.elo", eloOf(sel), eloErr(sel) ? h("small", "± " + eloErr(sel)) : null), h("p.who-line", sel.who), h("span.band", band(eloOf(sel)))), h("div.bio", h("p", h("b", "Son jeu. "), sel.bio), h("p", h("b", "Ce que tu travailles contre lui. "), sel.goal, " ", h("a", { href: "#" + sel.see }, "Voir la leçon"), "."))), h("div.sheet-card",
      h("div.seg", { role: "radiogroup", "aria-label": "Ta couleur" }, [["w", "Blancs"], ["r", "Hasard"], ["b", "Noirs"]].map(([k, l]) => h("button", { role: "radio", "aria-checked": String(color === k), onclick: () => { color = k; draw(); } }, l))),
      h("div.cta", h("button.primary.big", { onclick: start }, "Jouer contre " + sel.name)),
      h("label.switch", h("input", { type: "checkbox", checked: S.settings.live, onchange: (ev) => { S.settings.live = ev.target.checked; save(); } }), h("span", h("b", "Indicateurs en direct"), h("small", "Chaque coup est noté sur l'échiquier. Sans eux, l'analyse arrive après la partie."))),
      h("dl.facts",
        m ? [h("div", h("dt", "Précision"), h("dd", pct1(m.acc))), m.blunderEvery ? h("div", h("dt", "Une gaffe tous les"), h("dd", plural(m.blunderEvery, "coup"))) : h("div", h("dt", "Gaffes"), h("dd", `0 en ${plural(m.moves, "coup")}`))] : null,
        h("div", h("dt", "Ton espérance de score"), h("dd", Math.round(e * 100) + " %")), h("div", h("dt", "Ton bilan"), h("dd", versusText(sel.id))),
        rep.w.length ? h("div", h("dt", "Avec les Blancs"), h("dd", rep.w.join(", "))) : null, rep.b.length ? h("div", h("dt", "Avec les Noirs"), h("dd", rep.b.join(", "))) : null)));
  }
  function start() {
    if (S.current?.moves.length && !start.sure) return dialog("Remplacer la partie en cours ?", h("p", "La partie commencée sera effacée, sans effet sur ton Elo."), { actions: [["Garder la partie"], ["Nouvelle partie", () => { start.sure = true; start(); }, ".primary"]] });
    S.lastOpponent = sel.id; S.lastColor = color;
    S.current = { opp: sel.id, color: color === "r" ? (Math.random() < 0.5 ? "w" : "b") : color, moves: [], helped: false, live: S.settings.live, at: Date.now() };
    save(); sound("start"); go("jouer", "partie");
  }
  draw();
  const s = suggested(), g = S.current, foe = g && characterById(g.opp);
  add(root, [pageHead("Jouer", `Choisis un adversaire parmi ${CHARACTERS.length}. Chaque coup de la partie est noté, puis expliqué.`, { image: "jouer" }),
    foe ? h("section.panel.resume", h("span.pic", { html: avatar(foe.id, 46) }), h("span", h("b", `Partie en cours contre ${foe.name}`), h("small", plural(Math.ceil(g.moves.length / 2), "coup") + (g.moves.length > 1 ? " joués" : " joué"))), h("button.primary", { onclick: () => go("jouer", "partie") }, "Reprendre")) : null,
    S.setup ? null : levelCard(() => go("jouer")), scale.el,
    s.id !== sel.id ? h("p.hint", "Adversaire conseillé pour ton niveau : ", h("button.link", { onclick: () => { sel = s; scale.select(s.id); draw(); } }, `${s.name} (${eloOf(s)})`)) : null, card, guide()]);
}
function guide() {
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
function gameView(root, g) {
  const ch = characterById(g.opp), me = g.color, opp = me === "w" ? "b" : "w", track = Track.from(g.moves, S.settings.level);
  let alive = true, gen = 0, over = false, view = null, paused = false, opening = null;
  const board = new Board({ orientation: me, onMove: userMove }), bar = evalBar(); bar.flip(me);
  const top = strip({ id: ch.id, name: ch.name, sub: String(eloOf(ch)) }), bottom = strip({ id: "me", name: "Toi", sub: String(S.elo) });
  const card = h("div.verdict-slot", { "aria-live": "polite" }), openEl = h("p.opening"), list = moveList((p) => browse(p));
  const tools = h("div.tools", iconBtn("prev", "Menu", () => go("jouer"), ".quit"), iconBtn("bulb", "Indice", hint), iconBtn("undo", "Reprendre", takeback), iconBtn("flip", "Tourner", () => { board.flip(); bar.flip(board.orientation); }), iconBtn("flag", "Abandonner", resign));
  const el = h("section.game", h("div.col-board", top.el, h("div.board-row" + (g.live && S.settings.evalBar ? "" : ".nobar"), bar.el, h("div.holder", board.el)), bottom.el), h("aside.col-side", openEl, card, list.el, tools));
  root.append(el); document.body.classList.add("in-game", "in-play");
  warm(ch); refresh(); if (track.ply) { resumed(); replayVerdicts(); } else intro();
  const keys = (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === "ArrowLeft") browse((view ?? track.ply) - 1); if (e.key === "ArrowRight") browse((view ?? track.ply) + 1); };
  addEventListener("keydown", keys);
  turn();

  function intro() { swap(card, h("div.verdict.plain", h("span.pic", { html: avatar(ch.id, 40) }), h("div.vt", h("h3", me === "w" ? "À toi de jouer" : `${ch.name} commence`), h("p", ch.goal)))); }
  function resumed() { swap(card, h("div.verdict.plain", h("span.pic", { html: avatar(ch.id, 40) }), h("div.vt", h("h3", "Reprise de la partie"), h("p", track.turn === me ? "C'est à toi de jouer. Relis d'abord le dernier coup adverse : que menace-t-il ?" : `${ch.name} réfléchit.`)))); }
  function refresh() {
    const i = view ?? track.ply, m = track.moves[i - 1], canMove = !over && !paused && view === null && track.turn === me;
    board.set({ fen: track.fens[i], lastMove: m && [m.from, m.to], movable: canMove ? me : null });
    top.captured(track.fens[i], opp); bottom.captured(track.fens[i], me);
    list.render(track, i, { hide: !g.live && !over });
    openingBook().then((b) => { if (!alive || !b) return; const n = b.nameOf(track.fens.slice(0, i + 1)); opening = n; openEl.textContent = n ? `${n[1]} · ${n[0]}` : ""; });
    if (view !== null) { board.clearBadges(); board.arrows([]); const v = track.verdicts[i - 1]; if (v && (g.live || over)) { board.badge(v.to, v.kind, { quiet: true }); verdictCard(card, v, { ply: i - 1, who: v.color === me ? null : ch.name, pov: me }); } }
  }
  async function browse(p) { p = Math.max(0, Math.min(track.ply, p)); view = p === track.ply ? null : p; board.clearBadges(); refresh(); if (view === null) showLast(); }
  function showLast() { board.arrows([]); const v = track.verdicts[track.ply - 1]; if (g.live && v) { board.badge(v.to, v.kind, { quiet: true }); verdictCard(card, v, { ply: track.ply - 1, who: v.color === me ? null : ch.name, pov: me, quiz: quizOf(v), actions: actionsFor(v) }); } }
  async function replayVerdicts() { if (!g.live) return; const t = ++gen; gen = t; for (let i = 0; i < track.ply && alive; i++) await track.verdict(i); if (alive) { list.render(track, track.ply); if (view === null) showLast(); evalNow(); } }
  function persist() { g.moves = track.sans; S.current = over ? null : g; save(); }
  async function evalNow() { const k = track.ply, l = await track.lines(k); if (alive && k === track.ply && l?.length) bar.set(whiteScore(l, track.fens[k])); }

  function userMove(m) {
    if (!alive || over || paused || track.turn !== me) return;
    board.clearBadges(); board.arrows([]); swap(card);
    track.push(m.san); moveSound(m); persist(); refresh(); after(track.ply - 1);
  }
  async function after(i) {
    const t = ++gen, mine = track.moves[i].color === me;
    if (track.chess.isGameOver()) { if (g.live) { const v = await track.verdict(i); if (v && t === gen && alive) show(v, i); } return finish(); }
    if (g.live) {
      const pending = track.verdict(i);
      if (mine) {
        // On laisse au joueur le temps de lire le verdict avant la réponse adverse.
        const v = await Promise.race([pending, wait(4000)]);
        if (t !== gen || !alive) return;
        if (v) {
          show(v, i);
          if (S.settings.pause && (v.kind === "blunder" || v.kind === "miss")) { paused = true; refresh(); return; }
          await wait(["brilliant", "great"].includes(v.kind) ? 1100 : 550); if (t !== gen || !alive) return;
        } else pending.then((x) => x && alive && show(x, i));
      } else pending.then((v) => { if (v && alive && t === gen && S.settings.opponentBadges) show(v, i); else if (alive) list.render(track, view ?? track.ply); });
      evalNow();
    } else analyst().get(track.fens[i], S.settings.level);
    turn();
  }
  // Après une faute adverse, l'élève cherche d'abord ; l'explication complète s'ouvre à sa demande.
  const quizOf = (v) => v.color !== me && isError(v.kind) && !over && track.turn === me && !g.shown?.includes(track.ply);
  function actionsFor(v) {
    if (v && quizOf(v)) return [["Donner la réponse", () => { g.helped = true; (g.shown ??= []).push(track.ply); showLast(); }]];
    if (!v || v.color !== me || over) return [];
    const err = isError(v.kind) || v.kind === "inaccuracy", a = [];
    if (paused) a.push(["Réessayer", () => { paused = false; takeback(); }, ".primary"], ["Continuer", () => { paused = false; verdictCard(card, v, { ply: track.ply - 1, pov: me, actions: actionsFor(v) }); refresh(); turn(); }]);
    if (err && v.best) a.push(["Voir le meilleur coup", () => { g.helped = true; board.set({ fen: v.fenBefore, movable: null }); board.clearBadges(); board.arrows([[v.best.uci.slice(0, 2), v.best.uci.slice(2, 4)]]); toast(`Meilleur coup : ${san(v.best.san)}`); const at = track.ply; setTimeout(() => { if (alive && track.ply === at) { refresh(); if (view === null) showLast(); } }, 2600); }]);
    return a;
  }
  function show(v, i) {
    if (view !== null) { list.render(track, view); return; }
    board.clearBadges(v.color === me ? 0 : 1); board.badge(v.to, v.kind); sound(v.kind, 0.12);
    paused = S.settings.pause && v.color === me && (v.kind === "blunder" || v.kind === "miss") && !track.chess.isGameOver();
    verdictCard(card, v, { ply: i, who: v.color === me ? null : ch.name, pov: me, quiz: quizOf(v), actions: actionsFor(v) });
    list.render(track, track.ply);
  }
  async function turn() {
    if (over || paused || !alive) return;
    if (track.turn === me) { if (g.live) { evalNow(); } else analyst().get(track.fens[track.ply], S.settings.level); return; }
    const t = gen, t0 = Date.now(); top.status.textContent = "réfléchit"; top.el.classList.add("thinking");
    const m = await chooseMove(ch, track.chess, track.fens, track.sans);
    await wait(Math.max(0, 480 + Math.random() * 500 - (Date.now() - t0)));
    top.status.textContent = ""; top.el.classList.remove("thinking");
    if (!m || t !== gen || !alive || over || track.turn === me) return;
    track.push(m.san); moveSound(m); persist(); refresh(); after(track.ply - 1);
  }
  async function hint() {
    if (over || paused || track.turn !== me || view !== null) return;
    g.helped = true; const k = track.ply, l = await track.lines(k); if (!l?.length || k !== track.ply) return;
    const u = l[0].uci, stage = g.hint === k ? 2 : 1; g.hint = k;
    board.arrows([stage === 1 ? [u.slice(0, 2), undefined, "plan"] : [u.slice(0, 2), u.slice(2, 4)]]);
    toast(stage === 1 ? "Pièce à jouer entourée. Encore un indice pour le coup complet." : "Coup conseillé par Stockfish."); persist();
  }
  function takeback() {
    if (over || !track.ply) return; g.helped = true; gen++; cancelOpponent(); paused = false; view = null;
    track.pop(track.turn === me ? 2 : 1); if (track.turn !== me && track.ply) track.pop(1);
    board.clearBadges(); board.arrows([]); swap(card); top.status.textContent = ""; top.el.classList.remove("thinking"); sound("move"); persist(); refresh(); turn();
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
    refresh(); setTimeout(() => sound(result === 1 ? "win" : result === 0 ? "lose" : "draw"), 650);
    const acc = h("p.sub", "Calcul de la précision…"), title = result === 1 ? `Victoire contre ${ch.name}` : result === 0 ? `${ch.name} gagne` : `Nulle contre ${ch.name}`;
    swap(tools, h("button.primary", { onclick: () => go("analyse", rec.id) }, "Analyser la partie"), h("button", { onclick: () => { S.current = { opp: ch.id, color: opp, moves: [], helped: false, live: S.settings.live, at: Date.now() }; save(); go("jouer", "partie"); } }, "Revanche"), h("button", { onclick: () => go("jouer") }, "Changer d'adversaire"));
    el.querySelector(".col-side").prepend(h("div.result", h("h2", title), h("p", reason, counted ? `. Ton Elo : ${before} → ${S.elo}.` : ". Partie avec aide : Elo inchangé."), acc));
    for (let i = 0; i < track.ply && alive; i++) await track.verdict(i);
    if (!alive) return;
    const a = track.accuracy(me), b = track.accuracy(opp); acc.textContent = `Précision : toi ${pct1(a)}, ${ch.name} ${pct1(b)}.`;
    list.render(track, view ?? track.ply); recordGame(rec, track);
  }
  return () => { alive = false; gen++; removeEventListener("keydown", keys); document.body.classList.remove("in-game", "in-play"); analyst().cancel(); cancelOpponent(); board.destroy(); };
}
