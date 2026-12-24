import * as THREE from 'three';
import type { AABB } from '../collision';
import { hash, Kit, noise, NORMAL, type Face, type Layer, type V3 } from './kit';
import { HALLS, hallOpenings, hallWalls, hearthBox, HOUSES, propBox, PROPS, rimBoxes, roofBoxes, SP, STELE, TERRACE, TRUNK, WALL_T, type Hall, type House, type Prop, type Skin } from './layout';
import { buildSaPaScenery } from './scenery';
import { ATLAS, atlas, surface, TILE } from './textures';

/**
 * Hình map Sa Pa. Khối nhà, tường, đồ vật lấy thẳng số đo ở layout.ts (cùng nguồn với hộp va chạm); chi tiết thêm
 * (cột, nẹp, khung cửa, tuyết) chỉ nhô tối đa ~6 cm khỏi hộp hoặc nằm trên 3 m, ngoài tầm người chơi chạm tới.
 */
const SIGN_H = 0.55;
/** Độ nhô của chi tiết dán tường (m). */
const TRIM = 0.05;
const SKIN: Record<Skin, { layer: Layer; hex: number[]; post: number; foot: number }> = {
  timber: { layer: 'planks', hex: [0xf0d8b8, 0xe2c6a2, 0xfae6cc], post: 0xa67a54, foot: 0xb9b2a6 },
  stone: { layer: 'stone', hex: [0xfff8ec, 0xf0ece4, 0xfff4e4], post: 0xa0744e, foot: 0xc2bbb0 },
  clay: { layer: 'clay', hex: [0xf2d8a8, 0xeccf9c, 0xf4deb6], post: 0x9a6e4a, foot: 0xc8c0b4 },
};
const SNOW = 0xeef3f8;
/** Sáng bù (phần của màu ảnh) cho mặt khuất nắng ngoài trời / trong nhà. */
export const FILL = { outside: 0.09, inside: 0.2 };

const plank = (k: Kit, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, o: { rot?: boolean; skip?: string } = {}) =>
  k.box('planks', x0, y0, z0, x1, y1, z1, hex, o);

/** Mái hai dốc lợp ngói, trùng khối dốc va chạm; tuyết mỏng phủ phần trên, mép dưới lởm chởm. */
function roof(k: Kit, b: { x0: number; z0: number; x1: number; z1: number; h: number; ridge: 'x' | 'z' }, tint: number, gable: number, snow = 0.62, cover: Layer = 'tiles', under: Layer = 'planks') {
  const [p, q] = roofBoxes(b), alongX = b.ridge === 'x';
  const lo = alongX ? p.minX : p.minZ, hi = alongX ? p.maxX : p.maxZ;
  const mid = alongX ? p.maxZ : p.maxX, half = alongX ? p.maxZ - p.minZ : p.maxX - p.minX, y0 = b.h, y1 = p.maxY;
  // Điểm trên mái: s dọc nóc, t = 0 đuôi mái … 1 nóc, side = ±1
  const at = (s: number, t: number, side: number, up = 0): V3 => {
    const o = mid + side * half * (1 - t), y = y0 + (y1 - y0) * t + up;
    return alongX ? [s, y, o] : [o, y, s];
  };
  const L = Math.hypot(half, y1 - y0);
  for (const side of [1, -1]) {
    const flip = alongX ? side > 0 : side < 0;   // giữ mặt quay ra ngoài
    const quad = (l: Layer, a: V3, bb: V3, c: V3, d: V3, uv: number[][], hex: number, kk?: number[]) =>
      flip ? k.quad(l, a, bb, c, d, uv, hex, kk) : k.quad(l, bb, a, d, c, [uv[1], uv[0], uv[3], uv[2]], hex, kk);
    quad(cover, at(lo, 0, side), at(hi, 0, side), at(hi, 1, side), at(lo, 1, side), [[lo, 0], [hi, 0], [hi, L], [lo, L]], tint, [0.86, 0.86, 1, 1]);
    // Tuyết: dải từ nóc xuống, mép dưới gồ ghề, dày 5 cm
    const n = Math.max(6, Math.round((hi - lo) / 0.45)), up = 0.05;
    const edge = (i: number) => 1 - snow * (0.55 + 0.6 * noise((lo + i * 0.45) * 0.9, side * 3 + b.x0, 5) + 0.12 * hash(i, b.z0, side));
    for (let i = 0; i < n; i++) {
      const s0 = lo + ((hi - lo) * i) / n, s1 = lo + ((hi - lo) * (i + 1)) / n, t0 = Math.max(0.04, edge(i)), t1 = Math.max(0.04, edge(i + 1));
      quad('snow', at(s0, t0, side, up), at(s1, t1, side, up), at(s1, 1, side, up), at(s0, 1, side, up), [[0, 0], [0, 0], [0, 0], [0, 0]], SNOW);
      quad('snow', at(s0, t0, side, 0), at(s1, t1, side, 0), at(s1, t1, side, up), at(s0, t0, side, up), [[0, 0], [0, 0], [0, 0], [0, 0]], 0xd6e0ea);
    }
  }
  // Hai đầu hồi (gỗ), nẹp mép mái, đáy mái
  for (const e of [lo, hi]) {
    const a = at(e, 0, 1), c = at(e, 0, -1), top = at(e, 1, 1);
    const w = (v: V3) => [alongX ? v[2] : v[0], v[1]];
    const out = (alongX ? e === hi : e === lo);
    if (out) k.tri('planks', a, c, top, w(a), w(c), w(top), gable); else k.tri('planks', c, a, top, w(c), w(a), w(top), gable);
  }
  const X0 = p.minX, X1 = q.maxX, Z0 = p.minZ, Z1 = q.maxZ;
  k.quad(under, [X0, y0, Z0], [X1, y0, Z0], [X1, y0, Z1], [X0, y0, Z1], [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], 0xe6caa6, [0.9, 0.9, 0.9, 0.9]);
  // Nóc mái
  if (alongX) k.box(cover, lo, y1 - 0.06, mid - 0.13, hi, y1 + 0.12, mid + 0.13, tint, { skip: 'b', top: SNOW, topLayer: 'snow' });
  else k.box(cover, mid - 0.13, y1 - 0.06, lo, mid + 0.13, y1 + 0.12, hi, tint, { skip: 'b', top: SNOW, topLayer: 'snow' });
}

