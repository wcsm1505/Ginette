// Extrait de puzzles.json l'exemple de chaque chapitre de tactique : la leçon s'ouvre ainsi sans attendre toute la base.
import fs from "node:fs"; import { CHAPTERS } from "../src/data/tactics.ts";
const by = new Map(JSON.parse(fs.readFileSync(new URL("../public/data/puzzles.json", import.meta.url))).puzzles.map((p) => [p[0], p]));
fs.writeFileSync(new URL("../src/data/examples.ts", import.meta.url), `// Généré par tools/build-examples.mjs : chapitre -> [position, coups] du problème Lichess cité en exemple.\nexport const EXAMPLES: Record<string, [fen: string, moves: string]> = {\n${CHAPTERS.map((c) => { const p = by.get(c.ex); return `  ${JSON.stringify(c.id)}: ${JSON.stringify([p[1], p[2]])},`; }).join("\n")}\n};\n`);
