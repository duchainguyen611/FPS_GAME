import { hash, type V3 } from '../../saPa/kit';
import type { Forge } from '../forge';
import { decal, scatterPools, tracks, type Pool } from '../ground';
import { LINK, type Piece } from '../layout';
import { CRETE, HEWN, IRON, LUMP, PAINT, TIN, WOOD, YELLOW } from '../parts';
import { banner, heap, outfit, wallAt } from '../props';
import { board } from '../structures';
import type { Yard } from '../yard';
import { bolt, both, dimmer, face, frames, gloom, HALF, item, lay, netting, rail, railSpan, reserve, rubble, sides, spill, stain, stand, track, tubBody, tubFrame, wheel } from './khe0';
import type { Own } from './types';

/** Sân 2 Bãi lật toa: nơi lật goòng đổ than. Tường rọ đá lưới thép ghim bằng cọc ray; trụ hãm là toa hỏng dựng đứng chèn than hoặc cũi tà vẹt chèn đá; cổng và cột đèn ghép từ ray cũ. */
const STONE = [0xa7a093, 0x8f8a80, 0xb3a893, 0x7f7c76, 0x9c9180], ZINC = 0xb3b0a4, HULL = 0x9aa39a, RAILS = 0x8c6e50, TIES = [0x8b8372, 0x716a5e, 0xa09682, 0x625b50], UV = [0, 0], COAL = [0x1f2024, 0x2b2d31, 0x17181b], SEAM = [0x4a4b50, 0x37383d, 0x5c5d61], BLUE = 0x5b7a92, TIE = 0x7f766a;

/** Rọ đá: đá hộc xếp trong lưới thép, khung cốt thép, dây buộc xoắn, cọc ray đóng giữa các rọ; mặt trên cũng lưới và đá. */
function wall(f: Forge, s: Forge, L: number, H: number, T: number, q: number) {
  const n = Math.max(1, Math.round(L / 1.95)), w = L / n, tiers = H > 1.8 ? 2 : 1, h = H / tiers; gloom(f, 0, 0, -T, L, H - 0.06, -0.12); face(f, LUMP, 0, 0, L, H, -0.05, 0x24221f, [0.6, 0.6, 0.6, 0.6]);
  for (let t = 0; t < tiers; t++) { const y0 = t * h + 0.01, y1 = (t + 1) * h - 0.012; rubble(f, HEWN, 0, L, y0, y1, -0.02, 0.4, q + t * 13, STONE, 0.07); for (let i = 0; i < n; i++) { const a = i * w; netting(f, a, y0, a + w, y1, 0.05, 0.155, ZINC); for (const y of [y0 + 0.01, y1 - 0.01]) f.strut(IRON, [a, y, 0.045], [a + w, y, 0.045], 0.028, 0.028, dimmer(ZINC, 0.85)); for (let k = 0; k < 5; k++) face(s, IRON, a - 0.03, y0 + 0.06 + (k * (y1 - y0 - 0.12)) / 5, a + 0.03, y0 + 0.085 + (k * (y1 - y0 - 0.12)) / 5, 0.066, ZINC); } }
  f.at(0, H - 0.055, -T, 0, () => { f.at(0, 0, T - 0.02, 0, () => rubble(f, HEWN, 0, L, 0, T, 0, 0.5, q + 41, STONE, 0.05), -HALF); f.at(0, 0, T, 0, () => { for (let i = 0; i <= n; i++) f.strut(IRON, [Math.min(L - 0.02, i * w), 0, 0.056], [Math.min(L - 0.02, i * w), T, 0.056], 0.024, 0.024, ZINC); }, -HALF); });
  for (let i = 0; i <= n; i += 2) { const x = Math.min(L - 0.08, Math.max(0.08, i * w)); rail(f, [x, 0, -0.045], [x, H + 0.16 + hash(i, q) * 0.1, -0.045], [0, 0, 1], hash(i, q, 1) < 0.5 ? RAILS : 0x7c6248); }
  const m = Math.max(1, Math.round(L / 5)), e = L / m; for (let i = 0; i < m; i++) { stain(f, 'rust', (i + 0.2 + hash(i, q, 2) * 0.6) * e, H * 0.62, 0.058, Math.min(1.1, e * 0.4), H * 0.7, 0.5); stain(f, 'moss', (i + 0.5) * e, 0.2, 0.058, e * 0.92, 0.42, 0.7); }
}

