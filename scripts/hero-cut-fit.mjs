// Dò thế tay từng nhát của Lưỡi Kiếm, Lôi Kích (CUTS trong src/game/infection/grip.ts) cho lưỡi đi đúng cung mong muốn, quét hết màn hình, mà cổ tay vẫn trong tầm khớp:
// node scripts/hero-cut-fit.mjs <blade|thunder> <fp|tp> <slash|wide|rise|scissor|cross|chop> [số vòng] [hạt giống] → in một dòng JSON. Không sửa tệp nào.
import { createServer } from 'vite';
const [form, view, cut, rounds = '5000', start = '7'] = process.argv.slice(2);
const server = await createServer({ server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const T = await server.ssrLoadModule('three'), G = await server.ssrLoadModule('/src/game/infection/grip.ts'), C = await server.ssrLoadModule('/src/game/infection/creature.ts'), V = await server.ssrLoadModule('/src/game/infection/vmCreature.ts');
const { CUTS, COMBO, CUT_POWER, DUAL_SHOULDER, JOINT, GRIP, handMatrix, wristOf } = G, [sx, sy, sz] = DUAL_SHOULDER[form][view], DEG = Math.PI / 180, v3 = (a) => new T.Vector3(...a);
// Cung mong muốn của tay phải, hệ mô hình (x+ trái, y lên, z+ trước): hướng lưỡi lúc giơ `side`, góc đầu → cuối (độ, 0 là chĩa thẳng trước), chỗ bàn tay ở đầu / giữa / cuối
const heavy = form === 'thunder', GOAL = {
  fp: { slash: { side: heavy ? [-0.6, 0.8, 0] : [-0.74, 0.67, 0], arc: [115, -85], hand: [[-0.34, -0.04, 0.36], [-0.04, -0.2, 0.5], [0.28, -0.4, 0.36]] }, wide: { side: [-0.99, 0.1, 0], arc: [118, -110], hand: [[-0.42, -0.16, 0.28], [0, -0.22, 0.52], [0.36, -0.26, 0.28]] },
    rise: { side: [0.72, -0.69, 0], arc: [100, -110], hand: [[0.22, -0.44, 0.36], [-0.04, -0.24, 0.5], [-0.38, 0, 0.36]] }, scissor: { side: [-0.99, 0.12, 0], arc: [118, -50], hand: [[-0.5, -0.16, 0.24], [-0.16, -0.2, 0.48], [0.06, -0.26, 0.46]] },
    cross: { side: [-0.74, 0.67, 0], arc: [122, -62], hand: [[-0.38, 0.04, 0.34], [-0.1, -0.16, 0.5], [0.12, -0.44, 0.42]] }, chop: { side: [-0.12, 0.99, 0], arc: [104, -62], hand: [[-0.36, -0.1, 0.52], [-0.2, -0.16, 0.54], [-0.12, -0.5, 0.42]] } },
  tp: { slash: { side: heavy ? [-0.62, 0.78, 0] : [-0.76, 0.65, 0], arc: [125, -75], hand: [[-0.3, 0.26, 0.2], [-0.04, 0.04, 0.45], [0.24, -0.25, 0.3]] }, wide: { side: [-0.99, 0.1, 0], arc: [125, -115], hand: [[-0.4, 0.04, 0.1], [0, 0, 0.5], [0.34, -0.04, 0.15]] },
    rise: { side: [0.72, -0.69, 0], arc: [110, -125], hand: [[0.24, -0.3, 0.26], [-0.04, 0, 0.48], [-0.36, 0.3, 0.2]] }, scissor: { side: [-0.99, 0.08, 0], arc: [125, -55], hand: [[-0.48, 0.04, 0.1], [-0.14, 0, 0.5], [0.08, -0.04, 0.45]] },
    cross: { side: [-0.7, 0.71, 0], arc: [140, -62], hand: [[-0.34, 0.36, 0.1], [-0.1, 0.1, 0.5], [0.12, -0.3, 0.42]] }, chop: { side: [-0.06, 1, 0], arc: [150, -58], hand: [[-0.2, 0.44, 0.08], [-0.18, 0.12, 0.5], [-0.16, -0.36, 0.42]] } },
}[view][cut];
const FLIP = cut === 'rise' ? -1 : 1, side = v3(GOAL.side).normalize(), hands = GOAL.hand.map(v3), F = v3([0, 0, 1]), HIT = 0.42;
let flags; for (const kind of ['light', 'heavy', 'e']) COMBO[form][kind].forEach((s, i) => { if (!flags && s.cut === cut && s.arms.includes('R')) flags = { heavy: kind === 'heavy', skill: kind === 'e', arm: 'R', step: i }; });
const pair = COMBO[form][flags.skill ? 'e' : flags.heavy ? 'heavy' : 'light'][flags.step].arms.length > 1, rot = (r) => new T.Matrix4().makeRotationFromEuler(new T.Euler(...r));
function hand(sw, arm, root) {   // bàn tay phải trong hệ mắt / hệ ngực, đã tính thân vặn
  const H = handMatrix(arm, [-sx, sy, sz]);
  if (view === 'fp') return new T.Matrix4().makeRotationY(Math.PI).multiply(root).multiply(H);
  const p = C.creaturePose({ form, time: 0, step: 0, run: 0, air: false, pitch: 0, swing: sw, cast: 0, guard: false, seed: 0 });
  return new T.Matrix4().makeTranslation(0, -0.2, 0).multiply(rot(p.Spine)).multiply(new T.Matrix4().makeTranslation(0, 0.2, 0)).multiply(rot(p.Chest)).multiply(H);
}
const { from, to } = C.BEAT, ks = []; for (let i = 0; i <= 14; i++) ks.push(HIT * (from + ((to - from) * i) / 14));
const M = CUTS[form][view], power = CUT_POWER[form][cut], X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), P = new T.Vector3();
let worst;
function cost(m) {
  M[cut] = m; let c = 0; worst = { dev: 0, flex: 0, twist: 0, off: 0 };
  for (const [i, k] of ks.entries()) {
    const sw = { k, hit: HIT, ...flags }, g = C.cutArm(form, view, sw, 'R'), w = wristOf(g), root = view === 'fp' ? V.heroRoot(form, sw) : null;
    for (const j of ['dev', 'flex', 'twist']) { const o = Math.max(0, JOINT[j][0] - w[j], w[j] - JOINT[j][1]); worst[j] = Math.max(worst[j], o); c += (o / 3) ** 2 * 2; }
    if (root) {   // khuỷu và cẳng tay không choán màn hình (góc nhìn dọc 60°, 16:9); lúc ghìm ở đỉnh thì nặng hơn
      const e = new T.Vector3(0, -GRIP.upper, 0).applyEuler(new T.Euler(...g.u)).add(new T.Vector3(-sx, sy, sz)), W = new T.Vector3().setFromMatrixPosition(handMatrix(g, [-sx, sy, sz])), S = new T.Vector3(-sx, sy + 0.06, sz);
      for (const [f, top, gain] of [[-1, -1.2, 1.2], [0, -1.4, 1.4], [0.35, -1.1, 1.6], [0.7, -0.7, 1]]) {
        const q = (f < 0 ? S : e.clone().lerp(W, f)).clone().applyMatrix4(root), d = Math.max(0.08, -q.z), nx = Math.abs(q.x / (d * 1.026)), ny = q.y / (d * 0.577);
        if (q.z < 0.05 && nx < 1.4) c += (Math.min(1.5, Math.max(0, ny - top)) / 0.5) ** 2 * gain * (i ? 0.5 : 3) * Math.min(1, (1.4 - nx) / 0.4);
      }
    }
    const t = Math.min(1, C.strikeForce(sw, power)), th = (GOAL.arc[0] + (GOAL.arc[1] - GOAL.arc[0]) * t) * DEG, H = hand(sw, g, root);
    const want = F.clone().multiplyScalar(Math.cos(th)).addScaledVector(side, Math.sin(th)), spine = side.clone().multiplyScalar(Math.cos(th)).addScaledVector(F, -Math.sin(th)).multiplyScalar(FLIP);   // hất ngược: chém bằng cạnh kia của lưỡi, cổ tay mới thuận
    H.extractBasis(X, Y, Z); P.setFromMatrixPosition(H);
    const off = Z.angleTo(want) / DEG; worst.off = Math.max(worst.off, off); c += (off / 16) ** 2 + (Y.angleTo(spine) / DEG / 30) ** 2 * 0.6;
    const h = t < 0.5 ? hands[0].clone().lerp(hands[1], t * 2) : hands[1].clone().lerp(hands[2], t * 2 - 1);
    c += (P.distanceTo(h) / 0.14) ** 2 * 0.7;
  }
  return c;
}
const flat = (m) => [...m.up.at, m.up.tip, m.up.lean, ...m.down.at, m.down.tip, m.down.lean, m.reach, ...m.body.up, ...m.body.down];
const make = (a) => ({ up: { at: a.slice(0, 3), tip: a[3], lean: a[4] }, down: { at: a.slice(5, 8), tip: a[8], lean: a[9] }, reach: a[10], body: { up: a.slice(11, 14), down: a.slice(14, 17) } });
const yaw = pair ? 0 : cut === 'wide' ? 1 : 0.8, B = view === 'fp' ? [0.4, yaw, pair ? 0 : 0.25] : [0.62, yaw * 1.05, pair ? 0 : 0.2], lim = (a) => a.map((v, i) => (i === 10 ? Math.min(0.16, Math.max(0, v)) : i > 10 ? Math.min(B[(i - 11) % 3], Math.max(-B[(i - 11) % 3], v)) : v));
const STEP = [0.06, 0.06, 0.06, 0.3, 0.3, 0.06, 0.06, 0.06, 0.3, 0.3, 0.04, 0.12, 0.2, 0.08, 0.12, 0.2, 0.08];
let seed = +start; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, gauss = () => rnd() + rnd() + rnd() - 1.5;
let best = lim(flat(M[cut])), bc = cost(make(best)), cur = best, cc = bc;
for (let i = 0, n = +rounds; i < n; i++) {
  const h = 1 - i / n, one = rnd() < 0.5, pick = Math.floor(rnd() * STEP.length), a = lim(cur.map((v, j) => (one && j !== pick ? v : v + gauss() * STEP[j] * (0.06 + h) * (one ? 1.4 : 0.35)))), c = cost(make(a));
  if (c < cc || rnd() < Math.exp((cc - c) / (0.02 + 1.5 * h * h))) { cur = a; cc = c; }
  if (c < bc) { best = a; bc = c; }
}
const r = make(best.map((v) => +v.toFixed(3) + 0)), final = cost(r);
console.log(JSON.stringify({ form, view, cut, cost: +final.toFixed(2), worst: Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toFixed(2)])), move: r }));
await server.close();
