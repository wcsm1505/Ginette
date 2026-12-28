// Inférence du réseau Maia (format Leela Chess Zero) en JavaScript pur.
//
// Maia (McIlroy-Young, Sen, Kleinberg, Anderson, KDD 2020) est un réseau résiduel entraîné à
// prédire le coup joué par un humain d'un niveau donné, et non le meilleur coup.
// Architecture : convolution d'entrée 3x3 (112 plans -> 64 filtres), 6 blocs résiduels avec
// « squeeze-and-excitation », puis une tête « policy » (80 plans x 64 cases) et une tête « value »
// (victoire / nulle / défaite).

// ---------- Lecture du protobuf (sous-ensemble suffisant pour le format lc0) ----------

type Bytes = Uint8Array;
type Floats = Float32Array;
/** Un champ protobuf : son numéro, puis un entier ou une suite d'octets selon son type. */
type Field = [number, number | Bytes];

function* fields(buf: Bytes): Generator<Field> {
  let p = 0;
  const varint = (): number => {
    let r = 0, m = 1, b: number;
    do { b = buf[p++]; r += (b & 127) * m; m *= 128; } while (b & 128);
    return r;
  };
  while (p < buf.length) {
    const key = varint(), num = Math.floor(key / 8), type = key & 7;
    if (type === 0) yield [num, varint()];
    else if (type === 2) { const n = varint(); yield [num, buf.subarray(p, p + n)]; p += n; }
    else if (type === 5) { yield [num, buf.subarray(p, p + 4)]; p += 4; }
    else if (type === 1) { yield [num, buf.subarray(p, p + 8)]; p += 8; }
    else throw new Error("protobuf : type de champ inconnu " + type);
  }
}
const f32 = (b: Bytes): number => new DataView(b.buffer, b.byteOffset, 4).getFloat32(0, true);

function readLayer(buf: Bytes): Floats {
  let min = 0, max = 0, raw: Bytes = new Uint8Array(0);
  for (const [n, v] of fields(buf)) {
    if (typeof v === "number") continue;
    if (n === 1) min = f32(v); else if (n === 2) max = f32(v); else if (n === 3) raw = v;
  }
  // Codage LINEAR16 : entier non signé 16 bits interpolé entre min et max.
  const out = new Float32Array(raw.length >> 1), k = (max - min) / 65535;
  for (let i = 0; i < out.length; i++) out[i] = (raw[2 * i] | (raw[2 * i + 1] << 8)) * k + min;
  return out;
}
type Reader = (b: Bytes) => unknown;
function readMessage<T>(buf: Bytes, spec: Record<number, [name: string, reader: Reader, repeated?: boolean]>): T {
  const o: Record<string, unknown> = {};
  for (const [n, v] of fields(buf)) {
    const s = spec[n];
    if (!s || typeof v === "number") continue;
    const [name, reader, repeated] = s;
    const val = reader(v);
    if (repeated) ((o[name] ??= []) as unknown[]).push(val); else o[name] = val;
  }
  return o as T;
}
interface ConvWeights { w: Floats; b?: Floats; mean: Floats; varr: Floats; gamma?: Floats; beta?: Floats }
interface SEWeights { w1: Floats; b1: Floats; w2: Floats; b2: Floats }
interface ResWeights { c1: ConvWeights; c2: ConvWeights; se?: SEWeights }
interface Weights { input: ConvWeights; res: ResWeights[]; policy: ConvWeights & { b: Floats }; policy1?: ConvWeights; value: ConvWeights; valW: Floats; valB: Floats; val2W: Floats; val2B: Floats }
const readConv = (b: Bytes) => readMessage<ConvWeights>(b, {
  1: ["w", readLayer], 2: ["b", readLayer], 3: ["mean", readLayer], 4: ["varr", readLayer],
  5: ["gamma", readLayer], 6: ["beta", readLayer],
});
const readSE = (b: Bytes) => readMessage<SEWeights>(b, { 1: ["w1", readLayer], 2: ["b1", readLayer], 3: ["w2", readLayer], 4: ["b2", readLayer] });
const readRes = (b: Bytes) => readMessage<ResWeights>(b, { 1: ["c1", readConv], 2: ["c2", readConv], 3: ["se", readSE] });
const readWeights = (b: Bytes) => readMessage<Weights>(b, {
  1: ["input", readConv], 2: ["res", readRes, true], 3: ["policy", readConv],
  6: ["value", readConv], 7: ["valW", readLayer], 8: ["valB", readLayer], 9: ["val2W", readLayer], 10: ["val2B", readLayer],
  11: ["policy1", readConv],
});

// Fusionne la normalisation par lot dans la convolution : y = (conv(x) - m) / sqrt(v + e) * g + b.
interface Conv { w: Floats; b: Floats; inCh: number; out: number; k: number }
function fold(c: ConvWeights, inCh: number, k: number): Conv {
  const out = c.mean.length, w = new Float32Array(c.w.length), b = new Float32Array(out), per = inCh * k * k;
  if (c.w.length !== out * per) throw new Error("dimensions de convolution inattendues");
  for (let o = 0; o < out; o++) {
    const s = (c.gamma?.length ? c.gamma[o] : 1) / Math.sqrt(c.varr[o] + 1e-5);
    for (let i = o * per; i < (o + 1) * per; i++) w[i] = c.w[i] * s;
    b[o] = ((c.b?.length ? c.b[o] : 0) - c.mean[o]) * s + (c.beta?.length ? c.beta[o] : 0);
  }
  return { w, b, inCh, out, k };
}

