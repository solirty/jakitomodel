// Rysuje build/icon.png (512x512): jasny sześcian z bursztynową orbitą kamery na ciemnym, zaokrąglonym kwadracie.
import {writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';

const S = 512;
const px = Buffer.alloc(S * S * 4);
const set = (x, y, [r, g, b], a) => {
  const i = (y * S + x) * 4;
  const k = a / 255;
  px[i] = Math.round(px[i] * (1 - k) + r * k);
  px[i + 1] = Math.round(px[i + 1] * (1 - k) + g * k);
  px[i + 2] = Math.round(px[i + 2] * (1 - k) + b * k);
  px[i + 3] = Math.max(px[i + 3], a);
};
const inRounded = (x, y, x0, y0, x1, y1, r) => {
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return Math.hypot(x - cx, y - cy) <= r;
};
// tło
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  let cover = 0;
  for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) cover += inRounded(x + ox, y + oy, 16, 16, 496, 496, 104) ? 0.25 : 0;
  if (cover) set(x, y, [28, 27, 26], Math.round(255 * cover));
}
// sześcian w rzucie izometrycznym: górna ściana bursztynowa, boczne w dwóch odcieniach szarości
const inPoly = (x, y, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const fill = (pts, color) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
    let cover = 0;
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) cover += inPoly(x + ox, y + oy, pts) ? 0.25 : 0;
    if (cover) set(x, y, color, Math.round(255 * cover));
  }
};
const cx = S / 2, cy = S / 2 + 6, r = 138, k = 0.5;
const top = [cx, cy - r], left = [cx - r * Math.cos(Math.PI / 6), cy - r * k], right = [cx + r * Math.cos(Math.PI / 6), cy - r * k];
const mid = [cx, cy], bl = [left[0], left[1] + r], br = [right[0], right[1] + r], bottom = [cx, cy + r];
const g = 5; // szczelina między ścianami

// orbita: pochylona elipsa wokół sześcianu, jak tor kamery w podglądzie.
// Tylna połowa idzie przed sześcianem (zasłoni ją bryła), przednia po nim.
const AMBER = [240, 163, 94];
const ring = {cx, cy: cy + 4, rx: 206, ry: 62, tilt: -0.32, w: 19};
const ringAt = (x, y, front) => {
  const dx = x - ring.cx, dy = y - ring.cy;
  const c = Math.cos(-ring.tilt), s = Math.sin(-ring.tilt);
  const u = dx * c - dy * s, v = dx * s + dy * c;
  // odległość od elipsy w przybliżeniu: różnica promienia znormalizowanego razy promień lokalny
  const t = Math.atan2(v / ring.ry, u / ring.rx);
  const ex = ring.rx * Math.cos(t), ey = ring.ry * Math.sin(t);
  const d = Math.hypot(u - ex, v - ey);
  const isFront = Math.sin(t) > 0;
  return d <= ring.w / 2 && isFront === front;
};
const stroke = front => {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let cover = 0;
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) cover += ringAt(x + ox, y + oy, front) ? 0.25 : 0;
    if (cover) set(x, y, front ? AMBER : [150, 98, 54], Math.round(255 * cover));
  }
};
stroke(false);
fill([[top[0], top[1] + g], [right[0] - g, right[1]], [mid[0], mid[1] - g], [left[0] + g, left[1]]], [226, 222, 215]);
fill([[left[0], left[1] + g], [mid[0] - g, mid[1] + g / 2], [bottom[0] - g, bottom[1] - g / 2], [bl[0], bl[1] - g]], [150, 146, 140]);
fill([[mid[0] + g, mid[1] + g / 2], [right[0], right[1] + g], [br[0], br[1] - g], [bottom[0] + g, bottom[1] - g / 2]], [96, 93, 89]);
stroke(true);

// PNG
const crcTable = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
writeFileSync(new URL('./icon.png', import.meta.url), Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
]));
console.log('build/icon.png');