/** Cửa / cửa sổ dán tường, khung gỗ nổi. */
function framed(k: Kit, face: Face, x: number, z: number, y0: number, y1: number, w: number, uv: number[], post: number) {
  const door = y0 < 0.3;   // cửa đi nằm trước lớp ốp chân đá
  k.panel('atlas', face, x, z, y0, y1, w, door ? TRIM + 0.012 : 0.02, uv);
  const [nx, , nz] = NORMAL[face], t = 0.09;
  const bar = (a0: number, a1: number, b0: number, b1: number) => {
    const n0 = 0, n1 = door ? TRIM + 0.035 : TRIM + 0.01;
    if (nz) plank(k, x + a0, b0, Math.min(z + nz * n0, z + nz * n1), x + a1, b1, Math.max(z + nz * n0, z + nz * n1), post, { rot: a1 - a0 > b1 - b0 });
    else plank(k, Math.min(x + nx * n0, x + nx * n1), b0, z + a0, Math.max(x + nx * n0, x + nx * n1), b1, z + a1, post, { rot: a1 - a0 > b1 - b0 });
  };
  bar(-w / 2 - t, -w / 2, y0, y1 + t); bar(w / 2, w / 2 + t, y0, y1 + t); bar(-w / 2, w / 2, y1, y1 + t);
  if (y0 > 0.3) bar(-w / 2 - t, w / 2 + t, y0 - 0.08, y0);
}

/** Mặt nhà có nằm sát tường bao (không ai thấy) không. */
const hidden = (h: House, f: Face) => (f === 'w' && h.x0 <= -SP.halfX) || (f === 'e' && h.x1 >= SP.halfX) || (f === 'n' && h.z0 <= -SP.halfZ) || (f === 's' && h.z1 >= SP.halfZ);

function house(k: Kit, h: House, signAt: (t: string) => number) {
  const S = SKIN[h.skin], seed = h.x0 * 3.1 + h.z0 * 7.7, hex = S.hex[Math.floor(hash(seed, 1) * 3)], small = h.h < 3.2;
  const skip = 'tb' + (['n', 's', 'e', 'w'] as Face[]).filter((f) => hidden(h, f)).join('');
  k.box(S.layer, h.x0, 0, h.z0, h.x1, h.h, h.z1, hex, { skip, ao: 0.74 });
  const T = TRIM, foot = small ? 0.3 : 0.5;
  // Chân đá, xà ngang, cột góc
  if (h.skin !== 'stone') k.box('stone', h.x0 - T, 0, h.z0 - T, h.x1 + T, foot, h.z1 + T, S.foot, { skip: 'b', ao: 0.8, top: SNOW, topLayer: 'snow' });
  const beam = (y: number, hh: number) => plank(k, h.x0 - T, y, h.z0 - T, h.x1 + T, y + hh, h.z1 + T, S.post, { rot: true, skip: 'b' });
  beam(h.h - 0.2, 0.2);
  if (!small && h.skin === 'timber') beam(2.42, 0.12);
  const P = 0.24, pt = T + 0.015;
  for (const [x, z] of [[h.x0, h.z0], [h.x1, h.z0], [h.x0, h.z1], [h.x1, h.z1]]) {
    const sx = x === h.x0 ? 1 : -1, sz = z === h.z0 ? 1 : -1;
    plank(k, Math.min(x - sx * pt, x + sx * P), h.skin === 'stone' ? 0 : foot, Math.min(z - sz * pt, z + sz * P), Math.max(x - sx * pt, x + sx * P), h.h - 0.2, Math.max(z - sz * pt, z + sz * P), S.post, { skip: 'tb' });
  }
  // Từng mặt: chia gian 2,3 m, mỗi gian cột nẹp + cửa / cửa sổ; chừa chỗ đồ vật kê sát tường
  for (const f of ['n', 's', 'e', 'w'] as Face[]) {
    if (hidden(h, f)) continue;
    const ns = f === 'n' || f === 's', a0 = ns ? h.x0 : h.z0, a1 = ns ? h.x1 : h.z1, plane = f === 'n' ? h.z0 : f === 's' ? h.z1 : f === 'e' ? h.x1 : h.x0;
    const pos = (a: number): [number, number] => (ns ? [a, plane] : [plane, a]);
    const signs = (h.signs ?? []).filter((s) => s.face === f);
    if (small) {
      // Quán giữa chợ: ô quầy mở, bạt thổ cẩm dưới quầy
      if (ns) {
        const [x, z] = pos((a0 + a1) / 2);
        framed(k, f, x, z, 1.0, 1.95, 4.2, ATLAS.shelf, S.post);
        k.panel('atlas', f, x, z, 0.34, 0.86, 4.6, 0.03, ATLAS.brocade[Math.floor(hash(seed, f.charCodeAt(0)) * 4)]);
      } else { const [x, z] = pos((a0 + a1) / 2); framed(k, f, x, z, 0.02, 2, 0.95, ATLAS.door[1], S.post); }
    } else {
      const n = Math.max(1, Math.round((a1 - a0 - 0.6) / 2.3)), w = (a1 - a0) / n;
      let doors = 0;
      for (let i = 0; i < n; i++) {
        const c = a0 + (i + 0.5) * w, [x, z] = pos(c);
        if (i > 0 && h.skin !== 'stone') {
          const [px, pz] = pos(a0 + i * w), t = 0.08, d = T;
          plank(k, ns ? px - t : Math.min(px, px + NORMAL[f][0] * d), foot, ns ? Math.min(pz, pz + NORMAL[f][2] * d) : pz - t, ns ? px + t : Math.max(px, px + NORMAL[f][0] * d), h.h - 0.2, ns ? Math.max(pz, pz + NORMAL[f][2] * d) : pz + t, S.post, { skip: 'tb' });
        }
        const busy = PROPS.some((p) => (p.y0 ?? 0) < 1 && p.t !== 'lamp'
          && (ns ? p.x0 < c + 0.75 && p.x1 > c - 0.75 && Math.min(Math.abs(p.z0 - plane), Math.abs(p.z1 - plane)) < 0.4
            : p.z0 < c + 0.75 && p.z1 > c - 0.75 && Math.min(Math.abs(p.x0 - plane), Math.abs(p.x1 - plane)) < 0.4));
        if (busy) continue;
        const r = hash(seed + i * 3.7, f.charCodeAt(0));
        if (r < 0.4 && doors < 2) { framed(k, f, x, z, 0.02, 2.25, 1.15, ATLAS.door[Math.floor(hash(seed, i, 5) * 3)], S.post); doors++; }
        else if (r < 0.93) framed(k, f, x, z, 1.05, 2.15, 1.1, hash(seed, i, 6) < 0.35 ? ATLAS.windowLit[i % 2] : ATLAS.window[Math.floor(hash(seed, i, 7) * 3)], S.post);
      }
    }
    for (const s of signs) {
      const [x, z] = pos(s.at), y = small ? h.h - 0.82 : 2.62, nx = NORMAL[f][0], nz = NORMAL[f][2];
      // Tấm biển gỗ dày 6 cm
      if (ns) plank(k, x - s.w / 2 - 0.05, y - 0.04, Math.min(z, z + nz * 0.07), x + s.w / 2 + 0.05, y + SIGN_H + 0.04, Math.max(z, z + nz * 0.07), 0x5a3a24, { rot: true });
      else plank(k, Math.min(x, x + nx * 0.07), y - 0.04, z - s.w / 2 - 0.05, Math.max(x, x + nx * 0.07), y + SIGN_H + 0.04, z + s.w / 2 + 0.05, 0x5a3a24, { rot: true });
      k.panel('atlas', f, x, z, y, y + SIGN_H, s.w, 0.08, ATLAS.sign(signAt(s.text)));
    }
    // Chùm ngô, ớt phơi dưới mái (trên 2,9 m)
    if (!small && ns) for (let i = 0; i < 7; i++) {
      const a = a0 + 0.8 + hash(seed, i, 11) * (a1 - a0 - 1.6), [x, z] = pos(a);
      if (signs.some((s) => Math.abs(s.at - a) < s.w / 2 + 0.3)) continue;
      const o = NORMAL[f][2] * 0.3, corn = hash(seed, i, 12) < 0.65;
      k.lathe('plain', x, h.h - 0.62, z + o, [[0.02, 0], [0.09, 0.1], [0.1, 0.42], [0.02, 0.6]], 6, corn ? 0xe0a030 : 0xb02a1c);
    }
  }
  roof(k, h, [0xffffff, 0xf2dccc, 0xe2e6ea][Math.floor(hash(seed, 3) * 3)], 0xe0c09a, small ? 0.5 : 0.62, h.skin === 'clay' ? 'straw' : 'tiles');
  // Ống khói đá trên nóc nhà lớn
  if (!small && hash(seed, 8) < 0.7) {
    const cx = h.x0 + (h.x1 - h.x0) * (h.ridge === 'x' ? 0.25 : 0.5), cz = h.z0 + (h.z1 - h.z0) * (h.ridge === 'x' ? 0.5 : 0.3), y = roofBoxes(h)[0].maxY;
    k.box('stone', cx - 0.35, y - 0.4, cz - 0.35, cx + 0.35, y + 0.75, cz + 0.35, 0xc9beb2, { skip: 'b', top: 0x2a2422, topLayer: 'plain' });
    k.box('snow', cx - 0.42, y + 0.75, cz - 0.42, cx + 0.42, y + 0.87, cz + 0.42, SNOW);
  }
}

