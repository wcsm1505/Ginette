// Pilote UCI minimal pour Stockfish (WASM) sous Node.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { InfoCollector } from "../src/engine/uci-parse.ts";
export class Engine {
  constructor(hash = 32) {
    this.p = spawn(process.execPath, [fileURLToPath(new URL("../public/vendor/stockfish/stockfish-19-lite-single.js", import.meta.url))], { stdio: ["pipe", "pipe", "ignore"] });
    this.buf = ""; this.cb = null; this.multipv = 1;
    this.p.stdout.on("data", (d) => { this.buf += d; let i; while ((i = this.buf.indexOf("\n")) >= 0) { const l = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1); this.cb?.(l); } });
    this.ready = this.wait("uci", "uciok").then(() => this.send("setoption name Hash value " + hash));
  }
  send(s) { this.p.stdin.write(s + "\n"); }
  wait(cmd, token) { return new Promise((ok) => { this.cb = (l) => l.startsWith(token) && ok(); this.send(cmd); }); }
  /** Renvoie [{ uci, score, depth, pv }] triés par rang. */
  async analyse(fen, go, multipv = 1) {
    await this.ready;
    if (multipv !== this.multipv) { this.send("setoption name MultiPV value " + multipv); this.multipv = multipv; }
    this.send("position fen " + fen);
    const info = new InfoCollector();
    return new Promise((ok) => {
      this.cb = (l) => { info.feed(l); if (l.startsWith("bestmove")) ok(info.result()); };
      this.send("go " + go);
    });
  }
  quit() { this.p.stdin.end("quit\n"); this.p.kill(); }
}
