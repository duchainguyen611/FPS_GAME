import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';
import type { DeviceLook } from './devices';
import { K, lathe, pipe, prism, scarOf, slabOf, type Bench, type P3 } from './deviceModelsKit';
import { pop, type Draw } from './deviceModelsMine';

/** Đạo cụ đá, gốm, băng, đồng cổ của các sân thần thú: mảng cạnh phẳng như giáp boss, tông trầm, một màu nhấn rực. */
const H = Math.PI / 2;
const mix = (a: number, b: number, k: number) => { const f = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s; return f(16) | f(8) | f(0); };
/** Mảnh vỡ rải quanh chân. */
const shards = (b: Bench, m: 'skin' | 'metal' | 'wet' | 'mirror', hex: (i: number) => number, n: number, r: number, size: number, seed: number) => { for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.283, d = r * (0.25 + hash(i, seed, 2) * 0.75), s = size * (0.6 + hash(i, seed, 3) * 0.8); b.flat(m).shard(hex(i), s * 0.7, s, s * 0.22, [Math.sin(a) * d, s * 0.1 + 0.01, Math.cos(a) * d], [-H + (hash(i, seed, 4) - 0.5) * 0.7, hash(i, seed, 5) * 6.28, (hash(i, seed, 6) - 0.5) * 0.5]); } };

const mound: Draw = (m) => {
  const soil = (t: number, j: number) => mix(0x3b2c22, 0x7a5c42, t * 0.7 + (j % 3) * 0.15);
  const hill = lathe(soil, [[1.12, 0], [1.0, 0.2], [0.72, 0.52], [0.38, 0.78], [0, 0.86]], 11, { wob: 0.11, seed: 4 }); m.flat('skin').add(hill, 0); m.hull.add(hill);
  for (let i = 0; i < 9; i++) { const a = i * 0.71 + 0.3, r = 0.5 + hash(i, 3) * 0.5, s = 0.1 + hash(i, 5) * 0.12; m.flat('skin').lump([0x5a5550, 0x6e6860, 0x44403c][i % 3], [Math.sin(a) * r, (1.05 - r) * 0.85 + 0.05, Math.cos(a) * r], [s * 1.2, s, s], [i, i * 2, 0], 0.15, 0); }
  m.f.box('wood', 0.11, 0.62, 0.07, [-0.52, 0.52, 0.42], [0.35, 0.4, 0.42], { size: 0.5 }); m.f.box('wood', 0.09, 0.44, 0.06, [0.6, 0.42, -0.3], [-0.5, 0.2, -0.5], { size: 0.5 });
  for (let q = 0; q < 6; q++) { const a = q * 1.047 + 0.25, pts: P3[] = Array.from({ length: 5 }, (_, i) => { const r = 0.1 + i * 0.22, w = a + (hash(i, q, 3) - 0.5) * 0.45; return [Math.sin(w) * r, 0.92 - r * r * 0.52 - r * 0.16, Math.cos(w) * r]; }); m.flat('skin').add(scarOf(pts.map(([x, y, z]): P3 => [x, y - 0.012, z]), 0.15, [Math.sin(a) * 0.5, 0.85, Math.cos(a) * 0.5]), 0); m.sig.line(K.crack, pts, 0.075, [Math.sin(a) * 0.5, 0.85, Math.cos(a) * 0.5], q % 2 ? 0.3 : 0, q % 2 ? 0.8 : 0.4, true); m.sig.line(K.tell, pts.slice(0, 4), 0.045, [Math.sin(a) * 0.5, 0.85, Math.cos(a) * 0.5], 0, 0.25); }
  m.part([0, 0, 0], (b) => { for (let i = 0; i < 7; i++) { const a = i * 0.93, r = 0.75 + hash(i, 8) * 0.3; b.flat('skin').lump(i % 2 ? 0x8a7862 : 0x5f564c, [Math.sin(a) * r, 0.34 - (r - 0.75) * 0.6, Math.cos(a) * r], [0.07, 0.055, 0.07], [i, 0, 0], 0.15, 0); } }, [0, 0, 0], false);
  m.aim = [0, 0.55, 0]; m.aimR = 0.62; m.crackHex = 0xff8a34;
  m.smashed((b) => { b.flat('skin').add(lathe(soil, [[1.14, 0], [0.98, 0.2], [0.78, 0.25], [0.55, 0.07], [0, 0.03]], 11, { wob: 0.14, seed: 6 }), 0); for (let i = 0; i < 12; i++) { const a = i * 0.55, r = 0.6 + hash(i, 1) * 0.65, s = 0.08 + hash(i, 2) * 0.13; b.flat('skin').lump([0x5a5550, 0x7a5c42, 0x44352a][i % 3], [Math.sin(a) * r, 0.14, Math.cos(a) * r], [s * 1.3, s, s], [i, i, 0], 0.18, 0); } b.sig.ring(K.lamp, 0.12, 0.34, [0, 0.07, 0], [-H, 0, 0], 9, 0.72); }, 'both');
  // Mô thật: cứ 1,7 giây rung hai nhịp liền nhau, sỏi nảy lên
  return (v, p) => { const c = p.t % 1.7, beat = p.tell * ((c < 0.17 ? Math.sin((c / 0.17) * Math.PI) : 0) + (c > 0.32 && c < 0.49 ? Math.sin(((c - 0.32) / 0.17) * Math.PI) : 0)); v.body.scale.set(1 + beat * 0.02, 1 + beat * 0.13, 1 + beat * 0.02); v.body.position.x = beat * Math.sin(p.t * 90) * 0.03 + p.flash * 0.03 * Math.sin(p.t * 70); v.parts[0].position.y = beat * 0.17; if (p.made < 1.2) { const k = Math.max(0.001, pop(p.made, 0.45, 1.05)); v.body.visible = p.made > 0.45; v.body.scale.set(0.5 + 0.5 * Math.min(1, k), k, 0.5 + 0.5 * Math.min(1, k)); } };   // chuột đùn tới nơi thì đất trồi lên
};