/** Dải sơn cảnh báo vàng đen đã mòn quanh trụ, để người chơi vẫn nhận ra trụ hãm. */
const hazard = (f: Forge, s: Forge, X: number, Z: number, seed: number) => sides(f, s, X, Z, (h, i) => { const n = 7, c = (v: number) => Math.max(-h, Math.min(h, v)); for (let j = -1; j <= n; j++) { const a = -h + (j * 2 * h) / n, b = a + (2 * h) / n, k = 0.66 + hash(j, i, seed) * 0.36; if (c(b + 0.12) - c(a - 0.12) < 0.02) continue; f.quad(PAINT, [c(a - 0.12), 1.06, 0], [c(b - 0.12), 1.06, 0], [c(b + 0.12), 1.52, 0], [c(a + 0.12), 1.52, 0], [[a, 0], [b, 0], [b, 0.5], [a, 0.5]], j % 2 ? 0x25272b : YELLOW, [k * 0.8, k * 0.8, k, k]); } if (hash(i, seed, 9) < 0.45) stain(f, 'chip', h * (hash(i, seed, 8) - 0.5), 1.3, 0.004, 0.6, 0.4, 1); stain(f, 'rust', -h * 0.35, 1.22, 0.005, 0.9, 0.6, 0.8); });
/** Bệ bê tông sứt dưới trụ. */
const footing = (f: Forge, seed: number) => { f.block(CRETE, -1.0, 0, -1.0, 1.0, 0.26, 1.0, 0.06, 0x9d9f98, { ao: 0.5, rough: 0.04, seed }); for (let i = 0; i < 4; i++) f.at(0, 0, 0, i * HALF, () => stain(f, 'moss', 0, 0.12, 1.004, 1.8, 0.24, 0.6)); };
/** Toa goòng hỏng dựng đứng trên bệ, miệng toa quay ra sân, bên trong lèn chặt than; gầm, bánh xe áp mặt sau. */
function upright(yd: Yard, p: Piece) {
  stand(yd, p, p.x < yd.W / 2 ? HALF : -HALF, (f, s, _X, _Z, H) => {
    const sd = p.x * 3 + p.y, y0 = 0.24, y1 = H - 0.05; footing(f, sd); gloom(f, -0.86, 0, -0.86, 0.86, H - 0.1, 0.86);
    // Vỏ thùng: đáy (mặt sau), hai thành, đầu thùng ngửa lên trời
    const B = 0.885, F = 0.93, zb = -0.8, zf = 0.86, P = (m: number, z: number, y: number): V3 => [m * (z < 0 ? B : F), y, z];
    both((m) => { const q = [P(m, zf, y0), P(m, zb, y0), P(m, zb, y1), P(m, zf, y1)], u = [[0, 0], [1.6, 0], [1.6, 2.7], [0, 2.7]]; if (m > 0) f.quad(IRON, q[0], q[1], q[2], q[3], u, HULL, [0.6, 0.6, 1, 1]); else f.quad(IRON, q[1], q[0], q[3], q[2], [u[1], u[0], u[3], u[2]], HULL, [0.6, 0.6, 1, 1]); for (const y of [0.5, 0.96, 1.62, 2.24, 2.8]) f.strut(IRON, [m * (B + 0.02), y, zb], [m * (F + 0.02), y, zf], 0.07, 0.07, 0x86705f); f.at(m * 0.952, 0, 0, m * HALF, () => { stain(f, 'rust', 0.2, 2.1, 0.012, 1.2, 1.4, 0.8); stain(f, 'oil', -0.3, 0.7, 0.012, 1.0, 0.8, 0.6); }); });
    f.quad(IRON, [B, y0, zb], [-B, y0, zb], [-B, y1, zb], [B, y1, zb], [[0, 0], [1.8, 0], [1.8, 2.7], [0, 2.7]], dimmer(HULL, 0.8), [0.55, 0.55, 0.9, 0.9]); f.quad(IRON, [-F, y1, zf], [F, y1, zf], [B, y1, zb], [-B, y1, zb], [[0, 0], [1.9, 0], [1.9, 1.7], [0, 1.7]], HULL); for (const x of [-0.5, 0.5]) f.box(IRON, x - 0.05, y1, zb, x + 0.05, y1 + 0.035, zf, 0x86705f, { skip: 'b' });
    // Miệng toa: khung mép, than lèn, chảy tràn xuống bệ
    for (const [a, b] of [[[-F, y0, zf], [-F, y1, zf]], [[F, y0, zf], [F, y1, zf]], [[-F, y1 - 0.04, zf], [F, y1 - 0.04, zf]], [[-F, y0 + 0.04, zf], [F, y0 + 0.04, zf]]] as [V3, V3][]) f.strut(IRON, a, b, 0.1, 0.12, 0x8d7565, true); face(f, LUMP, -F + 0.04, y0, F - 0.04, y1, zf - 0.08, 0x1b1c1f, [0.7, 0.7, 0.9, 0.9]); rubble(f, HEWN, -F + 0.05, F - 0.05, y0 + 0.06, y1 - 0.08, zf - 0.04, 0.27, sd, SEAM, 0.1);
    for (const y of [0.98, 1.6]) f.box(IRON, -0.95, y - 0.035, 0.88, 0.95, y + 0.035, 0.945, 0x86705f, { skip: 'n' });
    // Gầm: hai dầm dọc, xà, bốn bánh, móc nối
    both((m) => { f.box(IRON, m * 0.42 - 0.06, y0, -0.94, m * 0.42 + 0.06, y1, zb, 0x6a584c, { skip: 'nb' }); for (const y of [0.78, 2.2]) f.at(m * 0.72, y, zb + 0.02, m * HALF, () => wheel(f, 0, 0, 0.1, 0.27, 0x7b6a5e, 14)); }); for (const y of [0.78, 2.2]) f.drum(IRON, [-0.86, y, zb - 0.03], [0.86, y, zb - 0.03], 0.055, 8, 0x5a4b42); for (const y of [0.4, 1.48, 2.66]) f.box(IRON, -0.42, y, -0.93, 0.42, y + 0.1, zb, 0x6a584c, { skip: 'n' });
    f.pipe(IRON, [[0, y1, -0.1], [0, H + 0.02, -0.1], [0, H + 0.02, 0.12], [0, y1, 0.12]], 0.028, 6, 0x5a4b42, 0.05); hazard(f, s, 0.985, 0.955, sd); spill(s, 0, 0.02, 1.25, 1.1, 0.5, 16, sd, 0.07);
  });
}
/** Cũi tà vẹt: xếp so le từng lớp như cũi chống lò, lõi lèn đá hộc, bốn góc nẹp thép tán đinh. */
function crib(yd: Yard, p: Piece) {
  stand(yd, p, 0, (f, s, _X, _Z, H) => {
    const sd = p.x + p.y * 3, y0 = 0.24, n = 13, d = (H - 0.06 - y0) / n; footing(f, sd); gloom(f, -0.86, 0, -0.86, 0.86, H - 0.1, 0.86);
    sides(f, s, 0.8, 0.8, (h, i) => { face(f, LUMP, -h, y0, h, H - 0.06, -0.02, 0x2a2724, [0.6, 0.6, 0.6, 0.6]); rubble(f, HEWN, -h, h, y0, H - 0.1, 0, 0.37, sd + i * 5, STONE, 0.06); });
    for (let r = 0; r < n; r++) for (const u of [-0.8, -0.27, 0.27, 0.8]) { const k = hash(r, u, sd), a = u - 0.115, b = u + 0.115, y = y0 + r * d, e = 0.93 - hash(r, u, sd + 1) * 0.045, g = 0.93 - hash(r, u, sd + 2) * 0.045, hex = dimmer(TIES[Math.floor(k * 4)], 0.85 + k * 0.3); if (r % 2) f.block(WOOD, a, y, -e, b, y + d - 0.008, g, 0.012, hex, { rough: 0.01, seed: r + u }); else f.at(0, 0, 0, HALF, () => f.block(WOOD, a, y, -e, b, y + d - 0.008, g, 0.012, hex, { rough: 0.01, seed: r + u })); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { f.box(IRON, a * 0.945 - 0.012, y0, b > 0 ? 0.8 : -0.955, a * 0.945 + 0.012, H - 0.1, b > 0 ? 0.955 : -0.8, 0x86705f, { skip: 'b' }); f.box(IRON, a > 0 ? 0.8 : -0.955, y0, b * 0.945 - 0.012, a > 0 ? 0.955 : -0.8, H - 0.1, b * 0.945 + 0.012, 0x86705f, { skip: 'b' }); }
    for (let i = 0; i < 4; i++) f.at(0, 0, 0, i * HALF, () => s.at(0, 0, 0, i * HALF, () => { for (const x of [-0.88, 0.88]) for (let k = 0; k < 7; k++) bolt(s, x, 0.42 + k * 0.38, 0.96, 0.022); stain(f, 'oil', 0.1, 2.3, 0.94, 1.3, 1, 0.5); }));
    for (let i = 0; i < 7; i++) f.box(WOOD, -0.93, H - 0.07, -0.93 + i * 0.267, 0.93, H - 0.012 - hash(i, sd) * 0.01, -0.677 + i * 0.267, dimmer(TIES[i % 4], 1.1), { rot: true, skip: 'b' }); hazard(f, s, 0.962, 0.962, sd); spill(s, 0, 0.02, 0, 1.5, 1.5, 12, sd, 0.05, [0x6d6a64, 0x86827a, 0x1f2024]);
  });
}

/** Cổng ghép từ thanh ray: trụ bốn ray bó đai, giàn ray, chồng tà vẹt làm đà, trên đỉnh một toa goòng đang lật đổ than. */
function gate(f: Forge, s: Forge) {
  const A = LINK.half + 0.02, top = 5.4;
  both((m) => {
    const c = m * (A + 0.48); f.block(CRETE, c - 0.5, 0, -0.52, c + 0.5, 0.5, 0.5, 0.07, 0x9b9d96, { ao: 0.5, rough: 0.04, seed: m + 3 });
    for (const [x, z, u] of [[c - 0.3, -0.3, [0, 0, -1]], [c + 0.3, -0.3, [0, 0, -1]], [c - 0.3, 0.26, [0, 0, 1]], [c + 0.3, 0.26, [0, 0, 1]]] as [number, number, V3][]) rail(f, [x, 0.4, z], [x, top + 0.5 + hash(x, z) * 0.5, z], u, RAILS, 1.35); for (let i = 0; i < 5; i++) { const y = 0.75 + i * 1.02; f.box(IRON, c - 0.42, y, -0.36, c + 0.42, y + 0.12, 0.32, 0x7a6252, { skip: '' }); for (const x of [-0.3, 0.3]) bolt(s, c + x + 0.07, y + 0.06, 0.325, 0.022); if (i < 4) { const e = (i % 2 ? 1 : -1) * 0.26; f.strut(IRON, [c - e, y + 0.12, 0.27], [c + e, y + 1.02, 0.27], 0.09, 0.03, 0x86705f); } }
    rail(f, [m * (A + 0.95), 0.2, 0.0], [m * (A + 0.72), 4.1, 0.0], [m, 0.06, 0], 0x7c6248, 1.2);
  });
  for (const [y, z, u] of [[4.28, 0.3, [0, -1, 0]], [4.28, -0.3, [0, -1, 0]], [5.32, 0.3, [0, 1, 0]], [5.32, -0.3, [0, 1, 0]]] as [number, number, V3][]) rail(f, [-A - 0.95, y, z], [A + 0.95, y, z], u, RAILS, 1.3); face(f, IRON, -A - 0.1, 4.3, A + 0.1, 5.3, 0.1, 0x7a6858); f.at(0, 0, -0.1, Math.PI, () => face(f, IRON, -A - 0.1, 4.3, A + 0.1, 5.3, 0, 0x7a6858)); for (let i = 0; i < 9; i++) { const a = -A + (i * A * 2) / 9, b = a + (A * 2) / 9; for (const z of [0.24, -0.24]) f.strut(IRON, [a, i % 2 ? 5.26 : 4.32, z], [b, i % 2 ? 4.32 : 5.26, z], 0.1, 0.05, 0x86705f); }
  for (let i = 0; i < 17; i++) f.box(WOOD, -A + i * 0.49, top + 0.08, -0.72 + hash(i, 1) * 0.1, -A + 0.24 + i * 0.49, top + 0.24, 0.62 - hash(i, 2) * 0.1, TIES[i % 4]); for (const z of [-0.36, 0.36]) rail(f, [-A - 0.5, top + 0.24, z], [A + 0.5, top + 0.24, z], [0, 1, 0], RAILS);
  f.at(-2.1, top + 1.05, 0, 0, () => { tubFrame(f, 0.92, 0.6, 0.2); f.at(0, 0.3, 0.1, 0, () => { tubBody(f, 0.8, 1.02, 0.36, 0.62, 0.85, HULL); heap(f, 0, 0.5, 0.05, 0.86, 0.42, 0.5, 5, 10); }, 0.5); }); for (let i = 0; i < 14; i++) s.lump(LUMP, -2.7 + hash(i, 4) * 1.3, top + 0.3 + hash(i, 5) * 0.1, 0.35 + hash(i, 6) * 0.25, 0.09, 0.07, 0.08, i, COAL[i % 3]);
  for (const x of [1.35, 2.35]) { f.drum(IRON, [x, top + 0.63, -0.42], [x, top + 0.63, 0.42], 0.06, 8, 0x5a4b42); f.at(x, top + 0.63, 0.46, 0, () => wheel(f, 0, 0, 0, 0.27, 0x7b6a5e)); f.at(x, top + 0.63, -0.46, Math.PI, () => wheel(f, 0, 0, 0, 0.27, 0x7b6a5e)); }
}
/** Cột đèn: ba thanh ray chụm đầu, giằng thép tròn, chao đèn pha tròn có lồng, ánh trắng. */
function lamp(f: Forge, s: Forge, q: number) {
  const P = (i: number, t: number): V3 => { const a = i * 2.094 + 0.52, r = 0.3 * (1 - t) + 0.05; return [Math.sin(a) * r, 1.2 + t * 2.95, Math.cos(a) * r * 0.62]; };
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; rail(f, P(i, 0), P(i, 1), [Math.sin(a), 0, Math.cos(a)], hash(i, q) < 0.5 ? RAILS : 0x7c6248, 0.9); for (const t of [0.12, 0.42, 0.7]) f.strut(IRON, P(i, t), P((i + 1) % 3, t), 0.04, 0.02, 0x6a584c); } f.block(CRETE, -0.36, 1.12, -0.26, 0.36, 1.32, 0.26, 0.04, 0x9b9d96, { rough: 0.03, seed: q });
  f.drum(IRON, [0, 4.08, 0], [0, 4.2, 0], 0.13, 10, 0x5a4b42); f.strut(IRON, [0, 4.16, 0], [0, 4.34, 0.2], 0.07, 0.07, 0x5a4b42, true); f.at(0, 4.4, 0.24, 0, () => { f.drum(PAINT, [0, 0, -0.18], [0, 0, 0.05], 0.26, 16, 0x4c5a5c); f.drum(PAINT, [0, 0, -0.26], [0, 0, -0.17], 0.15, 12, 0x3d494b); f.drum(PAINT, [0, 0, 0.0], [0, 0, 0.054], 0.222, 18, 0x59645f); f.at(0, 0, 0.055, 0, () => { f.lathe('glow', 0, 0, 0, [[0.2, 0], [0.19, 0.012], [0.105, 0.02]], 18, 0x6c7772); f.lathe('glow', 0, 0, 0, [[0.105, 0.02], [0.085, 0.045], [0, 0.058]], 14, 0xdfe8dc); }, HALF); for (const o of [-0.09, 0.09]) { s.strut(IRON, [o, -0.26, 0.085], [o, 0.26, 0.085], 0.014, 0.014, 0x3a3835); s.strut(IRON, [-0.26, o, 0.085], [0.26, o, 0.085], 0.014, 0.014, 0x3a3835); } }, 0.42);
}

