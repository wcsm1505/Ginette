// Écran « Méthode et sources » : ce qui est mesuré, comment, et avec quelles limites.
import { h, svg, ICON } from "./dom.js";
import { CALIBRATION } from "../../data/calibration.js";
import { CLASSES } from "../core/classify.js";
import { badgeSvg } from "./badges.js";
import { pageHead } from "./parts.js";
import { go } from "./router.js";
const a = (href, t) => h("a", { href, target: "_blank", rel: "noopener" }, t);
const RULE = { brilliant: "Sacrifice d'au moins 2 points de matériel, perte ≤ 2 points, position déjà non gagnée autrement", great: "Seul bon coup : le deuxième choix perd au moins 10 points", best: "Premier choix de Stockfish", excellent: "Perte ≤ 2 points", good: "Perte ≤ 5 points", book: "Position présente dans la base théorique, perte < 6 points", forced: "Un seul coup légal", inaccuracy: "Perte de 5 à 10 points", mistake: "Perte de 10 à 20 points", miss: "L'adversaire venait de se tromper et le gain n'est pas saisi", blunder: "Perte supérieure à 20 points" };
export function methodView(root) {
  root.append(pageHead("Méthode et sources", "Ce que l'application calcule, et ses limites.", { piece: "rook", back: h("button.back", { onclick: () => go("progres") }, svg(ICON.prev), "Progrès") }),
    h("section.panel", h("h2", "Note d'un coup"), h("p", "Stockfish 19 évalue la position avant et après le coup. L'évaluation en centipions est convertie en espérance de gain : W = 50 + 50 · (2 / (1 + exp(−0,00368208 · cp)) − 1). La perte est la différence entre le meilleur coup et le coup joué, en points de pourcentage."),
      h("table.rules", h("tbody", Object.entries(RULE).map(([k, t]) => h("tr", h("td", h("span.mb", { html: badgeSvg(k) })), h("td", h("b", CLASSES[k].label)), h("td", t))))),
      h("p.sub", "Seuils de perte : ", a("https://support.chess.com/en/articles/8572705", "Chess.com"), ". Espérance de gain et précision : ", a("https://lichess.org/page/accuracy", "Lichess"), ". Les règles « brillant », « seul bon coup » et « occasion manquée » sont des choix de cette application.")),
    h("section.panel", h("h2", "Niveau des personnages"), h("p", "Les réseaux Maia prédisent le coup qu'un humain jouerait dans la position. Les plus faibles y ajoutent une part de coups imprécis. À partir de Sacha, la probabilité de chaque coup est corrigée par Stockfish : p(coup) ∝ π(coup) · exp(−perte / τ). Plus τ est petit, plus le personnage est fort."),
      h("p", `Les écarts entre personnages viennent d'un tournoi automatique de ${CALIBRATION.games} parties, ajusté par maximum de vraisemblance (modèle Elo). Le « ± » est l'intervalle à 95 % de cet ajustement.`),
      h("p", "Le tournoi ne donne que des écarts. Le zéro de l'échelle vient de quatre personnages dont la perte moyenne par coup a été comparée à celle de joueurs Lichess classés de 1400 à 2600, dans 3 840 positions identiques."),
      h("p", h("b", "Limite : "), "ce calage extrapole sous 1400, faute de parties humaines plus faibles dans l'échantillon. L'échelle entière peut donc être décalée d'environ 300 points par rapport à Lichess. Les écarts entre personnages sont plus fiables que les valeurs absolues. Ce ne sont ni des Elo FIDE ni des Elo Chess.com."),
      h("p.sub", "Maia : ", a("https://arxiv.org/abs/2006.01855", "McIlroy-Young et al., 2020"), ", ", a("https://github.com/CSSLab/maia-chess", "poids publiés par CSSLab"), ". Moteur : ", a("https://stockfishchess.org", "Stockfish"), ".")),
    h("section.panel", h("h2", "Ouvertures"), h("p", "Les noms et codes ECO viennent de la base Lichess, traduits en français. Les cours ont été rédigés pour cette application puis contrôlés coup par coup avec Stockfish. Les fréquences de l'explorateur viennent de 51 199 parties réelles."),
      h("p", h("b", "Limite : "), "cet échantillon ne contient que des parties où un problème tactique est apparu. Les parties calmes y sont sous-représentées."),
      h("p.sub", a("https://github.com/lichess-org/chess-openings", "lichess-org/chess-openings"), " (CC0), ", a("https://github.com/mcognetta/lichess-combined-puzzle-game-db", "lichess-combined-puzzle-game-db"), " (CC0).")),
    h("section.panel", h("h2", "Tactique"), h("p", "4 080 problèmes issus de parties réelles, avec leur niveau mesuré par Lichess. Ton niveau tactique s'ajuste après chaque problème."), h("p.sub", a("https://database.lichess.org/#puzzles", "Base de problèmes Lichess"), " (CC0), via ", a("https://github.com/WesternIcelander/ChessPuzzles", "WesternIcelander/ChessPuzzles"), ".")),
    h("section.panel", h("h2", "Pourquoi ce programme"), h("ul.ideas",
      h("li", "Le temps d'étude sérieuse seul est le meilleur prédicteur du niveau aux échecs parmi les activités mesurées. ", a("https://doi.org/10.1002/acp.1106", "Charness et al., 2005")),
      h("li", "Répartir les révisions dans le temps retient mieux que les masser : les lignes et tes erreurs reviennent à intervalles croissants. ", a("https://doi.org/10.1037/0033-2909.132.3.354", "Cepeda et al., 2006")),
      h("li", "Travailler ses propres erreurs suppose de les connaître : chaque partie est donc analysée en entier."))),
    h("section.panel", h("h2", "Logiciels et licences"), h("p", "Application sous licence GPL-3.0. Stockfish (GPL-3.0), Chessground (GPL-3.0), Maia (GPL-3.0), chess.js (BSD-2-Clause), police Figtree (OFL). Aucune donnée n'est envoyée : tout est calculé et conservé sur l'appareil."), h("p.sub", a("https://github.com/wcsm1505/Ginette", "Code source"))));
}
