// Estimation du niveau du joueur : Elo avec facteur K décroissant.
export const expected = (me, opp) => 1 / (1 + 10 ** ((opp - me) / 400));
export const kFactor = (games) => (games < 5 ? 80 : games < 15 ? 50 : games < 40 ? 32 : 20);
export const update = (me, opp, result, games) => Math.max(100, Math.round(me + kFactor(games) * (result - expected(me, opp))));
export const BANDS = [
  [0, "Découverte"], [600, "Débutant"], [1000, "Joueur occasionnel"], [1400, "Joueur de club"], [1800, "Fort joueur de club"], [2100, "Expert"], [2400, "Maître"], [2700, "Grand maître"], [3000, "Élite mondiale"],
];
export const band = (elo) => (BANDS.filter(([m]) => elo >= m).pop() ?? BANDS[0])[1];