// ───── Đồ dọc vách ─────
/** Toa goòng lật nghiêng đổ than ra bờ đất. */
const tipped = item(1.75, (f, s, q) => { const m = q % 2 ? 1 : -1; heap(f, -m * 0.2, 1.1, -0.35, 1.3, 0.42, 0.4, q, 12); f.at(m * 0.15, 1.72, -1.0, (hash(q, 1) - 0.5) * 0.4, () => { f.at(0, 0, 0, 0, () => { tubFrame(f, 1.15, 0.66, 0.24); f.at(0, 0.02, 0, 0, () => tubBody(f, 0.95, 1.22, 0.42, 0.68, 0.86, HULL)); f.quad(LUMP, [-1.1, 0.62, 0.55], [1.1, 0.62, 0.55], [1.1, 0.4, -0.5], [-1.1, 0.4, -0.5], [UV, UV, UV, UV], 0x1f2024); }, 1.02); }); for (let i = 0; i < 12; i++) s.lump(LUMP, (hash(i, q) - 0.5) * 2.6, 1.3 + hash(i, q, 1) * 0.12, -0.12 - hash(i, q, 2) * 0.5, 0.1, 0.08, 0.1, q + i, COAL[i % 3]); });
/** Bánh xe goòng cả trục, dựng hàng trên hai khúc ray. */
const axles = item(1.35, (f, _, q) => { for (const z of [-0.95, -0.28]) rail(f, [-1.3, 1.2, z], [1.3, 1.2, z], [0, 1, 0], RAILS); for (let i = 0; i < 4; i++) { const x = -0.98 + i * 0.64 + (hash(i, q) - 0.5) * 0.08, r = 0.29, y = 1.33 + r; f.drum(IRON, [x, y, -1.15], [x, y, -0.05], 0.05, 8, 0x5a4b42); f.at(x, y, -0.24, 0, () => wheel(f, 0, 0, 0, r, [0x7b6a5e, 0x8a6e58, 0x6c625c][i % 3])); f.at(x, y, -1.0, Math.PI, () => wheel(f, 0, 0, 0, r, 0x7b6a5e)); } f.at(0.95, 1.2, -0.02, 0.5, () => wheel(f, 0, 0.34, 0, 0.3, 0x86705f), -0.35); });
/** Chồng tà vẹt dự trữ, kê so le. */
const ties = item(1.3, (f, _, q) => { for (let r = 0; r < 5; r++) for (let i = 0; i < (r % 2 ? 3 : 4 - Math.floor(r / 3)); i++) { const k = hash(r, i, q), hex = dimmer(TIES[Math.floor(k * 4)], 0.9 + k * 0.25); if (r % 2) f.block(WOOD, -0.95 + i * 0.85, 1.2 + r * 0.17, -1.35, -0.7 + i * 0.85, 1.365 + r * 0.17, -0.1 - k * 0.1, 0.015, hex); else f.block(WOOD, -1.22 + k * 0.08, 1.2 + r * 0.17, -1.3 + i * 0.33, 1.2 - k * 0.1, 1.365 + r * 0.17, -1.06 + i * 0.33, 0.015, hex, { seed: i }); } });
/** Khung gầm toa trơ dựng tựa vào đá, vỏ thùng úp bên cạnh. */
const frame = item(1.55, (f, _, q) => { f.at(-0.6, 1.2, -0.62, 0.1, () => f.at(0, 1.2, 0, 0, () => f.at(0, 0, 0, 0, () => tubFrame(f, 1.1, 0.7, 0.24), 0, HALF)), -0.32); f.at(0.72, 1.98, -0.72, 0.3 + (hash(q, 2) - 0.5) * 0.4, () => tubBody(f, 0.6, 0.76, 0.42, 0.6, 0.78, dimmer(HULL, 0.85)), 0, Math.PI); });
/** Giá ba chân tời xích, dưới treo một bánh xe đang tháo. */
const tripod = item(1.15, (f, _, q) => { const T: V3 = [0, 3.35, -0.6]; for (const [x, z] of [[-0.95, -0.1], [0.95, -0.2], [0.1, -1.35]]) f.pipe(IRON, [[x, 1.15, z], T], 0.05, 7, 0x7a6252); f.drum(IRON, [-0.1, 3.18, -0.6], [0.1, 3.18, -0.6], 0.13, 12, 0x5a4b42); f.pipe(IRON, [[0.05, 3.1, -0.6], [0.05, 2.2, -0.6]], 0.018, 4, 0x4a4340); f.pipe(IRON, [[-0.1, 3.1, -0.6], [-0.16, 1.6, -0.5]], 0.014, 4, 0x4a4340); f.at(0.05, 1.86, -0.6, 0.4 + hash(q, 1) * 0.5, () => { wheel(f, 0, 0, 0.05, 0.32, 0x86705f); f.at(0, 0, 0, Math.PI, () => wheel(f, 0, 0, 0.05, 0.32, 0x86705f)); }); });
/** Biển báo hàn lên hai khúc ray cắm đất. */
const plate = (id: string) => item(0.85, (f, s, q) => { both((m) => rail(f, [m * 0.52, 1.1, -0.3], [m * 0.52 + (hash(q, m) - 0.5) * 0.06, 3.05 + hash(q, m, 1) * 0.12, -0.3], [0, 0, 1], RAILS, 0.9)); for (const y of [2.0, 2.72]) { f.box(IRON, -0.62, y, -0.19, 0.62, y + 0.06, -0.165, 0x7a6252); for (const x of [-0.52, 0.52]) bolt(s, x, y + 0.03, -0.16, 0.024); } board(f, id, 0, 2.38, -0.15, 1.3); });
/** Đồ thấp dưới chân tường: bánh xe nằm bẹt, khúc ray cưa dở, tà vẹt mục, than vương. */
const low = (f: Forge, s: Forge, q: number) => { const k = q % 3; if (k === 0) f.at(-0.2, 0.09, 0.55, 0, () => wheel(f, 0, 0, 0.02, 0.3, 0x86705f), -HALF); else if (k === 1) rail(f, [-0.8, 0, 0.42], [0.7, 0, 0.6], [0, 1, 0], RAILS); else f.block(WOOD, -0.9, 0, 0.36, 0.9, 0.16, 0.6, 0.015, TIES[1], { rough: 0.02, seed: q }); spill(s, 0.3, 0, 0.6, 0.7, 0.3, 10, q, 0.06); };

