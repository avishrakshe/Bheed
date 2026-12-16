/**
 * Writes the website's QR code (public/qr/app.svg): a static SVG, made here with no outside
 * service or package, that opens the site's /app/ download page on a phone.
 *
 *   node scripts/qr.mjs [url] [out.svg]
 *
 * Run it again whenever the website's address changes. Before writing, the script decodes its
 * own output (format bits, Reed-Solomon check of every block, payload) and refuses to save a code
 * that does not read back as the URL.
 *
 * The encoder follows ISO/IEC 18004: byte mode, error correction level M, versions 1-10.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const URL_ = process.argv[2] ?? 'https://main.d1wb2qr7fuqyh3.amplifyapp.com/#download';
const OUT = resolve(process.argv[3] ?? join(here, '..', 'public', 'qr', 'download.svg'));

// ---------- Tables (ISO/IEC 18004, Table 9) ----------
/** Per version: [ec codewords per block, group 1 blocks, data per block, group 2 blocks, data per block]. */
const EC_M = [
  null,
  [10, 1, 16, 0, 0],
  [16, 1, 28, 0, 0],
  [26, 1, 44, 0, 0],
  [18, 2, 32, 0, 0],
  [24, 2, 43, 0, 0],
  [16, 4, 27, 0, 0],
  [18, 4, 31, 0, 0],
  [22, 2, 38, 2, 39],
  [22, 3, 36, 2, 37],
  [26, 4, 43, 1, 44],
];
const ALIGN = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];
const EC_LEVEL_BITS = 0; // M

// ---------- GF(256) with the QR polynomial x^8 + x^4 + x^3 + x^2 + 1 ----------
const EXP = new Array(512);
const LOG = new Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

/** Error correction codewords: the remainder of data * x^n divided by the generator. */
function rsEncode(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(gen.length + 1).fill(0);
    gen.forEach((c, j) => {
      next[j] ^= c;
      next[j + 1] ^= mul(c, EXP[i]);
    });
    gen = next;
  }
  const rem = new Array(n).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    for (let j = 0; j < n; j++) rem[j] ^= mul(gen[j + 1], factor);
  }
  return rem;
}

// ---------- Layout ----------
function blocksFor(version) {
  const [ec, b1, d1, b2, d2] = EC_M[version];
  return { ec, sizes: [...Array(b1).fill(d1), ...Array(b2).fill(d2)] };
}

/** The function patterns (finders, timing, alignment, format and version areas) of a version. */
function functionMap(version) {
  const size = version * 4 + 17;
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const dark = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, d) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    fn[y][x] = true;
    dark[y][x] = d;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ]) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
  }
  const pos = ALIGN[version];
  pos.forEach((ay, i) =>
    pos.forEach((ax, j) => {
      const last = pos.length - 1;
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }),
  );
  // Reserve the format areas (filled in later; they skip the timing modules) and the dark module.
  for (const copy of formatPositions(size)) copy.forEach(([x, y]) => set(x, y, false));
  set(8, size - 8, true);
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, bit);
      set(b, a, bit);
    }
  }
  return { size, fn, dark };
}

function versionBits(version) {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

function formatBits(mask) {
  const data = (EC_LEVEL_BITS << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

/** The 15 format bit positions of both copies, as [x, y], bit 0 first. */
function formatPositions(size) {
  const a = [];
  const b = [];
  for (let i = 0; i <= 5; i++) a.push([8, i]);
  a.push([8, 7], [8, 8], [7, 8]);
  for (let i = 9; i < 15; i++) a.push([14 - i, 8]);
  for (let i = 0; i < 8; i++) b.push([size - 1 - i, 8]);
  for (let i = 8; i < 15; i++) b.push([8, size - 15 + i]);
  return [a, b];
}

/** The order data bits fill the matrix: two-column zigzag from the bottom right. */
function dataOrder(size, fn) {
  const order = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!fn[y][x]) order.push([x, y]);
      }
    }
  }
  return order;
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** ISO penalty score: lower reads more reliably. */
function penalty(m) {
  const size = m.length;
  let score = 0;
  const lines = [];
  for (let i = 0; i < size; i++) {
    lines.push(m[i]);
    lines.push(m.map((row) => row[i]));
  }
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    const s = line.map((d) => (d ? 1 : 0)).join('');
    for (const pat of ['10111010000', '00001011101']) {
      let at = s.indexOf(pat);
      while (at >= 0) {
        score += 40;
        at = s.indexOf(pat, at + 1);
      }
    }
  }
  for (let y = 0; y < size - 1; y++)
    for (let x = 0; x < size - 1; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
    }
  const darkCount = m.flat().filter(Boolean).length;
  score += 10 * Math.floor(Math.abs((darkCount * 100) / (size * size) - 50) / 5);
  return score;
}

