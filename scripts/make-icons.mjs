// Generates the PWA icons (procedural "cosmic web" emblem) as PNGs with no dependencies.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

function png(w, h, rgba) {
  const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcT[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function draw(S, maskable) {
  const px = Buffer.alloc(S * S * 4);
  let seed = 42; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const nodes = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + rnd() * 0.4, r = i === 0 ? 0 : 0.18 + rnd() * 0.17; return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a), i === 0 ? 1 : 0.4 + rnd() * 0.4]; });
  const edges = []; nodes.forEach((a, i) => nodes.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.33) edges.push([a, b]); }));
  const R = maskable ? 0.5 : 0.47;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S, v = (y + 0.5) / S, d = Math.hypot(u - 0.5, v - 0.5);
    let r = 0, g = 0, b = 0, a = 0;
    if (maskable || d < R) {
      a = 255;
      const t = Math.min(1, d / 0.7);
      r = 6 + 20 * (1 - t); g = 10 + 14 * (1 - t); b = 26 + 40 * (1 - t);
      let glow = 0;
      for (const [p, q] of edges) { const dx = q[0] - p[0], dy = q[1] - p[1]; const s = Math.max(0, Math.min(1, ((u - p[0]) * dx + (v - p[1]) * dy) / (dx * dx + dy * dy))); const dd = Math.hypot(u - p[0] - s * dx, v - p[1] - s * dy); glow += Math.exp(-((dd / 0.012) ** 2)) * 0.55; }
      let knot = 0; for (const [nx, ny, m] of nodes) knot += m * Math.exp(-((Math.hypot(u - nx, v - ny) / (0.03 + 0.03 * m)) ** 2));
      r += 102 * glow + 255 * knot; g += 224 * glow + 200 * knot; b += 255 * glow + 120 * knot;
      if (!maskable && d > R - 0.012) { r = r * 0.5 + 60; g = g * 0.5 + 110; b = b * 0.5 + 160; }
    }
    const o = 4 * (y * S + x); px[o] = Math.min(255, r); px[o + 1] = Math.min(255, g); px[o + 2] = Math.min(255, b); px[o + 3] = a;
  }
  return png(S, S, px);
}
mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', draw(192, false));
writeFileSync('public/icons/icon-512.png', draw(512, false));
writeFileSync('public/icons/maskable-512.png', draw(512, true));
writeFileSync('public/icons/apple-touch-icon.png', draw(180, true));
console.log('icons written');