/** Nhà vào được: tường có cửa, khung cửa, sàn, dầm trần, bếp lò, đồ treo tường. */
function hall(k: Kit, h: Hall, name: 'A' | 'B') {
  const S = SKIN[h.skin], hex = S.hex[0], T = TRIM, cx = (h.x0 + h.x1) / 2;
  // Mặt trong nhà dùng lớp '…In' (sáng thêm như có đèn lửa) để không tối om, thấy rõ địch
  const inner: Layer = h.skin === 'timber' ? 'planksIn' : 'stoneIn';
  for (const { box: b } of hallWalls(h)) {
    const f: Partial<Record<Face, Layer>> = b.maxZ < h.z0 + 0.7 ? { s: inner } : b.minZ > h.z1 - 0.7 ? { n: inner } : b.maxX < h.x0 + 0.7 ? { e: inner } : { w: inner };
    k.box(S.layer, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, hex, { ao: b.minY < 0.1 ? 0.8 : 1, faces: f });
  }
  // Khung cửa, bậu cửa: ốp quanh lỗ, dày hơn tường 5 cm mỗi bên, nằm lọt trong mép lỗ 4 cm
  const frame = (ns: boolean, plane: number, o: { a0: number; a1: number; y0: number; y1: number }) => {
    const p0 = plane - T, p1 = plane + WALL_T + T, w = 0.12, i = 0.04;
    const b = (a0: number, y0: number, a1: number, y1: number) => (ns ? plank(k, a0, y0, p0, a1, y1, p1, S.post, { rot: a1 - a0 > y1 - y0 }) : plank(k, p0, y0, a0, p1, y1, a1, S.post, { rot: a1 - a0 > y1 - y0 }));
    b(o.a0 - w, o.y0, o.a0 + i, o.y1 + w); b(o.a1 - i, o.y0, o.a1 + w, o.y1 + w); b(o.a0 + i, o.y1 - i, o.a1 - i, o.y1 + w);
    if (o.y0 > 0.1) b(o.a0 - w, o.y0 - w, o.a1 + w, o.y0 + 0.02);
  };
  const street = h.street > 0 ? h.x1 - WALL_T : h.x0, alley = h.street > 0 ? h.x0 : h.x1 - WALL_T;
  for (const o of hallOpenings(h, 'n')) { frame(true, h.z0, o); frame(true, h.z1 - WALL_T, o); }
  for (const o of hallOpenings(h, 'street')) frame(false, street, o);
  for (const o of hallOpenings(h, 'alley')) frame(false, alley, o);
  // Cột góc, xà quanh nhà
  for (const x of [h.x0, h.x1]) for (const z of [h.z0, h.z1]) {
    const sx = x === h.x0 ? 1 : -1, sz = z === h.z0 ? 1 : -1;
    plank(k, Math.min(x - sx * T, x + sx * 0.34), 0, Math.min(z - sz * T, z + sz * 0.34), Math.max(x - sx * T, x + sx * 0.34), h.h - 0.18, Math.max(z - sz * T, z + sz * 0.34), S.post, { skip: 'tb' });
  }
  for (const z of [h.z0 - T, h.z1 - WALL_T - T]) plank(k, h.x0 - T, h.h - 0.18, z, h.x1 + T, h.h - 0.005, z + WALL_T + 2 * T, S.post, { rot: true });
  for (const x of [h.x0 - T, h.x1 - WALL_T - T]) plank(k, x, h.h - 0.18, h.z0 + WALL_T + T, x + WALL_T + 2 * T, h.h - 0.005, h.z1 - WALL_T - T, S.post, { rot: true });
  // Sàn ván / đá, dầm trần
  const y = 0.02;
  k.quad(h.skin === 'timber' ? 'planksIn' : 'pavingIn', [h.x0 + 0.1, y, h.z1 - 0.1], [h.x1 - 0.1, y, h.z1 - 0.1], [h.x1 - 0.1, y, h.z0 + 0.1], [h.x0 + 0.1, y, h.z0 + 0.1],
    [[h.x0, h.z1], [h.x1, h.z1], [h.x1, h.z0], [h.x0, h.z0]], h.skin === 'timber' ? 0xe8ccaa : 0xf2eadc);
  for (let z = h.z0 + 1.2; z < h.z1; z += 1.2) if (Math.abs(z) > 1) k.box('planksIn', h.x0 + WALL_T + T, h.h - 0.16, z - 0.07, h.x1 - WALL_T - T, h.h - 0.01, z + 0.07, 0xb58a62, { rot: true });
  // Bếp lò giữa nhà: thân đá, họng lửa hai phía, kệ gỗ
  const b = hearthBox(h);
  k.box('stoneIn', b.minX, 0, b.minZ, b.maxX, b.maxY, b.maxZ, 0xf0e4d4, { ao: 0.8, skip: 'tb' });
  for (const f of ['n', 's'] as Face[]) {
    const z = f === 'n' ? b.minZ : b.maxZ, nz = NORMAL[f][2];
    k.panel('glow', f, cx, z, 0.12, 1.02, 1.2, 0.015, ATLAS.fire);
    const zz = (d: number): [number, number] => [Math.min(z, z + nz * d), Math.max(z, z + nz * d)];
    for (const [a0, a1, y0, y1] of [[-0.78, -0.6, 0, 1.2], [0.6, 0.78, 0, 1.2], [-0.6, 0.6, 1.02, 1.2]]) k.box('stoneIn', cx + a0, y0, zz(0.05)[0], cx + a1, y1, zz(0.05)[1], 0xf0e6d8, { skip: 'b' });
    plank(k, cx - 1.5, 1.42, zz(0.06)[0], cx + 1.5, 1.52, zz(0.06)[1], S.post, { rot: true });
    for (const s of [-1, 1]) k.panel('atlas', f, cx + s * 1.7, z, 1.9, 2.75, 1.3, 0.02, ATLAS.brocade[(s + 1) / 2 + (name === 'A' ? 0 : 2)]);
  }
  // Thổ cẩm treo trên tường trong
  for (const sz of [-1, 1]) {
    const f: Face = sz < 0 ? 's' : 'n', z = sz < 0 ? h.z0 + WALL_T : h.z1 - WALL_T;
    for (const sx of [-1, 1]) k.panel('atlas', f, cx + sx * 3.1, z, 1.35, 2.1, 1.9, 0.02, ATLAS.brocade[(sx + 1) / 2 + (sz < 0 ? 1 : 2)]);
  }
  // Biển tên hai đầu nhà nằm trên cửa: xem SIGNS_HALL
  roof(k, { ...h, ridge: 'z' }, 0xffffff, 0xe0c09a, 0.62, 'tiles', 'planksIn');
  const yTop = roofBoxes({ ...h, ridge: 'z' })[0].maxY;
  k.box('stone', cx - 0.7, yTop - 0.6, -0.5, cx + 0.7, yTop + 0.9, 0.5, 0xcdbfb0, { skip: 'b', top: 0x241f1d, topLayer: 'plain' });
  k.box('snow', cx - 0.78, yTop + 0.9, -0.58, cx + 0.78, yTop + 1.03, 0.58, SNOW);
}
const SIGNS_HALL: { hall: 'A' | 'B'; text: string }[] = [{ hall: 'A', text: 'NHÀ GỖ' }, { hall: 'B', text: 'NHÀ ĐÁ' }];