const BELL: [number, number][] = [[0, 0.74], [0.1, 0.73], [0.14, 0.6], [0.34, 0.5], [0.45, 0.26], [0.49, -0.12], [0.56, -0.42], [0.7, -0.62], [0.68, -0.7], [0.16, -0.7], [0.12, -0.8], [0, -0.82]];
const bellshadow: Draw = (m) => {
  const y = 2, o: [number, number][] = [...BELL, ...BELL.slice(1, -1).reverse().map(([a, b]): [number, number] => [-a, b])], at = (q: [number, number], k = 1): P3 => [q[0] * k, y + q[1] * k, 0.03];
  m.hazeDark = true; m.aim = [0, y - 0.05, 0.05]; m.aimR = 0.5; m.crackHex = 0xffb0f0;
  o.forEach((a, i) => { const b = o[(i + 1) % o.length]; m.haze.tri([0, y - 0.1, 0.03], at(b), at(a), [0.96, 0.86, 0.86], 0x140a2c).quad(at(a), at(b), at(b, 1.3), at(a, 1.3), [0.6, 0.6, 0, 0], 0x8a5cff); m.sig.bar(K.heat, at(a), at(b), 0.034); });
  m.sig.bar(K.heat, [-0.47, y - 0.02, 0.04], [0.47, y - 0.02, 0.04], 0.026).bar(K.heat, [-0.4, y + 0.36, 0.04], [0.4, y + 0.36, 0.04], 0.026); m.sig.ring(K.heat, 0.09, 0.125, [0, y + 0.17, 0.045], undefined, 4, 0.8);
  m.sig.line(K.crack, [[-0.4, y + 0.4, 0.05], [-0.12, y + 0.18, 0.05], [-0.26, y - 0.1, 0.05], [0.02, y - 0.36, 0.05], [-0.1, y - 0.66, 0.05]], 0.05, [0, 0, 1], 0.05, 0.6).line(K.crack, [[0.38, y + 0.3, 0.05], [0.14, y + 0.04, 0.05], [0.3, y - 0.24, 0.05], [0.18, y - 0.6, 0.05]], 0.05, [0, 0, 1], 0.4, 0.95);
  return (v, p) => { const gone = Math.max(p.done, p.broke), k = 1 - gone; v.veil(0xffffff, (p.state === 'off' ? 0.4 : 0.95) * k); v.heat(p.done > 0.5 ? 0x4ade6a : 0xb08aff, p.state === 'off' ? 0.12 : p.state === 'broken' ? 0 : p.done > 0.5 ? 0.9 : 1.5 + Math.sin(p.t * 4) * 0.5 + p.flash * 2); const g = Math.max(0.02, pop(p.made, 0.3, 0.95)); v.body.visible = p.made > 0.3; v.body.scale.setScalar(g); v.body.position.y = 2 * (1 - g); v.body.rotation.z = Math.sin(p.t * 2.1) * 0.05 * k; };
};

/** Vành khung gương: hai cạnh đứng và vòm tròn; mặt gương thụt vào trong. */
const GW = 0.46, GY = 1.42;
const mirror: Draw = (m) => {
  const glass = (b: Bench, broken: boolean) => {
    const pts: [number, number][] = [[-GW, 0.34], [GW, 0.34], [GW, GY], ...Array.from({ length: 7 }, (_, i): [number, number] => { const a = ((i + 1) / 8) * Math.PI; return [Math.cos(a) * GW, GY + Math.sin(a) * GW]; }), [-GW, GY]], s = b.flat('mirror');
    if (!broken) { s.add(slabOf(pts, 0.05, 0xb8c4f4, 3, 0x50487a), 0, [0, 0, 0]); return; }
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], k = 0.35 + hash(i, 4) * 0.45, c: [number, number] = [(p[0] + q[0]) * 0.5 * k, 1.1 + ((p[1] + q[1]) / 2 - 1.1) * k]; if (i % 4 !== 2) s.add(slabOf([p, q, c], 0.04, i % 2 ? 0x9aa6dc : 0xc4ccf6, i, 0x50487a), 0); });
  }, frame = (b: Bench) => {
    const s = b.flat('metal'), A = 0xa79cc8, B = 0xcfc6e8, D = 0x5e5480; s.box(D, 1.12, 0.1, 0.56, [0, 0.05, 0]).box(A, 0.98, 0.07, 0.4, [0, 0.135, 0]).box(D, 1.0, 0.12, 0.2, [0, 0.23, 0]);
    for (const x of [-1, 1]) {
      s.add(new THREE.CylinderGeometry(0.075, 0.075, GY - 0.26, 6), A, [x * (GW + 0.045), (GY + 0.28) / 2, 0], [0, 0.5, 0]); for (const y of [0.42, 0.9]) s.box(B, 0.17, 0.06, 0.17, [x * (GW + 0.045), y, 0]); s.lump(B, [x * (GW + 0.06), GY, 0], [0.11, 0.11, 0.11], undefined, 0.03, 0);
      s.add(pipe((t) => [x * (0.52 + Math.sin(t * Math.PI) * 0.1), 0.1 + t * 0.62, -0.2 + t * 0.14], (t) => 0.045 - t * 0.015, 4, 5, D), 0); s.lump(D, [x * 0.5, 0.12, 0.2], [0.1, 0.12, 0.1], undefined, 0.05, 0);
    }
    s.add(pipe((t) => { const a = Math.PI * (1 - t); return [Math.cos(a) * (GW + 0.045), GY + Math.sin(a) * (GW + 0.045), 0]; }, () => 0.075, 12, 6, (_, j) => (j % 3 ? A : B), { caps: false }), 0);
    // Trăng khuyết trên đỉnh
    s.add(pipe((t) => { const a = Math.PI * (0.82 + t * 1.36); return [Math.cos(a) * 0.17, 2.13 + Math.sin(a) * 0.17, 0]; }, (t) => 0.012 + 0.052 * Math.sin(Math.PI * t), 10, 5, (_, j) => (j % 2 ? 0xe8e2fa : 0xc4bae4)), 0);
  };
  frame(m); glass(m, false); m.hull.box(1.12, 0.3, 0.5, [0, 0.15, 0]).box(1.08, 1.2, 0.15, [0, 0.86, 0]).cyl(GW + 0.1, GW + 0.1, 0.13, [0, GY, 0], [H, 0, 0], 14).add(new THREE.TorusGeometry(0.17, 0.05, 4, 10, Math.PI * 1.36), [0, 2.14, 0], [0, 0, Math.PI * 0.82]);
  m.aim = [0, 1.2, 0.05]; m.aimR = 0.5; m.crackHex = 0xf0e4ff;
  for (const s of [-1, 1]) { m.sig.box(K.lamp, 0.03, GY - 0.5, 0.03, [s * (GW - 0.045), (GY + 0.38) / 2, 0.035]); m.sig.line(K.heat, [[-0.3, 0.72 + s * 0.12, 0.031], [0.12, 1.32 + s * 0.12, 0.031], [0.3, 1.58 + s * 0.12, 0.031]], 0.05 + s * 0.022, [0, 0, 1]); }
  for (let q = 0; q < 5; q++) { const a = q * 1.26 + 0.4; m.sig.line(K.crack, [[0.02, 1.15, 0.034], [Math.sin(a) * 0.16 + 0.03, 1.15 + Math.cos(a) * 0.2, 0.034], [Math.sin(a + 0.25) * 0.3, 1.15 + Math.cos(a + 0.25) * 0.42, 0.034], [Math.sin(a) * 0.42, 1.15 + Math.cos(a) * 0.66, 0.034]], 0.026, [0, 0, 1], 0.05 + q * 0.14, 0.4 + q * 0.14); }
  // Vệt bóng dưới chân: gương giả có, gương thật không
  { m.hazeDark = true; const n = 14, P = (i: number, r: number): P3 => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * r * 0.86, 0.02, 0.4 + Math.cos(a) * r * 0.95]; }; for (let i = 0; i < n; i++) m.haze.tri([0, 0.02, 0.4], P(i, 0.55), P(i + 1, 0.55), [0.72, 0.62, 0.62], 0x07050f).quad(P(i, 0.55), P(i, 1), P(i + 1, 1), P(i + 1, 0.55), [0.62, 0, 0, 0.62], 0x07050f); }
  m.smashed((b) => { frame(b); glass(b, true); shards(b, 'mirror', (i) => (i % 2 ? 0x9aa6dc : 0xc4ccf6), 8, 0.72, 0.24, 5); b.sig.box(K.lamp, 0.7, 0.04, 0.03, [0, 0.3, 0.11]); for (const s of [-1, 1]) b.sig.box(K.lamp, 0.03, 0.8, 0.03, [s * (GW - 0.02), 0.85, 0.07]); }, 'both');
  return (v, p) => { v.body.rotation.z = p.broke * 0.09; v.body.rotation.x = -p.broke * 0.06; const up = pop(p.made, 0.4, 1.2); if (p.made < 1.3) { v.body.visible = p.made > 0.4; v.body.position.y = -2.6 * (1 - Math.min(1, up)); v.body.rotation.z += 0.1 * (1 - up); } v.veil(0xffffff, (1 - p.tell) * Math.min(1, Math.max(0, (p.made - 0.9) * 4))); v.heat(0xaebcff, (p.made < 1.3 ? 2 * (1.3 - p.made) : 0) + 0.32 + 0.22 * Math.max(0, Math.sin(p.t * 1.3)) ** 6); };
};

