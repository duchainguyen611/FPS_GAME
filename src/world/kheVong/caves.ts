import type { Kit, V3 } from '../saPa/kit';
import { CAVE } from './layout';
import type { LocalCave } from './local';
import { IRON, RUST, STEEL, WOOD } from './parts';
import { TONE, type RockMesh } from './rockMesh';
import { mix, n2, rnd, sm, type Seg } from './terrain';

/**
 * Hang quái: miệng vòm lởm chởm khoét vào vách, lòng hang ăn sâu, tối dần rồi ngoặt mất hút. Lòng thông thuỷ
 * (rộng, cao trong CAVE) để trống hoàn toàn; khung chống, xương, tơ nhớt đều nằm sát vách.
 */
const HOLE_SIDE = 6, N = 3, DEEP = [1.5, 2.2, 3.1, 4.2, 5.5, 7.1, 9, 11];
/** Kiểu miệng hang: khung gỗ, vòm thép, đá trơ; và ánh sáng trong hang: đèn mỏ, ánh đỏ sâu bên trong, tối. */
const frameOf = (i: number) => (['go', 'tho', 'thep', 'go', 'tho'] as const)[i % 5], lightOf = (i: number) => (['den', 'do', 'den', 'toi', 'do', 'den', 'do'] as const)[i % 7];
/** Độ tối của đá theo chiều sâu (1 ngoài miệng → 0 ở đáy). */
const gloom = (d: number) => (d < 0.4 ? 1 : Math.exp(-(d - 0.4) / 2.3) * (1 - sm(5.5, 8, d)));
const dim = (hex: number, k: number) => ((((hex >> 16) & 255) * k) << 16) | ((((hex >> 8) & 255) * k) << 8) | ((hex & 255) * k);