// ---------- Encode ----------
function encode(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let version = 1;
  for (; version <= 10; version++) {
    const { sizes } = blocksFor(version);
    const capacity = sizes.reduce((a, b) => a + b, 0) * 8;
    if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= capacity) break;
  }
  if (version > 10) throw new Error('URL too long for this encoder (versions 1-10).');
  const { ec, sizes } = blocksFor(version);
  const dataLen = sizes.reduce((a, b) => a + b, 0);

  const bits = [];
  const put = (value, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  put(0b0100, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, dataLen * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < dataLen; pad ^= 0xec ^ 0x11) data.push(pad);

  // Split into blocks, add error correction, interleave.
  const blocks = [];
  let k = 0;
  for (const n of sizes) {
    const d = data.slice(k, k + n);
    k += n;
    blocks.push({ d, e: rsEncode(d, ec) });
  }
  const codewords = [];
  const maxData = Math.max(...sizes);
  for (let i = 0; i < maxData; i++) blocks.forEach((b) => i < b.d.length && codewords.push(b.d[i]));
  for (let i = 0; i < ec; i++) blocks.forEach((b) => codewords.push(b.e[i]));

  const { size, fn, dark } = functionMap(version);
  const order = dataOrder(size, fn);
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const m = dark.map((row) => row.slice());
    order.forEach(([x, y], i) => {
      const bit = i < codewords.length * 8 ? (codewords[i >>> 3] >>> (7 - (i & 7))) & 1 : 0;
      m[y][x] = (bit === 1) !== MASKS[mask](x, y);
    });
    const f = formatBits(mask);
    for (const copy of formatPositions(size))
      copy.forEach(([x, y], i) => {
        m[y][x] = ((f >>> i) & 1) === 1;
      });
    const score = penalty(m);
    if (!best || score < best.score) best = { m, score, mask };
  }
  return { version, size, matrix: best.m, mask: best.mask };
}

// ---------- Decode (the check) ----------
function decode(m) {
  const size = m.length;
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 1 || version > 10) throw new Error('bad size');
  const [a, b] = formatPositions(size);
  const read = (copy) => copy.reduce((v, [x, y], i) => v | ((m[y][x] ? 1 : 0) << i), 0);
  const fa = read(a);
  if (fa !== read(b)) throw new Error('format copies differ');
  const mask = [...Array(8).keys()].find((k) => formatBits(k) === fa);
  if (mask === undefined) throw new Error('format bits are not a valid level-M codeword');

  const { fn } = functionMap(version);
  const order = dataOrder(size, fn);
  const { ec, sizes } = blocksFor(version);
  const total = sizes.reduce((s, n) => s + n + ec, 0);
  const raw = new Array(total).fill(0);
  order.slice(0, total * 8).forEach(([x, y], i) => {
    const bit = m[y][x] !== MASKS[mask](x, y) ? 1 : 0;
    raw[i >>> 3] |= bit << (7 - (i & 7));
  });

  // De-interleave and check every block: all syndromes must be zero.
  const blocks = sizes.map((n) => ({ n, cw: [] }));
  let k = 0;
  const maxData = Math.max(...sizes);
  for (let i = 0; i < maxData; i++) blocks.forEach((bl) => i < bl.n && bl.cw.push(raw[k++]));
  for (let i = 0; i < ec; i++) blocks.forEach((bl) => bl.cw.push(raw[k++]));
  for (const bl of blocks) {
    for (let i = 0; i < ec; i++) {
      let s = 0;
      for (const c of bl.cw) s = mul(s, EXP[i]) ^ c;
      if (s !== 0) throw new Error('Reed-Solomon check failed');
    }
  }
  const data = blocks.flatMap((bl) => bl.cw.slice(0, bl.n));
  const bits = data.flatMap((byte) => [...Array(8)].map((_, i) => (byte >>> (7 - i)) & 1));
  const take = (n) => parseInt(bits.splice(0, n).join(''), 2);
  if (take(4) !== 0b0100) throw new Error('not byte mode');
  const len = take(version < 10 ? 8 : 16);
  const bytes = [...Array(len)].map(() => take(8));
  return new TextDecoder().decode(new Uint8Array(bytes));
}

// ---------- SVG ----------
function svg(matrix, title) {
  const q = 4;
  const n = matrix.length + q * 2;
  let d = '';
  matrix.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) d += `M${x + q} ${y + q}h1v1h-1z`;
    }),
  );
  const esc = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img"><title>${esc}</title><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#12100e"/></svg>\n`;
}

const { version, matrix, mask } = encode(URL_);
const back = decode(matrix);
if (back !== URL_) throw new Error(`QR check failed: decoded "${back}"`);
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, svg(matrix, `QR code: ${URL_}`));
console.log(`QR version ${version}-M, mask ${mask}, decodes back to ${back}\nWrote ${OUT}`);
