// Minimal geometric app icon for Still Here? (still-here):
// deep forest green canvas, warm paper photo frame, available dot and crossed sold dot.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}
function blend(base, top, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const br = (base >> 16) & 255, bg = (base >> 8) & 255, bb = base & 255;
  const tr = (top >> 16) & 255, tg = (top >> 8) & 255, tb = top & 255;
  const r = Math.round(br * (1 - a) + tr * a);
  const g = Math.round(bg * (1 - a) + tg * a);
  const b = Math.round(bb * (1 - a) + tb * a);
  return (r << 16) | (g << 8) | b;
}
function distSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}
function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

const BG = 0x345747;
const PAPER = 0xf5f3ec;
const AMBER = 0xd49b4b;
const SOLD_RING = 0x8ea398;

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n * 0.5, cy = n * 0.5;
  const stroke = n * 0.044;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5, py = y + 0.5;
      let col = BG;

      // Outer rounded photo frame
      const frame = Math.abs(roundedRectSDF(px, py, cx, cy, n * 0.30, n * 0.25, n * 0.065));
      if (frame < stroke * 0.5 + 1) {
        col = blend(col, PAPER, Math.max(0, Math.min(1, stroke * 0.5 + 0.5 - frame)));
      }

      // Inner card divider hints (2 photo-card silhouettes)
      const c1 = Math.abs(roundedRectSDF(px, py, n * 0.37, n * 0.45, n * 0.085, n * 0.11, n * 0.02));
      const c2 = Math.abs(roundedRectSDF(px, py, n * 0.63, n * 0.55, n * 0.085, n * 0.11, n * 0.02));
      if (c1 < stroke * 0.24 + 1) col = blend(col, SOLD_RING, 0.32 * Math.max(0, Math.min(1, stroke * 0.24 + 0.5 - c1)));
      if (c2 < stroke * 0.24 + 1) col = blend(col, SOLD_RING, 0.32 * Math.max(0, Math.min(1, stroke * 0.24 + 0.5 - c2)));

      // Top-left dot: available (solid warm paper circle)
      const d1 = Math.hypot(px - n * 0.37, py - n * 0.45) - n * 0.088;
      if (d1 < 1) col = blend(col, PAPER, Math.max(0, Math.min(1, 0.5 - d1)));

      // Subtle center check-dot inside available circle
      const d1Inner = Math.hypot(px - n * 0.37, py - n * 0.45) - n * 0.028;
      if (d1Inner < 1) col = blend(col, BG, Math.max(0, Math.min(1, 0.5 - d1Inner)));

      // Bottom-right dot: reserved/accent amber dot
      const d2 = Math.hypot(px - n * 0.63, py - n * 0.55) - n * 0.088;
      if (d2 < 1) col = blend(col, AMBER, Math.max(0, Math.min(1, 0.5 - d2)));

      // Clean thin cross on bottom-right dot representing marked/sold status toggle
      const crossLen = n * 0.036;
      const dx1 = distSegment(px, py, n * 0.63 - crossLen, n * 0.55 - crossLen, n * 0.63 + crossLen, n * 0.55 + crossLen);
      const dx2 = distSegment(px, py, n * 0.63 + crossLen, n * 0.55 - crossLen, n * 0.63 - crossLen, n * 0.55 + crossLen);
      const cross = Math.min(dx1, dx2) - n * 0.015;
      if (cross < 1) col = blend(col, BG, Math.max(0, Math.min(1, 0.5 - cross)));

      data.writeUIntBE(col, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