/** Điểm trên vòm miệng hang, `t` 0..1 từ chân này qua đỉnh sang chân kia. */
function archPoint(a0: number, a1: number, b: number): (t: number) => [number, number] {
  const M = 72, pts: [number, number][] = [], len = [0];
  for (let i = 0; i <= M; i++) { const f = (i / M) * Math.PI, c = Math.cos(f), s = Math.sin(f); pts.push([-Math.sign(c) * (c > 0 ? a0 : a1) * Math.abs(c) ** (2 / N), b * Math.abs(s) ** (2 / N)]); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  return (t) => { const q = Math.min(0.99999, Math.max(0, t)) * len[M]; let i = 0; while (len[i + 1] < q) i++; const f = (q - len[i]) / (len[i + 1] - len[i]); return [mix(pts[i][0], pts[i + 1][0], f), mix(pts[i][1], pts[i + 1][1], f)]; };
}

/** Khoét một hang: `rim` là các đỉnh mép lỗ trên vách (từ chân bên này, vòng lên, sang chân bên kia), nối liền vào lòng hang. */
export function carveCave(m: RockMesh, k: Kit, c: LocalCave, rim: number[], g: Seg, frame: number, bucket: number) {
  const id = c.index, n = rim.length, K = 4, F = 5, bend = rnd(id, 1) < 0.5 ? -1 : 1, style = frameOf(id), light = lightOf(id);
  // Toạ độ trong hang: u dọc vách, y cao, d sâu vào đá
  const W = (u: number, y: number, d: number): V3 => [c.wall + g.nx * d + g.dx * u, y, c.z + g.nz * d + g.dz * u];
  const local = (i: number) => { const p = m.at(i); return [(p[2] - c.z) * g.dz + (p[0] - c.wall) * g.dx, p[1], (p[0] - c.wall) * g.nx + (p[2] - c.z) * g.nz] as const; };
  const arch = archPoint(2.5 + rnd(id, 2) * 0.28, 2.5 + rnd(id, 3) * 0.28, 4.7 + rnd(id, 4) * 0.3), t = (p: number) => (p - 1) / (n - 3);
  const jag = (p: number, r: number, k: number): [number, number] => { const [u, y] = arch(t(p)), q = p <= 1 || p >= n - 2 ? 0 : k * rnd(id * 40 + p, r, 5), l = Math.hypot(u, y - 1.4) || 1, side = Math.abs(u) > 2.2 && y < 2.6 ? 0.45 : 1; return [u + (u / l) * q * side, Math.max(0.02, y + ((y - 1.4) / l) * q * (y > 1.4 ? 1 : 0))]; };
  const lip = 0.25 + rnd(id, 6) * 0.25;
  // Phễu quanh miệng: từ mép lỗ trên vách co dần về vòm
  const loops: number[][] = [rim];
  for (let q = 1; q <= K; q++) loops.push(rim.map((v, p) => {
    const [bu, by, bd] = local(v), e = q / K;
    // Ngưỡng cửa: nền chạy phẳng tới dưới mép sàn sân, đứng trong hang nhìn ra không thấy khe
    if (p === 0 || p === n - 1) return m.vert(...W(mix(bu, arch(p ? 1 : 0)[0], e), -0.012, -0.08), 0.35, 0.35);
    const [au, ay] = jag(p, 0, 0.42), gap = Math.hypot(au - bu, ay - by) / K, loose = Math.min(1, gap / 0.26), u = mix(bu, au, e), y = p === 1 || p === n - 2 ? 0.02 : mix(by, ay, e), up = sm(2, 3.6, y);
    const d = Math.min(Math.max(1.15, bd), mix(bd, lip + 0.35 * up, e ** 1.7) + (q < K ? ((n2(u * 0.8 + id * 7, y * 0.8, 61) - 0.42) * 1.5 + rnd(Math.floor(u / 0.9 + 0.3 * y), Math.floor(y / 0.8), id) * 0.5 - 0.2 + (rnd(id * 60 + p, q, 62) - 0.5) * 0.24) * sm(1.4, 2.8, y) * loose * Math.sin(Math.PI * e) : 0));
    return m.vert(...W(u + (q < K ? (rnd(id * 60 + p, q, 63) - 0.5) * 0.7 * gap * up : 0), y + (q < K && up > 0 ? (rnd(id * 60 + p, q, 64) - 0.5) * 0.7 * gap * up : 0), Math.max(0.03, d)), 0.12, 0.25 * up, q === K ? 0.86 : 1);
  }));
  // Lòng hang
  const rings: number[][] = [loops[K].slice(1, n - 1)], floors: number[][] = [];
  const row = (l: number, r: number, d: (e: number) => number, y: number) => { const a = local(l), b = local(r), out = [l]; for (let e = 1; e < F; e++) { const q = e / F, dd = d(q); out.push(m.vert(...W(mix(a[0], b[0], q), y + (y < 0 ? 0 : 0.004 + rnd(id, e, 70 + Math.round(dd * 10)) * 0.025), dd), 0.35, 0.35, gloom(dd))); } out.push(r); return out; };
  const depth0 = [local(rings[0][0])[2], local(rings[0][n - 3])[2]];
  floors.push(row(loops[K][0], loops[K][n - 1], () => -0.08, -0.012), row(rings[0][0], rings[0][n - 3], (q) => mix(depth0[0], depth0[1], q), 0));
  DEEP.forEach((d, r) => {
    const s = 1 - Math.max(0, d - 7) * 0.075, shift = bend * Math.max(0, d - 6.2) ** 2 * 0.09, ring: number[] = [];
    for (let p = 1; p < n - 1; p++) { const own = r ? (r > 1 ? 1 : 0.5) : 0, j0 = jag(p, 0, 0.42), j1 = jag(p, r + 1, 0.5), u = mix(j0[0], j1[0], own), y = mix(j0[1], j1[1], own); ring.push(m.vert(...W(u * s + shift, y * s, d + (p > 1 && p < n - 2 ? (rnd(id * 40 + p, r, 8) - 0.5) * 0.4 : 0)), 0.06, sm(0.4, 0.9, rnd(id, p, 9)) * 0.7, gloom(d))); }
    rings.push(ring); floors.push(row(ring[0], ring[n - 3], () => d, 0));
  });
  const hook = style === 'tho' ? 1.5 : style === 'go' ? 0.46 : 0.36, lamp = W(-1.6, 3.62, style === 'tho' ? 1.1 : style === 'go' ? 0.5 : 0.44), deep = W(-1.5 * bend, 0.7, 6.3), src = light === 'den' ? lamp : deep, tint = light === 'den' ? [1.05, 0.56, 0.22] : [0.62, 0.05, 0.02], r0 = light === 'den' ? 1.4 : 1.25;
  const build = () => {
    for (let q = 0; q < K; q++) for (let p = 0; p + 1 < n; p++) m.quad(loops[q][p], loops[q][p + 1], loops[q + 1][p + 1], loops[q + 1][p], bucket, 0, frame);
    for (let r = 0; r + 1 < rings.length; r++) for (let p = 0; p + 1 < n - 2; p++) m.quad(rings[r][p], rings[r][p + 1], rings[r + 1][p + 1], rings[r + 1][p], bucket);
    for (let r = 0; r + 1 < floors.length; r++) for (let e = 0; e < F; e++) m.quad(floors[r][e], floors[r + 1][e], floors[r + 1][e + 1], floors[r][e + 1], bucket, TONE.dirt);
    // Đáy: tối đen
    const end = rings[rings.length - 1], back = m.vert(...W(shiftAt(bend, 11.4), 1.2, 11.4), 0, 0, 0), fe = floors[floors.length - 1];
    for (let p = 0; p + 1 < end.length; p++) m.tri(end[p], end[p + 1], back, bucket); for (let e = 0; e < F; e++) m.tri(fe[e + 1], fe[e], back, bucket);
    // Đá vụn hai bên chân
    for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, d = 0.1 + rnd(id, i, 11) ** 1.6 * 4.5, r = 0.08 + rnd(id, i, 12) ** 2 * 0.24; m.boulder(...W(s * (2.12 + r * 0.8 + rnd(id, i, 13) * 0.22), r * 0.25, d), r, id * 100 + i, bucket, { dark: gloom(d), soil: 0.12, tone: rnd(id, i, 14) < 0.35 ? 1 : 0 }); }
  };
  // Lưới thô của hang: phễu, lòng, sàn, đáy
  const pick = [0, HOLE_SIDE >> 1, HOLE_SIDE, n >> 1, n - 1 - HOLE_SIDE, n - 1 - (HOLE_SIDE >> 1), n - 1], tube = (r: number) => pick.map((p) => rings[r][Math.min(n - 3, Math.max(0, p - 1))]), rows = [pick.map((p) => rim[p]), pick.map((p) => loops[K][p]), tube(2), tube(5), tube(rings.length - 1)];
  for (let r = 0; r + 1 < rows.length; r++) { for (let p = 0; p + 1 < pick.length; p++) m.sheet(rows[r][p], rows[r][p + 1], rows[r + 1][p + 1], rows[r + 1][p], bucket, r ? -1 : frame); if (r) m.sheet(rows[r][0], rows[r + 1][0], rows[r + 1][6], rows[r][6], bucket); }
  { const e = rows[4]; m.sheet(e[0], e[1], e[5], e[6], bucket); m.sheet(e[1], e[2], e[4], e[5], bucket); m.sheet(e[2], e[3], e[4], e[4], bucket); }
  if (light === 'toi') build(); else m.lit((x, y, z, nx, ny, nz) => { const dx = src[0] - x, dy = src[1] - y, dz = src[2] - z, l = Math.hypot(dx, dy, dz) || 1, e = (0.3 + 0.7 * Math.max(0, (dx * nx + dy * ny + dz * nz) / l)) / (1 + (l / r0) ** 2) * (1 - sm(4, 6.5, l)) * (1 - sm(7, 9, (x - c.wall) * g.nx)); return [tint[0] * e, tint[1] * e, tint[2] * e]; }, build);
  if (light === 'den') { k.log(IRON, [src[0], src[1] + hook, src[2]], [src[0], src[1] + 0.12, src[2]], 0.012, 3, 0x22252a, -1); k.lathe('iron', src[0], src[1] + 0.02, src[2], [[0.12, 0], [0.05, 0.1]], 8, 0x3a4148); k.lathe('glow', src[0], src[1] - 0.17, src[2], [[0.02, 0], [0.075, 0.07], [0.06, 0.18], [0, 0.2]], 8, 0xffb45e); }
  if (style === 'go') timber(k, id, W); else if (style === 'thep') steel(k, id, W);
  clutter(k, id, W, (p, r) => { const q = loops.concat(rings.slice(1).map((v) => [loops[K][0], ...v, loops[K][n - 1]])), i = Math.min(q.length - 2, Math.floor(r)), j = Math.min(n - 2, Math.floor(p)), a = m.at(q[i][j]), b = m.at(q[i][j + 1]), e = m.at(q[i + 1][j]), h = m.at(q[i + 1][j + 1]), u = p - j, v = r - i; return [0, 1, 2].map((s) => mix(mix(a[s], b[s], u), mix(e[s], h[s], u), v)) as V3; }, n);
}
const shiftAt = (bend: number, d: number) => bend * Math.max(0, d - 6.2) ** 2 * 0.09;
type At = (u: number, y: number, d: number) => V3;

