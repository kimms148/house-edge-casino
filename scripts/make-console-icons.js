// 관리자 콘솔 앱 아이콘(PNG) 생성기 — 남색 바탕에 은색 방패 + 금색 체크. 카지노 칩 · 알리미 종과 구별된다.
// 사용: node scripts/make-console-icons.js  → public/console-icons/
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BG1 = [30, 44, 78], BG2 = [8, 11, 22], S1 = [232, 240, 255], S2 = [120, 140, 178], EDGE = [52, 64, 96], G1 = [255, 226, 150], G2 = [204, 146, 50], WHITE = [255, 255, 255];

function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(size, px) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; for (let x = 0; x < size; x++) { const i = y * (size * 4 + 1) + 1 + x * 4, p = px(x, y); raw[i] = p[0]; raw[i + 1] = p[1]; raw[i + 2] = p[2]; raw[i + 3] = p[3]; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t); };

// 방패 안쪽이면 음수 (u,v: 가운데 0, 반지름 1)
function shieldDist(u, v) {
  const au = Math.abs(u);
  if (v < -0.62) return Math.max(-0.62 - v, au - 0.56);
  if (v <= 0.05) { const w = 0.56 - 0.02 * (v + 0.62); return Math.max(au - w, -1); }
  // 아래로 모이는 곡선
  const t = (v - 0.05) / 0.67; const w = 0.55 * Math.sqrt(Math.max(0, 1 - t * t));
  return v > 0.72 ? v - 0.72 : au - w;
}
// 체크 표시까지의 거리
function segD(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
const checkD = (u, v) => Math.min(segD(u, v, -0.26, 0.0, -0.06, 0.2), segD(u, v, -0.06, 0.2, 0.3, -0.22)) - 0.075;

function icon(size, round, s) {
  const SS = 4, c = size / 2, R = size / 2 * s;
  function sample(x, y) {
    const nx = (x - c) / (size / 2), ny = (y - c) / (size / 2);
    if (round) { const r = 0.42, qx = Math.max(Math.abs(nx) - (1 - r), 0), qy = Math.max(Math.abs(ny) - (1 - r), 0); if (Math.hypot(qx, qy) > r) return null; }
    let col = mix(BG1, BG2, Math.hypot(nx, ny + 0.25) / 1.3);
    const u = (x - c) / R, v = (y - c) / R;
    if (shieldDist(u - 0.04, v - 0.06) < 0) col = mix(col, [0, 0, 0], 0.5);
    const d = shieldDist(u, v);
    if (d < 0) {
      col = mix(S1, S2, (v + 0.7) / 1.5 + (u > 0 ? 0.18 : 0));
      if (d > -0.05) col = mix(col, EDGE, 0.75);
      else if (d > -0.09) col = mix(col, G2, 0.5);
      const cd = checkD(u, v);
      if (cd < 0) col = mix(G1, G2, (v + 0.2) / 0.5);
      else if (cd < 0.03) col = mix(col, [60, 40, 10], 0.6);
    }
    return col;
  }
  return png(size, (x, y) => {
    const acc = [0, 0, 0]; let n = 0;
    for (let i = 0; i < SS; i++) for (let j = 0; j < SS; j++) { const p = sample(x + (i + 0.5) / SS, y + (j + 0.5) / SS); if (p) { acc[0] += p[0]; acc[1] += p[1]; acc[2] += p[2]; n++; } }
    return n ? [Math.round(acc[0] / n), Math.round(acc[1] / n), Math.round(acc[2] / n), Math.round(255 * n / (SS * SS))] : [0, 0, 0, 0];
  });
}

const out = path.join(__dirname, '..', 'public', 'console-icons');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon-192.png'), icon(192, true, 0.78));
fs.writeFileSync(path.join(out, 'icon-512.png'), icon(512, true, 0.78));
fs.writeFileSync(path.join(out, 'maskable-512.png'), icon(512, false, 0.6));
fs.writeFileSync(path.join(out, 'apple-touch-icon.png'), icon(180, false, 0.74));
fs.writeFileSync(path.join(out, 'favicon-32.png'), icon(32, true, 0.9));
console.log('console icons written to', out);