// ───────────── Đồ vật ─────────────

/** Chia đoạn [a, b] thành các phần dài khoảng `s`. */
const cells = (a: number, b: number, s: number) => { const n = Math.max(1, Math.round((b - a) / s)); return Array.from({ length: n }, (_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]); };

/** Điểm nằm dưới mái nhà vào được (không có tuyết). */
const indoors = (x: number, z: number) => Object.values(HALLS).some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);

function snowTop(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, t = 0.05) {
  if (indoors((x0 + x1) / 2, (z0 + z1) / 2)) return;
  k.box('snow', x0 + 0.04, y, z0 + 0.04, x1 - 0.04, y + t, z1 - 0.04, SNOW, { skip: 'b' });
}

function prop(k: Kit, p: Prop) {
  const y0 = p.y0 ?? 0, y1 = y0 + p.h, { x0, z0, x1, z1 } = p, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongX = x1 - x0 >= z1 - z0, sd = x0 * 2.3 + z0;
  switch (p.t) {
    case 'crates':
      for (const [a, b] of cells(x0, x1, 1.1)) for (const [c, d] of cells(z0, z1, 1.1)) for (const [e, f] of cells(y0, y1, 1.1)) {
        const g = 0.012, hex = [0xf6dcb4, 0xe8c79a, 0xffe8c8][Math.floor(hash(a, c, e) * 3)], X0 = a + g, X1 = b - g, Z0 = c + g, Z1 = d - g, w = 0.1, i = 0.03;
        k.box('planks', X0 + i, e, Z0 + i, X1 - i, f - 0.01, Z1 - i, hex, { rot: true, ao: 0.85 });
        // Nẹp khung thùng
        for (const x of [X0, X1 - w]) for (const z of [Z0, Z1 - w]) plank(k, x, e, z, x + w, f - 0.005, z + w, 0xd8b080);
        for (const y of [e, f - 0.005 - w]) {
          for (const z of [Z0, Z1 - 0.04]) plank(k, X0 + w, y, z, X1 - w, y + w, z + 0.04, 0xd8b080, { rot: true });
          for (const x of [X0, X1 - 0.04]) plank(k, x, y, Z0 + w, x + 0.04, y + w, Z1 - w, 0xd8b080, { rot: true });
        }
      }
      snowTop(k, x0, z0, x1, z1, y1 - 0.01, 0.04);
      break;
    case 'logs': {
      const r = 0.13, span = alongX ? z1 - z0 : x1 - x0, n = Math.floor(span / (2 * r)), rr = span / n / 2, rows = Math.max(1, Math.round((p.h - 0.04) / (1.86 * rr)));
      const step = (p.h - 2 * rr) / Math.max(1, rows - 1);
      for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
        const o = (alongX ? z0 : x0) + rr + i * 2 * rr, y = y0 + rr + j * step, j0 = hash(i, j, sd) * 0.07, j1 = hash(j, i, sd) * 0.07;
        const hex = [0xc09a78, 0xac8464, 0xd0ac8a][Math.floor(hash(i, j, 3) * 3)], rad = rr * (0.94 + hash(i, j, 4) * 0.08);
        if (alongX) k.log('planks', [x0 + j0, y, o], [x1 - j1, y, o], rad, 8, hex, 0xe0bd8c); else k.log('planks', [o, y, z0 + j0], [o, y, z1 - j1], rad, 8, hex, 0xe0bd8c);
      }
      // Lõi tối lấp khe giữa các cây
      k.box('plain', x0 + 0.1, y0, z0 + 0.1, x1 - 0.1, y1 - 0.12, z1 - 0.1, 0x2c1f16);
      snowTop(k, x0, z0, x1, z1, y1 - 0.03, 0.05);
      break;
    }
    case 'hay':
      for (const [e, f] of cells(y0, y1, 0.45)) for (const [a, b] of cells(x0, x1, 0.9)) for (const [c, d] of cells(z0, z1, 0.9)) {
        const g = 0.015 + hash(a, c, e) * 0.02;
        k.box('straw', a + g, e, c + g, b - g, f - 0.012, d - g, [0xfff0d0, 0xf0dcb0, 0xffe8b8][Math.floor(hash(a, e, c) * 3)], { ao: 0.86 });
        for (const q of [0.3, 0.7]) { const x = a + (b - a) * q; plank(k, x - 0.012, e, c + g - 0.008, x + 0.012, f - 0.008, d - g + 0.008, 0x7a5a30, { skip: 'b' }); }
      }
      snowTop(k, x0, z0, x1, z1, y1 - 0.012, 0.045);
      break;
    case 'jars': {
      plank(k, x0, y0, z0, x1, y0 + 0.1, z1, 0x9a744c, { rot: alongX });
      for (const [a, b] of cells(x0, x1, 0.62)) for (const [c, d] of cells(z0, z1, 0.62)) {
        const h = p.h - 0.1, R = 0.5, hex = [0x8a5234, 0x6a4030, 0x9c6a44, 0x55463c][Math.floor(hash(a, c) * 4)];
        k.lathe('plain', (a + b) / 2, y0 + 0.1, (c + d) / 2, [[R * 0.62, 0], [R * 0.9, h * 0.22], [R, h * 0.5], [R * 0.84, h * 0.74], [R * 0.56, h * 0.86], [R * 0.64, h * 0.92]], 14, hex, b - a, d - c);
        k.lathe('plain', (a + b) / 2, y0 + 0.1, (c + d) / 2, [[R * 0.7, h * 0.88], [R * 0.66, h * 0.97], [0, h]], 12, 0xa03028, b - a, d - c);
      }
      break;
    }
    case 'barrels':
      for (const [e, f] of cells(y0, y1, 1.1)) for (const [a, b] of cells(x0, x1, 0.9)) for (const [c, d] of cells(z0, z1, 0.9)) {
        const h = f - e, X = (a + b) / 2, Z = (c + d) / 2, sx = (b - a) / 2, sz = (d - c) / 2;
        k.lathe('planks', X, e, Z, [[0.86, 0], [1, h * 0.5], [0.86, h]], 14, 0xe2b88c, sx, sz);
        for (const [u, r] of [[0.1, 0.9], [0.34, 0.985], [0.66, 0.985], [0.86, 0.9]]) k.lathe('plain', X, e + h * u, Z, [[r + 0.012, 0], [r + 0.012, 0.05]], 14, 0x3c3a3a, sx, sz);
        k.lathe('planks', X, e + h - 0.02, Z, [[0.86, 0], [0, 0.001]], 14, 0xc89664, sx, sz);
        if (!indoors(X, Z)) k.lathe('snow', X, e + h - 0.015, Z, [[0.7, 0], [0.5, 0.03], [0, 0.04]], 10, SNOW, sx, sz);
      }
      break;
    case 'sacks': {
      const rows = cells(y0, y1, 0.27);
      rows.forEach(([e, f], j) => {
        for (const [c, d] of cells(z0, z1, alongX ? 0.42 : 0.72)) for (const [a, b] of cells(x0, x1, alongX ? 0.72 : 0.42)) {
          // Hàng so le: lệch nửa bao nhưng vẫn nằm trong hộp
          const s = j % 2 ? 0.06 : 0, hex = [0xcdb48a, 0xbfa278, 0xd9c49c][Math.floor(hash(a, c, j) * 3)];
          k.pillow('straw', Math.max(x0, a - s), e - 0.02, Math.max(z0, c - s), Math.min(x1, b + s), f + 0.025, Math.min(z1, d + s), hex);
        }
      });
      k.box('plain', x0 + 0.12, y0, z0 + 0.12, x1 - 0.12, y1 - 0.1, z1 - 0.12, 0x6a5638);
      break;
    }
    case 'drystone':
      k.box('stone', x0 + 0.03, y0, z0 + 0.03, x1 - 0.03, y1 - 0.14, z1 - 0.03, 0xe6e0d4, { ao: 0.78, skip: 'b' });
      for (const [a, b] of cells(alongX ? x0 : z0, alongX ? x1 : z1, 0.5)) {
        const t = y1 - hash(a, sd) * 0.035, hex = [0xd8d2c6, 0xc8c2b8, 0xe6dfd2][Math.floor(hash(a, 4) * 3)];
        if (alongX) k.box('stone', a + 0.01, y1 - 0.14, z0, b - 0.01, t, z1, hex); else k.box('stone', x0, y1 - 0.14, a + 0.01, x1, t, b - 0.01, hex);
        if (hash(a, 9) < 0.75) { if (alongX) snowTop(k, a, z0, b, z1, t); else snowTop(k, x0, a, x1, b, t); }
      }
      break;
    case 'trough': {
      const w = 0.16;
      k.box('stone', x0, y0, z0, x1, y1, z1, 0xdcd6ca, { ao: 0.8, skip: 'tb' });
      for (const [a, c, b, d] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w, x0 + w, z1 - w], [x1 - w, z0 + w, x1, z1 - w]])
        k.quad('stone', [a, y1, d], [b, y1, d], [b, y1, c], [a, y1, c], [[a, d], [b, d], [b, c], [a, c]], 0xf0ebe0);
      k.quad('snow', [x0 + w, y1 - 0.06, z1 - w], [x1 - w, y1 - 0.06, z1 - w], [x1 - w, y1 - 0.06, z0 + w], [x0 + w, y1 - 0.06, z0 + w], [[0, 0], [0, 0], [0, 0], [0, 0]], 0x8fb0be);
      for (const [a, c, b, d, nx, nz] of [[x0 + w, z0 + w, x1 - w, z0 + w, 0, 1], [x1 - w, z1 - w, x0 + w, z1 - w, 0, -1], [x1 - w, z0 + w, x1 - w, z1 - w, -1, 0], [x0 + w, z1 - w, x0 + w, z0 + w, 1, 0]])
        if (nx || nz) k.quad('stone', [a, y1 - 0.06, c], [b, y1 - 0.06, d], [b, y1, d], [a, y1, c], [[0, 0], [1, 0], [1, 0.06], [0, 0.06]], 0xa9a398);
      break;
    }
    case 'planks': {
      // Chồng gỗ xẻ, đai buộc
      const n = Math.round(p.h / 0.11);
      for (let i = 0; i < n; i++) {
        const e = y0 + (p.h * i) / n, f = y0 + (p.h * (i + 1)) / n - 0.012, a = hash(i, sd) * 0.05, b = hash(i, sd + 1) * 0.05, hex = [0xe0b888, 0xd0a470, 0xe8c79c][i % 3];
        for (const [c, d] of cells(alongX ? z0 : x0, alongX ? z1 : x1, 0.4)) {
          if (alongX) plank(k, x0 + a, e, c + 0.006, x1 - b, f, d - 0.006, hex, { rot: true }); else plank(k, c + 0.006, e, z0 + a, d - 0.006, f, z1 - b, hex, { rot: true });
        }
      }
      k.box('plain', x0 + 0.08, y0, z0 + 0.08, x1 - 0.08, y1 - 0.05, z1 - 0.08, 0x4a3420);
      snowTop(k, x0, z0, x1, z1, y1 - 0.012, 0.06);
      break;
    }
    case 'cart': {
      // Xe thồ: thùng gỗ, bánh nan hoa hai bên, chất đầy bao
      plank(k, x0 + 0.1, y0 + 0.28, z0 + 0.12, x1 - 0.1, y0 + 0.78, z1 - 0.12, 0x9c6c40, { rot: true });
      plank(k, x0, y0 + 0.7, z0 + 0.06, x1, y0 + 0.8, z1 - 0.06, 0x7a5030, { rot: true });
      for (const z of [z0 + 0.05, z1 - 0.05]) {
        const R = 0.44, y = y0 + R;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2;
          k.log('plain', [cx + Math.cos(a) * (R - 0.04), y + Math.sin(a) * (R - 0.04), z], [cx + Math.cos(b) * (R - 0.04), y + Math.sin(b) * (R - 0.04), z], 0.04, 6, 0x4a3222, -1);
          if (i % 2 === 0) k.log('plain', [cx, y, z], [cx + Math.cos(a) * (R - 0.06), y + Math.sin(a) * (R - 0.06), z], 0.022, 5, 0x6a4830, -1);
        }
        k.log('plain', [cx, y, z - 0.05], [cx, y, z + 0.05], 0.08, 8, 0x3a2a1e, 0x3a2a1e);
      }
      for (const s of [x0 + 0.08, x1 - 0.2]) plank(k, s, y0, cz - 0.4, s + 0.1, y0 + 0.3, cz + 0.4, 0x7a5030);
      for (const [a, b] of cells(x0, x1, 0.6)) for (const [c, d] of cells(z0 + 0.06, z1 - 0.06, 0.74)) for (const [e, f] of cells(y0 + 0.8, y1, 0.28)) k.pillow('straw', a, e - 0.02, c, b, f + 0.01, d, [0xcdb48a, 0xd9c49c][Math.floor(hash(a, c, e) * 2)]);
      break;
    }
    case 'stall': {
      // Bàn phủ thổ cẩm chạm đất, hàng bày trên mặt
      const t = y1 - 0.26, i = z0 > 0 ? 0 : 2;
      k.box('plain', x0 + 0.02, y0, z0 + 0.02, x1 - 0.02, t, z1 - 0.02, 0x4a1c26, { skip: 'b' });
      for (const f of ['n', 's', 'e', 'w'] as Face[]) {
        const ns = f === 'n' || f === 's', w = ns ? x1 - x0 : z1 - z0, u = w / 4;
        for (let r = 0; r < 2; r++) { const uv = ATLAS.brocade[i + r]; k.panel('atlas', f, f === 'e' ? x1 : f === 'w' ? x0 : cx, f === 'n' ? z0 : f === 's' ? z1 : cz, y0 + 0.02 + r * (t - y0 - 0.02) / 2, y0 + 0.02 + (r + 1) * (t - y0 - 0.02) / 2, w, 0.004, [uv[0], uv[1], uv[0] + (uv[2] - uv[0]) * u, uv[3]]); }
      }
      plank(k, x0, t, z0, x1, t + 0.05, z1, 0xc89a68, { rot: true });
      for (const [a, b] of cells(x0 + 0.05, x1 - 0.05, 0.46)) for (const [c, d] of cells(z0 + 0.05, z1 - 0.05, 0.5)) {
        const X = (a + b) / 2, Z = (c + d) / 2, r = hash(a, c, 6);
        if (r < 0.35) {   // rổ quả
          k.lathe('straw', X, t + 0.05, Z, [[0.15, 0], [0.21, 0.09], [0.19, 0.09], [0.12, 0.06]], 12, 0xd8b070);
          const fr = [0xc8372a, 0xe08a2c, 0x6f9a3c][Math.floor(hash(a, c, 7) * 3)];
          for (let q = 0; q < 7; q++) k.lathe('plain', X + Math.cos(q) * (q ? 0.1 : 0), t + 0.09, Z + Math.sin(q) * (q ? 0.1 : 0), [[0, 0], [0.05, 0.03], [0.05, 0.07], [0, 0.1]], 6, fr);
        } else if (r < 0.7) {   // chồng vải
          for (let q = 0; q < 4; q++) k.box('plain', a + 0.04, t + 0.05 + q * 0.05, c + 0.06, b - 0.04, t + 0.095 + q * 0.05, d - 0.06, [0x9c2440, 0x24447c, 0xe0a83a, 0x3a7a68][(q + Math.floor(r * 40)) % 4]);
        } else k.lathe('plain', X, t + 0.05, Z, [[0.07, 0], [0.12, 0.06], [0.1, 0.14], [0.05, 0.17], [0.06, 0.2]], 10, [0x5a7a8a, 0x8a4a30, 0xd8d0c0][Math.floor(hash(a, c, 8) * 3)]);
      }
      break;
    }
    case 'bench': {
      // Tủ / quầy gỗ nặng: thân ván kín, nẹp, mặt dày
      plank(k, x0 + 0.04, y0, z0 + 0.04, x1 - 0.04, y1 - 0.07, z1 - 0.04, 0xb58a60);
      plank(k, x0, y1 - 0.07, z0, x1, y1, z1, 0x8c603a, { rot: alongX });
      plank(k, x0 + 0.01, y0, z0 + 0.01, x1 - 0.01, y0 + 0.12, z1 - 0.01, 0x74492c, { rot: true, skip: 'b' });
      const y = y1;
      if (p.h < 1) { k.lathe('plain', cx - 0.2, y, cz, [[0.09, 0], [0.13, 0.07], [0.05, 0.17], [0.06, 0.2]], 10, 0x3e4448); for (const s of [-1, 1]) k.lathe('plain', cx + 0.2, y, cz + s * 0.2, [[0.03, 0], [0.045, 0.07]], 8, 0xe8e2d4); }
      else snowTop(k, x0, z0, x1, z1, y, 0.04);
      break;
    }
    case 'peach': {
      const w = 0.18;
      k.box('stone', x0, y0, z0, x1, y1, z1, 0xe2dccf, { ao: 0.8, skip: 'tb' });
      for (const [a, c, b, d] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w, x0 + w, z1 - w], [x1 - w, z0 + w, x1, z1 - w]])
        k.quad('stone', [a, y1, d], [b, y1, d], [b, y1, c], [a, y1, c], [[a, d], [b, d], [b, c], [a, c]], 0xf2ede2);
      k.quad('dirt', [x0 + w, y1 - 0.02, z1 - w], [x1 - w, y1 - 0.02, z1 - w], [x1 - w, y1 - 0.02, z0 + w], [x0 + w, y1 - 0.02, z0 + w], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], 0xb0977a);
      // Thân đúng bằng hộp chặn, cành và hoa trên 2,1 m
      k.log('planks', [cx, y1 - 0.05, cz], [cx, TRUNK.top + 0.15, cz], TRUNK.half, 8, 0x6a4a38, 0x6a4a38);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + sd, l = 0.7 + hash(i, sd) * 0.8, y = TRUNK.top - 0.05 + hash(i, sd, 2) * 0.35, e: V3 = [cx + Math.cos(a) * l, y + 0.45 + hash(i, sd, 3) * 0.9, cz + Math.sin(a) * l];
        k.log('planks', [cx, y, cz], e, 0.035, 5, 0x5e4234, 0x5e4234);
        for (let q = 0; q < 44; q++) {
          const t = 0.35 + hash(i, q, sd) * 0.75, o = (n: number) => (hash(i * 31 + q, n, sd) - 0.5) * 0.7;
          const X = cx + (e[0] - cx) * t + o(1), Y = Math.max(TRUNK.top + 0.1, y + (e[1] - y) * t + o(2)), Z = cz + (e[2] - cz) * t + o(3), r = 0.07 + hash(q, i, 4) * 0.07;
          const hex = [0xf59ab4, 0xffc4d2, 0xe86f92][q % 3];
          k.lathe('plain', X, Y, Z, [[0, -r * 0.6], [r, 0], [0, r * 0.6]], 4, hex);
        }
      }
      break;
    }
    case 'pot': break;
    case 'lamp': {
      k.box('stone', x0, y0, z0, x1, y0 + 2.2, z1, 0xdad3c6, { ao: 0.8, skip: 'b' });
      const i = 0.05;
      k.box('glow', x0 + i, y0 + 2.2, z0 + i, x1 - i, y0 + 2.68, z1 - i, 0xffc46a, { skip: 'tb' });
      for (const x of [x0, x1 - i]) for (const z of [z0, z1 - i]) plank(k, x, y0 + 2.2, z, x + i, y0 + 2.68, z + i, 0x4a3020);
      k.box('tiles', x0, y0 + 2.68, z0, x1, y0 + 2.8, z1, 0xe8dcd0);
      k.lathe('snow', cx, y0 + 2.8, cz, [[0.27, 0], [0.16, 0.12], [0, 0.18]], 8, SNOW);
      break;
    }
  }
}

