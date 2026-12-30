// Dò thế đại kiếm của Hộ Vệ (SWORD trong src/game/infection/grip.ts) cho lưỡi đi đúng cung mong muốn mà cổ tay vẫn trong tầm khớp người thật:
// node scripts/guardian-sword-fit.mjs <fp|tp> <light|lightL|heavy|e> [số vòng] [hạt giống] → in một dòng JSON {view, kind, cost, move, worst}. Không sửa tệp nào.
import { createServer } from 'vite';
const [view, kind, rounds = '5000', start = '7'] = process.argv.slice(2);
const server = await createServer({ server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const T = await server.ssrLoadModule('three'), G = await server.ssrLoadModule('/src/game/infection/grip.ts'), C = await server.ssrLoadModule('/src/game/infection/creature.ts'), V = await server.ssrLoadModule('/src/game/infection/vmCreature.ts');
const { SWORD, SHOULDER, JOINT, GRIP, gripSword, handMatrix, wristOf } = G, [sx, sy, sz] = SHOULDER[view], left = kind === 'lightL', DEG = Math.PI / 180;
const v3 = (a) => new T.Vector3(...a), mir = (p) => (left ? [-p[0], p[1], p[2]] : p);
// Cung mong muốn, hệ mô hình (x+ trái, y lên, z+ trước): mặt chém `side`, góc đầu → cuối (độ, 0 là chĩa thẳng trước), chỗ bàn tay ở đầu / giữa / cuối
const GOAL = {
  fp: { light: { side: [-0.74, 0.67, 0], arc: [112, -80], hand: [[-0.3, -0.06, 0.34], [-0.02, -0.24, 0.48], [0.3, -0.42, 0.34]] }, heavy: { side: [-0.1, 0.99, 0], arc: [118, -60], hand: [[-0.12, -0.02, 0.4], [-0.02, -0.16, 0.54], [0.02, -0.5, 0.42]] }, e: { side: [-0.99, 0.12, 0], arc: [120, -110], hand: [[-0.38, -0.22, 0.26], [0, -0.26, 0.52], [0.38, -0.3, 0.26]] } },
  tp: { light: { side: [-0.76, 0.65, 0], arc: [125, -75], hand: [[-0.24, 0.24, 0.24], [-0.02, 0.04, 0.45], [0.26, -0.25, 0.3]] }, heavy: { side: [0, 1, 0], arc: [150, -50], hand: [[0, 0.42, 0.12], [0, 0.15, 0.5], [0, -0.35, 0.45]] }, e: { side: [-0.99, 0.1, 0], arc: [125, -115], hand: [[-0.34, 0.02, 0.15], [0, -0.04, 0.5], [0.34, -0.06, 0.15]] } },
}[view][left ? 'light' : kind], side = v3(mir(GOAL.side)).normalize(), hands = GOAL.hand.map((h) => v3(mir(h))), F = v3([0, 0, 1]);
const flags = { heavy: kind === 'heavy', skill: kind === 'e', arm: left ? 'L' : 'R' }, HIT = 0.42;
const rot = (r) => new T.Matrix4().makeRotationFromEuler(new T.Euler(...r));
function hand(sw, g) {   // bàn tay phải trong hệ mắt / hệ ngực, đã tính thân vặn
  const H = handMatrix(g.R, [-sx, sy, sz]);
  if (view === 'fp') return new T.Matrix4().makeRotationY(Math.PI).multiply(V.heroRoot('guardian', sw)).multiply(H);
  const p = C.creaturePose({ form: 'guardian', time: 0, step: 0, run: 0, air: false, pitch: 0, swing: sw, cast: 0, guard: false, seed: 0 });
  return new T.Matrix4().makeTranslation(0, -0.2, 0).multiply(rot(p.Spine)).multiply(new T.Matrix4().makeTranslation(0, 0.2, 0)).multiply(rot(p.Chest)).multiply(H);
}
const { from, to } = C.BEAT, ks = [];
for (let i = 1; i <= 5; i++) ks.push((HIT * from * i) / 6);
for (let i = 0; i <= 14; i++) ks.push(HIT * (from + ((to - from) * i) / 14));
for (let i = 1; i <= 8; i++) ks.push(HIT * to + ((1 - HIT * to) * i) / 9);
const M = SWORD[view].moves, X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), P = new T.Vector3();
let worst;
function cost(m) {
  M[kind] = m; let c = 0; worst = { dev: 0, flex: 0, twist: 0, slip: 0, off: 0 };
  for (const k of ks) {
    const sw = { k, hit: HIT, ...flags }, g = gripSword(C.swordPose(view, sw, 0), view);
    for (const s of ['R', 'L']) { const w = wristOf(g[s]); for (const j of ['dev', 'flex', 'twist']) { const o = Math.max(0, JOINT[j][0] - w[j], w[j] - JOINT[j][1]); worst[j] = Math.max(worst[j], o); c += (o / 3) ** 2 * 2; } }
    const a = new T.Vector3(0, -GRIP.palm, -GRIP.gap).applyMatrix4(handMatrix(g.R, [-sx, sy, sz])).distanceTo(new T.Vector3(0, -GRIP.palm, 0).applyMatrix4(handMatrix(g.L, [sx, sy, sz])));
    worst.slip = Math.max(worst.slip, a); c += (Math.max(0, a - 0.012) / 0.01) ** 2;
    if (view === 'fp') {   // khuỷu và cẳng tay không choán màn hình (góc nhìn dọc 60°, 16:9)
      const root = V.heroRoot('guardian', sw);
      for (const [s, x] of [['R', -sx], ['L', sx]]) {
        const e = new T.Vector3(0, -GRIP.upper, 0).applyEuler(new T.Euler(...g[s].u)).add(new T.Vector3(x, sy, sz)), w = new T.Vector3().setFromMatrixPosition(handMatrix(g[s], [x, sy, sz]));
        const p = new T.Vector3(x, sy + 0.1, sz).applyMatrix4(root), pd = Math.max(0.08, -p.z);
        if (p.z < 0) c += (Math.min(1.5, Math.max(0, p.y / (pd * 0.577) + 1.1)) / 0.3) ** 2;   // giáp vai
        for (const [f, top, gain] of [[0, -1.45, 1.6], [0.35, -1.1, 1.8], [0.7, -0.72, 1.2]]) {
          const q = e.clone().lerp(w, f).applyMatrix4(root), d = Math.max(0.08, -q.z), nx = Math.abs(q.x / (d * 1.026)), ny = q.y / (d * 0.577);
          if (q.z < 0.05 && nx < 1.4) c += (Math.min(1.5, Math.max(0, ny - top)) / 0.5) ** 2 * gain * 0.6 * Math.min(1, (1.4 - nx) / 0.4);
        }
      }
    }
    if (k < HIT * from - 1e-9 || k > HIT * to + 1e-9) continue;
    const t = Math.min(1, C.strikeForce(sw, G.POWER[kind])), th = (GOAL.arc[0] + (GOAL.arc[1] - GOAL.arc[0]) * t) * DEG;
    const want = F.clone().multiplyScalar(Math.cos(th)).addScaledVector(side, Math.sin(th)), spine = side.clone().multiplyScalar(Math.cos(th)).addScaledVector(F, -Math.sin(th));
    hand(sw, g).extractBasis(X, Y, Z); P.setFromMatrixPosition(hand(sw, g));
    const off = Z.angleTo(want) / DEG; worst.off = Math.max(worst.off, off); c += (off / 16) ** 2 + (Y.angleTo(spine) / DEG / 30) ** 2 * 0.6;
    const h = t < 0.5 ? hands[0].clone().lerp(hands[1], t * 2) : hands[1].clone().lerp(hands[2], t * 2 - 1);
    c += (P.distanceTo(h) / 0.14) ** 2 * 0.7;
  }
  return c;
}
const flat = (m) => [...m.up.at, m.up.tip, m.up.lean, ...m.down.at, m.down.tip, m.down.lean, m.reach, ...m.body.up, ...m.body.down];
const make = (a) => ({ up: { at: a.slice(0, 3), tip: a[3], lean: a[4] }, down: { at: a.slice(5, 8), tip: a[8], lean: a[9] }, reach: a[10], body: { up: a.slice(11, 14), down: a.slice(14, 17) } });
const yaw = kind === 'e' ? 1 : 0.7, B = view === 'fp' ? [0.4, yaw, 0.25] : [0.62, yaw * 1.05, 0.2], lim = (a) => a.map((v, i) => (i === 10 ? Math.min(0.16, Math.max(0, v)) : i > 10 ? Math.min(B[(i - 11) % 3], Math.max(-B[(i - 11) % 3], v)) : v));
const STEP = [0.06, 0.06, 0.06, 0.3, 0.3, 0.06, 0.06, 0.06, 0.3, 0.3, 0.04, 0.12, 0.2, 0.08, 0.12, 0.2, 0.08];
let seed = +start; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, gauss = () => rnd() + rnd() + rnd() - 1.5;
let best = lim(flat(M[kind])), bc = cost(make(best)), cur = best, cc = bc;
for (let i = 0, n = +rounds; i < n; i++) {
  const h = 1 - i / n, one = rnd() < 0.5, pick = Math.floor(rnd() * STEP.length), a = lim(cur.map((v, j) => (one && j !== pick ? v : v + gauss() * STEP[j] * (0.06 + h) * (one ? 1.4 : 0.35)))), c = cost(make(a));
  if (c < cc || rnd() < Math.exp((cc - c) / (0.02 + 1.5 * h * h))) { cur = a; cc = c; }
  if (c < bc) { best = a; bc = c; }
}
const r = make(best.map((v) => +v.toFixed(3))), final = cost(r);
console.log(JSON.stringify({ view, kind, cost: +final.toFixed(2), worst: Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toFixed(3)])), move: r }));
await server.close();
