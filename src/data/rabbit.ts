// Paroles du Lapin blanc, le guide. react : ce qu'il dit quand on ouvre un menu ; first : l'explication de la première visite.
export interface Section {
  name: string;
  react: string[];
  first: string;
}
export type SectionId = "jouer" | "tactique" | "ouvertures" | "finales" | "livres" | "progres" | "parties";
export const RABBIT: Record<SectionId, Section> = {
  jouer: { name: "Jouer", react: ["Jouer ! La pratique est essentielle pour maîtriser son art.", "Une partie ? Bonne idée. On n'apprend rien sans jouer.", "En avant ! Regarde ce que chaque coup adverse attaque."], first: "Choisis un adversaire. Le nombre à côté de son nom est son niveau. Pendant la partie, il commente tes coups, et la barre sous l'échiquier les note." },
  tactique: { name: "Tactique", react: ["Ah, la tactique ! Il faut s'entraîner, encore et encore.", "La tactique décide la plupart des parties. Au travail !", "Échecs, prises, menaces. Toujours dans cet ordre !"], first: "La Reine rouge te montre un motif. Ensuite, tu résous dix positions tirées de vraies parties. Chaque réussite vaut 2 points sur 20." },
  ouvertures: { name: "Ouvertures", react: ["Les ouvertures ! Sors tes pièces, et vite !", "Bien commencer, c'est du temps gagné. J'adore gagner du temps.", "Centre, développement, roque. Je te le répète chaque jour."], first: "La Duchesse joue une ligne avec toi et explique chaque coup. Puis tu la rejoues de mémoire, sans elle." },
  finales: { name: "Finales", react: ["Les finales ! Peu de pièces, aucune place pour l'erreur.", "Ici, le roi sort et se bat.", "Savoir finir, c'est savoir gagner."], first: "Humpty Dumpty te montre la méthode. Ensuite, tu joues la même position contre Stockfish, qui ne se trompe pas." },
  livres: { name: "Vieux livres", react: ["Les vieux livres ! La Chenille les a tous lus.", "Capablanca, Morphy, Greco… Ils jouaient très bien sans ordinateur.", "Chut ! La Chenille lit."], first: "La Chenille te pose une position tirée d'un livre ancien. Tu joues, elle répond. Aucun texte à lire avant de commencer." },
  parties: { name: "Parties", react: ["Tes parties ! Relis d'abord la dernière.", "Une partie perdue apprend plus qu'une partie gagnée.", "Cherche le premier mauvais coup. Le reste en découle."], first: "Chaque partie jouée est gardée ici au format PGN. Ouvre-en une : je te montre où elle a basculé." },
  progres: { name: "Bulletin", react: ["Ton bulletin ! Voyons ces notes.", "Les chiffres ne sont jamais en retard, eux."], first: "Une note sur 20 par matière, calculée d'après ce que tu as réellement joué. En dessous, ce qu'il faut travailler d'abord." },
};
export const HELLO = {
  first: ["Oh là là ! Tu arrives juste à temps. Je suis le Lapin blanc, et je suis ton guide.", "Ouvre une section : je t'explique ce qu'on y fait. Sinon, suis mon programme."],
  morning: "Bonjour ! Le matin, on calcule mieux.", day: "Te voilà ! Vite, ma montre avance.", evening: "Bonsoir ! Encore un peu de temps avant minuit.", night: "Si tard ? Une seule chose, alors, et au lit !",
  done: "Programme terminé ! Je n'ai jamais été aussi à l'heure.", half: "Tu avances bien. Il reste ceci.", game: (n: string) => `Ta partie contre ${n} t'attend.`,
};