/** Mặt đất vùng chơi: ô 1 m, sân và phố lát đá, còn lại đường đất lẫn tuyết; màu loang nhẹ. */
function ground(k: Kit) {
  const paved = (x: number, z: number) => Math.abs(x) < 7 || (Math.abs(z) > 18 && Math.abs(z) < 22) || (Math.abs(x) < 18 && Math.abs(x) > 12 && x > 0 && Math.abs(z) < 10) || (Math.abs(z) > 4 && Math.abs(z) < 10 && Math.abs(x) < 12);
  const X = SP.halfX, Z = SP.halfZ, shade = (x: number, z: number) => 0.84 + 0.22 * noise(x * 0.23, z * 0.23, 9);
  for (let x = -X; x < X; x++) for (let z = -Z; z < Z; z++) {
    const l = paved(x + 0.5, z + 0.5) ? 'paving' : 'dirt';
    k.quad(l, [x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z], [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]], 0xffffff,
      [shade(x, z + 1), shade(x + 1, z + 1), shade(x + 1, z), shade(x, z)]);
  }
}

/** Vạt tuyết dồn chân tường: gò thấp (≤ 7 cm), mép tan vào đất. */
function drifts(k: Kit, walls: { x0: number; z0: number; x1: number; z1: number }[]) {
  const mound = (x: number, z: number, rx: number, rz: number, h: number) => {
    const n = 14, seed = x * 1.7 + z;
    const P = (i: number, t: number): V3 => {
      const a = (i / n) * Math.PI * 2, r = t * (0.78 + 0.34 * hash(i % n, seed));
      return [x + Math.cos(a) * rx * r, 0.006 + h * (1 - t * t), z + Math.sin(a) * rz * r];
    };
    const N = (i: number, t: number): V3 => { const a = (i / n) * Math.PI * 2, s = t * 0.25, l = Math.hypot(s, 1); return [Math.cos(a) * s / l, 1 / l, Math.sin(a) * s / l]; };
    for (let i = 0; i < n; i++) {
      k.tri('snow', P(i, 0), P(i + 1, 0.55), P(i, 0.55), [0, 0], [0, 0], [0, 0], SNOW, [1, 1, 1], [N(i, 0), N(i + 1, 0.55), N(i, 0.55)]);
      k.quad('snow', P(i, 0.55), P(i + 1, 0.55), P(i + 1, 1), P(i, 1), [[0, 0], [0, 0], [0, 0], [0, 0]], SNOW, [1, 1, 0.93, 0.93], [N(i, 0.55), N(i + 1, 0.55), N(i + 1, 1), N(i, 1)]);
    }
  };
  for (const w of walls) for (const [ax, az, bx, bz, nx, nz] of [[w.x0, w.z0, w.x1, w.z0, 0, -1], [w.x0, w.z1, w.x1, w.z1, 0, 1], [w.x0, w.z0, w.x0, w.z1, -1, 0], [w.x1, w.z0, w.x1, w.z1, 1, 0]]) {
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = 0.4; s < L; s += 1.1 + hash(s, ax, az) * 1.6) {
      if (hash(s, bx, bz) < 0.3) continue;
      const x = ax + ((bx - ax) * s) / L, z = az + ((bz - az) * s) / L, long = 0.5 + hash(s, ax) * 0.9, deep = w === HALLS.A || w === HALLS.B ? 0.26 : 0.22 + hash(s, az) * 0.4;   // tường nhà vào được dày 0,6 m: không tràn vào trong
      if (Math.abs(x + nx * 0.4) > SP.halfX || Math.abs(z + nz * 0.4) > SP.halfZ || indoors(x + nx * 0.3, z + nz * 0.3)) continue;
      mound(x, z, nx ? deep : long, nx ? long : deep, 0.03 + hash(s, ax, 3) * 0.04);
    }
  }
}

