// Tìm hộp va chạm của Đà Nẵng chỉ chứa cán cờ (bỏ cán khỏi hình thì hộp thành vật tàng hình chặn đạn).
// Hộp còn dính lan can, tường, ghe… thì giữ. Chạy lại khi nhập lại map (import-mesh-map.mjs), khoảng 25 giây:
//   node scripts/flag-pole-boxes.mjs → src/world/maps/flagPoleBoxes.json
import fs from 'node:fs';
import { createServer } from 'vite';
import { glbTris } from './lib/glbTris.mjs';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { hiddenPoles, onPole } = await server.ssrLoadModule('/src/world/wallFlags.ts');
await server.close();
const map = JSON.parse(fs.readFileSync('src/world/maps/daNang.json', 'utf8'));
const T = glbTris('public/assets/map/map_da_nang.glb').filter((t) => !t.path.includes('col_') && t.mat !== 'flag');
const poles = hiddenPoles('da_nang', map.flags);
const isPole = T.map(({ p }) => poles.some((f) => Math.abs(p[0] - f.top[0]) < 8 && Math.abs(p[2] - f.top[2]) < 8 && [0, 3, 6].every((k) => onPole(f, p[k], p[k + 1], p[k + 2]))));

/** Diện tích phần tam giác p nằm trong hộp b. */
function clip(p, b) {
  let P = [p.slice(0, 3), p.slice(3, 6), p.slice(6, 9)];
  for (let a = 0; a < 3; a++) for (const [s, v] of [[1, b[a]], [-1, -b[a + 3]]]) {
    const N = [];
    for (let i = 0; i < P.length; i++) {
      const A = P[i], B = P[(i + 1) % P.length], da = s * A[a] - v, db = s * B[a] - v;
      if (da >= 0) N.push(A);
      if (da * db < 0) { const t = da / (da - db); N.push(A.map((x, k) => x + (B[k] - x) * t)); }
    }
    P = N;
    if (P.length < 3) return 0;
  }
  const S = [0, 0, 0];
  for (let i = 1; i + 1 < P.length; i++) {
    const u = P[i].map((x, k) => x - P[0][k]), w = P[i + 1].map((x, k) => x - P[0][k]);
    S[0] += u[1] * w[2] - u[2] * w[1]; S[1] += u[2] * w[0] - u[0] * w[2]; S[2] += u[0] * w[1] - u[1] * w[0];
  }
  return Math.hypot(...S) / 2;
}
const out = [];
for (const c of map.colliders) {
  const b = [...c.min, ...c.max];
  if (c.type === 'boundary' || c.type === 'wade') continue;
  if (!poles.some((f) => f.top[0] > b[0] - 3 && f.top[0] < b[3] + 3 && f.top[2] > b[2] - 3 && f.top[2] < b[5] + 3)) continue;
  let pole = 0, rest = 0;
  for (let i = 0; i < T.length && rest < 1e-4; i++) {
    const p = T[i].p;
    if ([0, 1, 2].some((k) => Math.max(p[k], p[k + 3], p[k + 6]) < b[k] || Math.min(p[k], p[k + 3], p[k + 6]) > b[k + 3])) continue;
    const a = clip(p, b);
    if (isPole[i]) pole += a; else rest += a;
  }
  if (pole > 1e-5 && rest < 1e-4) out.push(b);
}
fs.writeFileSync('src/world/maps/flagPoleBoxes.json', '[\n' + out.map((b) => JSON.stringify(b)).join(',\n') + '\n]\n');
console.log(`${poles.length} cán, ${isPole.filter(Boolean).length} tam giác, ${out.length} hộp chỉ chứa cán`);