/** Khung chống lò bằng gỗ: cột hơi xiêu, xà ngang, ván chèn; khung trong cùng đã gãy. */
function timber(k: Kit, id: number, W: At) {
  const h = CAVE.width / 2;
  [0.5, 2.3, 4.2, 6.1].forEach((d, i) => {
    const q = mix(1, 0.3, i / 3), r = 0.125 + rnd(id, i, 20) * 0.03, hex = dim([0xa98a66, 0x94775a, 0x8a7a66][(id + i) % 3], q), lean = (s: number) => (rnd(id, i, 22 + s) - 0.3) * 0.12;
    for (const s of [-1, 1]) k.log(WOOD, W(s * (h + r + 0.03 + Math.max(0, lean(s))), -0.05, d + lean(s + 3)), W(s * (h + r + 0.02), 4.1, d), r, 7, hex, dim(0xc0a27c, q));
    const broken = i === 2 && id % 2 === 0;
    k.log(WOOD, W(-h - 0.5, 4.04 + r, d - 0.02), broken ? W(0.5, 4.1 + r, d) : W(h + 0.5, 4.06 + r + lean(5) * 0.4, d + 0.02), r * 1.08, 7, hex, dim(0xc0a27c, q));
    if (broken) k.log(WOOD, W(0.9, 4.08 + r, d + 0.3), W(h + 0.5, 4.1 + r, d), r, 7, hex, dim(0xc0a27c, q));
    if (i > 2) return;
    for (let b = 0; b < 4; b++) { const u = -1.5 + b + rnd(id, i * 9 + b, 26) * 0.4, y = 4.09 + 2.08 * r + rnd(id, b, 27) * 0.02 + i * 0.017 + (b % 2) * 0.056; if (rnd(id, i * 7 + b, 28) < 0.25) continue; board(k, W, u, u + (rnd(id, b, 29) - 0.5) * 0.3, y - 0.05, d - 0.15, d + 1.95, 0.13 + rnd(id, b, 30) * 0.05, dim(0x8d7355, q * 0.85)); }
    for (const s of [-1, 1]) for (let b = 0; b < 3; b++) { if (rnd(id, i * 5 + b, 31 + s) < 0.3) continue; const y = 0.7 + b * 0.95 + rnd(id, b, 33) * 0.2 + i * 0.03; k.log(WOOD, W(s * (h + 0.31), y, d - 0.1), W(s * (h + 0.31), y + (rnd(id, b, 34) - 0.5) * 0.3, d + 1.75), 0.07, 4, dim(0x7d664c, q * 0.8), dim(0x94795a, q)); }
  });
  if (id % 3 === 0) for (const s of [-1, 1]) k.log(WOOD, W(s * (h + 0.02), 3.45, 0.42), W(s * (h - 0.42), 4.12, 0.42), 0.06, 6, 0x9a7d5c, 0xa88c68);
}
/** Tấm ván dẹt nằm dọc hang, từ (u0, d0) tới (u1, d1), đáy ở `y`, nửa rộng `w`. */
function board(k: Kit, W: At, u0: number, u1: number, y: number, d0: number, d1: number, w: number, hex: number) {
  const t = 0.05, P = [W(u0 - w, y, d0), W(u0 + w, y, d0), W(u1 + w, y, d1), W(u1 - w, y, d1), W(u0 - w, y + t, d0), W(u0 + w, y + t, d0), W(u1 + w, y + t, d1), W(u1 - w, y + t, d1)], len = d1 - d0;
  const face = (a: number, b: number, c: number, d: number, uw: number, ul: number) => { const uv = [[0, 0], [uw, 0], [uw, ul], [0, ul]]; k.quad(WOOD, P[a], P[b], P[c], P[d], uv, hex); k.quad(WOOD, P[d], P[c], P[b], P[a], [uv[3], uv[2], uv[1], uv[0]], hex); };
  face(0, 1, 2, 3, w * 2, len); face(0, 1, 5, 4, w * 2, t); face(0, 3, 7, 4, len, t); face(1, 2, 6, 5, len, t);
}
/** Vòm chống bằng thép cong rỉ sét, thanh giằng dọc. */
function steel(k: Kit, id: number, W: At) {
  const pts: [number, number][] = []; for (let i = 0; i <= 12; i++) { const f = (i / 12) * Math.PI, c = Math.cos(f), s = Math.sin(f); pts.push([-Math.sign(c) * 2.3 * Math.abs(c) ** (2 / 3.6), 4.32 * Math.abs(s) ** (2 / 3.6)]); }
  const ds = [0.42, 1.9, 3.4, 4.9, 6.4];
  ds.forEach((d, i) => { const q = mix(1, 0.25, i / 4), hex = dim(i % 2 ? RUST : 0x7c5a48, q); for (let j = 0; j + 1 < pts.length; j++) { const [a, b] = [pts[j], pts[j + 1]]; k.log(IRON, W(a[0], a[1] - 0.02, d), W(b[0], b[1] - 0.02, d), 0.075, 4, hex, i < 3 ? hex : -1); k.log(IRON, W(a[0] * 1.03, a[1] * 1.03, d + 0.1), W(b[0] * 1.03, b[1] * 1.03, d + 0.1), 0.05, 4, dim(STEEL, q), -1); } });
  for (const j of [2, 4, 6, 8, 10]) k.log(IRON, W(pts[j][0] * 1.02, pts[j][1] * 1.02, 0.3), W(pts[j][0] * 1.02, pts[j][1] * 1.02, 6.4), 0.035, 4, dim(0x6a5648, 0.7 - 0.1 * (id % 3)), -1);
}
/** Dấu vết quái: xương, vết cào trên đá, tơ nhớt vắt trên vòm. `surf(p, r)`: điểm trên mặt đá quanh miệng. */
function clutter(k: Kit, id: number, W: At, surf: (p: number, r: number) => V3, n: number) {
  const bone = 0xc9c0a6;
  if (id % 3 !== 1) for (let i = 0; i < 5; i++) {
    const s = rnd(id, i, 40) < 0.5 ? -1 : 1, d = 0.5 + rnd(id, i, 41) * 2.6, u = s * (1.78 + rnd(id, i, 42) * 0.3), a = rnd(id, i, 43) * 6.3, l = 0.16 + rnd(id, i, 44) * 0.16, p = W(u - Math.cos(a) * l * 0.4, 0.05, d - Math.sin(a) * l), q = W(u + Math.cos(a) * l * 0.4, 0.07, d + Math.sin(a) * l), hex = dim(bone, gloom(d) * 0.6 + 0.4);
    k.log('plain', p, q, 0.022, 5, hex, hex); for (const e of [p, q]) k.lathe('plain', e[0], e[1] - 0.035, e[2], [[0.012, 0], [0.042, 0.035], [0.012, 0.07]], 5, hex);
  }
  if (id % 4 === 0) { const [x, y, z] = W(-1.95, 0.02, 1.4); k.lathe('plain', x, y, z, [[0.05, 0], [0.11, 0.06], [0.12, 0.14], [0.07, 0.22], [0, 0.24]], 8, bone, 1, 1.25); for (const s of [-1, 1]) { const [ex, ey, ez] = W(-1.95 + s * 0.05, 0.13, 1.4 - 0.13); k.lathe('plain', ex, ey - 0.03, ez, [[0, 0], [0.032, 0.03], [0, 0.06]], 5, 0x191a1c); } }
  // Vết cào: ba, bốn rãnh sẫm song song chạy xiên theo mặt đá ngay miệng hang
  if (id % 2 === 0) for (const [p0, far] of [[rnd(id, 50) < 0.5 ? 4.4 : n - 5.6, 0]] as const) for (let j = 0; j < 4; j++) {
    const L = 7, line = Array.from({ length: L + 1 }, (_, i) => surf(p0 + j * 0.2 + (i / L) * 0.9, 1.6 + far + (i / L) * 3.2)), wide = 0.022 + (j % 2) * 0.012;
    for (let i = 0; i < L; i++) { const a = line[i], b = line[i + 1]; k.log('plain', a, b, wide * Math.sin(((i + 0.7) / (L + 0.4)) * Math.PI), 4, 0x17181a, -1); }
  }
  // Tơ nhớt
  if (id % 3 === 2 || id % 5 === 0) for (let i = 0; i < 9; i++) {
    const r = 3.6 + rnd(id, i, 51) * 4, a = surf(n * (0.25 + rnd(id, i, 52) * 0.2), r), b = surf(n * (0.55 + rnd(id, i, 53) * 0.22), r + rnd(id, i, 54)), sag = 0.12 + rnd(id, i, 55) * 0.4, w = 0.007 + rnd(id, i, 56) * 0.013, hex = dim(0xc4ccae, 0.45 + 0.5 * rnd(id, i, 57));
    const at = (t: number): V3 => [mix(a[0], b[0], t), Math.max(4.12, mix(a[1], b[1], t) - sag * 4 * t * (1 - t)), mix(a[2], b[2], t)];
    for (let j = 0; j < 5; j++) k.log('plain', at(j / 5), at((j + 1) / 5), w, 3, hex, -1);
    const h = at(0.3 + rnd(id, i, 58) * 0.4), l = 0.04 + rnd(id, i, 59) * 0.06; k.log('plain', h, [h[0], h[1] - l, h[2]], w * 0.8, 3, hex, -1); k.lathe('plain', h[0], h[1] - l - 0.05, h[2], [[0, 0], [w * 1.7, 0.03], [w * 0.8, 0.07]], 4, hex);
  }
}
