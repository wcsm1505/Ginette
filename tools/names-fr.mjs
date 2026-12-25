// Traduction française des noms d'ouvertures de la base Lichess (en anglais).
const FAMILY = {
  "Sicilian Defense": "Défense sicilienne", "Ruy Lopez": "Partie espagnole", "French Defense": "Défense française",
  "Queen's Gambit Declined": "Gambit dame refusé", "Queen's Gambit Accepted": "Gambit dame accepté", "Queen's Gambit": "Gambit dame",
  "Italian Game": "Partie italienne", "English Opening": "Ouverture anglaise", "King's Gambit Accepted": "Gambit roi accepté",
  "King's Gambit Declined": "Gambit roi refusé", "King's Gambit": "Gambit roi", "King's Indian Defense": "Défense est-indienne",
  "Caro-Kann Defense": "Défense Caro-Kann", "Nimzo-Indian Defense": "Défense nimzo-indienne", "Queen's Pawn Game": "Partie du pion dame",
  "Semi-Slav Defense": "Défense semi-slave", "Semi-Slav Defense Accepted": "Défense semi-slave acceptée", "Dutch Defense": "Défense hollandaise",
  "Benoni Defense": "Défense Benoni", "Grünfeld Defense": "Défense Grünfeld", "Queen's Indian Defense": "Défense ouest-indienne",
  "Alekhine Defense": "Défense Alekhine", "Scotch Game": "Partie écossaise", "Indian Defense": "Défense indienne", "Slav Defense": "Défense slave",
  "Petrov's Defense": "Défense russe (Petrov)", "Four Knights Game": "Partie des quatre cavaliers", "Zukertort Opening": "Ouverture Zukertort",
  "Scandinavian Defense": "Défense scandinave", "Philidor Defense": "Défense Philidor", "Réti Opening": "Ouverture Réti",
  "Nimzowitsch Defense": "Défense Nimzowitsch", "Vienna Game": "Partie viennoise", "Bishop's Opening": "Ouverture du fou",
  "Modern Defense": "Défense moderne", "King's Pawn Game": "Partie du pion roi", "King's Pawn Opening": "Ouverture du pion roi", "Catalan Opening": "Ouverture catalane",
  "Pirc Defense": "Défense Pirc", "Bird Opening": "Ouverture Bird", "Tarrasch Defense": "Défense Tarrasch", "Polish Opening": "Ouverture polonaise",
  "Neo-Grünfeld Defense": "Défense néo-Grünfeld", "Bogo-Indian Defense": "Défense bogo-indienne", "King's Indian Attack": "Attaque est-indienne",
  "Hungarian Opening": "Ouverture hongroise", "Grob Opening": "Ouverture Grob", "Nimzo-Larsen Attack": "Attaque Nimzo-Larsen",
  "Center Game": "Partie du centre", "Center Game Accepted": "Partie du centre acceptée", "Latvian Gambit": "Gambit letton", "Latvian Gambit Accepted": "Gambit letton accepté",
  "Ponziani Opening": "Ouverture Ponziani", "Old Indian Defense": "Défense vieille-indienne", "Rat Defense": "Défense du rat", "Trompowsky Attack": "Attaque Trompowsky",
  "Englund Gambit": "Gambit Englund", "Three Knights Opening": "Partie des trois cavaliers", "London System": "Système de Londres", "Colle System": "Système Colle",
  "Torre Attack": "Attaque Torre", "Danish Gambit": "Gambit danois", "Danish Gambit Accepted": "Gambit danois accepté", "Danish Gambit Declined": "Gambit danois refusé",
  "Elephant Gambit": "Gambit éléphant", "Portuguese Opening": "Ouverture portugaise", "King's Knight Opening": "Ouverture du cavalier roi", "English Defense": "Défense anglaise",
  "Benko Gambit": "Gambit Benko (Volga)", "Budapest Defense": "Gambit de Budapest", "Rapport-Jobava System": "Système Jobava-Londres", "Blumenfeld Countergambit": "Contre-gambit Blumenfeld",
  "Lion Defense": "Défense du lion", "Hippopotamus Defense": "Défense hippopotame", "Yusupov-Rubinstein System": "Système Yusupov-Rubinstein", "St. George Defense": "Défense Saint-Georges",
  "Vienna Gambit": "Gambit viennois", "Vienna Gambit, with Max Lange Defense": "Gambit viennois, défense Max Lange", "Mexican Defense": "Défense mexicaine", "Polish Defense": "Défense polonaise", "Irish Gambit": "Gambit irlandais", "Queen's Indian Accelerated": "Défense ouest-indienne accélérée",
};
const PIECES = { N: "C", B: "F", R: "T", Q: "D", K: "R" };
export const sanFr = (s) => s.replace(/[NBRQK]/g, (c) => PIECES[c]);
const WORD = {
  "Main Line": "ligne principale", "Exchange Variation": "variante d'échange", "Advance Variation": "variante d'avance", "Classical Variation": "variante classique",
  "Classical Defense": "défense classique", "Classical": "classique", "Modern Variation": "variante moderne", "Open": "ouverte", "Closed": "fermée", "Open Variation": "variante ouverte",
  "Closed Variation": "variante fermée", "Berlin Defense": "défense berlinoise", "Two Knights Defense": "défense des deux cavaliers", "Dragon Variation": "variante du Dragon",
  "Accelerated Dragon": "Dragon accéléré", "Hyperaccelerated Dragon": "Dragon hyperaccéléré", "Winawer Variation": "variante Winawer", "Fried Liver Attack": "attaque Fegatello (foie frit)",
  "Fried Liver": "Fegatello (foie frit)", "Four Knights Variation": "variante des quatre cavaliers", "Two Knights Variation": "variante des deux cavaliers", "Giuoco Piano": "Giuoco Piano",
  "Giuoco Pianissimo": "Giuoco Pianissimo", "Four Pawns Attack": "attaque des quatre pions", "Fianchetto Variation": "variante du fianchetto", "Symmetrical Variation": "variante symétrique",
  "Three Knights Variation": "variante des trois cavaliers", "Poisoned Pawn Variation": "variante du pion empoisonné", "English Attack": "attaque anglaise", "Yugoslav Attack": "attaque yougoslave",
  "Orthodox Defense": "défense orthodoxe", "Knight Attack": "attaque du cavalier", "Scotch Gambit": "gambit écossais", "Old Variation": "ancienne variante", "Normal Variation": "variante normale",
  "Normal Defense": "défense normale", "Fantasy Variation": "variante Fantasy", "Italian Variation": "variante italienne", "Spanish Variation": "variante espagnole", "Marshall Attack": "attaque Marshall",
  "Delayed Alapin": "Alapin différée", "King's English Variation": "variante sicilienne inversée", "Anglo-Indian Defense": "défense anglo-indienne", "London System": "système de Londres",
  "Scheveningen Variation": "variante de Scheveningue", "Petrosian Variation": "variante Petrossian", "Declined": "refusé", "Accepted": "accepté", "Smith-Morra Gambit": "gambit Morra",
  "Smith-Morra Gambit Accepted": "gambit Morra accepté", "Smith-Morra Gambit Declined": "gambit Morra refusé", "Kan Variation": "variante Kan (Paulsen)", "King's Indian Attack": "attaque est-indienne",
  "Queen's Knight Variation": "variante du cavalier dame", "Czech Variation": "variante tchèque", "Dutch Variation": "variante hollandaise", "Hungarian Defense": "défense hongroise",
};
const KIND = [
  [/^(.+) Gambit Accepted$/, "gambit $1 accepté"], [/^(.+) Gambit Declined$/, "gambit $1 refusé"], [/^(.+) Countergambit$/, "contre-gambit $1"], [/^(.+) Gambit$/, "gambit $1"],
  [/^(.+) Variation$/, "variante $1"], [/^(.+) Attack$/, "attaque $1"], [/^(.+) Defense$/, "défense $1"], [/^(.+) System$/, "système $1"], [/^(.+) Line$/, "ligne $1"],
  [/^(.+) Formation$/, "formation $1"], [/^(.+) Trap$/, "piège $1"], [/^(.+) Opening$/, "ouverture $1"], [/^(.+) Game$/, "partie $1"], [/^(.+) Setup$/, "dispositif $1"],
  [/^(.+) Counterattack$/, "contre-attaque $1"], [/^(.+) Mate$/, "mat $1"],
];
const both = (x) => [x, x], ADJ = {
  Modern: both("moderne"), Classical: both("classique"), Old: ["ancien", "ancienne"], Quiet: both("calme"), Double: both("double"), Polish: ["polonais", "polonaise"], English: ["anglais", "anglaise"],
  French: ["français", "française"], Russian: both("russe"), Hungarian: ["hongrois", "hongroise"], Spanish: ["espagnol", "espagnole"], Scotch: ["écossais", "écossaise"], Dutch: ["hollandais", "hollandaise"],
  Swedish: ["suédois", "suédoise"], Norwegian: ["norvégien", "norvégienne"], Danish: ["danois", "danoise"], Hybrid: both("hybride"), Reversed: ["inversé", "inversée"], Symmetrical: both("symétrique"),
  Vienna: ["viennois", "viennoise"], Center: ["du centre", "du centre"], Central: ["central", "centrale"], Bishop: both("du fou"), Knight: both("du cavalier"), Pawn: both("du pion"), Queen: both("de la dame"), King: both("du roi"),
  "Wayward Queen": both("Parham"), "Bishop's": both("du fou"), "Three Pawns": both("des trois pions"), "Two Pawns": both("des deux pions"), Wing: both("de l'aile"), Snake: both("du serpent"), Lion: both("du lion"), Spike: both("Spike"),
  Hedgehog: both("du hérisson"), Dragon: both("du Dragon"), Exchange: both("d'échange"), Positional: ["positionnel", "positionnelle"], Sharp: ["tranchant", "tranchante"], Early: ["précoce", "précoce"], Delayed: ["différé", "différée"], Deferred: ["différé", "différée"],
};
function part(p) {
  p = p.trim();
  if (WORD[p]) return WORD[p];
  const w = p.match(/^with (.+)$/);
  if (w) return "avec " + sanFr(w[1]);
  if (/^(\d+\.+)?\s*[NBRQKO]?[a-h]?x?[a-h]?[1-8]?/.test(p) && /\d/.test(p)) return sanFr(p);
  if (/ Main Line$/.test(p)) return `ligne principale (${p.slice(0, -10)})`;
  for (const [re, to] of KIND) if (re.test(p)) {
    // Un adjectif seul est accordé et placé après le nom : « Modern Line » → « ligne moderne ».
    const t = to.replace("$1", "").trim(), a = ADJ[p.match(re)[1]]; if (a) return t.replace(/^(\S+)/, `$1 ${a[/^(gambit|contre-gambit|système|piège|mat|dispositif)/.test(t) ? 0 : 1]}`);
    return p.replace(re, to);
  }
  return p;
}
export function nameFr(en) {
  let [fam, ...rest] = en.split(": "); rest = rest.join(": ");
  const [head, ...tail] = fam.split(", ");
  let out = FAMILY[head] ?? part(head).replace(/^./, (c) => c.toUpperCase());
  const parts = [...tail, ...(rest ? rest.split(", ") : [])].map(part);
  return parts.length ? out + "\u00a0: " + parts.join(", ") : out;
}