const slab: Draw = (m) => {
  const stone = (t: number, j: number) => mix(0x4a524c, 0x8a9288, 0.25 + t * 0.4 + (j % 3) * 0.12); m.rimY = 0.1; m.crackHex = 0xffa04a;
  m.flat('skin').add(lathe(stone, [[1.7, 0], [1.68, 0.09], [1.58, 0.13], [0.9, 0.135], [0, 0.135]], 16, { wob: 0.012, seed: 3 }), 0);
  const inlay = (b: Bench, y: number) => {
    const P = (a: number, r: number): P3 => [Math.sin(a) * r, y, Math.cos(a) * r], g = { tint: 0xf0c078 };
    for (const [r, w, n] of [[1.5, 0.05, 24], [0.98, 0.045, 18], [0.62, 0.04, 14]]) for (let i = 0; i < n; i++) { const q = 6.2832 / n; b.f.quad('brass', P(i * q, r - w), P(i * q, r + w), P((i + 1) * q, r + w), P((i + 1) * q, r - w), g); }
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; b.f.quad('brass', P(a, 1.08), P(a - 0.06, 1.24), P(a, 1.4), P(a + 0.06, 1.24), g); }
  }; inlay(m, 0.142);
  for (let i = 0; i < 10; i++) { const a = i * 0.6283, P = (q: number, r: number): P3 => [Math.sin(q) * r, 0.146, Math.cos(q) * r]; m.sig.tri(K.lamp, P(a - 0.314, 0.17), P(a + 0.314, 0.17), P(a, 0.52)); } m.sig.ring(K.lamp, 0, 0.17, [0, 0.146, 0], [-H, 0, 0], 10); m.sig.ring(K.lamp, 1.24, 1.275, [0, 0.147, 0], [-H, 0, 0], 12, 0.62, 0, 2);
  m.smashed((b) => {   // vuốt đập vỡ thành sáu mảng chênh nhau
    for (let i = 0; i < 6; i++) { const a = i * 1.047, w = 0.5, P = (q: number, r: number): [number, number] => [Math.sin(q) * r, Math.cos(q) * r], up = hash(i, 2) * 0.1, o: [number, number][] = [P(a + w, 0.12), P(a + w, 1.1 + hash(i, 5) * 0.5), P(a + 0.1, 1.68), P(a - w, 1.1 + hash(i, 6) * 0.5), P(a - w, 0.12)]; b.flat('skin').add(slabOf(o, 0.13, i % 2 ? 0x6c756c : 0x7d867c, i, 0x3e443f), 0, [Math.sin(a) * 0.07, 0.07 + up, -Math.cos(a) * 0.07], [-H + (hash(i, 3) - 0.5) * 0.14, (hash(i, 4) - 0.5) * 0.14, 0]); }
    b.flat('skin').add(lathe(0x2a2f2b, [[1.6, 0], [1.55, 0.035], [0, 0.035]], 12), 0); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52, S = Math.sin(a), C = Math.cos(a); b.sig.line(K.lamp, [[0, 0.06, 0], [S * 0.6 + C * 0.05, 0.06, C * 0.6 - S * 0.05], [S * 1.1, 0.06, C * 1.1], [S * 1.6, 0.06, C * 1.6]], 0.13, [0, 1, 0], 0, 0, true); } shards(b, 'skin', () => 0x596058, 7, 1.5, 0.22, 9);
  }, 'both');
};

const bronze: Draw = (m) => {
  m.clock = [0, 2.6, 0]; m.cyl('rust', 0.6, 0.52, 0.14, [0, 0.07, 0], undefined, 10); m.cyl('iron', 0.3, 0.14, 0.24, [0, 0.25, 0], undefined, 10); m.cyl('iron', 0.1, 0.1, 0.24, [0, 0.46, 0], undefined, 8); m.f.ring('yellow', 0.45, 0.022, [0, 0.15, 0], [H, 0, 0], 14, 3);
  // Càng chữ U và mặt đồng cùng xoay trên trục
  m.part([0, 0.5, 0], (b) => {
    b.f.ring('iron', 0.8, 0.055, [0, 0.9, 0], undefined, 12, 5, { arc: Math.PI, from: Math.PI, tint: 0xc8b8a8 }); for (const x of [-1, 1]) { b.f.cyl('iron', 0.09, 0.09, 0.14, [x * 0.76, 0.9, 0], [0, 0, H], 8); b.f.rod('red', [x * 0.62, 0.42, -0.1], [x * 0.78, 0.36, -0.42], 0.034, 6); }
    b.f.cyl('brass', 0.66, 0.66, 0.08, [0, 0.9, 0], [H, 0, 0], 20, { size: 1.6, tint: 0xffdca0 }); b.f.ring('brass', 0.66, 0.05, [0, 0.9, 0], undefined, 20, 4, { tint: 0xc08a48 }); b.f.ring('brass', 0.46, 0.02, [0, 0.9, 0.045], undefined, 16, 3, { tint: 0xb07a3c }); b.hull.cyl(0.72, 0.72, 0.12, [0, 0.9, 0], [H, 0, 0], 16); b.f.cyl('brass', 0.2, 0.05, 0.08, [0, 0.9, -0.07], [-H, 0, 0], 10, { tint: 0xb07a3c });
    for (let i = 0; i < 8; i++) { const a = i * 0.7854, P = (q: number, r: number): P3 => [Math.sin(q) * r, 0.9 + Math.cos(q) * r, 0.052]; b.sig.tri(K.heat, P(a + 0.39, 0.12), P(a - 0.39, 0.12), P(a, 0.4)); } b.sig.ring(K.heat, 0, 0.12, [0, 0.9, 0.052], undefined, 8); b.sig.ring(K.lamp, 0.53, 0.585, [0, 0.9, 0.05], undefined, 20);
  });
  return (v, p) => { v.topple(p.broke, 0.6, 1.39); const q = v.parts[0]; q.rotation.y = 0.75 * p.done + (p.use ? Math.sin(p.t * 3) * 0.12 : 0) + Math.sin(p.t * 0.7) * 0.03 * p.ready; const hot = Math.max(p.held, p.done, p.act === 'use' && p.state === 'ready' ? 0.8 : 0) * (1 - p.broke); v.heat(p.done > 0.5 ? 0xffd060 : 0xff6a1c, 0.1 + hot * (1.9 + Math.sin(p.t * 6) * 0.3)); };
};