// ───── Vật mốc của bãi lật toa: guồng lật, cần cẩu, dãy phễu, cáp treo, bàn xoay ─────
/** Vành thép đứng mặt quay về +z: mặt trước, mặt ngoài, mặt trong; vài đoạn sơn vàng đen. */
function hoop(f: Forge, y: number, r0: number, r1: number, z0: number, z1: number, n: number) {
  const P = (i: number, r: number, z: number): V3 => { const a = (i / n) * 6.28319; return [Math.sin(a) * r, y + Math.cos(a) * r, z]; };
  for (let i = 0; i < n; i++) {
    const j = i + 1, k = 0.82 + hash(i, r1, z1) * 0.3, w = (6.28319 * r1) / n, hex = i % 8 < 3 ? (i % 8 === 1 ? 0x2a2c30 : 0xb99a35) : BLUE, U = [[w, r1 - r0], [0, r1 - r0], [0, 0], [w, 0]], V = [[0, 0], [w, 0], [w, z1 - z0], [0, z1 - z0]];
    f.quad(PAINT, P(j, r1, z1), P(i, r1, z1), P(i, r0, z1), P(j, r0, z1), U, hex, [k, k, k * 0.85, k * 0.85]); f.quad(IRON, P(i, r1, z1), P(j, r1, z1), P(j, r1, z0), P(i, r1, z0), V, 0x8f8a84, [1, 1, 0.7, 0.7]); f.quad(IRON, P(j, r0, z1), P(i, r0, z1), P(i, r0, z0), P(j, r0, z0), V, 0x6d655e, [0.8, 0.8, 0.5, 0.5]);
  }
}
/** Guồng lật goòng: hai vành thép ôm một toa đang úp, lăn trên bốn con lăn; mô tơ một bên, than đổ thành đống sau tường. */
function tippler(f: Forge, s: Forge, q: number) {
  const Y = 4.05, R = 2.1; f.block(CRETE, -2.5, 0.9, -2.3, 2.5, 1.36, -0.12, 0.05, 0x9b9d96, { ao: 0.7, rough: 0.03, seed: q });
  hoop(f, Y, R - 0.36, R, -0.52, -0.28, 32); hoop(f, Y, R - 0.36, R, -2.1, -1.86, 32);
  for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.39, x = Math.sin(a) * (R - 0.13), y = Y + Math.cos(a) * (R - 0.13); f.strut(IRON, [x, y, -1.9], [x, y, -0.5], 0.13, 0.13, 0x7a6858); }
  both((m) => {   // con lăn, gối đỡ, chân thép chữ A
    const x = m * 1.36, y = Y - 1.86; f.drum(IRON, [x, y, -0.62], [x, y, -0.2], 0.2, 12, 0x6d625b); f.drum(IRON, [x, y, -2.2], [x, y, -1.78], 0.2, 12, 0x6d625b); f.drum(IRON, [x, y, -2.2], [x, y, -0.14], 0.06, 8, 0x4c4442);
    for (const z of [-0.41, -1.99]) { f.strut(IRON, [x - m * 0.12, 1.34, z + 0.18], [x, y, z + 0.18], 0.16, 0.08, 0x86705f); f.strut(IRON, [x + m * 0.5, 1.34, z + 0.18], [x, y + 0.02, z + 0.18], 0.12, 0.08, 0x86705f); } f.strut(IRON, [m * 2.36, 1.34, -0.4], [m * 2.36, 3.5, -0.4], 0.09, 0.09, 0x7a6858); f.strut(IRON, [m * 2.36, 3.4, -0.4], [m * 2.36, 1.5, -1.9], 0.07, 0.07, 0x7a6858);
  });
  f.at(0, Y, -1.2, 0, () => { for (const x of [-0.42, 0.42]) f.strut(IRON, [x, -0.96, -0.85], [x, -0.96, 0.85], 0.1, 0.12, 0x8c6e50); f.at(0, -0.44, 0, HALF, () => { tubFrame(f, 0.78, 0.55, 0.23); tubBody(f, 0.68, 0.84, 0.4, 0.66, 0.98, HULL); }); both((m) => f.strut(IRON, [m * 0.86, 0.6, 0], [m * 1.85, 0.3, 0], 0.12, 0.7, 0x7a6858)); }, 0, 2.25);
  f.box(PAINT, 1.75, 1.34, -1.62, 2.4, 1.92, -0.78, dimmer(BLUE, 0.9)); f.drum(PAINT, [2.08, 2.02, -1.6], [2.08, 2.02, -0.86], 0.26, 12, 0x6f7f84); f.drum(IRON, [2.08, 2.02, -0.86], [2.08, 2.02, -0.6], 0.09, 8, 0x4c4442); f.drum(IRON, [2.08, 2.02, -0.72], [2.08, 2.02, -0.6], 0.2, 12, 0x5a4b42);
  heap(f, -0.35, 1.2, -1.15, 1.25, 1.05, 0.85, q, 16); spill(s, -0.2, 1.36, -0.45, 1.6, 0.22, 14, q, 0.08); stain(f, 'oil', 1.4, 1.36, -0.1, 0.8, 0.5, 0.6);
  f.shade(() => { for (let i = 0; i < 10; i++) { const a = i * 0.62832, b = a + 0.62832; f.strut(IRON, [Math.sin(a) * R, Y + Math.cos(a) * R, -1.2], [Math.sin(b) * R, Y + Math.cos(b) * R, -1.2], 0.3, 1.8, 0); } f.box(IRON, -0.8, Y - 0.6, -1.9, 0.8, Y + 0.7, -0.5, 0); });
}
/** Dàn thép hộp bốn thanh cánh, giằng chéo, từ a tới b; `w`: nửa bề rộng; `flat`: phương ngang vuông góc với dàn. */
function lattice(f: Forge, a: V3, b: V3, w: number, n: number, hex: number, flat: V3 = [0, 0, 1]) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]), u = d.map((v) => v / L), s: V3 = [u[1] * flat[2] - u[2] * flat[1], u[2] * flat[0] - u[0] * flat[2], u[0] * flat[1] - u[1] * flat[0]], P = (t: number, p: number, q: number): V3 => [0, 1, 2].map((e) => a[e] + d[e] * t + s[e] * p * w + flat[e] * q * w) as V3, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [p, q] of C) f.strut(IRON, P(0, p, q), P(1, p, q), 0.07, 0.07, hex); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const [p0, q0] = C[k], [p1, q1] = C[(k + 1) % 4], e = (i + k) % 2; f.strut(IRON, P((i + (e ? 1 : 0)) / n, p0, q0), P((i + (e ? 0 : 1)) / n, p1, q1), 0.035, 0.035, dimmer(hex, 0.8)); f.strut(IRON, P((i + 1) / n, p0, q0), P((i + 1) / n, p1, q1), 0.04, 0.04, dimmer(hex, 0.9)); }
}
/** Cần cẩu cột vớt toa lật: cột dàn thép trên tường, cần chéo, tời quay tay, móc xích treo một toa còn đổ than, dây chằng lên vách. */
function derrick(f: Forge, s: Forge, q: number) {
  const X = -2.2, T: V3 = [X, 7.3, -0.1], K: V3 = [1.35, 6.5, -0.42]; f.block(CRETE, X - 0.5, 1.12, -0.5, X + 0.5, 1.44, 0.22, 0.05, 0x9b9d96, { rough: 0.03, seed: q });
  lattice(f, [X, 1.44, -0.1], T, 0.2, 8, BLUE); lattice(f, [X + 0.3, 2.15, -0.12], K, 0.15, 7, 0xb99a35); f.box(IRON, X - 0.28, 1.95, -0.38, X + 0.42, 2.12, 0.16, 0x6a5a50); f.box(IRON, X - 0.26, 7.24, -0.36, X + 0.26, 7.36, 0.16, 0x6a5a50);
  f.drum(IRON, [K[0], K[1], K[2] - 0.09], [K[0], K[1], K[2] + 0.09], 0.24, 14, 0x5a5450); f.drum(IRON, [X, 7.52, -0.2], [X, 7.52, 0], 0.17, 12, 0x5a5450); for (const z of [-0.06, 0.06]) f.pipe(PAINT, [[X, 7.66, -0.1 + z], [K[0], K[1] + 0.2, K[2] + z]], 0.016, 4, 0x34383b);
  for (const [x, y, z] of [[X - 2.2, 5.6, -3.2], [X + 1.6, 6.6, -4.6]] as V3[]) f.pipe(PAINT, [[X, 7.4, -0.1], [x, y, z]], 0.014, 3, 0x34383b); f.pipe(PAINT, [[X, 7.6, 0.02], [X, 2.75, 0.2]], 0.012, 3, 0x34383b);
  // Tời quay tay ở chân cột
  f.drum(IRON, [X - 0.26, 2.62, 0.2], [X + 0.26, 2.62, 0.2], 0.11, 12, 0x4c4442); both((m) => { f.drum(IRON, [X + m * 0.26, 2.62, 0.2], [X + m * 0.3, 2.62, 0.2], 0.2, 14, 0x6d625b); f.strut(IRON, [X + m * 0.3, 2.62, 0.2], [X + m * 0.3, 2.34, 0.28], 0.035, 0.035, 0x3d3a38); f.strut(IRON, [X + m * 0.28, 2.34, 0.28], [X + m * 0.46, 2.34, 0.28], 0.035, 0.035, 0x3d3a38, true); });
  // Móc, hai nhánh xích, toa nghiêng
  const y = 3.35, a = -0.42, E = (m: number): V3 => [K[0] + m * 1.12 * Math.cos(a), y + 0.95 + m * 1.12 * Math.sin(a), K[2]]; f.pipe(PAINT, [[K[0], K[1] - 0.2, K[2]], [K[0], 5.38, K[2]]], 0.02, 4, 0x34383b); f.box(PAINT, K[0] - 0.13, 5.12, K[2] - 0.09, K[0] + 0.13, 5.42, K[2] + 0.09, 0xb99a35); f.pipe(IRON, [[K[0], 5.12, K[2]], [K[0] + 0.1, 5.0, K[2]], [K[0], 4.9, K[2]]], 0.03, 5, 0x3d3a38);
  both((m) => { for (const z of [-0.5, 0.5]) f.strut(IRON, [K[0], 4.95, K[2]], [E(m)[0], E(m)[1], K[2] + z], 0.03, 0.045, 0x4a4340); }); f.at(K[0], y, K[2], 0, () => { tubFrame(f, 1.0, 0.56, 0.24); f.at(0, 0.02, 0, 0, () => tubBody(f, 0.86, 1.1, 0.38, 0.6, 0.92, HULL)); heap(f, -0.1, 0.66, 0, 0.98, 0.36, 0.5, q, 6); }, 0, a);
  heap(f, K[0] + 1.0, 1.1, -0.55, 1.5, 0.75, 0.42, q + 2, 12); spill(s, K[0] + 0.6, 1.32, -0.05, 1.8, 0.1, 14, q, 0.07); f.shade(() => { f.box(IRON, K[0] - 1, y - 0.2, K[2] - 0.5, K[0] + 1, y + 0.8, K[2] + 0.5, 0); f.strut(IRON, [X, 1.4, -0.1], T, 0.32, 0.32, 0); f.strut(IRON, [X + 0.3, 2.15, -0.12], K, 0.24, 0.24, 0); });
}
/** Dãy ba phễu rót than sau tường cuối bãi: thùng tôn sơn lam loang gỉ trên chân thép, miệng rót chĩa xuống, than đầy có ngọn. */
function hoppers(yd: Yard, x: number) {
  const y = yd.D, f = yd.base(y), s = yd.small(y); f.at(yd.wx(x), 0, yd.wz(y), 0, () => s.at(yd.wx(x), 0, yd.wz(y), 0, () => {
    for (let i = -1; i <= 1; i++) { const c = i * 4.1, q = i + 7, A = 1.62, z0 = -2.0, z1 = 0.12, y0 = 4.55, y1 = 6.5, hex = [0x6b7f8b, BLUE, 0x7d8a8c][i + 1], zc = -0.75;
      f.box(IRON, c - A, y0, z0, c + A, y1, z1, hex, { skip: 'bnt', ao: 0.85 }); for (const u of [-1, -0.34, 0.34, 1]) f.strut(IRON, [c + u * (A - 0.05), y0, z1 + 0.03], [c + u * (A - 0.05), y1, z1 + 0.03], 0.09, 0.07, dimmer(hex, 0.8)); for (const v of [y0 + 0.03, y1 - 0.02]) { f.strut(IRON, [c - A - 0.04, v, z1 + 0.03], [c + A + 0.04, v, z1 + 0.03], 0.13, 0.11, 0x7a6858, true); both((m) => f.strut(IRON, [c + m * (A + 0.03), v, z0], [c + m * (A + 0.03), v, z1], 0.11, 0.13, 0x7a6858)); }
      const t: V3[] = [[c - A, y0, z1], [c + A, y0, z1], [c + A, y0, z0], [c - A, y0, z0]], b: V3[] = [[c - 0.36, 3.15, zc + 0.36], [c + 0.36, 3.15, zc + 0.36], [c + 0.36, 3.15, zc - 0.36], [c - 0.36, 3.15, zc - 0.36]]; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; f.quad(IRON, b[k], b[n], t[n], t[k], [[0.9, 0], [1.6, 0], [2.6, 1.6], [0, 1.6]], dimmer(hex, 0.86), [0.6, 0.6, 0.95, 0.95]); }
      f.box(IRON, c - 0.4, 2.72, zc - 0.4, c + 0.4, 3.2, zc + 0.4, 0x6a5a50, { skip: 'tb' }); f.box(IRON, c - 0.52, 2.86, zc + 0.36, c + 0.52, 2.95, zc + 0.52, 0x8c7a6a); f.strut(IRON, [c + 0.45, 2.9, zc + 0.45], [c + 0.95, 3.5, zc + 0.55], 0.05, 0.05, 0x3d3a38, true);
      heap(f, c, y1 - 0.18, -0.95, A - 0.1, 0.62 + hash(q, 1) * 0.35, 0.95, q, 9); heap(f, c, 1.85, -0.72, 1.15, 0.72, 0.5, q + 5, 6); spill(s, c, 2.02, -0.12, 1.2, 0.08, 8, q, 0.06);
      stain(f, 'rust', c + (hash(q, 2) - 0.5) * 1.6, y0 + 1.25, z1 + 0.014, 1.5, 1.3, 0.9); stain(f, 'rust', c - 0.8 + hash(q, 3) * 0.8, y0 + 0.5, z1 + 0.022, 1.1, 0.9, 0.7); stain(f, 'smear', c + 0.4, y0 + 0.3, z1 + 0.03, 1.8, 0.6, 0.6);
    }
    for (const u of [-6.12, -2.05, 2.05, 6.12]) { f.strut(IRON, [u, 1.95, -0.02], [u, 4.6, -0.02], 0.17, 0.17, 0x7f6b5b); f.box(IRON, u - 0.17, 1.98, -0.15, u + 0.17, 2.04, 0.14, 0x6a5a50); } for (let i = -1; i <= 1; i++) for (const m of [-1, 1]) f.strut(IRON, [i * 4.1 + m * 1.95, 2.15, -0.06], [i * 4.1 + m * 0.6, 4.5, -0.06], 0.09, 0.06, 0x86705f);
    // Lối đi ván trước miệng phễu, tay vịn thép
    f.strut(IRON, [-6.2, 6.98, 0.12], [6.2, 6.98, 0.12], 0.05, 0.05, 0x8a7a6c, true); f.strut(IRON, [-6.2, 7.42, 0.12], [6.2, 7.42, 0.12], 0.05, 0.05, 0x8a7a6c, true); for (let i = 0; i <= 8; i++) f.strut(IRON, [-6.2 + i * 1.55, 6.5, 0.12], [-6.2 + i * 1.55, 7.45, 0.12], 0.05, 0.05, 0x8a7a6c);
    f.shade(() => f.box(IRON, -6.1, 4.0, -2.0, 6.1, 6.6, 0.1, 0));
  }));
}
/** Cáp treo chở than bắc qua sân từ đỉnh vách này sang đỉnh vách kia (đáy thùng trên 9 m): hai trạm trụ thép mái tôn, bốn dây, năm thùng lam. */
function ropeway(yd: Yard, ya: number, yb: number) {
  const f = yd.big((ya + yb) / 2), A: V3 = [yd.wx(-5.6), 18.6, yd.wz(ya)], B: V3 = [yd.wx(yd.W + 5.6), 16.6, yd.wz(yb)], dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz), n: V3 = [-dz / L, 0, dx / L], yaw = Math.atan2(-dz, dx), sag = 2.5;
  const P = (t: number, o: number, h = 0): V3 => [A[0] + dx * t + n[0] * o, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t) + h, A[2] + dz * t + n[2] * o];
  for (const o of [-1.25, 1.25]) { f.pipe(PAINT, Array.from({ length: 15 }, (_, i) => P(i / 14, o)), 0.032, 4, 0x34383b); f.pipe(PAINT, Array.from({ length: 11 }, (_, i) => P(i / 10, o * 0.92, -0.42)), 0.018, 3, 0x4a4d4f); }
  for (const [t, o, q] of [[0.13, 1.25, 1], [0.34, -1.25, 2], [0.5, 1.25, 3], [0.68, -1.25, 4], [0.87, 1.25, 5]]) {
    const c = P(t, o); f.at(c[0], c[1], c[2], yaw, () => {
      f.box(IRON, -0.42, -0.02, -0.07, 0.42, 0.16, 0.07, 0x5a5450); for (const u of [-0.28, 0.28]) f.drum(IRON, [u, 0.1, -0.09], [u, 0.1, 0.09], 0.13, 10, 0x6d625b); both((m) => f.pipe(IRON, [[0, 0.02, 0], [m * 0.12, -0.6, 0], [m * 0.92, -0.95, 0], [m * 0.92, -1.95, 0]], 0.045, 6, 0x4f5558, 0.14));
      f.at(0, -2.72, 0, 0, () => { const l0 = 0.62, l1 = 0.85, w0 = 0.42, w1 = 0.62, h = 1.0, hex = [BLUE, 0x6b7f8b, 0x55768f, 0x7b8b91][q % 4]; for (const m of [-1, 1]) { f.quad(PAINT, [-l0 * m, 0, m * w0], [l0 * m, 0, m * w0], [l1 * m, h, m * w1], [-l1 * m, h, m * w1], [[0, 0], [1.3, 0], [1.7, 1], [0, 1]], hex, [0.62, 0.62, 1, 1]); f.quad(PAINT, [m * l0, 0, m * w0], [m * l0, 0, -m * w0], [m * l1, h, -m * w1], [m * l1, h, m * w1], [[0, 0], [0.9, 0], [1.2, 1], [0, 1]], hex, [0.55, 0.55, 0.92, 0.92]); f.strut(IRON, [-l1, h, m * w1], [l1, h, m * w1], 0.08, 0.08, 0x6a5a50, true); f.strut(IRON, [m * l1, h, -w1], [m * l1, h, w1], 0.08, 0.08, 0x6a5a50); f.strut(IRON, [-l0 - 0.1, 0.45, m * (w0 + 0.1)], [l0 + 0.1, 0.45, m * (w0 + 0.1)], 0.07, 0.04, 0x6a5a50); f.drum(IRON, [m * 0.74, 0.72, -0.06], [m * 0.98, 0.72, -0.06], 0.09, 8, 0x4f5558); }
        f.quad(PAINT, [-l0, 0, -w0], [l0, 0, -w0], [l0, 0, w0], [-l0, 0, w0], [[0, 0], [1, 0], [1, 1], [0, 1]], dimmer(hex, 0.55)); heap(f, 0, h - 0.12, 0, l1 - 0.06, 0.4, w1 - 0.05, q, 5); });
      f.shade(() => f.box(IRON, -0.8, -2.72, -0.58, 0.8, -1.7, 0.58, 0));
    });
  }
  for (const [c, m] of [[A, 1], [B, -1]] as [V3, number][]) f.at(c[0], c[1], c[2], yaw, () => {   // trạm trên đỉnh vách: bốn chân, giằng chéo, bánh cáp, mái tôn hai dốc
    const X = m * 0.2; for (const a of [-1.5, 1.5]) for (const b of [-1.9, 1.9]) f.strut(IRON, [X + a * 1.25, -8.5, b * 1.1], [X + a, 1.6, b], 0.2, 0.2, 0x7f6b5b); for (const b of [-1.95, 1.95]) for (let i = 0; i < 3; i++) { const u = -6.2 + i * 2.5; f.strut(IRON, [X - 1.6, u, b], [X + 1.6, u + 2.5, b], 0.09, 0.07, 0x86705f); f.strut(IRON, [X + 1.6, u, b], [X - 1.6, u + 2.5, b], 0.09, 0.07, 0x86705f); } for (const a of [-1.55, 1.55]) for (let i = 0; i < 3; i++) { const u = -6.2 + i * 2.5; f.strut(IRON, [X + a, u, -2], [X + a, u + 2.5, 2], 0.09, 0.07, 0x86705f); f.strut(IRON, [X + a, u + 2.4, -2], [X + a, u + 2.4, 2], 0.12, 0.12, 0x7a6858); }
    for (const o of [-1.25, 1.25]) f.drum(IRON, [X, -0.12, o - 0.07], [X, -0.12, o + 0.07], 0.55, 16, 0x5a5450); f.strut(IRON, [X, -0.12, -2], [X, -0.12, 2], 0.14, 0.14, 0x4f4a46);
    for (const e of [-1, 1]) { const u = [[0, 0], [5.2, 0], [5.2, 1.8], [0, 1.8]], a: V3 = [X - 2.2 * e, 1.55, e * 2.6], b: V3 = [X + 2.2 * e, 1.55, e * 2.6], c1: V3 = [X + 2.2 * e, 2.6, 0], d: V3 = [X - 2.2 * e, 2.6, 0]; f.quad(TIN, a, b, c1, d, u, e > 0 ? 0x8a7a70 : 0x7d8a8c); f.quad(TIN, [b[0], b[1] - 0.05, b[2]], [a[0], a[1] - 0.05, a[2]], [d[0], d[1] - 0.05, d[2]], [c1[0], c1[1] - 0.05, c1[2]], u, 0x5b4a40); f.tri(TIN, [X + e * 1.9, 1.5, e * 2.3], [X + e * 1.9, 1.5, -e * 2.3], [X + e * 1.9, 2.5, 0], [0, 0], [2, 0], [1, 1], 0x86776c); }
    f.shade(() => f.box(TIN, X - 2.1, 1.6, -2.4, X + 2.1, 2.1, 2.4, 0));
  });
}
/** Bàn xoay goòng chìm nền (cao dưới 5 cm): vành bê tông, mâm thép ghép tám tấm có vấu chống trượt, chốt giữa. */
function turntable(yd: Yard, x: number, y: number) {
  const f = yd.big(y), X = yd.wx(x), Z = yd.wz(y), N = 32, P = (i: number, r: number, h: number): V3 => [X + Math.sin((i / N) * 6.28319) * r, h, Z + Math.cos((i / N) * 6.28319) * r];
  const ring = (l: Parameters<typeof lay>[1], r0: number, r1: number, h: number, hex: (i: number) => number, g = h) => { for (let i = 0; i < N; i++) { const q = [P(i, r0, h), P(i + 1, r0, h), P(i + 1, r1, g), P(i, r1, g)]; lay(f, l, q, q.map((p) => [p[0], p[2]]), hex(i)); } };
  ring(CRETE, 2.86, 3.3, 0.045, (i) => dimmer(0xa3a59d, 0.86 + hash(Math.floor(i / 2), 3) * 0.24)); ring(CRETE, 3.3, 3.42, 0.045, () => 0x7f817a, 0.002); ring(LUMP, 2.72, 2.88, 0.012, () => 0x1c1b1a); ring(PAINT, 2.6, 2.74, 0.042, (i) => (i % 4 < 2 ? 0xb99a35 : 0x2d2f33));
  for (let i = 0; i < N; i++) { const k = 0.8 + hash(i >> 2, 9) * 0.35, q = [P(i, 0.4, 0.04), P(i + 1, 0.4, 0.04), P(i + 1, 2.6, 0.04), P(i, 2.6, 0.04)]; lay(f, IRON, q, q.map((p) => [p[0], p[2]]), dimmer(0x8b8580, k)); }
  for (let i = 0; i < 8; i++) f.strut(IRON, P(i * 4, 0.42, 0.036), P(i * 4, 2.6, 0.036), 0.035, 0.022, 0x4c4643); f.drum(IRON, [X, 0, Z], [X, 0.06, Z], 0.42, 14, 0x6d625b); const s = yd.small(y); for (let i = 0; i < 90; i++) { const a = hash(i, 1) * 6.28319, r = 0.55 + Math.sqrt(hash(i, 2)) * 1.95, u = X + Math.sin(a) * r, v = Z + Math.cos(a) * r, d = 0.045; if (Math.abs(Math.abs(u - X) - 1) > 0.14) lay(s, IRON, [[u - d, 0.047, v + 0.012], [u + d, 0.047, v + 0.012], [u + d, 0.047, v - 0.012], [u - d, 0.047, v - 0.012]], [[0, 0], [0.09, 0], [0.09, 0.03], [0, 0.03]], 0xb5aea6); }
  for (const m of [-1, 1]) for (let i = 0; i < 4; i++) railSpan(f, (e, o, h) => [X + m + o, h + 0.004, Z + 2.5 - (i + e) * 1.25], 1.25);
}
/** Đường goòng chính nối hai cổng qua bàn xoay, hai nhánh ngang ra hai đường ray dọc sân. */
function haul(yd: Yard) {
  const C = 20; track(yd, [[29, 0.35], [29, 8], [29, C - 2.95]], false, 31, 0x4a4540, 1, TIE); track(yd, [[29, C + 2.95], [29, 33], [29, 45.5]], false, 32, 0x4a4540, 1, TIE); both((m) => track(yd, [[29 + m * 3.35, C], [29 + m * 8, C], [29 + m * 12.2, C]], false, 34 + m, 0x4a4540, 1, TIE)); turntable(yd, 29, C);
  both((m) => { const f = yd.big(C), x = yd.wx(29 + m * 13.0), z = yd.wz(C); for (const [a, b] of [[-1.5, -0.01], [0.01, 1.5]]) f.box(IRON, x - 0.72, 0, z + a, x + 0.72, 0.045, z + b, dimmer(0x8b8580, 0.9 + a * 0.05), { skip: 'b' }); });
}

