// Worker : charge les poids Maia à la demande et calcule les probabilités humaines.
import { MaiaNet } from "../core/maia-net.js";
import { encode } from "../core/maia-encode.js";
const nets = new Map();
async function load(level) {
  const res = await fetch(new URL(`../../vendor/maia/maia-${level}.pb.gz`, import.meta.url));
  if (!res.ok) throw new Error("poids Maia introuvables");
  let buf = new Uint8Array(await res.arrayBuffer());
  // Certains serveurs décompressent déjà le .gz : on ne décompresse que si la signature gzip est présente.
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return new MaiaNet(buf);
}
self.onmessage = async ({ data: { id, level, fens } }) => {
  try {
    if (!nets.has(level)) nets.set(level, load(level));
    const net = await nets.get(level);
    self.postMessage({ id, ...(fens ? net.forward(encode(fens)) : {}) });
  } catch (e) { nets.delete(level); self.postMessage({ id, error: String(e) }); }
};