const VASE: [number, number][] = [[0.3, 0], [0.34, 0.07], [0.52, 0.32], [0.62, 0.68], [0.58, 0.92], [0.4, 1.16], [0.26, 1.27], [0.27, 1.36], [0.4, 1.47], [0.4, 1.5], [0.3, 1.46], [0.2, 1.3]];
const vase: Draw = (m) => {
  const glaze = (t: number, j: number) => (t < 0.1 ? 0x33261d : t > 0.18 && t < 0.27 ? 0x5a4630 : t > 0.36 && t < 0.45 ? (j % 2 ? 0x8a6a38 : 0x6c5028) : t > 0.8 ? 0x211a16 : t < 0.3 ? 0x34483e : t < 0.5 ? 0x4a665a : (j % 2 ? 0x3f594e : 0x46614f));
  m.flat('wet').add(lathe(glaze, VASE, 14, { wob: 0.012, seed: 2 }), 0); m.hull.cyl(0.32, 0.62, 0.68, [0, 0.34, 0], undefined, 12).cyl(0.62, 0.28, 0.62, [0, 0.98, 0], undefined, 12).cyl(0.27, 0.4, 0.2, [0, 1.4, 0], undefined, 12);
  // Bốn quai rắn cuộn trên vai
  for (let i = 0; i < 4; i++) { const a = i * H + 0.785, S = Math.sin(a), C = Math.cos(a); m.flat('metal').add(pipe((t) => { const w = Math.sin(t * Math.PI), r = 0.4 + 0.14 * t + w * 0.14, y = 1.24 - t * 0.36 + w * 0.05; return [S * r, y, C * r]; }, (t) => 0.045 * (1 - Math.abs(t - 0.5) * 0.4), 5, 5, 0xa87e3c, { caps: false }), 0); }
  // Khe kính trước bụng: chất lỏng dâng từng nấc
  m.crackHex = 0x9cff6a; m.aim = [0, 0.76, 0]; m.aimR = 0.52; const out = [[0.545, 0.42], [0.592, 0.55], [0.625, 0.68], [0.612, 0.8], [0.59, 0.92]]; for (const s of [0, 1, 2, 3]) out.forEach(([r, y], i) => m.sig.box(K.heat, 0.17, 0.095, 0.03, [Math.sin(s * H) * (r + 0.004), y, Math.cos(s * H) * (r + 0.004)], [0, s * H, 0], 0.1 + i * 0.18));
  m.sig.geo(K.heat, new THREE.CircleGeometry(0.29, 12), [0, 1.44, 0], [-H, 0, 0], 1, 0.95); m.sig.band(K.lamp, 0.285, 0.04, [0, 1.31, 0], 12); m.sig.band(K.lamp, 0.36, 0.05, [0, 0.1, 0], 12);
  const c = (a: number, pts: number[][], t: number) => { const S = Math.sin(a), C = Math.cos(a); m.sig.line(K.crack, pts.map(([u, y, r]): P3 => [Math.sin(a + u) * r, y, Math.cos(a + u) * r]), 0.045, [S, 0, C], t, t + 0.5); }; c(0.4, [[0, 1.05, 0.53], [0.18, 0.9, 0.615], [0.05, 0.7, 0.64], [0.22, 0.5, 0.6], [0.1, 0.3, 0.52]], 0.05); c(-0.5, [[0, 0.35, 0.55], [-0.15, 0.55, 0.61], [0.02, 0.74, 0.64], [-0.12, 0.95, 0.6]], 0.4); c(2.6, [[0, 1.05, 0.53], [0.18, 0.85, 0.63], [0.05, 0.6, 0.63], [0.2, 0.4, 0.57]], 0.2);
  m.smashed((b) => { b.flat('wet').add(lathe((t, j) => glaze(t * 0.4, j), [[0.3, 0], [0.34, 0.07], [0.52, 0.32], [0.6, 0.62]], 14, { seed: 2, jag: 0.34 }), 0); b.flat('wet').add(lathe(0x3a2c20, [[0.54, 0.24], [0.42, 0.14], [0, 0.12]], 14), 0); shards(b, 'wet', (i) => [0x54786a, 0x3f5c4c, 0x9a7638][i % 3], 11, 1.0, 0.3, 3); b.sig.geo(K.heat, new THREE.CircleGeometry(0.4, 12), [0, 0.2, 0], [-H, 0, 0]); const n = 11; for (let i = 0; i < n; i++) { const P = (k: number): P3 => { const a = ((k % n) / n) * 6.2832; const r = 0.55 + hash(k % n, 8) * 0.38; return [Math.sin(a) * r, 0.018, Math.cos(a) * r]; }; b.sig.tri(K.heat, [0, 0.018, 0], P(i), P(i + 1)); } b.sig.band(K.lamp, 0.36, 0.05, [0, 0.1, 0], 12); }, 'both');
  // Đầy khi đã hứng nọc, hoặc khi tới lượt bắn vỡ
  return (v, p) => { v.body.rotation.z = p.flash * 0.05 * Math.sin(p.t * 45); const full = p.state === 'done' || p.state === 'broken' ? 1 : p.state === 'held' ? Math.max(0.3, p.held) : p.act === 'shoot' && p.state === 'ready' ? 1 : 0; v.heat(0x8aff4a, full ? (p.state === 'done' || p.state === 'broken' ? 0.3 : 1.15 + Math.sin(p.t * 3) * 0.25) : 0.045, full || 1); };
};