export const own: Own = {
  wall, gate, lamp,
  cover: (yd, p) => { if (p.name !== 'brake') return false; if ((p.x < yd.W / 2) === (p.y < yd.D / 2)) upright(yd, p); else crib(yd, p); return true; },
  dress: function* (yd) {
    tracks(yd, [[31.6, 2], [35.4, 12], [36.6, 24], [35, 36], [31.6, 44.6]], 9, 0.7); tracks(yd, [[26.4, 3], [22.6, 12], [21, 24], [22.6, 36], [26.4, 44]], 13, 0.55); for (const [x, y, w, a] of [[17.6, 23, 5, 0.4], [40.4, 21, 5, 1.2], [14, 40.6, 4, 0], [44, 5.6, 4, 0.7]]) decal(yd, 'smear', x, y, w, w * 0.8, a, 0.006, 0.8, 0x2a2826); yield 'vệt xe';
    haul(yd); yield 'đường goòng'; ropeway(yd, 25.5, 35); yield 'cáp treo'; hoppers(yd, 13); wallAt(yd, -1, 11.2, (f, s) => tippler(f, s, 5)); wallAt(yd, 1, 10.6, (f, s) => derrick(f, s, 8)); yield 'guồng lật';
    frames(yd, { trestles: [[-1, 32.2, 8.4], [1, 32.2, 8.4]] }); yield 'giàn goòng';
    yield* outfit(reserve(yd, [[-1, 32.2, 4.5], [1, 32.2, 4.5], [-1, 11.2, 2.8], [1, 10.6, 3.3]]), { lamps: [5, 16, 28.4, 37.5], lamp: (f, s, q) => { lamp(f, s, q); f.shade(() => f.box(CRETE, -0.16, 1.2, -0.14, 0.16, 4.5, 0.14, 0, { skip: 'b' })); }, own: [tipped, plate('da'), axles, ties, frame, plate('lua'), tripod], low });
    banner(yd, 45.5, true, 'bang2', 9);
    return [[23.4, 14, 1.9, 0.8, 0.5], [35.6, 28.5, 1.6, 0.9, 2], ...scatterPools(yd, 16, 23, 1.6, 56.4, 1.15)].filter(([x, y]) => Math.abs(x - 29) > 3.4 && Math.abs(y - 20) > 3.4) as Pool[];
  },
};
