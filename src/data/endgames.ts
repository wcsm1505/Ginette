// Finales essentielles. `goal` : résultat théorique à obtenir pour le camp `side` (contrôlé par tools/verify-endgames.mjs).
import type { Color } from "../types.ts";

export interface Endgame {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  side: Color;
  goal: "win" | "draw";
  fen: string;
  /** Nombre de coups pour gagner, ou à tenir. */
  max: number;
  text: string[];
}
export const ENDGAMES: Endgame[] = [
  { id: "dame", name: "Mat avec la dame", level: 1, side: "w", goal: "win", fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", max: 10,
    text: ["Place la dame à une distance de cavalier du roi adverse : elle réduit son rectangle sans jamais donner pat.", "Recopie ensuite chaque déplacement du roi noir avec la dame jusqu'au bord.", "Quand le roi est au bord, arrête la dame et approche ton roi. Mat dame contre roi, protégée par le roi.", "Danger : avant chaque coup, vérifie que le roi noir garde une case. Sinon, c'est pat."] },
  { id: "tour", name: "Mat avec la tour", level: 1, side: "w", goal: "win", fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", max: 16,
    text: ["La tour coupe le roi sur une rangée ou une colonne : il ne peut plus la franchir.", "Amène ton roi en face du roi noir (opposition), puis donne échec avec la tour : le roi recule d'une rangée.", "Si le roi attaque la tour, déplace-la à l'autre bout de la même rangée.", "Si l'opposition n'est pas là au bon moment, joue un coup d'attente avec la tour."] },
  { id: "fous", name: "Mat avec les deux fous", level: 2, side: "w", goal: "win", fen: "8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1", max: 24,
    text: ["Deux fous côte à côte contrôlent deux diagonales voisines : une barrière infranchissable.", "Avance la barrière avec l'aide du roi, qui doit occuper le centre.", "Le mat a lieu dans un coin : amène ton roi à une distance de cavalier du coin."] },
  { id: "opposition", name: "Roi et pion : gagner", level: 1, side: "w", goal: "win", fen: "4k3/8/8/4K3/4P3/8/8/8 w - - 0 1", max: 20,
    text: ["Règle : le roi va devant le pion, pas derrière.", "Si ton roi atteint la 6e rangée devant son pion, la position est gagnée quel que soit le trait (sauf pion tour).", "Opposition : les deux rois face à face avec une case entre eux. Celui qui n'a pas le trait gagne du terrain."] },
  { id: "defense-pion", name: "Roi contre roi et pion : tenir la nulle", level: 1, side: "b", goal: "draw", fen: "4k3/8/8/4K3/4P3/8/8/8 b - - 0 1", max: 14,
    text: ["Prends l'opposition immédiatement : place ton roi face au roi blanc, une case d'écart.", "Quand tu dois reculer, recule tout droit devant le pion, jamais en diagonale.", "Dès que le roi blanc avance d'un côté, reprends l'opposition de ce côté."] },
  { id: "carre", name: "La règle du carré", level: 1, side: "w", goal: "win", fen: "8/8/8/6k1/P7/8/8/7K w - - 0 1", max: 20,
    text: ["Trace le carré dont le côté va du pion à la case de promotion : ici a4-a8-e8-e4.", "Si le roi adverse ne peut pas entrer dans le carré à son tour de jouer, le pion passe seul.", "Compte avant d'échanger les dernières pièces : cette règle décide de nombreuses finales."] },
  { id: "percee", name: "La percée 3 contre 3", level: 2, side: "w", goal: "win", fen: "7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1", max: 20,
    text: ["Trois pions face à trois pions : un sacrifice crée un pion passé.", "Commence par le pion central. Selon la prise, avance ensuite le pion a ou c.", "Ne fonctionne que si le roi adverse est trop loin pour revenir."] },
  { id: "lucena", name: "Position de Lucena", level: 2, side: "w", goal: "win", fen: "1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1", max: 22,
    text: ["Le roi est devant son pion en 7e, enfermé par la tour adverse. Méthode : construire un pont.", "1. Donne échec sur la colonne d pour éloigner le roi noir.", "2. Place la tour sur la 4e rangée (Td4 ou Tc4).", "3. Sors le roi ; aux échecs de la tour, interpose la tienne sur la 4e rangée."] },
  { id: "philidor", name: "Position de Philidor", level: 2, side: "b", goal: "draw", fen: "4k3/R7/7r/3KP3/8/8/8/8 b - - 0 1", max: 16,
    text: ["Garde la tour sur la 6e rangée (la 3e de ton camp) : le roi blanc ne peut pas avancer.", "Attends sur cette rangée tant que le pion n'a pas avancé en 6e.", "Dès que le pion arrive en e6, va tout au fond (…Th1) et donne échec par derrière : le roi n'a plus d'abri."] },
  { id: "dame-pion", name: "Dame contre pion en 7e", level: 3, side: "w", goal: "win", fen: "K6Q/8/8/8/8/8/3pk3/8 w - - 0 1", max: 26,
    text: ["Approche la dame par des échecs et des clouages jusqu'à forcer le roi noir devant son pion.", "À ce moment, le pion ne menace plus : avance ton roi d'une case.", "Recommence le cycle. Attention : contre un pion a, c, f ou h, la nulle est souvent possible par pat."] },
  { id: "mauvais-fou", name: "Le fou de la mauvaise couleur", level: 2, side: "b", goal: "draw", fen: "2k5/8/1K6/P7/8/4B3/8/8 b - - 0 1", max: 14,
    text: ["Le fou blanc ne contrôle pas a8, la case de promotion du pion a.", "Rejoins le coin a8-b8 et n'en sors plus : les Blancs ne peuvent pas t'en déloger sans donner pat.", "Conséquence pratique : en infériorité, échange tout sauf le pion tour de la mauvaise couleur."] },
  { id: "fou-cavalier", name: "Mat fou et cavalier", level: 3, side: "w", goal: "win", fen: "8/8/8/4k3/8/8/8/2B1K1N1 w - - 0 1", max: 34,
    text: ["Le mat n'est possible que dans un coin de la couleur du fou : ici a1 ou h8.", "1. Centralise les trois pièces et repousse le roi au bord.", "2. Le roi fuit vers le mauvais coin. Chasse-le avec le parcours en W du cavalier (f7-e5-d7-c5-b7 ou symétrique).", "Limite : cinquante coups sans prise ni coup de pion."] },
];
