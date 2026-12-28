// Lecture des lignes « info » UCI, commune au navigateur et à Node.
export class InfoCollector {
  constructor() { this.lines = []; }
  feed(l) {
    if (/ (lower|upper)bound /.test(l)) return;
    const m = l.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)$/);
    if (m) this.lines[m[2] - 1] = { depth: +m[1], score: { [m[3]]: +m[4] }, uci: m[5].split(" ", 1)[0], pv: m[5].trim().split(" ") };
  }
  /** Lignes triées ; en cas d'arrêt en cours d'itération, un même coup peut figurer deux fois : on garde le plus profond. */
  result() {
    const seen = new Set();
    return this.lines.filter(Boolean).filter((l) => !seen.has(l.uci) && seen.add(l.uci));
  }
}