const shell: Draw = (m) => {
  // Vỏ rỗng cuộn ba vòng, đầu xẹp có mang bạnh dựng ở giữa
  const T = 2.55, at = (t: number): P3 => { const a = t * T * 6.2832 + 0.5, r = 0.66 - t * 0.34; return [Math.sin(a) * r, 0.1 + t * 0.96, Math.cos(a) * r]; }, rad = (t: number) => (t < 0.08 ? 0.05 + t * 1.9 : 0.215 - t * 0.075), skin = (t: number, j: number) => { const k = Math.floor(t * 44); return j === 3 || j === 4 ? 0xb9b48e : (k + j) % 3 === 0 ? 0x4c5a48 : (k + j) % 3 === 1 ? 0x7f8a68 : 0x98a07a; };
  m.flat('wet').add(pipe(at, rad, 38, 6, skin), 0); m.hull.add(pipe(at, rad, 15, 5, 0));
  const neck = (t: number): P3 => [Math.sin(t * 2.4) * 0.12, 0.92 + t * 0.36, -0.06 + t * 0.1]; m.flat('wet').add(pipe(neck, (t) => 0.14 - t * 0.02, 4, 6, (t, j) => ((j + Math.floor(t * 4)) % 2 ? 0x7f8a68 : 0x5c6a52), { caps: false }), 0);
  const hood: [number, number][] = [[0, 0], [0.14, 0.04], [0.32, 0.2], [0.34, 0.32], [0.22, 0.44], [0.12, 0.5], [0, 0.53], [-0.12, 0.5], [-0.22, 0.44], [-0.34, 0.32], [-0.32, 0.2], [-0.14, 0.04]]; m.flat('wet').add(slabOf(hood, 0.07, 0xa3a47e, 4, 0x5c6a52), 0, [0.06, 1.1, 0.04], [0.2, 0, 0]); m.hull.add(slabOf(hood, 0.05, 0), [0.06, 1.1, 0.04], [0.2, 0, 0]); m.flat('wet').lump(0x6d7a5a, [0.06, 1.5, 0.17], [0.13, 0.1, 0.18], [0.3, 0, 0], 0.08, 0);
  for (const s of [-1, 1]) { m.flat('wet').shard(0xc9c4a0, 0.05, 0.12, 0.03, [0.06 + s * 0.05, 1.45, 0.31], [Math.PI - 0.2, 0, 0]); m.sig.ball(K.tell, 0.03, [0.06 + s * 0.07, 1.54, 0.27]); m.sig.line(K.tell, [[0.06 + s * 0.1, 1.2, 0.13], [0.06 + s * 0.2, 1.33, 0.155], [0.06 + s * 0.12, 1.44, 0.175]], 0.035, [0, 0.2, 1], 0.1, 0.2); }
  m.tellHex = 0x3fd8ff; m.crackHex = 0xc8ffe0; m.aim = [0, 0.75, 0]; m.aimR = 0.6;
  // Mạch sáng chạy dọc sống lưng vỏ
  { const n = 27, P = (t: number): P3 => { const a = at(t), d = Math.hypot(a[0], a[2]) || 1, r = rad(t) * 0.99; return [a[0] + (a[0] / d) * r, a[1] + 0.02, a[2] + (a[2] / d) * r]; }; for (let i = 0; i < n; i++) { const t0 = 0.06 + (i / n) * 0.94, t1 = 0.06 + ((i + 1) / n) * 0.94; m.sig.bar(K.tell, P(t0), P(t1), 0.034, t0 * 1.2); } }
  for (const q of [0.3, 2.4, 4.3]) { const P = (u: number, y: number, r: number): P3 => [Math.sin(q + u) * r, y, Math.cos(q + u) * r]; m.sig.line(K.crack, [P(0, 0.95, 0.66), P(0.12, 0.74, 0.76), P(0.02, 0.5, 0.84), P(0.14, 0.22, 0.9)], 0.05, [Math.sin(q), 0, Math.cos(q)], q * 0.12, 0.45 + q * 0.12); }
  m.smashed((b) => { for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 0.5 + hash(i, 2) * 0.2; b.flat('wet').add(pipe((t) => { const w = a + t * (0.8 + hash(i, 3) * 0.4); return [Math.sin(w) * r, 0.08, Math.cos(w) * r]; }, (t) => 0.17 - Math.abs(t - 0.5) * 0.12, 6, 6, skin, { flat: 0.45, seed: i }), 0); } b.flat('wet').add(slabOf(hood, 0.06, 0x8b8f6c, 4, 0x5c6a52), 0, [0.1, 0.24, 0.5], [-1.3, 0, 0.3]); shards(b, 'wet', (i) => (i % 2 ? 0x7f8a68 : 0xb9b48e), 9, 1.0, 0.24, 2); b.sig.ring(K.lamp, 0.12, 0.3, [0, 0.05, 0], [-H, 0, 0], 8, 0.7); }, 'both');
  // Vỏ thật phập phồng nhịp tim: hai nhịp gần nhau mỗi 1,1 giây
  return (v, p) => { const c = p.t % 1.1, beat = p.tell * (Math.exp(-((c - 0.12) ** 2) / 0.004) + 0.6 * Math.exp(-((c - 0.36) ** 2) / 0.005)); v.body.scale.set(1 + beat * 0.045, 1 + beat * 0.03, 1 + beat * 0.045); v.body.rotation.y = p.flash * 0.06 * Math.sin(p.t * 50);
    // Rắn lột vỏ quăng ra: bay vòng tới nơi, bẹp xuống rồi dựng lại
    if (p.made < 1.2) { const u = Math.min(1, p.made / 0.72), q = Math.min(1, Math.max(0, (p.made - 0.72) / 0.4)), d = 1 - u; v.body.position.set(p.src.x * d, (p.src.y + 1.6) * d + 9 * u * d, p.src.z * d); v.body.rotation.set(d * 5, d * 7, 0); const f = 0.45 + 0.55 * u, w = 0.34 * Math.sin(q * Math.PI) * (1 - q * 0.4); v.body.scale.set(f * (1 + w * 0.5), f * (1 - w), f * (1 + w * 0.5)); } };
};

const sand: Draw = (m) => {
  const tan = (t: number, j: number) => mix(0x8a6a44, 0xd0ac72, 0.25 + t * 0.55 + (j % 2) * 0.12), pile = (b: Bench, k: number) => {
    b.flat('skin').add(lathe(tan, [[2.1, 0], [1.75, 0.13], [1.2, 0.2], [0.6, 0.25], [0, 0.26]], 18, { wob: 0.04, seed: 5 }), 0);
    for (let i = 0; i < 5; i++) { const z = -1.15 + i * 0.56, w = Math.sqrt(Math.max(0, 3.1 - z * z)) * 0.86; if (!k) b.flat('skin').add(pipe((t) => [(t - 0.5) * 2 * w, 0.27 - Math.hypot((t - 0.5) * 2 * w, z) ** 2 * 0.055, z + Math.sin(t * 9 + i) * 0.09], (t) => 0.075 * Math.sin(Math.PI * (0.08 + t * 0.84)), 6, 4, i % 2 ? 0xdcbb84 : 0xb8925c, { flat: 0.6, caps: false, seed: i }), 0); }
  }; pile(m, 0); m.rimY = 0.05;
  const stakes = (b: Bench) => { for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52, x = Math.sin(a) * 2.06, z = Math.cos(a) * 2.06; b.f.box('hazard', 0.13, 0.34, 0.13, [x, 0.15, z], [0, a, 0], { size: 0.55, bevel: 0.015 }); b.f.box('wood', 1.86, 0.1, 0.07, [Math.sin(a + 0.52) * 1.8, 0.09, Math.cos(a + 0.52) * 1.8], [0, a + 0.52, 0], { size: 0.8 }); } }; stakes(m);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; m.sig.box(K.lamp, 0.1, 0.05, 0.1, [Math.sin(a) * 2.06, 0.335, Math.cos(a) * 2.06], [0, a, 0]); }
  m.smashed((b) => { pile(b, 1); stakes(b); for (const x of [-0.42, 0.42]) { b.flat('skin').add(pipe((t) => [x + Math.sin(t * 5) * 0.05, 0.215 - Math.abs(t - 0.5) * 0.12, 1.5 - t * 3], () => 0.13, 6, 4, 0x6a4e30, { flat: 0.4, seed: 3 }), 0); for (const s of [-1, 1]) b.flat('skin').add(pipe((t) => [x + s * 0.2 + Math.sin(t * 5) * 0.05, 0.24 - Math.abs(t - 0.5) * 0.14, 1.4 - t * 2.8], (t) => 0.09 + Math.sin(t * 13) * 0.02, 6, 4, 0xd8b47c, { seed: 4 }), 0); } for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; b.sig.box(K.lamp, 0.1, 0.05, 0.1, [Math.sin(a) * 2.06, 0.335, Math.cos(a) * 2.06], [0, a, 0]); } }, 'both');
};

