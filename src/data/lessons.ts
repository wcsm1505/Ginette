// Cours d'ouvertures. Les coups entre crochets [Nf3] sont affichés dans la notation choisie (Cf3).
// `side` : camp étudié. `trap: true` : ligne contenant une faute adverse à punir (coup suivi de ?).
// Chaque coup du camp étudié est contrôlé par tools/verify-lessons.mjs (Stockfish 19).
import type { Color } from "../types.ts";

export interface LessonLine {
  name: string;
  pgn: string;
  /** Camp étudié, s'il diffère de celui du cours. */
  side?: Color;
  trap?: boolean;
}
export interface Lesson {
  id: string;
  name: string;
  side: Color;
  level: 1 | 2 | 3;
  family: string;
  summary: string;
  why: string;
  ideas: string[];
  lines: LessonLine[];
}
export const LESSONS: Lesson[] = [
{
  id: "principes", name: "Principes et premiers pièges", side: "w", level: 1, family: "Bases",
  summary: "Quatre règles suffisent pour sortir de l'ouverture avec une bonne position. Ces lignes montrent ce qui arrive à celui qui ne les respecte pas.",
  why: "À faire en premier, quel que soit ton niveau en dessous de 1200.",
  ideas: ["Occuper ou contrôler e4, d4, e5, d5 avec les pions et les pièces.", "Développer les quatre pièces mineures avant de rejouer une pièce déjà sortie.", "Roquer avant le dixième coup : le roi au centre est la cause principale des défaites courtes.", "Ne sortir la dame que si elle ne peut pas être attaquée avec gain de temps.", "Avant chaque coup, lister les échecs, les captures et les menaces de l'adversaire."],
  lines: [
    { name: "Parer le mat du berger", side: "b", trap: true, pgn: "e4 e5 Bc4 {Le fou vise f7, la seule case du camp noir défendue uniquement par le roi.} Nc6 Qh5?! {Menace [Qxf7#]. La dame sort trop tôt : elle va perdre du temps.} g6! {Bloque la diagonale h5-f7 et attaque la dame.} Qf3 {Renouvelle la menace sur f7.} Nf6 {Développe une pièce tout en fermant la colonne f.} Qb3?! {Troisième coup de dame. Vise encore f7.} Nd4! {Attaque la dame et la case c2.} Bxf7+ Ke7 {Le roi est sorti, mais la dame blanche est attaquée et le fou f7 aussi.} Qc4 b5! {La dame doit quitter la défense du fou : les Noirs gagnent une pièce.}" },
    { name: "Mat de Légal", side: "w", trap: true, pgn: "e4 e5 Nf3 d6 Bc4 Bg4 {Clouage : si le cavalier f3 bouge, le fou prend la dame.} Nc3 g6? {Néglige f7 et e5.} Nxe5! {Le clouage n'est pas absolu : la dame peut être abandonnée si cela donne mat.} Bxd1? {La seule défense était [dxe5], qui perd un pion après [Qxg4].} Bxf7+ {Le roi n'a qu'une case.} Ke7 Nd5# {Trois pièces mineures suffisent : d5, e5 et f7 couvrent toutes les cases.}" },
    { name: "Punir la défense Damiano", side: "w", trap: true, pgn: "e4 e5 Nf3 f6? {Affaiblit la diagonale h5-e8 et prive le cavalier g8 de f6.} Nxe5! {Sacrifice justifié : le roi noir est sans défenseur.} fxe5? {Meilleur était [Qe7], qui récupère le pion après [Nf3] [Qxe4+] au prix de plusieurs temps.} Qh5+ Ke7 {[g6] perdrait la tour h8 après [Qxe5+].} Qxe5+ Kf7 Bc4+ {Chaque coup blanc est un échec : les Noirs n'ont pas le temps de se développer.} Kg6? {[d5] rendait un pion pour fermer la diagonale.} Qf5+ Kh6 d4+ {Échec à la découverte du fou c1.} g5 h4 {Le roi noir est en h6 au dixième coup : l'attaque est décisive.}" },
    { name: "Le centre d'abord", side: "w", pgn: "e4 {Occupe le centre, ouvre la diagonale du fou f1 et de la dame.} e5 Nf3 {Attaque e5 en se développant : un coup, deux buts.} Nc6 {Défend e5 en se développant.} Bc4 {Vise f7 et libère f1 pour le roque.} Bc5 c3 {Prépare d4 pour obtenir deux pions au centre.} Nf6 d3 {Protège e4. Version calme : d4 viendra plus tard.} d6 O-O {Roi en sécurité, tour f1 activée. Développement terminé à deux pièces près au sixième coup.}" },
  ],
},
{
  id: "italienne", name: "Partie italienne", side: "w", level: 1, family: "1. e4 e5",
  summary: "Le fou en c4 vise f7. Développement naturel, plans clairs : la meilleure première ouverture avec les Blancs.",
  why: "Tu joues 1. e4 et tu veux des positions actives sans mémoriser vingt coups.",
  ideas: ["Blancs : c3 puis d4 pour prendre le centre, roque, Te1, cavalier b1 par d2-f1-g3 vers l'aile roi.", "Noirs : contester d4 avec le cavalier c6 et le fou c5, puis libérer le jeu par …d5.", "Case clé : f7 (attaque blanche) et d5 (libération noire).", "Le fou c4 recule en b3 dès que …a6 ou …Ca5 est possible."],
  lines: [
    { name: "Giuoco Pianissimo", pgn: "e4 e5 Nf3 Nc6 Bc4 {Vise f7 et contrôle d5.} Bc5 c3 {Prépare d4 ; donne aussi la case c2 au fou.} Nf6 {Attaque e4.} d3 {Défend e4. Les Blancs garderont la tension et joueront d4 au bon moment.} d6 O-O O-O Re1 {Soutient e4 et la future poussée d4.} a6 {Crée une case de repli en a7 pour le fou.} Bb3 {Évite l'échange par …Ca5.} Ba7 h3 {Empêche …Fg4, qui clouerait le cavalier f3.} h6 Nbd2 {Début de la manœuvre d2-f1-g3 : le cavalier vise f5.} Re8 Nf1 {La tour e1 défend e4, le cavalier peut continuer vers g3.}" },
    { name: "Attaque au centre 5. d4", pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 {Prend le centre tout de suite.} exd4 cxd4 Bb4+ {Coup obligatoire : sinon le centre blanc avance avec gain de temps.} Bd2 {Échange le fou actif des Noirs.} Bxd2+ Nbxd2 d5! {Frappe le centre avant qu'il ne roule.} exd5 Nxd5 Qb3 {Attaque d5 et b7.} Nce7 O-O O-O Rfe1 {Pion dame isolé : il donne aux Blancs la case e5 et des colonnes ouvertes. En finale, il deviendrait une faiblesse.}" },
    { name: "Deux cavaliers : 4. Cg5", pgn: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 {Deux attaquants sur f7, un seul défenseur.} d5 {Seule parade : fermer la diagonale du fou.} exd5 Na5! {Attaque le fou c4 au lieu de reprendre en d5.} Bb5+ c6 dxc6 bxc6 Bd3 {Libère la case e4 pour le cavalier g5. Les Blancs ont un pion de plus.} Nd5 Nf3 {Le cavalier rentre et attaque e5.} Bd6 O-O {Les Noirs ont l'avance de développement contre le pion : la position est équilibrée mais difficile à jouer pour eux.}" },
    { name: "Attaque Fegatello", trap: true, pgn: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5? {Naturel mais perdant en pratique : le roi va être aspiré au centre.} Nxf7! {Donne un cavalier contre un pion et un roi exposé au centre.} Kxf7 Qf3+ {Échec et attaque double sur d5.} Ke6 {Forcé pour garder le cavalier.} Nc3 {Troisième attaquant de d5. Ne pas se précipiter à reprendre.} Ncb4 O-O {Le roi est à l'abri et la tour arrivera en e1.} c6 d4! {Ouvre des lignes : le roi en e6 est exposé sur la colonne e et la diagonale c1-h6.}" },
    { name: "Gambit Evans", pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 {Offre un pion pour gagner deux temps : c3 attaquera le fou, puis d4.} Bxb4 c3 Ba5 {Meilleure case : garde l'œil sur c3.} d4 {Tout le centre est ouvert avant que les Noirs ne roquent.} d6 {Rend la position plus solide que [exd4].} Qb3 {Deuxième attaquant de f7.} Qd7 {Défend f7 sans bloquer le fou c8 pour longtemps.} dxe5 Bb6 {Les Noirs rendent le pion pour finir leur développement.} a4 {Menace a5 et le gain du fou.} Na5 Qa2 {Garde le fou c4 défendu et la vue sur f7.} Nxc4 Qxc4 Ne7 a5 {Gagne de l'espace. Position équilibrée et très tranchante : c'est un gambit pratique, pas un avantage prouvé.}" },
  ],
},
{
  id: "espagnole", name: "Partie espagnole", side: "w", level: 3, family: "1. e4 e5",
  summary: "Le fou b5 attaque le défenseur de e5. C'est l'ouverture la plus jouée au plus haut niveau après 1. e4 e5.",
  why: "Tu es à l'aise avec l'Italienne et tu veux une pression plus durable.",
  ideas: ["Blancs : maintenir e4, jouer c3 et d4, puis manœuvrer Cb1-d2-f1-g3 vers l'aile roi.", "Noirs : tenir e5, gagner de l'espace à l'aile dame par …a6, …b5, …c5.", "La « menace » Fxc6 suivi de Cxe5 ne fonctionne pas tout de suite : …Dd4 récupère le pion.", "Le fou espagnol en b3-c2 devient fort quand le centre s'ouvre."],
  lines: [
    { name: "Espagnole fermée", pgn: "e4 e5 Nf3 Nc6 Bb5 {Attaque le défenseur de e5.} a6 Ba4 {Garde la pression ; [Bxc6] donne la variante d'échange.} Nf6 O-O {Laisse e4 en prise : la colonne e s'ouvrirait contre le roi noir.} Be7 Re1 {Cette fois e4 est défendu, la menace Fxc6 puis Cxe5 devient réelle.} b5 Bb3 d6 c3 {Prépare d4 et la case c2.} O-O h3 {Empêche …Fg4 avant de pousser d4.} Na5 {Chasse le fou et libère le pion c.} Bc2 c5 d4 {Le centre idéal est en place.} Qc7 {Défend e5.} Nbd2 {Première étape vers f1 et g3.}" },
    { name: "Mur de Berlin, 5. Te1", pgn: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 Re1 {Évite la finale sans dames qui suit [d4]. Récupère le pion immédiatement.} Nd6 Nxe5 {Le fou b5 est attaqué, mais le cavalier e5 crée une menace d'échec à la découverte.} Be7 {Bloque la colonne e.} Bf1 {Garde la paire de fous.} Nxe5 Rxe5 O-O d4 {Espace au centre et développement facile.} Bf6 Re1 {Position symétrique avec un peu plus d'espace pour les Blancs : sans risque.}" },
    { name: "Variante d'échange", pgn: "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 {Donne la paire de fous pour abîmer la structure noire.} dxc6 O-O {Menace enfin réellement Cxe5.} f6 {Défend e5 solidement.} d4 exd4 Nxd4 c5 Nb3 Qxd1 Rxd1 {Finale typique : les Blancs ont une majorité de 4 contre 3 à l'aile roi, les pions c doublés noirs ne produisent pas facilement de pion passé.}" },
    { name: "Piège de l'arche de Noé", side: "b", trap: true, pgn: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4? {Reprise naturelle, mais la dame va être chassée avec gain de temps. [c3] était correct.} c5 {Attaque la dame.} Qd5 {Menace f7 et a8.} Be6 {Pare les deux menaces et attaque la dame.} Qc6+ Bd7 Qd5 c4 {Le fou b3 est enfermé : a2 et c2 sont occupées par ses propres pions, a4 et c4 sont contrôlées par les pions noirs. Les Noirs gagnent une pièce.}" },
  ],
},
{
  id: "ecossaise", name: "Partie écossaise", side: "w", level: 2, family: "1. e4 e5",
  summary: "3. d4 ouvre le centre au troisième coup. Peu de théorie, des pièces actives tout de suite.",
  why: "Tu préfères les positions ouvertes et les plans directs.",
  ideas: ["Blancs : le cavalier d4 est actif, la poussée e5 gagne de l'espace.", "Noirs : attaquer e4 et d4 rapidement (…Cf6, …Fc5, …Df6).", "L'échange en c6 donne aux Noirs la colonne b et un centre de pions, aux Blancs la poussée e5."],
  lines: [
    { name: "Variante Mieses", pgn: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 {Attaque e4.} Nxc6 {Prépare e5 sans que le cavalier d4 soit exposé.} bxc6 e5 {Chasse le cavalier.} Qe7 {Attaque le pion e5 et retarde le roque blanc.} Qe2 {Défend e5 et prépare c4.} Nd5 c4 {Attaque le cavalier avec un gain d'espace.} Nb6 Nc3 {Les dames gênent les deux rois : celui qui les dégage le premier prend l'avantage.} Qe6 Qe4 {Libère le fou f1 et le roque.}" },
    { name: "4… Fc5", pgn: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 {Attaque le cavalier.} Be3 {Le défend ; Cxc6 suivi de Fxc5 devient une menace.} Qf6 {Troisième attaquant de d4.} c3 {Défend d4 solidement.} Nge7 Bc4 {Développement avec regard sur f7.} Ne5 Be2 {Le fou recule sur une case sûre : f4 chassera le cavalier.} Qg6 O-O {Le pion e4 est offert : [Qxe4] perd du temps face à Cd2 et f4.} d6 f3 {Consolide e4. Les Blancs développeront Cd2 avec un léger avantage d'espace.}" },
    { name: "Gambit écossais", pgn: "e4 e5 Nf3 Nc6 d4 exd4 Bc4 {Développe au lieu de reprendre : le pion d4 sera récupéré plus tard.} Nf6 e5 {Le cavalier doit bouger.} d5! {Contre au centre ; meilleure réponse.} Bb5 Ne4 Nxd4 {Pion récupéré.} Bd7 Bxc6 bxc6 O-O Bc5 f3 {Chasse le cavalier de sa case forte.} Ng5 Be3 {Équilibre dynamique : les Blancs ont e5 et f4-f5, les Noirs la paire de fous.}" },
    { name: "Punir 4… Dh4", trap: true, pgn: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4?! {Gagne le pion e4 mais retarde tout le développement.} Nc3 Bb4 Be2 {Offre e4 volontairement.} Qxe4 {Le pion coûte cher.} Nb5 {Menace la fourchette roi-tour en c7.} Bxc3+ bxc3 Kd8 {Le roi perd le roque pour défendre c7.} O-O {Avance de développement énorme contre un pion.}" },
  ],
},
{
  id: "viennoise", name: "Partie viennoise", side: "w", level: 2, family: "1. e4 e5",
  summary: "2. Cc3 garde la poussée f4 en réserve : un gambit roi amélioré, avec e4 déjà défendu.",
  why: "Tu veux attaquer avec les Blancs et sortir l'adversaire de ses habitudes.",
  ideas: ["Blancs : f4 pour ouvrir la colonne f, Cf3, d4.", "Noirs : répondre à f4 par …d5 au centre, jamais par la prise passive en f4.", "Le cavalier c3 défend e4, ce qui rend la poussée f4 possible immédiatement."],
  lines: [
    { name: "Gambit viennois accepté", trap: true, pgn: "e4 e5 Nc3 Nf6 f4 {Attaque e5 et prépare l'ouverture de la colonne f.} exf4? {Erreur fréquente : le cavalier f6 va être repoussé à sa case de départ.} e5! {Le cavalier n'a aucune bonne case.} Ng8 {Quatre coups noirs, aucune pièce développée.} Nf3 {Empêche …Dh4+.} d6 d4 {Centre complet.} dxe5 Qe2 {Cloue le pion e5.} Be7 Qxe5 {Les Blancs récupèrent un pion et gardent toute leur avance de développement.}" },
    { name: "Réponse correcte 3… d5", pgn: "e4 e5 Nc3 Nf6 f4 d5! {Frappe au centre : seule réponse qui égalise.} fxe5 Nxe4 {Le cavalier s'installe au centre.} Nf3 {Développe et couvre h4.} Be7 d4 O-O Bd3 {Attaque le cavalier e4.} f5 {Le soutient.} exf6 {Prise en passant : ouvre la position avant que le centre ne se bloque.} Bxf6 O-O {Position équilibrée, avec des pièces actives des deux côtés.}" },
    { name: "Viennoise calme : 3. Fc4", pgn: "e4 e5 Nc3 Nc6 Bc4 {Transpose vers des schémas italiens avec f4 en plus.} Nf6 d3 {Défend e4 et le fou c4.} Bc5 f4 {Possible car le cavalier g1 ne bloque pas le pion f.} d6 Nf3 {Position typique du gambit roi refusé.} a6 {Garde une case de repli au fou.} Nd5 {Occupe la case forte et propose l'échange du défenseur de l'aile roi.} exf4 Bxf4 Nxd5 Bxd5 {Le fou domine le centre. Position équilibrée, colonne f semi-ouverte pour les Blancs après le roque.}" },
  ],
},
{
  id: "londres", name: "Système de Londres", side: "w", level: 1, family: "1. d4",
  summary: "Le même dispositif contre presque tout : pions d4-e3-c3, fou en f4, cavaliers d2 et f3.",
  why: "Tu veux une ouverture avec les Blancs apprise en une heure et jouable toute l'année.",
  ideas: ["Sortir le fou en f4 avant de jouer e3, sinon il reste enfermé.", "Pyramide d4-e3-c3 : solide, difficile à attaquer.", "Plan principal : Ce5, f4 et attaque sur h7 avec le fou d3.", "Point sensible : b2. Contre …Db6, répondre par Db3."],
  lines: [
    { name: "Dispositif principal", pgn: "d4 d5 Bf4 {Le fou sort avant e3.} Nf6 e3 {Soutient d4 et ouvre la diagonale f1-a6.} c5 {Meilleur plan noir : attaquer d4.} c3 {Protège d4 : les pions c3, d4 et e3 se soutiennent.} Nc6 Nd2 {Laisse c3 défendu et garde Db3 en réserve.} e6 Ngf3 Bd6 {Propose l'échange du bon fou blanc.} Bg3 {Accepte l'échange seulement en g3 : la colonne h s'ouvrirait pour la tour.} O-O Bd3 {Vise h7. Suite logique : Ce5, puis f4.} b6 Ne5 {Case forte, soutenue par d4 et le fou g3.}" },
    { name: "Contre …Db6", pgn: "d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 {Attaque b2, que le fou c1 ne défend plus.} Qb3 {Réponse standard : propose l'échange.} c4 {Gagne de l'espace et chasse la dame.} Qc2 {La dame reste active ; b2 est défendu.} Nf6 Nd2 {Prépare la poussée b3 contre la chaîne c4-d5.} g6 {Prépare …Ff5.} Ngf3 Bf5 Qc1 {La dame défend toujours b2. Suite : Fe2, O-O, puis b3.}" },
    { name: "Punir …Ff5 trop tôt", trap: true, pgn: "d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3 c4 Qc2 Bf5? {Compte sur la prise en b2, mais d5 n'est défendu par aucun cavalier.} Qxf5! {La dame peut prendre : elle reprendra d5 et c4 avec gain de temps.} Qxb2 {Menace la tour a1.} Qxd5 {Protège a1 indirectement : [Qxa1] permet [Qb5] avec attaque sur b7 et la dame noire enfermée.} Nf6 Qxc4 {Deux pions de plus pour les Blancs.}" },
    { name: "Contre l'Est-indienne", pgn: "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 {Plus sûr que Fd3 : la fourchette …e5-e4 attaquerait le fou d3 et le cavalier f3.} d6 h3 {Case de repli en h2 contre …Ch5.} c5 c3 {Tient d4.} b6 O-O Bb7 a4 {Gagne de l'espace à l'aile dame. a5 suivra.} Nc6 Nbd2 {Développement terminé, aucune faiblesse.}" },
    { name: "Échange précoce en d4", pgn: "d4 d5 Bf4 Nf6 e3 c5 c3 cxd4 {Libère les Blancs : la colonne e s'ouvre en leur faveur.} exd4 {Structure de Carlsbad inversée.} Nc6 Bd3 {Empêche …Ff5.} Bg4 Qb3 {Quitte le clouage et attaque b7.} Qd7 Nd2 e6 Ngf3 {Plan : O-O, Tae1, Ce5.}" },
  ],
},
{
  id: "gambit-dame", name: "Gambit dame", side: "w", level: 2, family: "1. d4",
  summary: "2. c4 attaque d5 par le côté. Le pion n'est pas réellement sacrifié : il se récupère toujours.",
  why: "Tu joues 1. d4 et tu veux des plans stratégiques clairs, utiles pour toute ta progression.",
  ideas: ["Échanger un pion de flanc (c) contre un pion central (d).", "Structure de Carlsbad : attaque de minorité b4-b5 à l'aile dame, ou f3-e4 au centre.", "Contre …dxc4 : e3 et Fxc4 récupèrent le pion ; ne jamais craindre …b5.", "Le fou c8 noir est souvent la mauvaise pièce : ne pas aider à le libérer."],
  lines: [
    { name: "Refusé, variante d'échange", pgn: "d4 d5 c4 {Attaque d5.} e6 {Défend d5 mais enferme le fou c8.} Nc3 Nf6 cxd5 {Fixe la structure de Carlsbad.} exd5 Bg5 {Cloue le cavalier, défenseur de d5.} c6 e3 Be7 Bd3 {Empêche …Ff5.} O-O Qc2 {Contrôle f5 et vise h7.} Nbd7 Nge2 {Laisse le pion f libre pour f3 et e4.} Re8 O-O Nf8 f3 {Prépare e4. Autre plan : Tab1, b4, b5 pour créer une faiblesse en c6.}" },
    { name: "Accepté", pgn: "d4 d5 c4 dxc4 e3 {Ouvre la diagonale du fou vers c4.} Nf6 Bxc4 {Pion récupéré, centre blanc intact.} e6 Nf3 c5 {Attaque d4 : sans ce coup, les Noirs étouffent.} O-O a6 {Prépare …b5.} Bb3 {Anticipe …b5 et garde la diagonale a2-g8.} Nc6 Nc3 {Les Blancs jouent pour d4-d5 ou e3-e4.}" },
    { name: "Punir la défense du pion c4", trap: true, pgn: "d4 d5 c4 dxc4 e3 b5?! {Tente de garder le pion.} a4! {Attaque la base de la chaîne.} c6? {[b4] limitait les dégâts.} axb5 cxb5? {Ouvre la diagonale a8-h1.} Qf3! {Attaque la tour a8 : la diagonale f3-a8 est ouverte.} Nc6 {Limite la perte à une pièce mineure.} Qxc6+ Bd7 {Les Blancs ont une pièce de plus pour un pion.}" },
    { name: "Contre la Slave", pgn: "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 {Les Noirs prennent maintenant que …b5 est soutenu par c6.} a4 {Empêche …b5.} Bf5 {Le fou sort avant …e6 : c'est tout l'intérêt de la Slave.} e3 e6 Bxc4 Bb4 {Contrôle e4.} O-O O-O Qe2 {Prépare e4, la poussée centrale décisive.} Nbd7 e4 {Offert temporairement : après …Fxc3 et …Cxe4, Fa3 donne une forte compensation. Ici …Fg6 est normal.} Bg6 Bd3 {Soutient e4.}" },
    { name: "Piège de l'éléphant", side: "b", trap: true, pgn: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 {Semble laisser d5 en prise.} cxd5 exd5 Nxd5? {Les Blancs croient que le cavalier f6 est cloué.} Nxd5! {Le cavalier prend quand même et abandonne la dame.} Bxd8 Bb4+ {Seule parade : rendre la dame.} Qd2 Bxd2+ Kxd2 Kxd8 {Bilan : les Noirs ont une pièce de plus pour un pion.}" },
  ],
},
{
  id: "catalane", name: "Ouverture catalane", side: "w", level: 3, family: "1. d4",
  summary: "Gambit dame avec le fou en g2 : pression longue sur la diagonale h1-a8, très peu de risque.",
  why: "Tu dépasses 1600 et tu aimes convertir de petits avantages.",
  ideas: ["Le fou g2 pèse sur d5, c6 et b7.", "Si les Noirs prennent en c4, récupérer le pion par Dc2 ou Da4.", "Si les Noirs gardent d5, préparer e4 avec Dc2 et Cbd2.", "Noirs : libérer le fou c8 par …b6 et …Fb7, ou jouer …c5."],
  lines: [
    { name: "Catalane ouverte", pgn: "d4 Nf6 c4 e6 g3 {Prépare le fou g2.} d5 Bg2 Be7 Nf3 O-O O-O dxc4 {Ouvre la diagonale mais gagne un temps.} Qc2 {Récupère c4 sans se presser.} a6 {Menace …b5.} a4 {L'empêche.} Bd7 Qxc4 Bc6 {Oppose le fou à celui de g2.} Bg5 {Pression sur f6 et e7. Avantage d'espace durable.}" },
    { name: "Catalane fermée", pgn: "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O Nbd7 Qc2 {Défend c4 et prépare e4.} c6 Nbd2 {Soutient c4 et e4.} b6 e4 {Poussée thématique : ouvre le centre pour le fou g2.} Bb7 e5 {Gagne de l'espace et chasse le cavalier f6.} Ne8 b3 {Consolide c4 ; Fb2 et Tad1 suivront.}" },
  ],
},
{
  id: "anglaise", name: "Ouverture anglaise", side: "w", level: 3, family: "Flanc",
  summary: "1. c4 contrôle d5 par le côté. Souvent une Sicilienne avec un temps de plus.",
  why: "Tu veux éviter la théorie principale de 1. e4 et 1. d4.",
  ideas: ["Contrôler d5 avec c4, Cc3 et Fg2.", "Expansion à l'aile dame : a3, b4, Tb1.", "Contre …e5, on joue une Sicilienne dragon avec un temps de plus.", "Garder la possibilité de transposer avec d4."],
  lines: [
    { name: "Sicilienne inversée", pgn: "c4 e5 Nc3 Nf6 Nf3 Nc6 g3 {Le fou g2 soutiendra la pression sur d5.} d5 {Ouvre le centre.} cxd5 Nxd5 Bg2 Nb6 {Évite l'échange et surveille c4.} O-O Be7 d3 O-O a3 {Prépare b4 : gain d'espace à l'aile dame.} Be6 b4 {Menace b5, qui chasse le défenseur de e5.}" },
    { name: "Symétrique", pgn: "c4 c5 Nf3 Nf6 Nc3 Nc6 g3 {Prépare g2.} g6 Bg2 Bg7 O-O O-O d4 {Rompt la symétrie en premier : c'est l'avantage du trait.} cxd4 Nxd4 Nxd4 Qxd4 d6 {Menace …Cg4 à la découverte.} Qd3 {Retire la dame de la diagonale du fou g7.} a6 {Prépare …b5.} Bd2 {Développement complet ; c4 est à surveiller.}" },
    { name: "Attaque Mikenas (1… Cf6 et …e6)", pgn: "c4 Nf6 Nc3 e6 e4 {Prend le centre avant que …Fb4 ne soit gênant.} d5 e5 {Chasse le cavalier.} d4 {Contre-attaque le cavalier c3.} exf6 dxc3 bxc3 {Reprend vers le centre.} Qxf6 d4 {Centre mobile et développement facile.} e5 {Rupture nécessaire.} Nf3 Nc6 Bg5 {Développe avec gain de temps sur la dame.} Qg6 d5 {Chasse le cavalier c6 et gagne de l'espace.}" },
  ],
},
{
  id: "sicilienne", name: "Défense sicilienne", side: "b", level: 2, family: "Contre 1. e4",
  summary: "1… c5 échange un pion c contre le pion d blanc : les Noirs obtiennent deux pions centraux contre un et la colonne c.",
  why: "Tu veux jouer pour gagner avec les Noirs dès le premier coup.",
  ideas: ["Noirs : pression sur la colonne c, avance …b5, contre-attaque sur e4.", "Blancs : avance de développement, attaque à l'aile roi (f3, g4 ou f4).", "Roques opposés : c'est la vitesse qui compte. Compter les coups avant de défendre.", "Le sacrifice de qualité …Txc3 est un thème récurrent."],
  lines: [
    { name: "Najdorf, attaque anglaise", pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 {Force Cc3 : le pion c blanc est bloqué.} Nc3 a6 {Contrôle b5 et prépare …e5 et …b5.} Be3 e5 {Chasse le cavalier d4. Le trou en d5 est le prix à payer.} Nb3 Be6 {Surveille d5.} f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5 {Course : les Noirs attaquent sur l'aile dame. …Cb6 vise c4.} g5 b4 {Répond à l'attaque par une attaque : le cavalier c3 est chassé avant que f6 ne tombe.}" },
    { name: "Dragon, attaque yougoslave", pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 {Le fou g7 pèsera sur d4 et c3.} Be3 Bg7 {Ne jamais jouer …Cg4 avant : [Bb5+] gagnerait.} f3 {Empêche …Cg4.} O-O Qd2 Nc6 Bc4 {Freine …d5.} Bd7 O-O-O Rc8 {La colonne c est l'arme principale.} Bb3 Ne5 {Vise c4.} h4 h5 {Freine h5 et l'ouverture de la colonne h.}" },
    { name: "Contre l'Alapin (2. c3)", pgn: "e4 c5 c3 {Prépare d4 en gardant deux pions au centre.} Nf6 {Exploite le fait que Cc3 n'est plus possible.} e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 {Attaque la tête de la chaîne.} Bc4 Nb6 {Gagne un temps sur le fou.} Bb5 dxe5 Nxe5 Bd7 {Neutralise le clouage. Position égale : le pion d4 est isolé.}" },
    { name: "Contre le gambit Morra", pgn: "e4 c5 d4 cxd4 c3 dxc3 {Accepter est correct si le développement suit.} Nxc3 Nc6 Nf3 d6 Bc4 e6 {Limite le fou c4.} O-O Nf6 Qe2 Be7 Rd1 {Vise la dame sur la colonne d.} e5 {Empêche la poussée blanche e5, qui exploiterait la colonne d ouverte.} h3 O-O {Les Noirs ont un pion de plus ; la case d5 et le pion d6 sont à surveiller.}" },
    { name: "Piège sibérien", trap: true, pgn: "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Nf6 O-O Qc7 {La dame regarde h2.} Qe2 Ng4! {Deuxième attaquant de h2.} h3? {Coup réflexe et perdant.} Nd4! {Attaque la dame et le cavalier f3, seul défenseur de h2. Si [Nxd4], [Qh2#].}" },
    { name: "Contre la Sicilienne fermée", pgn: "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 f4 e6 {Prépare …Cge7 et freine f5.} Nf3 Nge7 O-O O-O Be3 Nd4 {Empêche d4 et occupe le centre.} Bf2 Nec6 {Soutient d4. Plan : …Tb8, …b5, …b4.}" },
  ],
},
{
  id: "caro-kann", name: "Défense Caro-Kann", side: "b", level: 1, family: "Contre 1. e4",
  summary: "1… c6 prépare …d5 sans enfermer le fou c8. Structure saine, peu de risques.",
  why: "Tu veux une défense solide contre 1. e4 avec peu de lignes forcées.",
  ideas: ["Sortir le fou c8 en f5 ou g4 avant de jouer …e6.", "Rupture libératrice : …c5.", "Finales souvent favorables : la structure noire n'a pas de faiblesse.", "Blancs : gagner de l'espace par e5 ou h4-h5."],
  lines: [
    { name: "Variante classique", pgn: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 {Sort le fou en attaquant le cavalier.} Ng3 Bg6 h4 {Menace h5 et le gain du fou.} h6 {Donne la case h7.} Nf3 Nd7 {Empêche Ce5.} h5 Bh7 Bd3 Bxd3 Qxd3 e6 {Le fou de cases blanches est échangé, la structure reste intacte.} Bf4 Ngf6 {Suite : …Fe7, …O-O, puis …c5.}" },
    { name: "Variante d'avance", pgn: "e4 c6 d4 d5 e5 Bf5 {Le fou est dehors avant …e6 : différence essentielle avec la Française.} Nf3 e6 Be2 c5 {Attaque la base de la chaîne en d4.} Be3 cxd4 Nxd4 Ne7 {Défend f5 et prépare …Cbc6.} O-O Nbc6 Bb5 a6 {Force une décision. Le jeu noir est actif sur d4 et e5.} Bxc6+ bxc6 {Le pion c soutiendra …c5 et le fou f5 reste fort.}" },
    { name: "Variante d'échange", pgn: "e4 c6 d4 d5 exd5 cxd5 Bd3 {Empêche …Ff5.} Nc6 c3 Nf6 Bf4 Bg4 {Le fou sort de l'autre côté.} Qb3 Qd7 {Défend b7.} Nd2 e6 Ngf3 Bxf3 Nxf3 Bd6 {Échange le fou actif des Blancs. Plan : attaque de minorité …b5-…b4.}" },
    { name: "Attaque Panov", pgn: "e4 c6 d4 d5 exd5 cxd5 c4 {Attaque d5 : la structure devient celle du pion dame isolé.} Nf6 Nc3 e6 Nf3 Bb4 {Cloue le cavalier c3 et contrôle e4.} cxd5 Nxd5 Bd2 Nc6 Bd3 O-O {Plan : bloquer d4 en contrôlant d5, puis échanger les pièces.} O-O Be7 {Le fou revient défendre le roi une fois Fd2 provoqué.}" },
    { name: "Mat à éviter : 5… Cgf6 ??", side: "w", trap: true, pgn: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 {Prépare …Cgf6 sans pions doublés.} Qe2 {Tend un piège : le pion e7 sera cloué.} Ngf6?? {Coup automatique. [Ndf6] ou [e6] étaient nécessaires.} Nd6# {Le pion e7 est cloué sur le roi : il ne peut pas prendre. Mat à l'étouffée.}" },
  ],
},
{
  id: "francaise", name: "Défense française", side: "b", level: 2, family: "Contre 1. e4",
  summary: "1… e6 puis …d5 : les Noirs acceptent moins d'espace et attaquent la chaîne de pions blanche à sa base.",
  why: "Tu aimes les positions fermées et la contre-attaque.",
  ideas: ["Attaquer la base de la chaîne : d4 avec …c5, …Cc6, …Db6, …Cf5.", "Deuxième rupture : …f6 contre e5.", "Le fou c8 est la mauvaise pièce : l'échanger par …b6 et …Fa6, ou l'activer par …Fd7-b5.", "Blancs : attaque à l'aile roi, car leur chaîne pointe vers ce côté."],
  lines: [
    { name: "Variante d'avance", pgn: "e4 e6 d4 d5 e5 c5 {Attaque immédiatement la base d4.} c3 Nc6 Nf3 Qb6 {Troisième pression sur d4, et vise b2.} a3 {Prépare b4.} Nh6 {Vise f5 pour attaquer d4 une quatrième fois.} b4 cxd4 cxd4 Nf5 Bb2 Bd7 {Prépare …Tc8 et …a5. d4 absorbe trois pièces blanches.}" },
    { name: "Variante classique, Steinitz", pgn: "e4 e6 d4 d5 Nc3 Nf6 {Force les Blancs à se décider.} e5 Nfd7 f4 {Soutient e5.} c5 {Attaque d4.} Nf3 Nc6 Be3 cxd4 Nxd4 Bc5 {Pression sur d4 et sur la diagonale g1-a7.} Qd2 O-O O-O-O a6 {Prépare …b5-b4. Roques opposés : la vitesse décide.}" },
    { name: "Variante Tarrasch", pgn: "e4 e6 d4 d5 Nd2 {Évite …Fb4 mais ne met pas de pression sur d5.} c5 exd5 exd5 {Accepte un pion isolé contre des pièces actives.} Ngf3 Nc6 Bb5 Bd6 dxc5 Bxc5 O-O Nge7 Nb3 Bd6 {Le fou garde h2 en vue. Les Noirs ont un jeu de pièces libre ; le pion d5 est à défendre.}" },
    { name: "Variante d'échange", pgn: "e4 e6 d4 d5 exd5 exd5 {Le fou c8 est libéré : les Noirs n'ont plus leur problème habituel.} Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4 {Symétrie complète. Pour jouer le gain, choisir plutôt …Cc6 et …Cge7 avec le grand roque.}" },
    { name: "Dame en d4 perdue", side: "w", trap: true, pgn: "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 {Laisse apparemment le pion d4 en prise.} cxd4 cxd4 Nxd4? {Il fallait d'abord jouer …Fd7.} Nxd4 Qxd4? {Suite logique de l'erreur précédente.} Bb5+ {Échec du fou, qui découvre la dame d1 sur la colonne d : la dame d4 est perdue.}" },
  ],
},
{
  id: "scandinave", name: "Défense scandinave", side: "b", level: 1, family: "Contre 1. e4",
  summary: "1… d5 force le jeu au premier coup : l'adversaire n'a presque aucun choix.",
  why: "Tu veux une réponse à 1. e4 avec très peu de théorie.",
  ideas: ["Structure …c6 et …e6, identique à la Caro-Kann.", "La dame perd un temps, mais le fou c8 sort librement en f5 ou g4.", "La case c7 ou d8 sert de repli à la dame grâce à …c6.", "Blancs : profiter de l'avance de développement avec Cd5 ou d5."],
  lines: [
    { name: "3… Da5", pgn: "e4 d5 exd5 Qxd5 Nc3 {Attaque la dame : un temps gagné.} Qa5 {Cloue virtuellement c3 une fois d4 joué.} d4 Nf6 Nf3 c6 {Case de repli pour la dame et contrôle de d5.} Bc4 Bf5 {Le fou sort avant …e6.} Bd2 {Menace une découverte du cavalier c3.} e6 {Ouvre le repli vers d8.} Nd5 Qd8 {La dame recule, tout est défendu.} Nxf6+ Qxf6 {Position solide : seule b2-c2 compte. Suite : …Cd7, …Fd6, …O-O.}" },
    { name: "Variante moderne 2… Cf6", pgn: "e4 d5 exd5 Nf6 {Récupère le pion avec le cavalier au lieu de la dame.} d4 {[c4] [c6] mène à un gambit dangereux pour les Blancs.} Nxd5 c4 Nb6 Nf3 g6 {Le fou g7 pressera d4.} Nc3 Bg7 Be3 {Soutient d4.} O-O h3 {Empêche …Fg4.} Nc6 {Attaque d4 et prépare …e5.}" },
  ],
},
{
  id: "petrov", name: "Défense russe (Petrov)", side: "b", level: 2, family: "Contre 1. e4",
  summary: "2… Cf6 contre-attaque e4 au lieu de défendre e5. Position symétrique et très solide.",
  why: "Tu réponds 1… e5 et tu veux éviter l'Espagnole et l'Italienne.",
  ideas: ["Toujours chasser le cavalier e5 par …d6 avant de reprendre en e4.", "Le cavalier e4 est l'atout noir : le soutenir par …d5, …Fd6 ou …Fe7.", "Blancs : attaquer e4 avec Te1, c4, Fd3."],
  lines: [
    { name: "Ligne principale", pgn: "e4 e5 Nf3 Nf6 Nxe5 d6 {Coup obligatoire avant de reprendre en e4.} Nf3 Nxe4 d4 d5 {Soutient le cavalier.} Bd3 Nc6 O-O Be7 c4 {Attaque le soutien d5.} Nb4 {Vise le fou d3.} Be2 O-O Nc3 Bf5 {Développement complet, c2 est surveillée.} a3 Nxc3 bxc3 Nc6 {Position équilibrée.}" },
    { name: "3. d4", pgn: "e4 e5 Nf3 Nf6 d4 Nxe4 Bd3 d5 Nxe5 Nd7 {Échange le cavalier actif.} Nxd7 Bxd7 O-O Bd6 {Vise h2.} c4 c6 {Tient d5.} cxd5 cxd5 {Structure symétrique ; le cavalier e4 compense le trait.}" },
    { name: "Piège 3… Cxe4 ?", side: "w", trap: true, pgn: "e4 e5 Nf3 Nf6 Nxe5 Nxe4?! {Copie les Blancs : jouable seulement si l'on connaît la suite exacte.} Qe2 {Attaque le cavalier et ouvre la colonne e.} Nf6?? {Perd la dame. [Qe7] limitait les dégâts à un pion.} Nc6+ {Échec à la découverte de la dame e2, et le cavalier attaque la dame d8.}" },
  ],
},
{
  id: "slave", name: "Défense slave", side: "b", level: 1, family: "Contre 1. d4",
  summary: "2… c6 défend d5 sans enfermer le fou c8. La réponse la plus solide au gambit dame.",
  why: "Tu joues la Caro-Kann contre 1. e4 : les structures sont les mêmes.",
  ideas: ["Défendre d5 avec un pion qui ne bloque pas le fou c8.", "Prendre en c4 au bon moment, après Cc3, pour menacer …b5.", "Sortir le fou en f5 ou g4 avant …e6.", "Rupture : …c5 ou …e5."],
  lines: [
    { name: "Ligne principale", pgn: "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 {Menace …b5 pour garder le pion.} a4 {L'empêche mais affaiblit b4.} Bf5 {Contrôle e4.} e3 e6 Bxc4 Bb4 {Occupe la case affaiblie par a4.} O-O O-O Qe2 Nbd7 e4 Bg6 {Pression sur e4 ; …c5 ou …e5 suivra.}" },
    { name: "Variante d'échange", pgn: "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 Bf4 Bf5 {Symétrie : le fou est dehors, aucun problème.} e3 e6 Bb5 Nd7 {Empêche Ce5, qui attaquerait le cavalier cloué en c6.} O-O Be7 {Position égale. Plan : …O-O, …Tc8, …a6.}" },
    { name: "Slave lente (4. e3)", pgn: "d4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 {Chasse la paire de fous.} Bg6 {Laisse les Blancs prendre : la colonne h s'ouvrira pour la tour.} Nxg6 hxg6 Bd3 Nbd7 O-O Bd6 {La tour h8 vise h2. Compensation claire pour le fou.}" },
  ],
},
{
  id: "nimzo", name: "Défense nimzo-indienne", side: "b", level: 3, family: "Contre 1. d4",
  summary: "3… Fb4 cloue le cavalier c3 et empêche e4. Les Noirs donnent parfois le fou pour abîmer la structure blanche.",
  why: "Tu veux la défense la plus respectée contre 1. d4.",
  ideas: ["Contrôler e4 avec les pièces : Cf6, Fb4, puis …b6 et …Fb7, ou …d5.", "Échanger en c3 crée des pions doublés c3-c4 : attaquer c4 par …Fa6, …Ca5, …Tc8.", "Après l'échange, mettre les pions sur cases noires (…d6, …e5) pour limiter le fou blanc.", "Contre 3. Cf3, jouer l'Ouest-indienne (…b6)."],
  lines: [
    { name: "Système Rubinstein (4. e3)", pgn: "d4 Nf6 c4 e6 Nc3 Bb4 {Cloue le défenseur de e4.} e3 O-O Bd3 d5 {Occupe le centre et bloque e4.} Nf3 c5 {Attaque d4.} O-O dxc4 Bxc4 cxd4 exd4 b6 {Prépare …Fb7. Le pion d4 isolé est la cible.} Bg5 Bb7 {Contrôle d5, la case devant le pion isolé.}" },
    { name: "Variante classique (4. Dc2)", pgn: "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 {Évite les pions doublés et vise e4.} O-O a3 Bxc3+ Qxc3 d5 {Ouvre le jeu avant que la paire de fous ne compte.} Nf3 dxc4 Qxc4 b6 {Le fou b7 contrôlera e4.} Bg5 Ba6 {Attaque la dame et gagne un temps.} Qa4 h6 {Demande au fou de se décider.}" },
    { name: "Ouest-indienne (3. Cf3)", pgn: "d4 Nf6 c4 e6 Nf3 {Évite …Fb4 clouant.} b6 {Vise e4 depuis b7 ou a6.} g3 Ba6 {Attaque c4 tout de suite.} b3 Bb4+ {Provoque Fd2 pour gêner la coordination blanche.} Bd2 Be7 {Le fou d2 occupe une case moins utile que b2.} Bg2 c6 {Prépare …d5.} O-O d5 {Le centre est tenu.}" },
  ],
},
{
  id: "est-indienne", name: "Défense est-indienne", side: "b", level: 3, family: "Contre 1. d4",
  summary: "Les Noirs laissent le centre aux Blancs puis l'attaquent par …e5 ou …c5. Attaque directe sur le roi.",
  why: "Tu veux des parties à deux résultats contre 1. d4.",
  ideas: ["Même dispositif contre tout : …Cf6, …g6, …Fg7, …d6, …O-O.", "Centre fermé par d5 : attaque noire par …f5-f4 et …g5, attaque blanche par c5.", "Ne pas échanger le fou g7 sans raison.", "Compter les temps : le premier arrivé gagne."],
  lines: [
    { name: "Variante classique, Mar del Plata", pgn: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 {Frappe au centre. Prendre en e5 et échanger les dames ne donne rien aux Blancs.} O-O Nc6 {Force une décision.} d5 Ne7 {Le cavalier rejoint l'aile roi.} Ne1 {Prépare Cd3 et c5.} Nd7 {Libère le pion f.} Nd3 f5 {L'attaque commence.} Bd2 Nf6 f3 f4 {Ferme l'aile roi : …g5, …h5, …g4 suivront.}" },
    { name: "Système Sämisch", pgn: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 {Béton sur e4.} O-O Be3 c5 {Offre un pion.} dxc5 dxc5 Qxd8 Rxd8 Bxc5 Nc6 {Compensation : développement et case d4. La prise coûte du temps aux Blancs.}" },
    { name: "Variante du fianchetto", pgn: "d4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 {Soutient …e5.} Nc3 e5 e4 c6 {Contrôle d5 et ouvre la dame vers b6 et a5.} h3 Re8 {Pression sur e4 après …exd4.} Re1 exd4 Nxd4 Nc5 {Attaque e4. Plan : …a5-a4.}" },
    { name: "Attaque des quatre pions", pgn: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 {Centre maximal, mais difficile à tenir.} O-O Nf3 c5 {Attaque immédiatement.} d5 e6 {Deuxième rupture.} Be2 exd5 cxd5 Re8 {Pression sur e4.} e5 dxe5 fxe5 Ng4 {Attaque e5 : le centre blanc est surétendu.}" },
  ],
},
{
  id: "grunfeld", name: "Défense Grünfeld", side: "b", level: 3, family: "Contre 1. d4",
  summary: "3… d5 laisse les Blancs construire un grand centre, puis le bombarde avec …c5 et le fou g7.",
  why: "Tu veux un jeu de pièces actif et tu acceptes la théorie.",
  ideas: ["Pression sur d4 : …c5, …Cc6, …Fg4, fou g7.", "Majorité noire à l'aile dame : atout en finale.", "Blancs : pousser d5 ou attaquer le roi avec h4-h5.", "Le centre blanc est une force s'il avance, une cible s'il s'arrête."],
  lines: [
    { name: "Variante d'échange, Fc4", pgn: "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 {Donne un grand centre… à attaquer.} bxc3 Bg7 Bc4 c5 {Première attaque de d4.} Ne2 {Évite le clouage …Fg4.} Nc6 Be3 O-O O-O Bg4 {Provoque f3.} f3 Na5 {Chasse le fou de la diagonale.} Bd3 cxd4 cxd4 Be6 {Vise c4 et a2.}" },
    { name: "Variante d'échange moderne, Cf3", pgn: "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Be3 Qa5 {Attaque c3, cloué sur le roi e1.} Qd2 O-O Rc1 cxd4 cxd4 Qxd2+ Kxd2 Rd8 {Finale typique : pression sur d4 contre l'activité blanche.}" },
    { name: "Variante russe (Db3)", pgn: "d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Qb3 {Force la décision en d5.} dxc4 Qxc4 O-O e4 a6 {Prépare …b5 pour chasser la dame.} Be2 b5 Qb3 c5 {Rupture énergique avant que le centre n'avance.} dxc5 Be6 {Gagne encore un temps sur la dame.} Qc2 Nbd7 {Récupère c5 avec un jeu actif.}" },
  ],
},
{
  id: "hollandaise", name: "Défense hollandaise", side: "b", level: 2, family: "Contre 1. d4",
  summary: "1… f5 contrôle e4 et prépare une attaque à l'aile roi, au prix d'un roi un peu plus exposé.",
  why: "Tu veux déséquilibrer la partie dès le premier coup contre 1. d4.",
  ideas: ["Stonewall : pions f5-e6-d5-c6, cavalier en e4, attaque par …De8-h5.", "Leningrad : fou g7, rupture …e5.", "Point faible : e5 en Stonewall, la diagonale a2-g8 en Leningrad.", "Blancs : g3 et Fg2 est le dispositif le plus gênant."],
  lines: [
    { name: "Stonewall", pgn: "d4 f5 g3 Nf6 Bg2 e6 Nf3 d5 {Verrouille e4.} O-O Bd6 {Surveille e5.} c4 c6 {Mur complet.} b3 {Prépare Fa3 pour échanger le bon fou noir.} Qe7 {L'empêche.} Bb2 O-O Ne5 b6 {Développe le fou c8 en b7 : c'est la pièce à activer.}" },
    { name: "Leningrad", pgn: "d4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 {Prépare …e5.} Nc3 c6 {Prépare …Dc7 et …e5 en gardant d5.} d5 e5 {Rupture au centre.} dxe6 Bxe6 {Les pièces noires sont actives, d6 est à surveiller.}" },
  ],
},
];