/** Dây cờ vải và đèn giấy căng ngang sân chợ, thấp nhất 3,3 m (cao hơn đầu người nhảy). */
function bunting(k: Kit) {
  const lines: [V3, V3][] = [
    [[-7, 4.15, 11], [7, 4.15, 13.5]], [[-7, 4.15, 16.5], [7, 4.15, 14.5]], [[-7, 4.15, -11], [7, 4.15, -13.5]], [[-7, 4.15, -16.5], [7, 4.15, -14.5]],
    [[-7, 3.55, 2.5], [-3.2, 3.5, 5.8]], [[7, 3.55, -2.5], [3.2, 3.5, -5.8]],
  ];
  lines.forEach(([a, b], li) => {
    const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.42), sag = li < 4 ? 0.45 : 0.1;
    const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) {
      const p = at(i / n), q = at((i + 1) / n);
      k.log('plain', p, q, 0.01, 4, 0x3a2c22, -1);
      if (li % 2 === 0) {
        const m: V3 = [(p[0] + q[0]) / 2 + 0.03, Math.min(p[1], q[1]) - 0.3, (p[2] + q[2]) / 2 + 0.05], hex = [0xc8322c, 0xe8b23a, 0x2f7a5c, 0x2c5a94, 0xe8e2d2][i % 5];
        k.tri('plain', p, m, q, [0, 0], [0, 0], [0, 0], hex); k.tri('plain', q, m, p, [0, 0], [0, 0], [0, 0], hex);
      } else if (i % 4 === 2) {
        k.lathe('glow', p[0], p[1] - 0.36, p[2], [[0.05, 0], [0.13, 0.07], [0.15, 0.16], [0.13, 0.25], [0.05, 0.32]], 10, i % 8 === 2 ? 0xff8a4a : 0xffc860);
        k.lathe('plain', p[0], p[1] - 0.05, p[2], [[0.06, 0], [0.05, 0.05]], 6, 0x4a2c1c);
      }
    }
  });
}