const bell: Draw = (m) => {
  m.clock = [0, 2.6, 0]; m.aim = [0, 1.2, 0]; m.aimR = 0.44;
  for (const x of [-0.56, 0.56]) { m.box('red', 0.13, 1.96, 0.15, [x, 1.04, 0], undefined, { bevel: 0.02, size: 0.7 }); m.box('wood', 0.2, 0.12, 0.66, [x, 0.06, 0], undefined, { bevel: 0.02, size: 0.5 }); m.f.box('red', 0.07, 0.4, 0.07, [x, 0.28, 0.2], [-0.72, 0, 0], { size: 0.5 }); m.f.box('red', 0.07, 0.4, 0.07, [x, 0.28, -0.2], [0.72, 0, 0], { size: 0.5 }); m.f.box('brass', 0.15, 0.09, 0.17, [x, 1.52, 0]); }
  m.box('red', 1.4, 0.13, 0.17, [0, 2.0, 0], undefined, { bevel: 0.025, size: 0.7 }); for (const s of [-1, 1]) { m.f.box('red', 0.3, 0.1, 0.15, [s * 0.76, 2.07, 0], [0, 0, s * 0.5], { size: 0.5, bevel: 0.015 }); m.f.box('brass', 0.07, 0.07, 0.16, [s * 0.88, 2.15, 0], [0, 0, s * 0.5]); }
  m.f.box('red', 0.9, 0.07, 0.1, [0, 0.22, 0], undefined, { size: 0.5 }); m.f.ring('iron', 0.07, 0.02, [0, 1.9, 0], [0, H, 0], 8, 4);
  const cast = (t: number, j: number) => (t > 0.86 ? 0x33240f : t < 0.12 ? 0xc99a4e : t > 0.36 && t < 0.44 ? 0xd2a65a : j % 2 ? 0x8f6c34 : 0x7c5c2c);
  m.part([0, 1.88, 0], (b) => {
    b.flat('metal').add(lathe(cast, [[0.41, -1.06], [0.4, -0.98], [0.35, -0.9], [0.32, -0.62], [0.325, -0.58], [0.29, -0.3], [0.2, -0.18], [0, -0.13]], 12), 0); b.flat('metal').add(lathe(0x33240f, [[0, -0.7], [0.3, -0.72], [0.41, -1.06]], 12), 0); b.hull.cyl(0.41, 0.33, 0.44, [0, -0.84, 0], undefined, 12).cyl(0.33, 0.18, 0.46, [0, -0.4, 0], undefined, 12); b.flat('metal').add(new THREE.TorusGeometry(0.075, 0.03, 4, 8), 0xb08038, [0, -0.09, 0]);
    b.sig.band(K.lamp, 0.352, 0.045, [0, -0.86, 0], 14); b.sig.band(K.lamp, 0.318, 0.03, [0, -0.46, 0], 14); for (let i = 0; i < 4; i++) b.flat('metal').lump(0xe0b468, [Math.sin(i * H) * 0.33, -0.6, Math.cos(i * H) * 0.33], [0.055, 0.055, 0.055], undefined, 0.02, 0);
  });
  // Dùi gỗ treo ngang phía trước
  m.part([0.3, 1.86, 0.62], (b) => { b.cyl('wood', 0.06, 0.06, 0.6, [0, -0.86, 0.06], [H, 0, 0], 8, { size: 0.4, hull: true }); b.f.cyl('brass', 0.068, 0.068, 0.05, [0, -0.86, -0.2], [H, 0, 0], 8); for (const z of [-0.08, 0.22]) b.f.rod('cable', [0, -0.82, z], [-0.02, 0.12, -0.42 + z * 0.3], 0.012, 4); });
  // Hỏng: chuông đứt quai, nằm nghiêng trước giá, miệng và vai cùng chạm đất
  return (v, p) => { v.topple(p.broke, 0.62, 0.07); const ring = p.done * (1 - p.broke), k = p.broke; v.parts[0].position.set(0.08 * k, 1.88 - 1.68 * k * k, 0.16 * k); v.parts[0].rotation.set(Math.sin(p.t * 5.2) * (0.02 * p.ready + 0.17 * ring + 0.05 * p.flash) - 1.73 * k, 0.25 * k, 0); v.parts[1].rotation.x = 0.04 * Math.sin(p.t * 2) - (p.use ? Math.sin(p.t * 6) * 0.2 : 0) + Math.sin(p.t * 5.2 + 1.6) * 0.1 * ring; };
};