// ---------- Opérations ----------

// Convolution 3x3 avec bordure nulle. Les plans sont copiés dans une grille 10x10 bordée de zéros.
function conv3(x: Floats, c: Conv, pad: Floats): Floats {
  const { w, b, inCh, out } = c, y = new Float32Array(out * 64);
  for (let i = 0; i < inCh; i++) {
    let nz = false;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const v = x[i * 64 + r * 8 + f];
      pad[(r + 1) * 10 + f + 1] = v;
      if (v !== 0) nz = true;
    }
    if (!nz) continue;
    for (let o = 0; o < out; o++) {
      const q = (o * inCh + i) * 9;
      const a0 = w[q], a1 = w[q + 1], a2 = w[q + 2], a3 = w[q + 3], a4 = w[q + 4], a5 = w[q + 5], a6 = w[q + 6], a7 = w[q + 7], a8 = w[q + 8];
      let d = o * 64;
      for (let r = 0; r < 80; r += 10) {
        for (let s = r; s < r + 8; s++) {
          y[d++] += a0 * pad[s] + a1 * pad[s + 1] + a2 * pad[s + 2]
            + a3 * pad[s + 10] + a4 * pad[s + 11] + a5 * pad[s + 12]
            + a6 * pad[s + 20] + a7 * pad[s + 21] + a8 * pad[s + 22];
        }
      }
    }
  }
  for (let o = 0; o < out; o++) for (let s = o * 64; s < o * 64 + 64; s++) y[s] += b[o];
  return y;
}
function conv1(x: Floats, c: Conv): Floats {
  const { w, b, inCh, out } = c, y = new Float32Array(out * 64);
  for (let o = 0; o < out; o++) {
    const d = o * 64;
    for (let i = 0; i < inCh; i++) { const a = w[o * inCh + i], e = i * 64; for (let s = 0; s < 64; s++) y[d + s] += a * x[e + s]; }
    for (let s = 0; s < 64; s++) y[d + s] += b[o];
  }
  return y;
}
const relu = (x: Floats): Floats => { for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0; return x; };
function dense(x: Floats, w: Floats, b: Floats): Floats {
  const n = b.length, m = x.length, y = new Float32Array(n);
  for (let o = 0; o < n; o++) { let s = b[o]; const q = o * m; for (let i = 0; i < m; i++) s += w[q + i] * x[i]; y[o] = s; }
  return y;
}
function squeeze(x: Floats, se: SEWeights, ch: number): void {
  const pool = new Float32Array(ch);
  for (let c = 0; c < ch; c++) { let s = 0; for (let i = c * 64; i < c * 64 + 64; i++) s += x[i]; pool[c] = s / 64; }
  const g = dense(relu(dense(pool, se.w1, se.b1)), se.w2, se.b2);
  for (let c = 0; c < ch; c++) {
    const gamma = 1 / (1 + Math.exp(-g[c])), beta = g[ch + c];
    for (let i = c * 64; i < c * 64 + 64; i++) x[i] = x[i] * gamma + beta;
  }
}

export class MaiaNet {
  private readonly ch: number;
  private readonly input: Conv;
  private readonly res: { c1: Conv; c2: Conv; se?: SEWeights }[];
  private readonly policy1: Conv;
  private readonly policy: Conv;
  private readonly value: Conv;
  private readonly weights: Weights;
  private readonly pad = new Float32Array(100);

  /** @param bytes contenu décompressé d'un fichier .pb lc0 */
  constructor(bytes: Bytes) {
    let weights: Weights | null = null;
    for (const [n, v] of fields(bytes)) if (n === 10 && typeof v !== "number") weights = readWeights(v);
    if (!weights) throw new Error("fichier de poids invalide");
    const ch = weights.input.mean.length;
    this.ch = ch;
    this.input = fold(weights.input, 112, 3);
    this.res = weights.res.map((r) => ({ c1: fold(r.c1, ch, 3), c2: fold(r.c2, ch, 3), se: r.se }));
    if (!weights.policy1) throw new Error("tête policy convolutive attendue");
    this.policy1 = fold(weights.policy1, ch, 3);
    this.policy = { w: weights.policy.w, b: weights.policy.b, inCh: ch, out: weights.policy.b.length, k: 3 };
    this.value = fold(weights.value, ch, 1);
    this.weights = weights;
  }
  /** @param x 112 plans de 64 cases ; `logits` : 80 plans de 64 cases ; `value` dans [-1, 1], du point de vue du trait. */
  forward(x: Floats): { logits: Floats; value: number } {
    let h = relu(conv3(x, this.input, this.pad));
    for (const r of this.res) {
      const y = conv3(relu(conv3(h, r.c1, this.pad)), r.c2, this.pad);
      if (r.se) squeeze(y, r.se, this.ch);
      for (let i = 0; i < y.length; i++) y[i] += h[i];
      h = relu(y);
    }
    const logits = conv3(relu(conv3(h, this.policy1, this.pad)), this.policy, this.pad);
    const { valW, valB, val2W, val2B } = this.weights;
    const v = dense(relu(dense(relu(conv1(h, this.value)), valW, valB)), val2W, val2B);
    const m = Math.max(...v), e = Array.from(v, (z) => Math.exp(z - m)); // victoire, nulle, défaite
    const value = (e[0] - e[2]) / (e[0] + e[1] + e[2]);
    return { logits, value };
  }
}