/** Dựng toàn bộ hình map Sa Pa (vùng chơi + cảnh ngoài), mỗi lớp vật liệu một lưới. */
export function buildSaPaMeshes(): THREE.Group {
  const k = new Kit(), group = new THREE.Group();
  group.name = 'sa-pa';
  const signs = [...HOUSES.flatMap((h) => h.signs ?? []).map((s) => ({ text: s.text, ratio: s.w / SIGN_H })), ...SIGNS_HALL.map((s) => ({ text: s.text, ratio: 2.4 / SIGN_H }))];
  const signAt = (t: string) => signs.findIndex((s) => s.text === t);
  ground(k);
  for (const h of HOUSES) house(k, h, signAt);
  for (const key of ['A', 'B'] as const) hall(k, HALLS[key], key);
  for (const s of SIGNS_HALL) {
    const h = HALLS[s.hall], cx = (h.x0 + h.x1) / 2;
    for (const f of ['n', 's'] as Face[]) {
      const z = f === 'n' ? h.z0 : h.z1, nz = NORMAL[f][2];
      plank(k, cx - 1.25, 2.66, Math.min(z, z + nz * 0.08), cx + 1.25, 3.09, Math.max(z, z + nz * 0.08), 0x5a3a24, { rot: true });
      k.panel('atlas', f, cx, z, 2.69, 3.06, 2.4, 0.09, ATLAS.sign(signAt(s.text)));
    }
  }
  // Bình phong đá giữa chợ, mái ngói nhỏ, chữ khắc hai mặt
  k.box('stone', STELE.x0, 0, STELE.z0, STELE.x1, STELE.h, STELE.z1, 0xded6c8, { ao: 0.78, skip: 'tb' });
  for (const f of ['n', 's'] as Face[]) k.panel('atlas', f, 0, f === 'n' ? STELE.z0 : STELE.z1, 0.62, 2.42, 4.6, 0.03, ATLAS.stele);
  k.box('stone', STELE.x0 - 0.05, 0, STELE.z0 - 0.05, STELE.x1 + 0.05, 0.4, STELE.z1 + 0.05, 0xb8b0a4, { skip: 'b', top: SNOW, topLayer: 'snow' });
  roof(k, { ...STELE, ridge: 'x' }, 0xf2dccc, 0xd0a880, 0.55);
  // Thềm đá trước nhà đá
  k.box('stone', TERRACE.x0, 0, TERRACE.z0, TERRACE.x1, TERRACE.h, TERRACE.z1, 0xe4ddd0, { skip: 'bt' });
  k.quad('paving', [TERRACE.x0, TERRACE.h, TERRACE.z1], [TERRACE.x1, TERRACE.h, TERRACE.z1], [TERRACE.x1, TERRACE.h, TERRACE.z0], [TERRACE.x0, TERRACE.h, TERRACE.z0],
    [[TERRACE.x0, TERRACE.z1], [TERRACE.x1, TERRACE.z1], [TERRACE.x1, TERRACE.z0], [TERRACE.x0, TERRACE.z0]], 0xfff6ea);
  for (const p of PROPS) prop(k, p);
  // Tường bao: đá xếp, đỉnh phủ tuyết
  for (const b of rimBoxes()) k.box('stone', b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, 0xf4ece0, { ao: 0.8, skip: 'b', top: SNOW, topLayer: 'snow' });
  const X = SP.halfX, Z = SP.halfZ;
  drifts(k, [...HOUSES, HALLS.A, HALLS.B, STELE, { x0: X, z0: -Z, x1: X, z1: Z }, { x0: -X, z0: -Z, x1: -X, z1: Z }, { x0: -X, z0: Z, x1: X, z1: Z }, { x0: -X, z0: -Z, x1: X, z1: -Z }]);
  bunting(k);
  buildSaPaScenery(k);

  const mat = (l: Layer): THREE.Material => {
    if (l === 'glow') { const m = new THREE.MeshBasicMaterial({ map: atlas(signs), vertexColors: true }); m.name = 'light'; return m; }
    const map = l === 'atlas' ? atlas(signs) : l === 'plain' || l === 'snow' || l === 'far' ? null : surface(l.replace('In', '') as keyof typeof TILE);
    // Cảnh xa: tự pha mờ theo khoảng cách (scenery.ts), không nhận sương vàng của game nên núi, ruộng vẫn rõ màu
    if (l === 'far') { const f = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); f.name = 'sapa-far'; return f; }
    const m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
    // Ánh tuyết hắt lên mặt khuất nắng: tự sáng nhẹ theo chính ảnh bề mặt
    if (map) { m.emissive.setHex(0xffffff); m.emissiveMap = map; m.emissiveIntensity = l.endsWith('In') ? FILL.inside : FILL.outside; }
    m.name = l === 'atlas' ? 'sign' : l === 'snow' ? 'sapa-snow-decal' : `sapa-${l}`;   // tên có 'decal': graphics.ts không gắn vân đường lên tuyết
    if (!map) m.userData.surface = -1;   // khối màu phẳng, tuyết: không gắn vết bẩn
    m.userData.roughness = l === 'snow' ? 0.8 : l === 'atlas' ? 0.75 : l === 'plain' ? 0.7 : 0.92;
    return m;
  };
  for (const l of k.layers) {
    const g = k.geometry(l)!, mesh = new THREE.Mesh(g, mat(l));
    mesh.name = `sapa-${l}`;
    mesh.receiveShadow = l !== 'glow' && l !== 'far';
    mesh.castShadow = l !== 'glow' && l !== 'far' && l !== 'paving' && l !== 'dirt';
    if (l === 'far' || l === 'glow') mesh.userData.noBulletHoles = true;
    group.add(mesh);
  }
  return group;
}

/** Dùng cho kiểm thử: mọi hộp đồ vật (khớp với data.ts). */
export const propBoxes = (): AABB[] => PROPS.map(propBox);