const ice = (k: number) => mix(0x2f6a8c, 0xd4f4ff, Math.min(1, k));
const hotvalve: Draw = (m) => {
  for (const x of [-0.36, 0.36]) m.box('rust', 0.14, 0.34, 0.4, [x, 0.17, 0], undefined, { bevel: 0.02 }); m.cyl('rust', 0.19, 0.19, 1.24, [0, 0.52, 0], [0, 0, H], 10, { tint: 0xffa890 }); for (const x of [-0.58, -0.3, 0.3, 0.58]) m.cyl('iron', 0.27, 0.27, 0.07, [x, 0.52, 0], [0, 0, H], 10, { tint: 0xd89880, hull: Math.abs(x) > 0.5 });
  m.f.lump('red', [0, 0.54, 0], [0.33, 0.33, 0.33], [0.4, 0.3, 0]); m.cyl('red', 0.17, 0.15, 0.3, [0, 0.6, 0.26], [H, 0, 0], 10); m.cyl('iron', 0.1, 0.09, 0.36, [0, 0.92, 0], undefined, 8); m.cyl('red', 0.13, 0.13, 0.06, [0, 1.08, 0], undefined, 8, { hull: true }); m.lamp([0, 1.2, 0], 0.075);
  for (const x of [-0.44, 0.44]) for (let i = 0; i < 2; i++) m.sig.geo(K.heat, new THREE.CylinderGeometry(0.197, 0.197, 0.045, 12, 1, true), [x + (i - 0.5) * 0.09, 0.52, 0], [0, 0, H]);
  m.part([0, 0.6, 0.44], (b) => { b.f.ring('red', 0.33, 0.042, [0, 0, 0], undefined, 14, 4, { size: 0.6, tint: 0xffb0a0 }); b.hull.add(new THREE.TorusGeometry(0.33, 0.045, 3, 10)); for (let i = 0; i < 4; i++) { const a = i * H + 0.4; b.f.rod('red', [0, 0, 0], [Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0], 0.026, 5); } b.f.cyl('brass', 0.07, 0.05, 0.1, [0, 0, 0.03], [H, 0, 0], 8); b.sig.ring(K.heat, 0.08, 0.115, [0, 0, 0.06], undefined, 10); });
  // Lớp băng bọc ngoài: còn đó khi việc cần làm là dụ boss phá băng
  m.part([0, 0, 0], (b) => { for (const [x, y, z, h, r, tx, tz] of [[-0.5, 0, 0.2, 0.95, 0.24, 0.1, 0.12], [0.5, 0, 0.16, 1.05, 0.25, 0.05, -0.1], [0.02, 0, 0.42, 0.82, 0.3, 0.12, 0], [-0.24, 0, -0.32, 1.0, 0.26, -0.15, 0.1], [0.28, 0, -0.3, 0.9, 0.26, -0.12, -0.1], [-0.2, 0.5, 0.2, 0.62, 0.2, 0.3, 0.35], [0.24, 0.5, 0.18, 0.55, 0.2, 0.25, -0.4]]) b.flat('wet').add(prism(r, h, ice, Math.round(x * 10 + z * 7) + 9), 0, [x, y, z], [tx, 0, tz]); }, [0, 0, 0], false);
  return (v, p) => { v.body.rotation.z = -0.12 * p.broke; const ice = Math.max(0.001, pop(p.made, 0.45, 1.05)); v.parts[1].visible = Number.isFinite(p.made) && p.made > 0.45 && p.act !== 'use' && p.state !== 'done' && p.state !== 'broken'; v.parts[1].scale.set(0.6 + 0.4 * ice, ice, 0.6 + 0.4 * ice); v.parts[0].rotation.z = v.spin + p.done * 4.4; v.parts[0].rotation.x = p.broke * 0.4; v.heat(0xff4a16, p.state === 'off' ? 0.35 : p.broke > 0.5 ? 0.1 : 1.3 + p.done * 1.2 + Math.sin(p.t * 3.3) * 0.3); };
};
/** Cụm tinh thể: [x, z, cao, bán kính, nghiêng]. */
const cluster = (list: number[][], seed: number): Draw => (m) => {
  const tall = Math.max(...list.map((o) => o[2])); m.crackHex = 0xffffff; m.aim = [0, tall * 0.46, 0]; m.aimR = 0.5;
  list.forEach(([x, z, h, r, k], i) => { const a = Math.atan2(x, z), rot: P3 = [Math.cos(a) * k, 0, -Math.sin(a) * k], g = prism(r, h, ice, seed + i); m.flat('wet').add(g, 0, [x, 0, z], rot); if (h > tall * 0.45) m.hull.add(g, [x, 0, z], rot);
    // Gân sáng dọc cạnh tinh thể
    if (i < 4) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(x, 0, z), q = (hash(i, seed) * 0.8 - 0.4), P = (y: number, o: number, u: number): P3 => { const v = new THREE.Vector3(Math.sin(q) * o + u, y, Math.cos(q) * o).applyMatrix4(M); return [v.x, v.y, v.z]; }; m.sig.line(K.heat, [P(h * 0.1, r * 0.9, 0), P(h * 0.3, r * 0.99, 0.02), P(h * 0.5, r * 1.06, -0.015), P(h * 0.7, r * 1.08, 0)], 0.05, [Math.sin(q), 0, Math.cos(q)], 0, 0.8); } });
  for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.52 + hash(i, seed) * 0.14; m.flat('skin').lump(i % 2 ? 0x4c5a66 : 0x6b7c88, [Math.sin(a) * r, 0.06, Math.cos(a) * r], [0.17, 0.13, 0.16], [i, i, 0], 0.14, 0); } m.sig.ring(K.lamp, 0.44, 0.5, [0, 0.12, 0], [-H, 0, 0], 12, 0.6);
  for (let q = 0; q < 5; q++) { const a = q * 1.257 + 0.2, r = list[0][3], P = (u: number, y: number, k: number): P3 => [list[0][0] + Math.sin(a + u) * r * k, y * tall, list[0][1] + Math.cos(a + u) * r * k]; m.sig.line(K.crack, [P(0, 0.76, 1.12), P(0.4, 0.58, 1.1), P(0.05, 0.4, 1.06), P(0.45, 0.2, 1.0)], 0.045, [Math.sin(a), 0, Math.cos(a)], 0.05 + q * 0.13, 0.4 + q * 0.13); }
  m.smashed((b) => { list.slice(0, 4).forEach(([x, z, h, r], i) => b.flat('wet').add(lathe((t, j) => ice(0.3 + t * 0.3 + (j % 2) * 0.2), [[r * 0.8, 0], [r, h * 0.2], [r * 0.4, h * 0.2 + 0.06]], 6, { seed: seed + i, jag: 0.14, wob: 0.06 }), 0, [x, 0, z])); shards(b, 'wet', (i) => ice(0.35 + (i % 4) * 0.2), 13, 1.05, 0.34, seed); for (let i = 0; i < 5; i++) b.flat('skin').lump(0x5c6a76, [Math.sin(i * 1.26) * 0.55, 0.06, Math.cos(i * 1.26) * 0.55], [0.17, 0.12, 0.16], [i, i, 0], 0.14, 0); b.sig.ring(K.lamp, 0.44, 0.5, [0, 0.13, 0], [-H, 0, 0], 12, 0.6); }, 'both');
  return (v, p) => { if (p.made < 1.3) { const k = Math.max(0.001, pop(p.made, 0.45, 1.1)); v.body.visible = p.made > 0.45; v.body.scale.set(0.5 + 0.5 * Math.min(1, k), k, 0.5 + 0.5 * Math.min(1, k)); } v.body.position.x = p.flash * 0.025 * Math.sin(p.t * 60); v.heat(0x7fe0ff, p.state === 'off' ? 0.3 : 0.9 + Math.sin(p.t * 2.2) * 0.35 + p.flash * 1.5); };
};
const crystal = cluster([[0, 0, 1.28, 0.27, 0.04], [0.3, 0.16, 0.95, 0.21, 0.38], [-0.3, 0.18, 1.0, 0.22, 0.36], [0.06, -0.3, 0.9, 0.22, 0.34], [-0.36, -0.2, 0.62, 0.17, 0.6], [0.4, -0.18, 0.6, 0.16, 0.62], [0.04, 0.42, 0.55, 0.16, 0.6]], 3);
const crystalHigh = cluster([[0, 0, 2.6, 0.3, 0.03], [0.25, 0.14, 1.75, 0.2, 0.2], [-0.26, 0.1, 1.95, 0.2, 0.16], [0.02, -0.28, 1.4, 0.2, 0.24], [-0.36, -0.22, 0.75, 0.17, 0.5], [0.42, -0.14, 0.8, 0.17, 0.5], [0.08, 0.42, 0.7, 0.16, 0.5]], 21);

