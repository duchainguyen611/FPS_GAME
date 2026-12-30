// Dò thế tay từng nhát cào của quái vật (RAKES trong src/game/infection/rake.ts): đầu vuốt đi đúng cung, quét hết màn hình, khớp vẫn trong tầm người thật.
// node scripts/beast-rake-fit.mjs <fp|tp> <nhát,nhát|all> [số vòng] [số hạt giống] [hạt giống đầu] → in một dòng JSON mỗi nhát. Không sửa tệp nào.
import { createServer } from 'vite';
const [view, which = 'all', rounds = '9000', seeds = '6', first = '1'] = process.argv.slice(2);
const server = await createServer({ server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const T = await server.ssrLoadModule('three'), { RAKE_CUTS, RAKE_JOINT: J } = await server.ssrLoadModule('/src/game/infection/rake.ts');
const DEG = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z), two = { cross: 1, chop: 1, scissor: 1, lift: 1, rip: 1 }, FP = view === 'fp';
// Đường đầu vuốt tay phải (x+ trái, y lên, z+ trước) ở đầu / giữa / cuối: góc nhìn thứ nhất tính từ mắt, người thứ ba tính từ ngực
const GOAL = (FP ? {
  slash: [[-0.56, 0.3, 0.6], [0.06, 0.1, 0.8], [0.54, -0.3, 0.58]], swat: [[-0.38, 0.32, 0.6], [-0.02, 0.1, 0.82], [0.2, -0.32, 0.62]], wide: [[-0.62, 0.06, 0.56], [0, 0.08, 0.82], [0.62, -0.14, 0.54]],
  rise: [[-0.5, -0.3, 0.6], [0.02, -0.08, 0.82], [0.46, 0.28, 0.62]], cross: [[-0.58, 0.3, 0.56], [-0.36, 0.1, 0.78], [-0.2, -0.27, 0.68]], chop: [[-0.3, 0.34, 0.56], [-0.25, 0.12, 0.8], [-0.2, -0.32, 0.68]],
  scissor: [[-0.62, 0.05, 0.54], [-0.38, 0.08, 0.76], [-0.13, -0.05, 0.8]], lift: [[-0.24, -0.32, 0.62], [-0.2, -0.06, 0.82], [-0.32, 0.3, 0.62]], rip: [[-0.13, -0.02, 0.72], [-0.38, 0.04, 0.76], [-0.66, 0.02, 0.52]],
} : {
  slash: [[-0.52, 0.8, 0.3], [-0.02, 0.2, 0.92], [0.5, -0.42, 0.5]], swat: [[-0.3, 0.92, 0.3], [-0.12, 0.26, 0.94], [0.1, -0.5, 0.6]], wide: [[-0.9, 0.2, 0.15], [0, 0.1, 0.96], [0.75, -0.02, 0.4]],
  rise: [[-0.5, -0.6, 0.3], [-0.05, 0.02, 0.92], [0.36, 0.68, 0.55]], cross: [[-0.6, 0.8, 0.28], [-0.36, 0.2, 0.88], [-0.17, -0.42, 0.62]], chop: [[-0.2, 0.96, 0.25], [-0.2, 0.26, 0.94], [-0.18, -0.52, 0.6]],
  scissor: [[-0.92, 0.18, 0.15], [-0.5, 0.1, 0.82], [-0.17, 0.02, 0.9]], lift: [[-0.32, -0.62, 0.4], [-0.24, 0.04, 0.92], [-0.32, 0.78, 0.5]], rip: [[-0.17, 0.1, 0.7], [-0.45, 0.14, 0.84], [-0.92, 0.26, 0.2]],
});
// Góc nhìn thứ nhất: vai và cỡ vuốt mỗi chủng một khác nên thử cả hai đầu
const { FP: STAND } = await server.ssrLoadModule('/src/game/infection/vmCreature.ts'), { RAKE, CLAW_TIP } = await server.ssrLoadModule('/src/game/infection/rake.ts');
/** Góc nhìn thứ nhất: vai và vuốt thật của đúng những chủng dùng nhát này (tay trái soi gương). */
const buildOf = (cut) => {
  if (!FP) return [{ tip: V(0, -0.34, -0.15), sh: V(-0.19, 0.2, 0) }];
  const all = Object.entries(RAKE).flatMap(([form, r]) => [...r.light, ...r.heavy].filter((x) => x.cut === cut).flatMap((x) => x.arms.map((s) => { const P = STAND[form], [x0, y, z] = (s === 'L' && P.atL) || P.at; return { key: `${form}${s}`, tip: V(...CLAW_TIP[form][s]), sh: V(-x0, y, z + 0.12) }; })));
  const far = new Map(all.map((b) => [`${b.sh.toArray()}${b.tip.toArray()}`, b])); return [...far.values()];
};
let BUILD = [];
const K = FP ? 0.82 : 1, HUNCH = FP ? 0 : 0.22;
const E = new T.Euler(), m4 = (r, y) => new T.Matrix4().makeRotationFromEuler(E.set(r[0], r[1], r[2], 'XYZ')).multiply(new T.Matrix4().makeTranslation(0, y, 0)), rot = (x, y, z, o = 'XYZ') => new T.Matrix4().makeRotationFromEuler(new T.Euler(x, y, z, o));
const lerp = (a, b, t) => a + (b - a) * t;
function frame(a, t, { tip, sh: SH }) {   // a: up u3 l2 h2 (xoay, nghiêng) | down … | reach | body up3 | body down3 | dời vai up3 | dời vai down3
  const g = (i) => lerp(a[i], a[i + 7], t), B = [0, 1, 2].map((i) => lerp(a[15 + i], a[18 + i], t));
  const u = [g(0), g(1), g(2)], l = [Math.min(-0.06, g(3) + a[14] * Math.sin(Math.PI * t)), g(4), 0], h = [g(5), 0, g(6)];
  const root = FP ? new T.Matrix4().makeTranslation(...[0, 1, 2].map((i) => lerp(a[21 + i], a[24 + i], t))).multiply(rot(B[0], B[1], B[2], 'YXZ')) : new T.Matrix4().makeTranslation(0, -0.2, 0).multiply(rot((HUNCH + B[0]) * 0.45, B[1] * 0.4, 0)).multiply(new T.Matrix4().makeTranslation(0, 0.2, 0)).multiply(rot((HUNCH + B[0]) * 0.55, B[1] * 0.6, B[2]));
  const S = root.clone().multiply(new T.Matrix4().makeTranslation(SH.x, SH.y, SH.z)).multiply(new T.Matrix4().makeScale(K, K, K)), U = S.clone().multiply(m4(u, -0.3)), W = U.clone().multiply(m4(l, -0.27)), H = W.clone().multiply(m4(h, 0));
  return { u, l, h, S, U, W, H, tip: tip.clone().applyMatrix4(H) };
}
const N = 12, over = (v, [a, b]) => Math.max(0, a - v, v - b), X = V(), Y = V(), Z = V(), q = new T.Quaternion();
function cost(a, cut, detail) {
  const G = GOAL[cut].map((p) => V(...p)), c1 = G[1].clone().multiplyScalar(2).addScaledVector(G[0], -0.5).addScaledVector(G[2], -0.5), path = (t) => G[0].clone().multiplyScalar((1 - t) ** 2).addScaledVector(c1, 2 * t * (1 - t)).addScaledVector(G[2], t * t);
  let c = 0; const w = { off: 0, palm: 0, joint: 0, arm: 0 };
  for (const b of BUILD) for (let i = 0; i <= N; i++) {
    const t = i / N, f = frame(a, t, b), want = path(t), vel = path(Math.min(1, t + 0.05)).sub(path(Math.max(0, t - 0.05))).normalize(), off = f.tip.distanceTo(want);
    c += (off / 0.1) ** 2; w.off = Math.max(w.off, off);
    f.H.extractBasis(X, Y, Z);
    const palm = Z.normalize().negate().angleTo(vel) / DEG, spread = 90 - Math.abs(X.normalize().angleTo(vel) / DEG - 90);
    w.palm = Math.max(w.palm, palm); c += (palm / 55) ** 2 * (cut === 'rip' ? 0.25 : 0.8) + Math.max(0, 50 - (90 - spread)) ** 2 / 900;
    const out = Y.normalize().negate(), reach = want.clone().sub(V().setFromMatrixPosition(f.S)).normalize(); c += (Math.max(0, out.angleTo(reach) / DEG - 45) / 25) ** 2;
    // Khớp
    q.setFromEuler(E.set(f.u[0], f.u[1], f.u[2], 'XYZ')); let tw = 2 * Math.atan2(q.y, q.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI;
    const j = over(f.l[0] / DEG, J.elbow) + over(f.l[1] / DEG, J.twist) + over(f.h[0] / DEG, J.flex) + over(f.h[2] / DEG, J.dev) + over(tw / DEG, [-80, 80]); w.joint = Math.max(w.joint, j); c += (j / 3) ** 2 * 2;
    const back = V(0, -1, 0).applyQuaternion(q); c += (Math.max(0, -back.z - 0.35) / 0.2) ** 2;
    const el = V().setFromMatrixPosition(f.U), wr = V().setFromMatrixPosition(f.W), sh = V().setFromMatrixPosition(f.S);
    if (FP) for (const [p, r, gain] of [[sh, 0.075, 6], [sh.clone().lerp(el, 0.5), 0.07, 4], [el, 0.05, 1.6]]) {   // vai và bắp tay phải nằm ngoài khung hình, khuỷu chỉ ló ở mép
      const d = Math.max(0.05, p.z), side = 1 + r / (d * 1.026) - Math.abs(p.x / (d * 1.026)), low = p.y / (d * 0.577) + 1 + r / (d * 0.577), seen = Math.min(side, low);
      if (p.z > 0.02 && seen > 0) { w.arm = Math.max(w.arm, p === el ? 0 : seen); c += (Math.min(1.5, seen) / 0.25) ** 2 * gain; }
    } else for (const p of [el, wr, el.clone().lerp(wr, 0.5)]) {   // tay không xuyên ngực, đầu
      const body = Math.hypot(p.x, p.z * 1.15), head = Math.hypot(p.x, p.y - 0.42, p.z - 0.06);
      if (p.y < 0.28) c += (Math.max(0, 0.3 - body) / 0.05) ** 2; c += (Math.max(0, 0.24 - head) / 0.05) ** 2;
    }
  }
  for (const b of BUILD) for (let i = 0; i <= N; i++) {   // nhìn như tay của chính mình: cổ tay không gãy gập, cẳng tay đi từ dưới lên chứ không chìa ngang từ mép màn hình
    const f = frame(a, i / N, b), bend = Math.acos(Math.cos(f.h[0]) * Math.cos(f.h[2])) / DEG, el = V().setFromMatrixPosition(f.U), wr = V().setFromMatrixPosition(f.W);
    w.bend = Math.max(w.bend ?? 0, bend); c += (Math.max(0, bend - 44) / 8) ** 2;
    if (FP && wr.z > 0.12 && Math.abs(wr.x / wr.z) < 1.1 && Math.abs(wr.y / wr.z) < 0.66) {
      if (el.z < 0.12) el.lerp(wr, (0.12 - el.z) / (wr.z - el.z));
      const slope = Math.atan2(wr.y / wr.z - el.y / el.z, Math.abs(wr.x / wr.z - el.x / el.z)) / DEG; w.slope = Math.min(w.slope ?? 90, slope); c += (Math.max(0, 42 - slope) / 12) ** 2;
    }
    if (two[cut]) { const mid = Math.max(wr.x + 0.03, f.tip.x); w.near = Math.max(w.near ?? -9, mid); c += (Math.max(0, mid + (cut === 'cross' && FP ? 0.18 : 0.12)) / 0.025) ** 2; }   // tay nào ở bên người nấy, không vượt qua giữa nên không bao giờ đan vào nhau
    if (cut === 'chop' || cut === 'lift' || cut === 'cross') { const o = f.tip.clone().sub(wr).normalize(); w.aside = Math.max(w.aside ?? 0, Math.abs(o.x)); c += (Math.max(0, Math.abs(o.x) - (cut === 'cross' ? 0.5 : 0.35)) / 0.12) ** 2 + (FP ? (Math.max(0, -0.32 - wr.x) / 0.05) ** 2 : 0); }   // bổ và hất: bàn tay chĩa thẳng trước mặt, không chìa ngang
  }
  return detail ? { c, ...w } : c;
}
const yaw = (cut) => (two[cut] ? 0 : cut === 'wide' ? 0.95 : 0.7);
const lim = (cut) => { const y = yaw(cut), B = FP ? [0.3, y, two[cut] ? 0 : 0.22] : [0.5, y * 1.1, two[cut] ? 0 : 0.18]; const joint = [[-3.1, 0.6], [-1.5, 1.5], [-1.7, 1.2], [-2.45, -0.07], [-1.48, 1.48], [-1.13, 1.3], [-0.6, 0.6]], all = [...joint, ...joint, [0, 0.9], ...[...B, ...B].map((b) => [-b, b]), ...(FP ? [0, 1].flatMap(() => [two[cut] ? [0, 0] : [-0.14, 0.14], [-0.34, 0.04], [-0.12, 0.2]]) : [0, 1].flatMap(() => [[0, 0], [0, 0], [0, 0]]))]; return (a) => a.map((v, i) => Math.min(all[i][1], Math.max(all[i][0], v))); };
const STEP = [0.4, 0.4, 0.4, 0.35, 0.4, 0.3, 0.2, 0.4, 0.4, 0.4, 0.35, 0.4, 0.3, 0.2, 0.25, 0.12, 0.25, 0.08, 0.12, 0.25, 0.08, 0.06, 0.1, 0.08, 0.06, 0.1, 0.08];
for (const cut of which === 'all' ? RAKE_CUTS : which.split(',')) {
  let top = null, tc = 1e9; const L = lim(cut); BUILD = buildOf(cut);
  for (let sd = +first; sd < +first + +seeds; sd++) {
    let s = sd * 7919; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }, gauss = () => rnd() + rnd() + rnd() - 1.5;
    let cur = null, cc = 1e9;
    for (let i = 0; i < 400; i++) { const a = L([-1.4 + gauss(), gauss(), -0.4 + gauss(), -1 + 0.6 * gauss(), gauss(), 0.4 * gauss(), 0, -1 + gauss(), gauss(), 0.2 + gauss(), -0.8 + 0.6 * gauss(), gauss(), 0.4 * gauss(), 0, 0.2, 0, -yaw(cut) * 0.6, 0, 0, yaw(cut) * 0.6, 0, 0, -0.1, 0.05, 0, -0.1, 0.05]), c = cost(a, cut); if (c < cc) { cur = a; cc = c; } }
    let best = cur, bc = cc;
    for (let i = 0, n = +rounds; i < n; i++) {
      const h = 1 - i / n, one = rnd() < 0.5, pick = Math.floor(rnd() * STEP.length), a = L(cur.map((v, j) => (one && j !== pick ? v : v + gauss() * STEP[j] * (0.04 + h) * (one ? 1.4 : 0.35)))), c = cost(a, cut);
      if (c < cc || rnd() < Math.exp((cc - c) / (0.02 + 2.5 * h * h))) { cur = a; cc = c; }
      if (c < bc) { best = a; bc = c; }
    }
    if (bc < tc) { top = best; tc = bc; }
  }
  const a = top.map((v) => +v.toFixed(3) + 0), P = (o) => ({ u: a.slice(o, o + 3), l: [a[o + 3], a[o + 4], 0], h: [a[o + 5], 0, a[o + 6]] }), d = cost(a, cut, true);
  console.log(JSON.stringify({ view, cut, cost: +d.c.toFixed(1), off: +d.off.toFixed(3), palm: +d.palm.toFixed(0), joint: +d.joint.toFixed(1), arm: +d.arm.toFixed(2), bend: d.bend && +d.bend.toFixed(0), slope: d.slope && +d.slope.toFixed(0), near: d.near && +d.near.toFixed(2), aside: d.aside && +d.aside.toFixed(2), move: { up: P(0), down: P(7), reach: a[14], body: { up: a.slice(15, 18), down: a.slice(18, 21) }, ...(FP ? { shift: { up: a.slice(21, 24), down: a.slice(24, 27) } } : {}) } }));
}
await server.close(); process.exit();
