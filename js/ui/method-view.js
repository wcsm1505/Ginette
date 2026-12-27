// Écran « Méthode et sources » : ce qui est mesuré, comment, et avec quelles limites.
import { h, svg, ICON } from "./dom.js";
import { CALIBRATION } from "../../data/calibration.js";
import { CLASSES } from "../core/classify.js";
import { badgeSvg } from "./badges.js";
import { pageHead, sect } from "./parts.js";
import { go } from "./router.js";
const a = (href, t) => h("a", { href, target: "_blank", rel: "noopener" }, t);
const RULE = {
  brilliant: ["!!", "Tu sacrifies au moins 2 points de matériel, l'espérance de gain ne baisse pas de plus de 2 points, et aucun autre coup ne gagnait déjà facilement."], great: ["!", "C'est le seul bon coup : le deuxième choix du moteur perd au moins 10 points."], best: ["★", "C'est le premier choix de Stockfish."],
  excellent: ["✓", "La perte est de 2 points au plus."], good: ["✓", "La perte est comprise entre 2 et 5 points."], book: ["livre", "La position obtenue fait partie de la théorie des ouvertures, et la perte est inférieure à 6 points."], forced: ["□", "Il n'existait qu'un seul coup légal."],
  inaccuracy: ["?!", "La perte est comprise entre 5 et 10 points."], mistake: ["?", "La perte est comprise entre 10 et 20 points."], miss: ["✕", "L'adversaire venait de se tromper et tu n'en as pas profité, sans pour autant perdre la partie."], blunder: ["??", "La perte dépasse 20 points : pièce perdue, mat permis ou gain laissé."],
};
export const marksLegend = () => h("ul.legend", Object.entries(RULE).map(([k, [, t]]) => h("li", h("span", { html: badgeSvg(k) }), h("p", h("b", CLASSES[k].label + ". "), t))));
export function methodView(root) {
  root.append(pageHead("Méthode et sources", "Ce que l'application calcule, comment, et avec quelles limites.", { back: h("button.back", { onclick: () => go("progres") }, svg(ICON.prev), "Bulletin") }),
    sect("1. Note d'un coup", h("p", "Stockfish 19 évalue la position avant et après le coup, en centipions (cp) : 100 cp valent environ un pion. L'évaluation est convertie en espérance de gain W, en pourcentage :"), h("p.formula", "W = 50 + 50 × (2 / (1 + e", h("sup", "−0,00368208 · cp"), ") − 1)"),
      h("p", "La perte d'un coup est la différence entre W après le meilleur coup et W après le coup joué. Exemple : passer de W = 71 % à W = 54 % fait une perte de 17 points, donc une erreur."), marksLegend(),
      h("p.sub", "Seuils de perte : ", a("https://support.chess.com/en/articles/8572705", "Chess.com"), ". Espérance de gain et précision : ", a("https://lichess.org/page/accuracy", "Lichess"), ". Les règles « brillant », « très bon coup » et « occasion manquée » sont des choix de cette application.")),
    sect("2. Explications", h("p", "Les phrases sont construites à partir de la position : pièces attaquées, défenseurs, échanges comptés case par case, clouages, fourchettes, cases de fuite du roi. Pour un mauvais coup, la réponse montrée est celle de Stockfish."), h("p", h("b", "Limite : "), "un avantage de position (espace, structure, initiative) est mesuré par l'espérance de gain, mais il n'est pas décrit en détail.")),
    sect("3. Niveau des personnages", h("p", "Les réseaux Maia prédisent le coup qu'un humain jouerait dans la position. Les personnages les plus faibles y ajoutent une part de coups imprécis. À partir du Griffon, la probabilité de chaque coup est corrigée par Stockfish :"), h("p.formula", "p(coup) ∝ π(coup) × e", h("sup", "−perte / τ")), h("p", "π est la probabilité donnée par Maia. Plus τ est petit, plus le personnage évite les pertes, donc plus il est fort."),
      h("p", `Les écarts entre personnages viennent d'un tournoi automatique de ${CALIBRATION.games} parties, ajusté par maximum de vraisemblance (modèle Elo). Le « ± » est l'intervalle à 95 % de cet ajustement.`),
      h("p", "Le tournoi ne donne que des écarts. Le zéro de l'échelle vient de quatre personnages dont la perte moyenne par coup a été comparée à celle de joueurs Lichess classés de 1400 à 2600, dans 3 840 positions identiques."),
      h("p", h("b", "Limite : "), "ce calage extrapole sous 1400, faute de parties humaines plus faibles dans l'échantillon. L'échelle entière peut donc être décalée d'environ 300 points par rapport à Lichess. Les écarts entre personnages sont plus fiables que les valeurs absolues. Ce ne sont ni des Elo FIDE ni des Elo Chess.com."),
      h("p.sub", "Maia : ", a("https://arxiv.org/abs/2006.01855", "McIlroy-Young et al., 2020"), ", ", a("https://github.com/CSSLab/maia-chess", "poids publiés par CSSLab"), ". Moteur : ", a("https://stockfishchess.org", "Stockfish"), ".")),
    sect("4. Ouvertures", h("p", "Les noms et codes ECO viennent de la base Lichess, traduits en français. Les cours ont été rédigés pour cette application puis contrôlés coup par coup avec Stockfish. Les fréquences de l'explorateur viennent de 51 199 parties réelles."),
      h("p", h("b", "Limite : "), "cet échantillon ne contient que des parties où un problème tactique est apparu. Les parties calmes y sont sous-représentées."),
      h("p.sub", a("https://github.com/lichess-org/chess-openings", "lichess-org/chess-openings"), " (CC0), ", a("https://github.com/mcognetta/lichess-combined-puzzle-game-db", "lichess-combined-puzzle-game-db"), " (CC0).")),
    sect("5. Tactique", h("p", "4 080 exercices issus de parties réelles, avec leur niveau mesuré par Lichess. Ton niveau tactique s'ajuste après chaque exercice, comme un Elo. La note d'un chapitre vaut 20 × réussites / essais."), h("p.sub", a("https://database.lichess.org/#puzzles", "Base de problèmes Lichess"), " (CC0), via ", a("https://github.com/WesternIcelander/ChessPuzzles", "WesternIcelander/ChessPuzzles"), ".")),
    sect("6. Pourquoi ce programme", h("ul.ideas",
      h("li", "Le temps d'étude sérieuse seul est le meilleur prédicteur du niveau aux échecs parmi les activités mesurées. ", a("https://doi.org/10.1002/acp.1106", "Charness et al., 2005")),
      h("li", "Répartir les révisions dans le temps retient mieux que les masser : les lignes et tes erreurs reviennent à intervalles croissants. ", a("https://doi.org/10.1037/0033-2909.132.3.354", "Cepeda et al., 2006")),
      h("li", "Travailler ses propres erreurs suppose de les connaître : chaque partie est donc analysée en entier."))),
    sect("7. Illustrations et licences", h("p", "Gravures de John Tenniel pour les deux livres d'Alice de Lewis Carroll (1865 et 1871). Le second, De l'autre côté du miroir, suit une partie d'échecs. Elles sont dans le domaine public ; numérisations de ", a("https://standardebooks.org", "Standard Ebooks"), "."),
      h("p", "Application sous licence GPL-3.0. Stockfish (GPL-3.0), Chessground (GPL-3.0), Maia (GPL-3.0), chess.js (BSD-2-Clause), police STIX Two Text (OFL). Aucune donnée n'est envoyée : tout est calculé et conservé sur l'appareil."), h("p.sub", a("https://github.com/wcsm1505/Ginette", "Code source"))));
}