/** Một lông vũ đồng dài `L` m dọc +Y: sống lông và các lưỡi xếp chéo hai bên. */
function plume(b: Bench, L: number, from = 0) {
  const s = b.flat('metal'), N = 9; s.add(pipe((t) => [Math.sin(t * 1.6) * 0.05 - 0.02, (from + t * (1 - from)) * L, 0], (t) => 0.036 * (1 - t * 0.7), 4, 5, 0xe0b060), 0);
  for (let i = Math.floor(from * N); i < N; i++) for (const k of [-1, 1]) { const f = (i + 0.6) / N, w = 0.3 * Math.sin(Math.PI * (0.16 + f * 0.8)), y = f * L; s.add(slabOf(k > 0 ? [[0, -0.05], [w, 0.12], [w * 0.86, 0.24], [0, 0.15]] : [[0, 0.15], [-w * 0.86, 0.24], [-w, 0.12], [0, -0.05]], 0.022, mix(0x7a3a1c, 0xd89a3c, f * 0.8 + (k > 0 ? 0.2 : 0)), i, 0xf0c878), 0, [0.03 * f, y, 0], [0, k * -0.24, 0]); }
}
/** Lông bay từ cánh gà tới bệ mất bao lâu (giây). */
export const FLY = 0.42;
const feather: Draw = (m) => {
  const stone = (t: number, j: number) => mix(0x5a4a3c, 0x9a8468, 0.2 + t * 0.5 + (j % 2) * 0.15), plinth = (b: Bench) => { b.flat('skin').add(lathe(stone, [[0.4, 0], [0.4, 0.16], [0.3, 0.24], [0.27, 1.0], [0.36, 1.08], [0.36, 1.2], [0, 1.2]], 8, { wob: 0.02 }), 0); for (const y of [0.34, 0.92]) b.f.ring('brass', 0.29, 0.03, [0, y, 0], [H, 0, 0], 10, 4); };
  plinth(m); m.hull.cyl(0.4, 0.4, 0.2, [0, 0.1, 0], undefined, 8).cyl(0.3, 0.27, 0.8, [0, 0.6, 0], undefined, 8).cyl(0.36, 0.36, 0.14, [0, 1.13, 0], undefined, 8); m.aim = [0.06, 1.6, 0.08]; m.aimR = 0.5; m.foot = 0.7;
  m.part([0, 1.12, 0], (b) => { plume(b, 1.34); b.hull.add(new THREE.SphereGeometry(1, 8, 6), [0, 0.76, 0], undefined, [0.27, 0.64, 0.05]); b.sig.bar(K.lamp, [0, 0.1, 0.035], [0.02, 0.62, 0.04], 0.03).bar(K.lamp, [0.02, 0.62, 0.04], [0.02, 1.18, 0.03], 0.024); b.sig.line(K.crack, [[-0.2, 0.5, 0.05], [-0.04, 0.56, 0.05], [0.05, 0.48, 0.05], [0.22, 0.58, 0.05]], 0.045, [0, 0, 1], 0.05, 0.7); }, [0.12, 0, -0.2]);
  m.flat('skin').lump(0x4a3c30, [0, 1.2, 0], [0.13, 0.06, 0.12], undefined, 0.2, 0); m.sig.band(K.lamp, 0.372, 0.045, [0, 1.14, 0], 8);
  m.smashed((b) => { plinth(b); b.flat('metal').add(pipe((t) => [t * 0.05, 1.16 + t * 0.24, 0], () => 0.034, 2, 5, 0xe0b060), 0); shards(b, 'metal', (i) => mix(0x7a3a1c, 0xd89a3c, (i % 5) / 4), 12, 0.95, 0.34, 6); b.sig.band(K.lamp, 0.372, 0.045, [0, 1.14, 0], 8); }, 'both');
  const UP = new THREE.Vector3(0, 1, 0), back = new THREE.Vector3(), rest = new THREE.Quaternion(), fly = new THREE.Quaternion();
  return (v, p) => {
    const q = v.parts[0], u = Math.min(1, p.made / FLY), hit = p.made - FLY; q.visible = p.made >= 0; q.position.set(0, 1.12, 0);
    q.rotation.set(0.12 + Math.sin(p.t * 17) * 0.05 * p.flash, 0, -0.2 + Math.sin(p.t * 2.3) * 0.02 * p.ready + (hit > 0 && hit < 1 ? Math.sin(hit * 62) * 0.2 * Math.exp(-hit * 7) : 0));
    // Gà vung cánh phóng lông: gốc lông đi trước, ngọn kéo sau, cắm phập xuống bệ rồi rung
    if (u < 1) { const d = 1 - u; back.set(p.src.x, p.src.y + 2.6, p.src.z); q.position.addScaledVector(back, d); q.position.y += 2.4 * u * d; rest.copy(q.quaternion); fly.setFromUnitVectors(UP, back.normalize()); q.quaternion.copy(fly).slerp(rest, Math.max(0, (u - 0.75) * 4)); }
  };
};

const DISC: [number, number][] = [[0.13, 0], [0.34, 0.05], [0.35, 0.09], [0.2, 0.19], [0.13, 0.27]];
const insulator: Draw = (m) => {
  const glaze = (t: number, j: number) => (t < 0.24 ? 0x5a3524 : t < 0.5 ? 0x8a5a40 : j % 2 ? 0xbfb6a4 : 0xd6cebc), pylon = (b: Bench) => { b.f.box('rust', 0.62, 0.08, 0.62, [0, 0.04, 0], undefined, { bevel: 0.015 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.f.rod('rust', [x * 0.24, 0.06, z * 0.24], [x * 0.15, 0.98, z * 0.15], 0.035, 5); for (let i = 0; i < 4; i++) { const S = Math.sin(i * H), C = Math.cos(i * H); b.f.rod('iron', [S * 0.23 - C * 0.22, 0.16, C * 0.23 + S * 0.22], [S * 0.17 + C * 0.16, 0.86, C * 0.17 - S * 0.16], 0.018, 4); } b.f.box('rust', 0.46, 0.09, 0.46, [0, 1.0, 0], undefined, { bevel: 0.015 }); b.f.plate('danger', 0.26, 0.26, [0, 0.55, 0.23]); };
  pylon(m); m.hull.box(0.62, 0.1, 0.62, [0, 0.05, 0]).box(0.46, 0.09, 0.46, [0, 1.0, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) m.hull.rod([x * 0.24, 0.06, z * 0.24], [x * 0.15, 0.98, z * 0.15], 0.035, 4); for (let i = 0; i < 4; i++) { m.flat('wet').add(lathe(glaze, DISC, 12, { seed: i }), 0, [0, 1.05 + i * 0.29, 0]); m.hull.cyl(0.35, 0.18, 0.18, [0, 1.16 + i * 0.29, 0], undefined, 12); }
  m.cyl('iron', 0.17, 0.14, 0.14, [0, 2.28, 0], undefined, 8); m.f.cyl('brass', 0.06, 0.06, 0.2, [0, 2.44, 0], undefined, 7); for (const s of [-1, 1]) { m.f.rod('cable', [0, 2.44, 0], [s * 0.52, 2.34, 0], 0.028, 5); m.f.cyl('iron', 0.05, 0.05, 0.08, [s * 0.52, 2.34, 0], [0, 0, H], 6); }
  m.aim = [0, 1.66, 0]; m.aimR = 0.52; m.foot = 0.7; m.crackHex = 0xffe08a; for (let i = 0; i < 3; i++) m.sig.band(K.heat, 0.142, 0.06, [0, 1.31 + i * 0.29, 0], 8, i * 0.25); m.sig.band(K.lamp, 0.16, 0.06, [0, 2.38, 0], 8);
  for (const [a, y] of [[0.2, 1.05], [-0.5, 1.34], [0.5, 1.63], [2.6, 1.34], [-2.2, 1.63]]) m.sig.line(K.crack, [[Math.sin(a - 0.3) * 0.36, y + 0.08, Math.cos(a - 0.3) * 0.36], [Math.sin(a) * 0.29, y + 0.13, Math.cos(a) * 0.29], [Math.sin(a + 0.2) * 0.23, y + 0.18, Math.cos(a + 0.2) * 0.23]], 0.045, [Math.sin(a), 0.6, Math.cos(a)], y - 1, y - 0.75);
  m.smashed((b) => { pylon(b); b.flat('wet').add(lathe(glaze, [[0.13, 0], [0.34, 0.05], [0.35, 0.09], [0.22, 0.17]], 12, { jag: 0.09 }), 0, [0, 1.05, 0]); b.f.cyl('iron', 0.05, 0.05, 0.34, [0.02, 1.26, 0], [0.1, 0, -0.16], 6); shards(b, 'wet', (i) => (i % 3 ? 0xd0c8b6 : 0x8a5a40), 12, 0.95, 0.24, 7); b.f.rod('cable', [0.05, 1.4, 0], [0.55, 0.05, 0.35], 0.028, 5); b.sig.band(K.lamp, 0.09, 0.06, [0.01, 1.2, 0], 8); }, 'both');
  return (v, p) => { v.body.position.x = p.flash * 0.02 * Math.sin(p.t * 60); v.heat(0x6fd8ff, p.state === 'off' ? 0.12 : p.state === 'ready' ? 1.5 + Math.sin(p.t * 7) * 0.9 : 0.5, 1, 0); };
};

export const MYTH: Partial<Record<DeviceLook, Draw>> = { mound, bellshadow, mirror, slab, bronze, vase, shell, sand, bell, hotvalve, crystal, crystalHigh, feather, insulator };
