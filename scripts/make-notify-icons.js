// 알리미 앱 아이콘(PNG) 생성기 — 카지노 칩과 구별되는 금색 종 + 빨간 알림 점.
// 사용: node scripts/make-notify-icons.js  → public/notify-icons/
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BG1 = [44, 14, 16], BG2 = [14, 9, 10], G1 = [255, 226, 150], G2 = [196, 136, 44], EDGE = [120, 78, 22], RED = [226, 38, 44], WHITE = [255, 248, 236];

function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(size, px) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; for (let x = 0; x < size; x++) { const i = y * (size * 4 + 1) + 1 + x * 4, p = px(x, y); raw[i] = p[0]; raw[i + 1] = p[1]; raw[i + 2] = p[2]; raw[i + 3] = p[3]; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t); };

// 종 모양 안쪽이면 음수인 거리 (u,v: 가운데 0, 반지름 1 단위)
function bellDist(u, v) {
  const au = Math.abs(u);
  let d = Infinity;
  // 둥근 윗부분
  if (v < -0.2) d = Math.min(d, Math.hypot(u, v + 0.2) - 0.36);
  // 아래로 퍼지는 몸통
  if (v >= -0.2 && v <= 0.32) { const t = (v + 0.2) / 0.52; d = Math.min(d, au - (0.36 + 0.16 * t * t)); }
  // 테두리(입술)
  if (v >= 0.28 && v <= 0.42) d = Math.min(d, au - 0.6 + (Math.abs(v - 0.35) > 0.05 ? (Math.abs(v - 0.35) - 0.05) * 2 : 0));
  // 꼭지
  d = Math.min(d, Math.hypot(u, v + 0.63) - 0.08);
  // 추
  d = Math.min(d, Math.hypot(u, v - 0.52) - 0.11);
  return d;
}

// round: 모서리 둥근 사각형(일반) / false: 꽉 찬 사각형(maskable) · s: 그림 크기 비율
function icon(size, round, s) {
  const SS = 4, c = size / 2, R = size / 2 * s;
  function sample(x, y) {
    const nx = (x - c) / (size / 2), ny = (y - c) / (size / 2);
    if (round) { const r = 0.42, qx = Math.max(Math.abs(nx) - (1 - r), 0), qy = Math.max(Math.abs(ny) - (1 - r), 0); if (Math.hypot(qx, qy) > r) return null; }
    // 배경: 가운데가 밝은 검붉은 원형 그라데이션
    let col = mix(BG1, BG2, Math.hypot(nx, ny + 0.2) / 1.3);
    const u = (x - c) / R, v = (y - c) / R;
    // 은은한 금색 테두리 링
    const rr = Math.hypot(u, v); if (Math.abs(rr - 1.02) < 0.025) col = mix(col, G2, 0.55);
    // 그림자
    if (bellDist(u - 0.03, v - 0.05) < 0) col = mix(col, [0, 0, 0], 0.45);
    const d = bellDist(u, v);
    if (d < 0) {
      const g = mix(G1, G2, (v + 0.7) / 1.3);
      const shine = Math.max(0, 1 - Math.abs(u + 0.18) / 0.08) * (v < 0.25 ? 0.5 : 0); // 왼쪽 하이라이트
      col = mix(g, WHITE, shine);
      if (d > -0.03) col = mix(col, EDGE, 0.6);
    }
    // 빨간 알림 점
    const bd = Math.hypot(u - 0.42, v + 0.46);
    if (bd < 0.25) col = bd < 0.2 ? mix(RED, [255, 90, 90], Math.max(0, -(v + 0.46) / 0.2 - (u - 0.42) / 0.4)) : BG2;
    return col;
  }
  return png(size, (x, y) => {
    const acc = [0, 0, 0]; let n = 0;
    for (let i = 0; i < SS; i++) for (let j = 0; j < SS; j++) { const p = sample(x + (i + 0.5) / SS, y + (j + 0.5) / SS); if (p) { acc[0] += p[0]; acc[1] += p[1]; acc[2] += p[2]; n++; } }
    return n ? [Math.round(acc[0] / n), Math.round(acc[1] / n), Math.round(acc[2] / n), Math.round(255 * n / (SS * SS))] : [0, 0, 0, 0];
  });
}

const out = path.join(__dirname, '..', 'public', 'notify-icons');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon-192.png'), icon(192, true, 0.78));
fs.writeFileSync(path.join(out, 'icon-512.png'), icon(512, true, 0.78));
fs.writeFileSync(path.join(out, 'maskable-512.png'), icon(512, false, 0.6));
fs.writeFileSync(path.join(out, 'apple-touch-icon.png'), icon(180, false, 0.74));
fs.writeFileSync(path.join(out, 'favicon-32.png'), icon(32, true, 0.9));
console.log('notify icons written to', out);
