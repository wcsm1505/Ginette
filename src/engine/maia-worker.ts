// Worker : charge les poids Maia à la demande et calcule les probabilités humaines.
import { MaiaNet } from "../core/maia-net.ts";
import { encode } from "../core/maia-encode.ts";

export interface MaiaRequest { id: number; level: number; url: string; fens: string[] | null }
export interface MaiaReply { id: number; logits?: Float32Array; value?: number; error?: string }

const nets = new Map<number, Promise<MaiaNet>>();
async function load(url: string): Promise<MaiaNet> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("poids Maia introuvables");
  let buf = new Uint8Array(await res.arrayBuffer());
  // Certains serveurs décompressent déjà le .gz : on ne décompresse que si la signature gzip est présente.
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return new MaiaNet(buf);
}
const reply = (message: MaiaReply) => self.postMessage(message);
self.onmessage = async ({ data: { id, level, fens, url } }: MessageEvent<MaiaRequest>) => {
  try {
    let loading = nets.get(level);
    if (!loading) nets.set(level, (loading = load(url)));
    const net = await loading;
    reply({ id, ...(fens ? net.forward(encode(fens)) : {}) });
  } catch (e) { nets.delete(level); reply({ id, error: String(e) }); }
};
