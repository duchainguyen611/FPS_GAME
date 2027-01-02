import * as THREE from 'three';
import { CREST_TRIS } from '../../world/kheVong/crest';
import { hash } from '../../world/saPa/kit';
import type { Character } from '../character';
import { SIDE } from './config';
import { CLOCK, Hull, hullMat, K, lathe, pipe, scarOf, signalMat, slabOf, type Bench, type HullMat, type Kind, type Layer, type P3, type PartGeo, type SignalMat } from './deviceModelsKit';
import { Maker } from './deviceModelsMine';
import { crestFace } from './crestCarve';
import { SIDE_LOOKS, type Side, type SideLook, type SideNode, type SideNodeState } from './sideTypes';

/**
 * Hình các món của việc riêng từng ải (hợp đồng: sideTypes.ts). Cùng xưởng với máy móc của hiệp (deviceModelsKit.ts): mỗi loại nặn một lần, mỗi món chỉ
 * có riêng màu tín hiệu. Màu báo khác hẳn máy của hiệp (vàng cam) và vạch báo đòn (đỏ): làm được = lục lam nhấp nháy, đã bật = vàng nhạt, đang hồi = trắng xanh
 * kèm vòng đầy dần, tắt = xám. Hướng của món (đổ than, phun nước, rọi sáng) là −Z trong hệ riêng của nó, tức (−sin yaw, −cos yaw).
 */
const H = Math.PI / 2, TAU = Math.PI * 2;
export const SIDE_HEX: Record<SideNodeState, number> = { off: 0x59616a, ready: 0x35f0d0, lit: 0xffe48c, cool: 0x8fb4d0 };
/** Bán kính vòng trên sàn (m) của những món có vùng tác dụng: đúng số của luật, để vòng thấy trên sàn là vòng thật. */
export const SIDE_ZONE: Partial<Record<SideLook, number>> = { bia: SIDE.hon.gather, day: SIDE.bay.r, nhu: SIDE.bang.r, guong: 0.95, sot: 0.55 };
/** Món được bật xong thì nghỉ ngay (luật không có bước "đang bật"): hình còn giữ tư thế bật bấy nhiêu giây. */
const HOLD: Partial<Record<SideLook, number>> = { canLat: 1.6, toaLat: SIDE.lat.lag + SIDE.lat.dur + 0.6, van: SIDE.voi.dur, be: SIDE.lo.dur, ban: 0.9, bia: 1.2 };
/** Dựng sẵn bao nhiêu món mỗi loại lúc vào trận. */
const STOCK: Record<SideLook, number> = { sot: SIDE.can.loose + 2, ban: 1, canLat: 2, toaLat: 2, van: 2, da: 3, bia: 3, be: 2, day: 4, guong: 2, moc: 5, nhu: 4, cuon: 3, trong: 4 };

/** Tư thế một khung hình; các số 0…1 đã làm mượt. */
interface Pose { t: number; dt: number; state: SideNodeState; blink: number; ready: number; lit: number; cool: number; /** Mức đầy hoặc máu, làm mượt. */ lvl: number; /** Vừa trúng đạn. */ flash: number; /** Vừa bật / vừa xong. */ kick: number; use: boolean; /** Đang hồi: 0 vừa nghỉ … 1 sắp làm lại được. */ back: number; /** Đã ở trạng thái này bao lâu (giây). */ since: number; /** Đang ở tư thế bật (xem {@link HOLD}), làm mượt. */ go: number; /** Cao hơn sàn bao nhiêu (đồ treo). */ high: number; /** Người đang xem chính là người đứng ở món này, làm mượt. */ mine: number }
interface Rig { body: THREE.Group; parts: THREE.Object3D[]; /** Chiều quét của vòi nước (theo luật: dấu của yaw). */ sweep: number; set(k: Kind, hex: number, v: number): void; /** Nhóm heat: màu, độ sáng, mức đầy, có chạy sóng không. */ heat(hex: number, v: number, fill?: number, run?: number): void }
type Motion = (v: Rig, p: Pose) => void;
type Draw = (m: Maker) => Motion;

const mix = (a: number, b: number, k: number) => { const f = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s; return f(16) | f(8) | f(0); };
const pad = (b: Bench, w: number, d: number, h = 0.09) => { b.box('rust', w, h, d, [0, h / 2, 0], undefined, { bevel: 0.02 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.f.cyl('iron', 0.03, 0.03, 0.04, [x * (w / 2 - 0.08), h + 0.02, z * (d / 2 - 0.08)], undefined, 6); };
/** Ba mũi tên trên sàn chạy về −Z từ `z0`: hướng món này đánh tới. */
const chevrons = (m: Maker, z0: number, n = 3, w = 0.5) => { const b = m.sig.bone; m.sig.bone = 0; for (let i = 0; i < n; i++) { const z = z0 - i * 0.62, y = 0.035, t = i * 0.22; for (const s of [-1, 1]) m.sig.quad(K.tell, [0, y, z - 0.3], [0, y, z - 0.08], [s * w, y, z + 0.22], [s * w, y, z], t); } m.sig.bone = b; };
/** Khối thang nằm dọc X: đáy rộng ±a ở y0, miệng rộng ±b ở y1 (viền dáng của thùng toa). */
const wedge = (l: number, a: number, b: number, y0: number, y1: number) => { const g = new THREE.BoxGeometry(l, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const up = p.getY(i) > 0; p.setXYZ(i, p.getX(i), up ? y1 : y0, Math.sign(p.getZ(i)) * (up ? b : a)); } return g; };
/** Cục than đen ánh thép. */
const coal = (b: Bench, n: number, r: number, y: (d: number) => number, s0: number, seed: number) => { for (let i = 0; i < n; i++) { const a = hash(i, seed) * TAU, d = Math.sqrt(hash(i, seed, 2)) * r, s = s0 * (0.6 + hash(i, seed, 3) * 0.7); b.flat('skin').lump([0x23262b, 0x33383f, 0x17191c, 0x434a54][i % 4], [Math.sin(a) * d, y(d), Math.cos(a) * d], [s * 1.2, s, s], [i, i * 2, 0], 0.2, 0); } };

// ───────────────────────── Dấu luôn quay về mắt ─────────────────────────

type Stroke = [number, number][];
/** Nét chữ số 1…8 trong khung cao 1, rộng 0,6. */
const DIGIT: Stroke[][] = [[],
  [[[-0.18, 0.28], [0.05, 0.5], [0.05, -0.5]], [[-0.18, -0.5], [0.27, -0.5]]], [[[-0.27, 0.27], [-0.14, 0.46], [0.08, 0.5], [0.26, 0.35], [0.24, 0.12], [-0.27, -0.5], [0.29, -0.5]]],
  [[[-0.25, 0.42], [0.01, 0.5], [0.24, 0.38], [0.22, 0.14], [-0.04, 0.03], [0.25, -0.11], [0.26, -0.36], [0.02, -0.5], [-0.27, -0.4]]], [[[0.13, -0.5], [0.13, 0.5], [-0.3, -0.2], [0.3, -0.2]]],
  [[[0.25, 0.5], [-0.2, 0.5], [-0.24, 0.06], [0.05, 0.12], [0.26, -0.06], [0.25, -0.34], [0.02, -0.5], [-0.26, -0.4]]], [[[0.2, 0.48], [-0.08, 0.4], [-0.26, 0.08], [-0.26, -0.28], [-0.06, -0.5], [0.18, -0.42], [0.27, -0.2], [0.12, 0.02], [-0.1, 0.0], [-0.25, -0.14]]],
  [[[-0.27, 0.5], [0.29, 0.5], [-0.04, -0.5]]], [[[0, 0.03], [-0.22, 0.16], [-0.2, 0.4], [0, 0.5], [0.2, 0.4], [0.22, 0.16], [0, 0.03], [-0.26, -0.14], [-0.24, -0.38], [0, -0.5], [0.24, -0.38], [0.26, -0.14], [0, 0.03]]]];
/** Đỉnh thô của lưới tín hiệu: chỗ, [nhóm + 8 × khớp, t, xoay, nhích], [lệch màn hình x, y, nét dày x, y]. */
class Glyphs {
  readonly p: number[] = []; readonly s: number[] = []; readonly b: number[] = [];
  private v(at: P3, k: Kind, bone: number, t: number, push: number, x: number, y: number, nx: number, ny: number) { this.p.push(...at); this.s.push(k + 8 * bone, t, 0, push); this.b.push(x, y, nx, ny); }
  strokes(k: Kind, bone: number, at: P3, list: Stroke[], h: number, w: number, push: number, dy = 0, t = 0): this {
    for (const s of list) for (let i = 0; i + 1 < s.length; i++) {
      const a = s[i], b = s[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, e = (w * 0.42) / h, n: [number, number] = [-uy * w * 0.5, ux * w * 0.5], A = [(a[0] - ux * e) * h, (a[1] - uy * e) * h + dy], B = [(b[0] + ux * e) * h, (b[1] + uy * e) * h + dy];
      for (const [q, g] of [[A, -1], [B, -1], [B, 1], [A, -1], [B, 1], [A, 1]] as [number[], number][]) this.v(at, k, bone, t, push, q[0], q[1], n[0] * g, n[1] * g);
    }
    return this;
  }
  disc(k: Kind, bone: number, at: P3, r: number, push: number, n = 18): this { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; this.v(at, k, bone, 0, push, 0, 0, 0, 0); this.v(at, k, bone, 0, push, Math.sin(a) * r, Math.cos(a) * r, 0, 0); this.v(at, k, bone, 0, push, Math.sin(b) * r, Math.cos(b) * r, 0, 0); } return this; }
  /** Nối thêm vào lưới tín hiệu có sẵn (trả lưới mới). */
  join(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const o = new THREE.BufferGeometry(), cat = (k: string, n: number, more: number[]) => { const a = g.attributes[k].array as Float32Array, f = new Float32Array(a.length + more.length); f.set(a); f.set(more, a.length); o.setAttribute(k, new THREE.BufferAttribute(f, n)); };
    cat('position', 3, this.p); cat('aSig', 4, this.s); cat('aBill', 4, this.b); o.boundingSphere = g.boundingSphere; return o;
  }
}
const CHEVRON: Stroke[] = [[[-0.5, 0.28], [0, -0.28], [0.5, 0.28]]];

// ───────────────────────── Than, toa, van, ray ─────────────────────────

/** Sọt tre đan: thân loe, vành cạp, hai quai. */
function basket(b: Bench, at: P3, k = 1) {
  const weave = (t: number, j: number) => ((Math.floor(t * 7) + j) % 2 ? 0xb8935a : 0x7c5a32), s = b.flat('skin'), M = new THREE.Matrix4().makeScale(k, k, k).setPosition(...at), put = (g: THREE.BufferGeometry, hex: number) => { s.add(g.applyMatrix4(M), hex, [0, 0, 0], [0, 0, 0], 1, 0.08); };
  put(lathe(weave, [[0.25, 0], [0.275, 0.07], [0.3, 0.14], [0.325, 0.21], [0.35, 0.28], [0.375, 0.35], [0.4, 0.42], [0.42, 0.49]], 16, { wob: 0.015, seed: 3 }), 0);
  for (const [r, y, w, hex] of [[0.425, 0.49, 0.03, 0x9a7440], [0.335, 0.235, 0.018, 0x6a4a28], [0.262, 0.025, 0.024, 0x6a4a28]]) put(new THREE.TorusGeometry(r, w, 5, 16).rotateX(H).translate(0, y, 0), hex);
  for (const x of [-1, 1]) put(pipe((t) => [x * (0.38 + Math.sin(t * Math.PI) * 0.12), 0.5 + Math.sin(t * Math.PI) * 0.17, (t - 0.5) * 0.36], () => 0.018, 7, 4, 0x8a6a3a, { caps: false }), 0x8a6a3a);
}
const sot: Draw = (m) => {
  basket(m, [0, 0, 0]); coal(m, 20, 0.33, (d) => 0.55 - d * 0.22, 0.095, 4); for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; m.flat('skin').lump([0x2a2e34, 0x1a1c20][i % 2], [Math.sin(a) * (0.5 + i * 0.05), 0.045, Math.cos(a) * 0.52], [0.07, 0.05, 0.06], [i, 0, i], 0.2, 0); }
  m.hull.cyl(0.29, 0.45, 0.52, [0, 0.27, 0], undefined, 12).cyl(0.3, 0.12, 0.1, [0, 0.56, 0], undefined, 10);
  return () => { /* sọt nằm yên; lúc có người vác thì cả sọt theo lưng họ */ };
};

const ban: Draw = (m) => {
  const y = 0.2;
  m.box('rust', 2.3, 0.1, 1.9, [0, 0.05, 0], undefined, { bevel: 0.025 }); m.box('iron', 2.0, 0.09, 1.6, [0, y, 0], undefined, { bevel: 0.02, tint: 0xc4c8cc });
  for (let i = -4; i <= 4; i++) m.f.box('iron', 1.86, 0.014, 0.035, [0, y + 0.05, i * 0.17], undefined, { tint: 0x8e9498 });
  for (const s of [-1, 1]) { m.f.plate('hazard', 1.98, 0.085, [0, y, s * 0.803], [0, s > 0 ? 0 : Math.PI, 0], [0, 0, 1, 0.09]); m.f.plate('hazard', 1.58, 0.085, [s * 1.003, y, 0], [0, s * H, 0], [0, 0.4, 1, 0.5]); for (const z of [-0.72, 0.72]) m.f.cyl('cable', 0.07, 0.07, 0.1, [s * 0.88, 0.13, z], undefined, 8); }
  // Thân tủ cân hai khúc, chân đế rộng dần xuống cho vững; mặt đồng hồ ngồi gọn trên vai (người dùng 2027-01-01: "cái thân cái cân nhìn hơi bé")
  const Z = 0.72, Y = 1.9, C = Z + 0.05;
  m.box('iron', 1.12, 0.16, 0.66, [0, 0.27, C], undefined, { bevel: 0.03 }); m.box('teal', 0.94, 0.56, 0.52, [0, 0.62, C], undefined, { bevel: 0.05 }); m.box('teal', 0.78, 0.42, 0.44, [0, 1.13, C], undefined, { bevel: 0.05 });
  m.f.box('brass', 0.9, 0.05, 0.5, [0, 0.915, C]); m.box('iron', 0.66, 0.24, 0.24, [0, 1.42, Z], undefined, { bevel: 0.04 });
  for (const s of [-1, 1]) {
    const r: P3 = [0, s > 0 ? 0 : Math.PI, 0];
    m.f.plate('panel', 0.66, 0.36, [0, 0.62, C + s * 0.263], r, [0.04, 0.42, 0.96, 0.98]); m.f.plate('panel', 0.42, 0.26, [0, 1.13, C + s * 0.223], r, [0.04, 0.42, 0.96, 0.98]);
    for (const x of [-0.41, 0.41]) for (const y of [0.4, 0.84]) m.f.cyl('iron', 0.026, 0.026, 0.03, [x, y, C + s * 0.262], [H, 0, 0], 6);
    for (let i = 0; i < 4; i++) m.f.box('coal', 0.014, 0.034, 0.3, [s * 0.473, 0.48 + i * 0.09, C], undefined, { tint: 0x3a3d40 });   // khe thoáng hai bên hông
    m.box('rust', 0.08, 0.34, 0.2, [s * 0.5, 0.44, C - 0.3], [0.5, 0, 0], { bevel: 0.015 });   // ke chống từ sàn cân lên thân
  }
  m.cyl('teal', 0.54, 0.54, 0.2, [0, Y, Z], [H, 0, 0], 26, { hull: true }); m.flat('skin').add(new THREE.CylinderGeometry(0.47, 0.47, 0.216, 26), 0xe9e0ca, [0, Y, Z], [H, 0, 0], 1, 0.02); for (const s of [-1, 1]) m.f.ring('brass', 0.495, 0.032, [0, Y, Z + s * 0.1], undefined, 26, 5);
  for (const s of [-1, 1]) {
    const z = Z + s * 0.111, P = (a: number, r: number): P3 => [Math.sin(a) * r, Y + Math.cos(a) * r, z];
    for (let i = 0; i <= 16; i++) { const a = (i / 16 - 0.5) * 4.2; m.f.box('coal', i % 4 ? 0.012 : 0.024, i % 4 ? 0.05 : 0.09, 0.006, P(a, i % 4 ? 0.41 : 0.39), [0, 0, -a], { tint: 0x4a4a4a }); }
    for (let i = 0; i < 6; i++) { const a = 1.32 + i * 0.13, b = a + 0.12; m.sig.quad(K.lamp, P(a, 0.27), P(b, 0.27), P(b, 0.335), P(a, 0.335)); }   // cung "đủ cân"
    m.flat('skin').add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), 0x2a2622, [0, Y, z + s * 0.01], [H, 0, 0], 1, 0.02);
  }
  m.part([0, Y, Z], (b) => { for (const s of [-1, 1]) { b.f.box('coal', 0.034, 0.36, 0.008, [0, 0.15, s * 0.124], undefined, { tint: 0x9a3a30 }); b.f.box('coal', 0.055, 0.1, 0.008, [0, -0.06, s * 0.124], undefined, { tint: 0x9a3a30 }); } }, [0, 0, 0], false);
  // Đống than cao dần theo số sọt đã đặt
  m.part([0, y + 0.045, -0.14], (b) => { b.flat('skin').add(lathe((h, j) => [0x1b1d21, 0x292d33, 0x22252a][(j + Math.floor(h * 4)) % 3], [[0.86, 0], [0.7, 0.2], [0.46, 0.42], [0.2, 0.55], [0, 0.6]], 13, { wob: 0.09, seed: 7 }), 0, [0, 0, 0], [0, 0, 0], [1, 1, 0.76]); coal(b, 34, 0.74, (d) => 0.62 - d * 0.72, 0.1, 9); }, [0, 0, 0], false);
  for (const s of [-1, 1]) { m.sig.box(K.lamp, 1.9, 0.03, 0.035, [0, y + 0.05, s * 0.785]); m.sig.box(K.lamp, 0.035, 0.03, 1.5, [s * 0.985, y + 0.05, 0]); }
  { const b = m.sig.bone; m.sig.bone = 0; for (const [ax, az] of [[0, -1], [1, 0], [-1, 0]]) for (let i = 0; i < 2; i++) { const d = (ax ? 1.72 : 1.5) + i * 0.34, P = (u: number, r: number): P3 => [ax * r + az * u, 0.035, az * r - ax * u]; for (const s of [-1, 1]) m.sig.quad(K.tell, P(0, d - 0.2), P(0, d - 0.06), P(s * 0.32, d + 0.16), P(s * 0.32, d + 0.02), 0.3 - i * 0.22); } m.sig.bone = b; }
  return (v, p) => {
    const q = p.state === 'cool' ? p.go : p.lvl, w = 2.1 - 4.2 * Math.min(1, q) + Math.sin(p.t * 7) * 0.035 * p.ready + Math.sin(p.t * 19) * 0.5 * p.kick; v.parts[0].rotation.z = Math.max(-2.25, w);
    v.parts[1].visible = q > 0.03; v.parts[1].scale.set(0.45 + 0.55 * Math.sqrt(q), 0.25 + 0.75 * q, 0.45 + 0.55 * Math.sqrt(q)); v.body.position.y = -0.05 * p.kick;
  };
};

const canLat: Draw = (m) => {
  pad(m, 1.05, 1.2, 0.1); m.box('teal', 0.52, 0.52, 0.66, [0, 0.36, 0], undefined, { bevel: 0.035 }); m.box('iron', 0.58, 0.08, 0.72, [0, 0.64, 0], undefined, { bevel: 0.02 }); for (const s of [-1, 1]) m.f.plate('hazard', 0.6, 0.15, [s * 0.263, 0.24, 0], [0, s * H, 0], [0, 0, 1, 0.25]);
  // Cung răng giữ cần
  for (const x of [-0.13, 0.13]) { m.f.ring('iron', 0.44, 0.035, [x, 0.64, 0], [0, H, 0], 14, 5, { arc: Math.PI }); for (let i = 0; i < 9; i++) { const a = 0.35 + i * 0.305; m.f.box('iron', 0.05, 0.07, 0.05, [x, 0.64 + Math.sin(a) * 0.48, -Math.cos(a) * 0.48], [a, 0, 0], { tint: 0xb8bcc0 }); } }
  for (const x of [-0.13, 0.13]) m.hull.add(new THREE.TorusGeometry(0.46, 0.05, 4, 12, Math.PI), [x, 0.64, 0], [0, H, 0]);
  m.part([0, 0.62, 0], (b) => { b.box('iron', 0.11, 1.06, 0.075, [0, 0.55, 0], undefined, { bevel: 0.015, hull: true }); b.box('yellow', 0.13, 0.3, 0.1, [0, 0.92, 0], undefined, { bevel: 0.02 }); b.cyl('wood', 0.055, 0.055, 0.52, [0, 1.13, 0], [0, 0, H], 10, { size: 0.4, hull: true }); for (const x of [-0.27, 0.27]) b.f.cyl('brass', 0.062, 0.062, 0.04, [x, 1.13, 0], [0, 0, H], 10); b.f.cyl('iron', 0.1, 0.1, 0.42, [0, 0, 0], [0, 0, H], 10); b.sig.box(K.lamp, 0.36, 0.035, 0.035, [0, 1.2, 0]); }, [0.6, 0, 0]);
  // Bánh răng và thanh kéo chạy về phía toa
  m.part([0.34, 0.42, -0.1], (b) => { b.f.cyl('iron', 0.24, 0.24, 0.07, [0, 0, 0], [0, 0, H], 16); b.f.cyl('brass', 0.08, 0.08, 0.1, [0, 0, 0], [0, 0, H], 10); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.f.box('iron', 0.07, 0.085, 0.075, [0, Math.cos(a) * 0.265, Math.sin(a) * 0.265], [a, 0, 0]); } });
  m.rod('iron', [0.4, 0.22, -0.1], [0.4, 0.16, -1.25], 0.03, 7); m.rod('cable', [-0.2, 0.2, -0.3], [-0.3, 0.04, -1.2], 0.035, 6); m.f.box('rust', 0.2, 0.14, 0.2, [0.4, 0.1, -1.2], undefined, { bevel: 0.02 }); m.lamp([0, 0.52, 0.36], 0.07, [H, 0, 0]); m.lamp([0, 0.52, -0.36], 0.07, [-H, 0, 0]);
  chevrons(m, -1.65);
  return (v, p) => { const a = 0.6 - 1.25 * p.go + (p.use ? -0.35 + Math.sin(p.t * 11) * 0.07 : 0); v.parts[0].rotation.x = a; v.parts[1].rotation.x = -a * 2.4; };
};

const toaLat: Draw = (m) => {
  // Bệ gỗ có hai đoạn ray, máng dốc phía trước
  for (const x of [-0.92, 0.92]) { for (const z of [-0.62, 0.62]) { m.box('wood', 0.17, 0.5, 0.17, [x, 0.25, z], undefined, { bevel: 0.015, size: 0.6 }); m.f.box('iron', 0.21, 0.07, 0.21, [x, 0.42, z]); } m.box('wood', 0.19, 0.16, 1.62, [x, 0.56, 0], undefined, { bevel: 0.02, size: 0.7 }); m.f.box('wood', 0.1, 0.12, 1.36, [x, 0.27, 0], [0.42, 0, 0], { size: 0.6 }); }
  for (const z of [-0.36, 0.36]) { m.box('iron', 2.5, 0.09, 0.08, [0, 0.69, z], undefined, { tint: 0xb8a89c }); m.f.box('iron', 2.5, 0.025, 0.16, [0, 0.65, z]); }
  m.f.quad('iron', [-0.95, 0.03, -1.5], [-0.95, 0.56, -0.76], [0.95, 0.56, -0.76], [0.95, 0.03, -1.5], { tint: 0xffffff }); m.f.quad('iron', [0.95, 0.03, -1.48], [0.95, 0.5, -0.8], [-0.95, 0.5, -0.8], [-0.95, 0.03, -1.48]); for (const x of [-0.97, 0.97]) m.f.box('hazard', 0.06, 0.12, 0.94, [x, 0.34, -1.13], [-0.62, 0, 0], { size: 0.7 }); m.hull.box(1.98, 0.08, 0.94, [0, 0.3, -1.13], [-0.62, 0, 0]);
  // Khung gầm, bánh, giá cong đỡ thùng
  m.box('rust', 2.1, 0.14, 0.62, [0, 0.86, 0], undefined, { bevel: 0.02 }); for (const x of [-0.72, 0.72]) for (const z of [-0.36, 0.36]) { m.f.cyl('iron', 0.17, 0.17, 0.08, [x, 0.79, z], [H, 0, 0], 14); m.f.cyl('rust', 0.195, 0.195, 0.025, [x, 0.79, z * 0.88], [H, 0, 0], 14); }
  for (const x of [-1.0, 1.0]) m.f.ring('iron', 0.4, 0.045, [x, 1.32, 0], [0, H, 0], 12, 5, { arc: Math.PI, from: Math.PI, tint: 0xb09c90 });
  const y0 = -0.46, y1 = 0.4, a = 0.2, w = 0.8, L = 1.12, skip = (b: Bench) => {
    for (const s of [-1, 1]) {
      const q = (z: number, o: Parameters<typeof b.f.quad>[5]) => { const P: P3[] = [[-L, y0, s * a * z], [L, y0, s * a * z], [L, y1, s * w * z], [-L, y1, s * w * z]]; if (s > 0) b.f.quad('rust', P[0], P[1], P[2], P[3], o); else b.f.quad('rust', P[1], P[0], P[3], P[2], o); };
      q(1, { ao: 0.75 }); const I: P3[] = [[-L, y0, s * a * 0.9], [L, y0, s * a * 0.9], [L, y1, s * w * 0.95], [-L, y1, s * w * 0.95]]; if (s > 0) b.f.quad('rust', I[1], I[0], I[3], I[2], { tint: 0x8a7a70 }); else b.f.quad('rust', I[0], I[1], I[2], I[3], { tint: 0x8a7a70 });
      const E: P3[] = [[s * L, y0, a], [s * L, y0, -a], [s * L, y1, -w], [s * L, y1, w]]; if (s > 0) { b.f.quad('rust', E[0], E[1], E[2], E[3], { ao: 0.75 }); b.f.quad('rust', E[1], E[0], E[3], E[2], { tint: 0x8a7a70 }); } else { b.f.quad('rust', E[1], E[0], E[3], E[2], { ao: 0.75 }); b.f.quad('rust', E[0], E[1], E[2], E[3], { tint: 0x8a7a70 }); }
      b.f.box('iron', L * 2 + 0.12, 0.09, 0.085, [0, y1, s * w], undefined, { bevel: 0.02, tint: 0xc8b4a4 }); b.f.box('iron', 0.085, 0.09, w * 2, [s * L, y1, 0], undefined, { bevel: 0.02, tint: 0xc8b4a4 });
      for (const x of [-0.72, 0, 0.72]) b.f.box('iron', 0.08, 1.0, 0.035, [x, -0.02, s * 0.515], [s * 0.605, 0, 0], { tint: 0xb89a88 }); b.f.plate('plate', 0.62, 0.3, [s * (L + 0.008), 0.12, 0], [0, s * H, 0], [0, 0.42, 1, 0.96]);
      b.f.cyl('iron', 0.09, 0.09, 0.12, [s * (L + 0.05), -0.02, 0], [0, 0, H], 10); b.sig.box(K.lamp, 0.3, 0.06, 0.03, [0, 0.27, s * 0.79]);
    }
    b.f.quad('rust', [-L, y0, -a], [L, y0, -a], [L, y0, a], [-L, y0, a], {}); b.hull.add(wedge(L * 2 + 0.08, a, w + 0.04, y0, y1 + 0.04));
  };
  m.part([0, 1.34, 0], skip);
  m.part([0, 1.34, 0], (b) => { const Q = (i: number, j: number): P3 => { const u = (i / 6) * 2 - 1, v = (j / 4) * 2 - 1; return [u * (L - 0.04), 0.3 + 0.24 * (1 - u * u) * (1 - v * v * 0.7) + (hash(i, j, 6) - 0.5) * 0.08, -v * (w - 0.08)]; }; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) b.f.quad('coal', Q(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1), { size: 0.8 }); for (let i = 0; i < 30; i++) { const x = (hash(i, 1, 8) * 2 - 1) * 1.0, z = (hash(i, 2, 8) * 2 - 1) * 0.64, s = 0.06 + hash(i, 3, 8) ** 2 * 0.13; b.f.lump('coal', [x, 0.33 + 0.22 * (1 - x * x * 0.75) * (1 - z * z), z], [s * 1.2, s, s], [i, i * 2, 0], { tint: 0xd8dce4 }); } }, [0, 0, 0], false);
  chevrons(m, -2.1, 4, 0.8);
  return (v, p) => { const tip = p.go * 1.18 * (1 + Math.sin(p.t * 24) * 0.03 * p.kick), full = p.state === 'cool' ? (p.since < 2.4 ? Math.max(0, 1 - p.since / 0.9) : p.back) : 1; for (const o of v.parts) { o.rotation.x = -tip; o.position.set(0, 1.34 + tip * 0.1, -tip * 0.24); } const c = v.parts[1]; c.visible = full > 0.06; c.scale.y = 0.2 + 0.8 * full; };
};

const van: Draw = (m) => {
  pad(m, 1.0, 1.0, 0.1); m.cyl('rust', 0.27, 0.27, 0.09, [0, 0.145, 0], undefined, 12); m.cyl('rust', 0.17, 0.17, 0.84, [0, 0.55, 0], undefined, 14, { tint: 0xd8c0b0 }); for (const y of [0.34, 0.74]) { m.cyl('iron', 0.25, 0.25, 0.06, [0, y, 0], undefined, 12, { hull: true }); for (let i = 0; i < 6; i++) { const a = i * 1.047; m.f.cyl('brass', 0.024, 0.024, 0.1, [Math.sin(a) * 0.21, y, Math.cos(a) * 0.21], undefined, 6); } }
  // Ống cấp đi xuống sau lưng
  m.cyl('rust', 0.13, 0.13, 0.42, [0, 0.8, 0.36], [H, 0, 0], 12); m.f.lump('rust', [0, 0.8, 0.6], [0.18, 0.18, 0.18]); m.cyl('rust', 0.13, 0.13, 0.75, [0, 0.42, 0.6], undefined, 12, { hull: true });
  // Chốt đỏ sẫm trên đỉnh: chỗ phải bắn
  m.part([0, 1.22, 0], (b) => { b.cyl('red', 0.1, 0.1, 0.3, [0, 0.12, 0], undefined, 8, { tint: 0xb06060, hull: true }); b.cyl('red', 0.21, 0.18, 0.12, [0, 0.3, 0], undefined, 8, { tint: 0xc07070, hull: true }); b.f.ring('iron', 0.09, 0.022, [0, 0.43, 0], undefined, 10, 4); b.f.box('iron', 0.44, 0.05, 0.06, [0, 0.08, 0], undefined, { bevel: 0.01 }); b.sig.band(K.lamp, 0.213, 0.03, [0, 0.29, 0], 14); });
  // Đầu van quay được: bầu van, vòi loe chĩa ra trước, đồng hồ áp lực kịch vạch hai bên hông
  m.part([0, 0.98, 0], (b) => {
    b.f.lump('teal', [0, 0, 0], [0.33, 0.27, 0.33], [0.3, 0.4, 0]); b.hull.cyl(0.3, 0.3, 0.4, [0, 0, 0], undefined, 10); b.cyl('iron', 0.13, 0.11, 0.14, [0, 0.21, 0], undefined, 10);
    b.cyl('rust', 0.15, 0.15, 0.4, [0, 0, -0.4], [H, 0, 0], 12, { tint: 0xd8c0b0, hull: true }); b.cyl('iron', 0.23, 0.23, 0.06, [0, 0, -0.5], [H, 0, 0], 12); b.cyl('brass', 0.24, 0.13, 0.32, [0, 0, -0.68], [H, 0, 0], 14, { open: true }); b.f.cyl('coal', 0.2, 0.2, 0.01, [0, 0, -0.8], [H, 0, 0], 12, { tint: 0x202428 }); b.sig.ring(K.heat, 0.2, 0.255, [0, 0, -0.846], undefined, 16);
    for (const s of [-1, 1]) { b.f.cyl('iron', 0.03, 0.03, 0.2, [s * 0.32, 0.05, 0.08], [0, 0, H], 6); b.f.cyl('brass', 0.15, 0.15, 0.07, [s * 0.43, 0.1, 0.08], [0, 0, H], 14); b.f.cyl('paint', 0.125, 0.125, 0.074, [s * 0.43, 0.1, 0.08], [0, 0, H], 14, { tint: 0xfff4dc }); b.f.box('coal', 0.006, 0.11, 0.018, [s * 0.47, 0.13, 0.12], [0.9, 0, 0]); }
  });
  m.aim = [0, 1.5, 0]; m.aimR = 0.36; chevrons(m, -1.5);
  return (v, p) => {
    const o = v.parts[0], gone = p.state !== 'cool' ? 0 : p.go > 0.5 ? Math.min(1, p.since * 5) : Math.max(0, 1 - p.back * 1.15); o.visible = gone < 0.98; o.position.y = 1.22 + gone * 0.9; o.scale.setScalar(1 - gone * 0.85); o.rotation.z = p.flash * 0.12 * Math.sin(p.t * 60);
    v.parts[1].rotation.y = p.state === 'cool' && p.since < SIDE.voi.dur ? v.sweep * SIDE.voi.arc * (p.since / SIDE.voi.dur - 0.5) : v.parts[1].rotation.y * Math.exp(-p.dt * 2);
    v.body.position.x = Math.sin(p.t * 47) * (0.004 * p.ready + 0.012 * p.go); v.heat(0xa8ecff, p.go * 1.6 + 0.25 * p.ready);
  };
};

const da: Draw = (m) => {
  const S = [0x7d7266, 0x655c53, 0x8c8174, 0x554d46], rock: [P3, P3, number][] = [[[0, 0.52, 0], [0.84, 0.62, 0.74], 0], [[-0.62, 0.32, 0.36], [0.5, 0.42, 0.46], 1], [[0.64, 0.3, -0.3], [0.52, 0.4, 0.48], 2], [[0.42, 0.92, 0.12], [0.42, 0.34, 0.4], 3], [[-0.34, 0.95, -0.2], [0.36, 0.3, 0.34], 2], [[-0.5, 0.2, -0.52], [0.36, 0.26, 0.32], 3], [[0.5, 0.18, 0.55], [0.34, 0.24, 0.3], 1]];
  rock.forEach(([at, s, c], i) => { m.flat('skin').lump(S[c], at, s, [i * 1.3, i * 0.7, 0], 0.17, 1); m.hull.add(new THREE.IcosahedronGeometry(1.04, 1), at, [i * 1.3, i * 0.7, 0], s); });
  for (let i = 0; i < 16; i++) { const a = i * 0.41 + 0.2, r = 0.95 + hash(i, 4) * 0.4, s = 0.06 + hash(i, 5) * 0.1; m.flat('skin').lump(S[i % 4], [Math.sin(a) * r, s * 0.5, Math.cos(a) * r], [s * 1.3, s, s], [i, i, 0], 0.2, 0); }
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { const pts: P3[] = Array.from({ length: 5 }, (_, i): P3 => { const u = i / 4, x = (q - 1) * 0.3 + (hash(i, q, 7) - 0.5) * 0.24 + u * (q - 1) * 0.24, y = 1.02 - u * 0.72; return [x, y, s * (0.75 * Math.sqrt(Math.max(0.1, 1 - (x / 0.92) ** 2 - ((y - 0.52) / 0.72) ** 2)) + 0.05)]; }); m.flat('skin').add(scarOf(pts, 0.07, [0, 0.2, s]), 0); m.sig.line(K.crack, pts, 0.07, [0, 0.2, s], 0.05 + q * 0.25, 0.4 + q * 0.28); }
  m.aim = [0, 0.72, 0]; m.aimR = 0.6;
  m.smashed((b) => { for (let i = 0; i < 30; i++) { const a = hash(i, 9) * TAU, r = 0.25 + Math.sqrt(hash(i, 10)) * 1.25, s = 0.07 + hash(i, 11) * 0.17; b.flat('skin').lump(S[i % 4], [Math.sin(a) * r, s * 0.45, Math.cos(a) * r], [s * 1.35, s * 0.9, s], [i, i * 2, 0], 0.24, 0); } }, 'both');
  return (v, p) => { v.body.position.x = p.flash * 0.03 * Math.sin(p.t * 70); if (p.state === 'ready') v.body.scale.y = 0.4 + 0.6 * p.ready; };
};

// ───────────────────────── Bia hồn, bễ lò, bẫy trúc ─────────────────────────

const bia: Draw = (m) => {
  const A = 0x7d8884, B = 0x5c6763, C = 0x99a49e, s = m.flat('skin');
  // Rùa đá đội bia
  s.lump(B, [0, 0.27, 0.05], [0.66, 0.3, 0.86], undefined, 0.06, 1).lump(A, [0, 0.42, 0.05], [0.52, 0.2, 0.7], undefined, 0.05, 1).lump(A, [0, 0.36, -0.98], [0.2, 0.2, 0.28], undefined, 0.05, 1).box(B, 0.24, 0.22, 0.34, [0, 0.27, -0.76], [0.25, 0, 0]); for (const x of [-1, 1]) { for (const z of [-0.5, 0.58]) s.lump(B, [x * 0.58, 0.12, z], [0.2, 0.14, 0.26], [0, x * 0.5, 0], 0.08, 0); s.lump(0x232826, [x * 0.13, 0.42, -1.12], [0.03, 0.035, 0.03], undefined, 0, 0); }
  for (let i = 0; i < 9; i++) { const a = i * 0.698; s.lump(C, [Math.sin(a) * 0.42, 0.5, 0.05 + Math.cos(a) * 0.6], [0.11, 0.05, 0.13], [0, a, 0], 0.05, 0); }
  const ball = new THREE.IcosahedronGeometry(1, 1); m.hull.add(ball, [0, 0.27, 0.05], undefined, [0.66, 0.3, 0.86]).add(ball, [0, 0.36, -0.98], undefined, [0.2, 0.2, 0.28]); for (const x of [-1, 1]) for (const z of [-0.5, 0.58]) m.hull.add(ball, [x * 0.58, 0.12, z], [0, x * 0.5, 0], [0.2, 0.14, 0.26]);
  // Thân bia hai mặt, trán cong khắc trăng khuyết và mây
  const w = 0.47, y0 = 0.52, y1 = 1.86, arch = (k: number, up = 0): [number, number][] => [[-w * k, y0], [w * k, y0], [w * k, y1], ...Array.from({ length: 7 }, (_, i): [number, number] => { const a = ((i + 1) / 8) * Math.PI; return [Math.cos(a) * w * k, y1 + Math.sin(a) * (0.42 + up) * k]; }), [-w * k, y1]];
  s.add(slabOf(arch(1), 0.2, A, 4, B), 0); s.add(slabOf(arch(0.86).map(([x, y]): [number, number] => [x, y0 + (y - y0) * 0.97 + 0.05]), 0.224, C, 6, B), 0); s.box(B, 1.12, 0.12, 0.34, [0, 0.55, 0]); m.hull.box(0.98, 1.36, 0.22, [0, 1.2, 0]).cyl(0.47, 0.47, 0.22, [0, 1.84, 0], [H, 0, 0], 14);
  for (const z of [-1, 1]) {
    const Z = z * 0.117; s.add(pipe((t) => { const a = Math.PI * (0.82 + t * 1.36); return [Math.cos(a) * 0.14, 2.0 + Math.sin(a) * 0.14, Z]; }, (t) => 0.006 + 0.03 * Math.sin(Math.PI * t), 9, 4, B), 0);
    // Chín hàng chữ khắc: sáng dần từ dưới lên theo số hồn
    for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) { const x = -0.27 + c * 0.18, y = 0.76 + r * 0.115, t = 0.02 + (r / 9) * 0.97, q = hash(r, c, 3); m.sig.box(K.heat, 0.11, 0.018, 0.012, [x, y + 0.03, Z], undefined, t); m.sig.box(K.heat, 0.018, 0.075, 0.012, [x + (q - 0.5) * 0.08, y, Z], undefined, t); if (q > 0.35) m.sig.box(K.heat, 0.08, 0.016, 0.012, [x, y - 0.03, Z], undefined, t); }
    m.sig.line(K.lamp, [[-0.36, 0.7, Z], [-0.36, 1.86, Z], ...Array.from({ length: 5 }, (_, i): P3 => { const a = Math.PI * (1 - (i + 1) / 6); return [Math.cos(a) * 0.36, 1.86 + Math.sin(a) * 0.33, Z]; }), [0.36, 1.86, Z], [0.36, 0.7, Z]], 0.028, [0, 0, z]);
  }
  for (let i = 0; i < 3; i++) m.sig.geo(K.tell, new THREE.OctahedronGeometry(0.085), [0, 2.55 + i * 0.26, 0], undefined, [0.75, 1.5, 0.75], 0.25 * i);
  return (v, p) => { v.heat(p.go > 0.4 ? SIDE_HEX.lit : 0x8affd6, p.state === 'off' ? 0.15 : p.state === 'cool' ? 0.3 + p.go * 2 : 1.5 + p.flash, p.state === 'ready' ? p.lvl * 0.99 + 0.005 : 2); v.body.position.y = 0.02 * p.kick * Math.sin(p.t * 40); };
};

const be: Draw = (m) => {
  // Lò gạch nung: thân bầu, đai sắt, miệng rót và máng xỉ phía trước
  const Z = -0.95, rows = 12, clay = (t: number, j: number) => { const r = Math.floor(t * rows), q = Math.floor((j + (r % 2)) / 2) % 10; return mix(0xb07a58, 0x5e3a2c, hash(r, q, 6) * 0.75 + t * 0.12); }; m.flat('skin').add(lathe(clay, Array.from({ length: rows + 1 }, (_, i): [number, number] => { const y = i / rows; return [0.42 + 0.28 * Math.cos(Math.max(0, y - 0.28) * 2.1) ** 1.5 - (i < 2 ? 0.03 : 0), y * 1.3]; }), 20, { wob: 0.012, seed: 5 }), 0, [0, 0, Z], [0, 0, 0], 1, 0.05); m.hull.cyl(0.68, 0.7, 0.62, [0, 0.31, Z], undefined, 14).cyl(0.7, 0.44, 0.7, [0, 0.95, Z], undefined, 14);
  for (const [r, y] of [[0.712, 0.24], [0.63, 0.76], [0.445, 1.24]]) m.f.cyl('iron', r, r - 0.01, 0.07, [0, y, Z], undefined, 16, { open: true, tint: 0xb0a098 }); m.sig.geo(K.heat, new THREE.CircleGeometry(0.4, 14), [0, 1.27, Z], [-H, 0, 0], 1, 0.02);
  for (let i = 0; i < 7; i++) { const a = ((i / 6) - 0.5) * Math.PI; m.flat('skin').box(i % 2 ? 0x8a5a42 : 0xa87a5c, 0.11, 0.13, 0.16, [Math.sin(a) * 0.27, 0.4 + Math.cos(a) * 0.27, Z - 0.68], [0, 0, -a]); } m.sig.geo(K.heat, new THREE.CircleGeometry(0.22, 12), [0, 0.42, Z - 0.7], [0, Math.PI, 0], [1, 1.1, 1], 0.02);
  m.f.box('iron', 0.46, 0.05, 0.66, [0, 0.16, Z - 0.92], [-0.24, 0, 0], { tint: 0xa09088 }); for (const x of [-0.24, 0.24]) m.f.box('iron', 0.05, 0.16, 0.66, [x, 0.21, Z - 0.92], [-0.24, 0, 0], { tint: 0xa09088 });
  // Thước nhiệt hai bên hông lò: sáu nấc
  for (const x of [-1, 1]) { m.f.box('iron', 0.05, 0.86, 0.17, [x * 0.73, 0.66, Z + 0.1], undefined, { bevel: 0.012 }); for (let i = 0; i < 6; i++) m.sig.box(K.heat, 0.035, 0.09, 0.11, [x * 0.752, 0.31 + i * 0.138, Z + 0.1], undefined, 0.04 + i * 0.16); }
  // Bễ: ván dưới trên giá, nếp da, ván trên có tay kéo
  for (const x of [-0.34, 0.34]) for (const z of [0.05, 0.92]) m.box('wood', 0.1, 0.46, 0.1, [x, 0.23, z], undefined, { size: 0.5 }); m.box('wood', 0.92, 0.07, 1.24, [0, 0.49, 0.5], undefined, { bevel: 0.015, size: 0.7 }); m.cyl('iron', 0.13, 0.07, 0.42, [0, 0.52, -0.22], [-H, 0, 0], 10, { tint: 0xb0a098 });
  const T = 0.5, hinge: P3 = [0, 0.54, -0.1], n = 5;
  m.part(hinge, (b) => { b.box('wood', 0.92, 0.07, 1.24, [0, 0.03, 0.62], undefined, { bevel: 0.015, size: 0.7 }); for (const z of [0.2, 0.95]) b.f.box('iron', 0.96, 0.03, 0.09, [0, 0.075, z]); b.rod('wood', [0, 0.08, 0.7], [0, 0.2, 1.72], 0.04, 8); b.cyl('wood', 0.045, 0.045, 0.56, [0, 0.2, 1.72], [0, 0, H], 8, { size: 0.4, hull: true }); b.sig.box(K.lamp, 0.4, 0.03, 0.03, [0, 0.262, 1.72]); }, [0, 0, 0], false);
  m.part(hinge, (b) => {   // nếp da nặn ở độ mở lớn nhất rồi ép theo ván
    const P = (i: number, x: number, z: number): P3 => { const a = (i / n) * T, d = i % 2 ? 0.93 : 1; return [x * d, Math.sin(a) * z * d, Math.cos(a) * z * (i % 2 ? 0.94 : 1)]; }, g: number[] = [], col: number[] = [], c = new THREE.Color(), quad = (a: P3, q: P3, r: P3, d: P3, hex: number) => { c.setHex(hex); for (const v of [a, q, r, a, r, d]) { g.push(...v); col.push(c.r, c.g, c.b); } };
    for (let i = 0; i < n; i++) { const h1 = i % 2 ? 0x7c4f32 : 0x4c2f1e, h2 = i % 2 ? 0x6a4229 : 0x583822; quad(P(i, -0.44, 1.2), P(i, 0.44, 1.2), P(i + 1, 0.44, 1.2), P(i + 1, -0.44, 1.2), h1); quad(P(i, 0.44, 1.2), P(i, 0.44, 0.02), P(i + 1, 0.44, 0.02), P(i + 1, 0.44, 1.2), h2); quad(P(i, -0.44, 0.02), P(i, -0.44, 1.2), P(i + 1, -0.44, 1.2), P(i + 1, -0.44, 0.02), h2); }
    b.flat('skin').add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(g, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)), 0);
  }, [0, 0, 0], false);
  m.foot = 1.95;
  return (v, p) => {
    const w = p.use ? 0.5 + 0.5 * Math.sin(p.t * 6.5) : 0.42 + 0.14 * Math.sin(p.t * 1.7) * p.ready, a = 0.07 + (T - 0.07) * w; v.parts[0].rotation.x = -a; v.parts[1].scale.y = Math.sin(a) / Math.sin(T);
    const k = p.state === 'cool' ? p.go : p.lvl; v.heat(mix(0xffc44a, 0xfff2c0, k), 0.35 + 1.7 * k + (p.use ? 0.35 * w : 0), Math.max(0.03, k)); };
};

/** Cây trúc có đốt, đi theo đường cong. */
const cane = (b: Bench, at: (t: number) => P3, r0: number, r1: number, n: number, seed: number, dry = 0) => { const g = b.flat('skin'), A = mix(0x8a9c46, 0xc0a866, dry), B = mix(0x6d8038, 0xa88e50, dry), R = (t: number) => r0 + (r1 - r0) * t; g.add(pipe(at, R, n * 2, 7, (_, j) => (j % 2 ? A : B), { seed }), 0, [0, 0, 0], [0, 0, 0], 1, 0.05); for (let i = 1; i < n; i++) { const t = i / n, p = at(t), q = at(Math.min(1, t + 0.01)), d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); g.add(new THREE.CylinderGeometry(R(t) * 1.17, R(t) * 1.17, 0.035, 7), mix(B, 0x3c4420, 0.35), p, [e.x, e.y, e.z], 1, 0.05); } };
const day: Draw = (m) => {
  // Giá chữ A bằng trúc khô, chông vót nhọn bó quanh chân
  for (const s of [-1, 1]) cane(m, (t) => [-0.62 + t * 0.02, t * 2.0, s * 0.42 * (1 - t)], 0.055, 0.045, 5, 3 + s, 0.7); cane(m, (t) => [-0.62, 0.72, -0.34 + t * 0.68], 0.035, 0.035, 2, 6, 0.8);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, r = 0.34 + (i % 3) * 0.1, x = 0.1 + Math.sin(a) * r, z = Math.cos(a) * r, h = 0.34 + hash(i, 5) * 0.26, l: P3 = [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]; m.flat('skin').add(new THREE.CylinderGeometry(0.034, 0.036, h, 6), 0x9aa052, [x, h / 2, z], l).add(new THREE.ConeGeometry(0.034, 0.17, 6), 0xf0e6ba, [x + Math.sin(-l[2]) * h * 0.55, h + 0.07, z + Math.sin(l[0]) * h * 0.55], l); }
  m.flat('skin').add(new THREE.TorusGeometry(0.5, 0.045, 5, 14), 0x8a6e40, [0.1, 0.16, 0], [H, 0, 0]); m.f.cyl('wood', 0.07, 0.04, 0.34, [-0.06, 0.12, 0], [0, 0, 0.2], 7, { size: 0.3 });
  m.hull.cyl(0.06, 0.05, 2.05, [-0.61, 1.0, 0.2], [-0.21, 0, 0], 7).cyl(0.06, 0.05, 2.05, [-0.61, 1.0, -0.2], [0.21, 0, 0], 7);
  const tip: P3 = [-0.12, 1.92, 0];
  // Căng: cần trúc uốn cong, dây thẳng, nút rơm ở giữa
  m.part([0, 0, 0], (b) => {
    cane(b, (t) => { const a = t * Math.PI * 0.62; return [0.86 - (1 - Math.cos(a)) * 0.71, Math.sin(a) * 1.86 + t * 0.26, 0]; }, 0.062, 0.03, 8, 9); const g = b.flat('skin'); g.add(pipe((t) => [tip[0] + t * 0.05, tip[1] - t * 1.68, 0], () => 0.02, 6, 5, (u, j) => ((j + Math.floor(u * 6)) % 2 ? 0xe2cf98 : 0xa88c54)), 0);
    g.lump(0xead79c, [tip[0] + 0.02, 1.16, 0], [0.13, 0.12, 0.13], undefined, 0.1, 1); for (const [r, a] of [[0.12, 0.5], [0.125, -0.6], [0.11, 1.4]]) g.add(new THREE.TorusGeometry(r, 0.026, 4, 10), 0xb0924e, [tip[0] + 0.02, 1.16, 0], [a, a * 2, 0]); for (let i = 0; i < 5; i++) g.add(new THREE.ConeGeometry(0.014, 0.2, 4), 0xd8c486, [tip[0] + 0.02 + (i - 2) * 0.03, 1.0, ((i % 2) - 0.5) * 0.06], [Math.PI, 0, (i - 2) * 0.22]);
    b.sig.geo(K.lamp, new THREE.TorusGeometry(0.155, 0.016, 5, 16), [tip[0] + 0.02, 1.16, 0], [H, 0, 0]); b.hull.add(new THREE.IcosahedronGeometry(0.16, 1), [tip[0] + 0.02, 1.16, 0]); for (let i = 0; i < 6; i++) { const f = (u: number): P3 => { const a = u * Math.PI * 0.62; return [0.86 - (1 - Math.cos(a)) * 0.71, Math.sin(a) * 1.86 + u * 0.26, 0]; }; b.hull.rod(f(i / 6), f((i + 1) / 6), 0.05); }
  });
  // Bật: cần thẳng đứng, dây đứt đung đưa
  m.part([0.86, 0, 0], (b) => { cane(b, (t) => [Math.sin(t * 2) * 0.05, t * 2.75, 0], 0.062, 0.03, 8, 9); b.flat('skin').add(pipe((t) => [0.04 + Math.sin(t * 5) * 0.08, 2.7 - t * 0.7, t * 0.1], () => 0.018, 6, 4, 0xcbb47a), 0); for (let i = 0; i < 6; i++) b.flat('skin').shard(i % 2 ? 0x7e9a44 : 0x93ad55, 0.07, 0.34, 0.01, [0.05, 2.2 + i * 0.09, 0], [0.4, i * 1.9, 1.9 + (i % 2) * 0.4]); }, [0, 0, 0], false);
  m.aim = [tip[0] + 0.02, 1.16, 0]; m.aimR = 0.32;
  return (v, p) => { const taut = p.state === 'ready' || p.state === 'off' || (p.state === 'cool' && p.back > 0.72); v.parts[0].visible = taut; v.parts[1].visible = !taut; v.parts[0].rotation.x = Math.sin(p.t * 38) * (0.004 * p.ready + 0.03 * p.flash); v.parts[1].rotation.z = Math.sin(p.t * 14) * 0.22 * p.kick - (p.state === 'cool' ? 0.12 : 0); };
};

// ───────────────────────── Gương trăng, mốc đua ─────────────────────────

const guong: Draw = (m) => {
  const s = m.flat('metal'), A = 0xa9a2c4, B = 0xd8d2ec, D = 0x5c5678; m.flat('skin').add(lathe((t, j) => mix(0x6c6a80, 0x9a96ae, t * 0.7 + (j % 2) * 0.12), [[1.28, 0], [1.26, 0.08], [1.14, 0.11], [1.12, 0.17], [0, 0.175]], 24, { seed: 3 }), 0); m.hull.cyl(1.27, 1.13, 0.17, [0, 0.085, 0], undefined, 24); m.rimY = 0.185;
  // Tám pha trăng quanh bệ, trăng khuyết lớn giữa chỗ đứng
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39, x = Math.sin(a) * 1.04, z = Math.cos(a) * 1.04; s.cyl(D, 0.075, 0.075, 0.02, [x, 0.178, z], undefined, 10); m.sig.geo(K.lamp, new THREE.CircleGeometry(0.055, 10, 0, Math.PI * (0.4 + (i % 5) * 0.4)), [x, 0.191, z], [-H, 0, a]); }
  { const n = 14, P = (i: number, o: number): P3 => { const a = 0.55 + (i / n) * (TAU - 1.1), c = o ? 0.13 : 0, r = o ? 0.33 : 0.42; return [Math.sin(a) * r * -1 + c * 0, 0.183, Math.cos(a) * r + (o ? 0.12 : 0)]; }; for (let i = 0; i < n; i++) m.sig.quad(K.lamp, P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)); }
  // Cột bạc, càng chữ U ôm mặt gương
  const Z = -0.98, Y = 1.2; s.cyl(D, 0.2, 0.13, 0.12, [0, 0.23, Z], undefined, 8).cyl(A, 0.055, 0.045, 0.5, [0, 0.52, Z], undefined, 8).cyl(B, 0.09, 0.09, 0.07, [0, 0.6, Z], undefined, 8); s.add(pipe((t) => { const a = Math.PI * (1 + t); return [Math.cos(a) * 0.5, Y + Math.sin(a) * 0.5, Z]; }, () => 0.038, 12, 6, (_, j) => (j % 2 ? A : B)), 0); for (const x of [-1, 1]) s.lump(B, [x * 0.5, Y, Z], [0.07, 0.07, 0.07], undefined, 0.02, 0);
  m.hull.cyl(0.12, 0.06, 0.6, [0, 0.45, Z], undefined, 8).add(new THREE.TorusGeometry(0.47, 0.06, 5, 20), [0, Y, Z]);
  m.part([0, Y, Z], (b) => {
    b.flat('mirror').cyl(0xc6d2ff, 0.37, 0.4, 0.045, [0, 0, -0.012], [-H, 0, 0], 26); const q = b.flat('metal'); q.ring(B, 0.415, 0.04, [0, 0, 0], undefined, 26).cyl(D, 0.39, 0.3, 0.05, [0, 0, 0.04], [H, 0, 0], 20); q.add(pipe((t) => { const a = Math.PI * (0.82 + t * 1.36); return [Math.cos(a) * 0.16, 0.6 + Math.sin(a) * 0.16, 0]; }, (t) => 0.01 + 0.045 * Math.sin(Math.PI * t), 10, 5, (_, j) => (j % 2 ? 0xf0ecff : 0xc8bfe8)), 0);
    b.sig.ring(K.heat, 0.305, 0.375, [0, 0, -0.04], [0, Math.PI, 0], 26, 0.86); b.sig.geo(K.tell, new THREE.CircleGeometry(0.3, 20), [0, 0, -0.037], [0, Math.PI, 0]);
  }, [0, 0, 0], false);
  // Người đang đứng bệ thấy gương ngả nằm hứng trăng dưới tầm mắt, kẻo mặt gương che hết đường ngắm; người khác vẫn thấy gương dựng
  return (v, p) => { const o = v.parts[0]; o.rotation.x = Math.sin(p.t * 1.3) * 0.05 * (1 - p.lit) - 1.3 * p.mine; o.position.y = Y - 0.44 * p.mine; v.heat(0xe4ecff, p.state === 'lit' ? 2.4 : p.state === 'ready' ? 0.8 + p.blink * 0.8 : 0.5, p.lvl); v.set(K.tell, 0xcfdcff, p.lit * 1.1); };
};

const moc: Draw = (m) => {
  const R = 1.36, Y = 1.56; for (const x of [-1, 1]) { m.box('red', 0.17, 2.5, 0.17, [x * 1.62, 1.3, 0], undefined, { bevel: 0.025, size: 0.7 }); m.box('wood', 0.32, 0.13, 0.74, [x * 1.62, 0.065, 0], undefined, { bevel: 0.02, size: 0.6 }); for (const z of [-1, 1]) m.f.box('red', 0.09, 0.5, 0.09, [x * 1.62, 0.3, z * 0.2], [z * -0.7, 0, 0], { size: 0.5 }); for (const y of [0.55, 1.56, 2.3]) m.f.box('brass', 0.2, 0.08, 0.2, [x * 1.62, y, 0], undefined, { bevel: 0.012 }); m.f.lump('brass', [x * 1.62, 2.63, 0], [0.12, 0.14, 0.12]); m.f.cyl('iron', 0.035, 0.035, 0.26, [x * 1.48, Y, 0], [0, 0, H], 6); }
  m.f.ring('iron', R, 0.062, [0, Y, 0], undefined, 32, 6, { tint: 0xa89c94 }); m.hull.add(new THREE.TorusGeometry(R, 0.09, 4, 28), [0, Y, 0]); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; m.f.box('brass', 0.1, 0.17, 0.17, [Math.sin(a) * R, Y + Math.cos(a) * R, 0], [0, 0, -a], { bevel: 0.015 }); }
  m.sig.ring(K.lamp, R - 0.115, R - 0.075, [0, Y, 0], undefined, 40);
  // Lửa quanh vành: lưỡi to, lưỡi nhỏ xen nhau, cong về một phía như bánh lửa đang quay; ba lớp lệch nhau nên nhìn nghiêng vẫn thấy
  for (let i = 0; i < 40; i++) {
    const big = i % 2 === 0, a = (i / 40) * TAU, h = (big ? 0.34 : 0.2) + hash(i, 7) * 0.14, w = big ? 0.075 : 0.05, S = Math.sin(a), C = Math.cos(a), P = (f: number, e: number, z: number): P3 => { const u = 0.2 * h * f + h * 1.1 * f * f + e * w * (1 - f) * (1 + f * 1.3), r = R + 0.045 + h * (f - 0.28 * f * f); return [S * r + C * u, Y + C * r - S * u, z * (1 - f * 0.6)]; };
    for (const z of big ? [-0.055, 0, 0.055] : [0.03, -0.03]) for (let j = 0; j < 3; j++) { const f = j / 3, g = (j + 1) / 3; if (j < 2) m.sig.quad(K.heat, P(f, -1, z), P(f, 1, z), P(g, 1, z), P(g, -1, z), i / 40); else m.sig.tri(K.heat, P(f, -1, z), P(f, 1, z), P(1, 0, z), i / 40); }
  }
  return (v, p) => { v.body.scale.setScalar(1 + 0.04 * p.kick); v.heat(p.state === 'lit' ? SIDE_HEX.lit : p.state === 'ready' ? 0x8affea : 0x8a9aa8, p.state === 'ready' ? 1.9 : p.state === 'lit' ? 1.25 : 0, 1, p.state === 'ready' ? 1 : 0); };
};

// ───────────────────────── Nhũ băng, cuộn sét, trống hiệu ─────────────────────────

const ice = (k: number) => mix(0x4a86aa, 0xe4f8ff, Math.min(1, k));
const nhu: Draw = (m) => {
  for (let i = 0; i < 8; i++) { const a = i * 0.785; m.flat('skin').lump([0x76828e, 0x8d99a4, 0x64707c][i % 3], [Math.sin(a) * 0.36, 0.02 - (i % 2) * 0.06, Math.cos(a) * 0.36], [0.24, 0.16, 0.22], [i, i * 2, 0], 0.16, 0); }
  m.part([0, -0.02, 0], (b) => {
    // Chùm nhũ: một cây lớn, tám cây nhỏ quanh, thót dần xuống mũi, thân có gờ
    const T: [number, number, number, number][] = [[0, 0, 1.95, 0.3], [0.3, 0.1, 1.2, 0.17], [-0.28, 0.17, 1.42, 0.18], [0.08, -0.3, 1.05, 0.16], [-0.3, -0.2, 0.78, 0.13], [0.32, -0.22, 0.62, 0.12], [0.04, 0.36, 0.9, 0.14], [-0.44, 0, 0.5, 0.1], [0.46, 0.18, 0.46, 0.09]];
    T.forEach(([x, z, h, r], i) => {
      const n = i ? 6 : 9; b.flat('wet').add(lathe((t, j) => ice(1.1 - t * 0.75 + (j % 3) * 0.12), Array.from({ length: n + 1 }, (_, k): [number, number] => { const t = k / n; return [k ? r * (t ** 0.8) * (1 + (k % 2) * 0.13 * (1 - t)) : 0, -h * (1 - t)]; }), 8, { wob: 0.07, seed: 5 + i }), 0, [x, 0, z], [0, i, 0], 1, 0.05);
      if (i < 5) { b.hull.cyl(r * 0.18, r, h * 0.86, [x, -h * 0.45, z], undefined, 7); for (const [c, s] of [[0.9, 0.2], [-0.5, 0.75]]) b.sig.bar(K.lamp, [x + r * 0.82 * c, -h * 0.16, z + r * 0.82 * s], [x + r * 0.36 * c, -h * 0.72, z + r * 0.36 * s], 0.016); }
    });
    for (let q = 0; q < 4; q++) { const a = q * 1.57 + 0.5, pts = Array.from({ length: 4 }, (_, i): P3 => { const u = 0.1 + i * 0.2, w = a + (hash(i, q, 5) - 0.5) * 0.7; return [Math.sin(w) * 0.31, -u, Math.cos(w) * 0.31]; }); b.sig.line(K.crack, pts, 0.045, [Math.sin(a), 0, Math.cos(a)], q * 0.15, 0.4 + q * 0.18); }
  });
  m.aim = [0, -0.85, 0]; m.aimR = 0.52;
  return (v, p) => { const o = v.parts[0], F = SIDE.bang.fall, fall = p.state === 'cool' && p.since < F, k = fall ? 1 : p.state === 'cool' ? Math.max(0, p.back - 0.12) * 0.95 : 0.84 + 0.16 * p.ready; o.visible = k > 0.03; o.position.y = -0.02 - (fall ? (p.since / F) ** 2 * (p.high - 1.7) : 0); o.scale.set(0.35 + 0.65 * k, k, 0.35 + 0.65 * k); const beat = Math.max(0, Math.sin(p.t * 1.9)) ** 8; o.rotation.z = Math.sin(p.t * 43) * (0.014 * beat * p.ready + 0.05 * p.flash); o.rotation.x = Math.sin(p.t * 37) * 0.01 * beat * p.ready; };
};

const cuon: Draw = (m) => {
  pad(m, 1.05, 1.05, 0.12); m.cyl('teal', 0.42, 0.36, 0.42, [0, 0.33, 0], [0, 0.39, 0], 8); m.f.cyl('hazard', 0.425, 0.425, 0.1, [0, 0.2, 0], [0, 0.39, 0], 8, { open: true, size: 0.6 }); m.cyl('iron', 0.3, 0.3, 0.08, [0, 0.58, 0], undefined, 12);
  // Trụ sứ nhiều tán
  m.flat('wet').add(lathe((t, j) => mix(0x5a3324, 0xa0684a, ((Math.floor(t * 18) % 2) * 0.6) + (j % 2) * 0.1), [[0.13, 0.6], [0.2, 0.66], [0.12, 0.74], [0.2, 0.84], [0.12, 0.92], [0.19, 1.06], [0.11, 1.14], [0.18, 1.28], [0.11, 1.36], [0.17, 1.5], [0.1, 1.58], [0.16, 1.72], [0.09, 1.8], [0.09, 2.0]], 12), 0);
  // Ba vành đồng quấn dây, càng lên càng nhỏ
  const V: [number, number][] = [[0.5, 0.92], [0.43, 1.32], [0.36, 1.72]], cu = m.flat('metal');
  for (const [r, y] of V) { cu.ring(0xb06a3c, r, 0.085, [0, y, 0], [H, 0, 0], 22); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; cu.add(new THREE.TorusGeometry(0.094, 0.016, 4, 8), i % 2 ? 0xe8a468 : 0xc87c48, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a + H, 0], 1, 0.04); } for (let i = 0; i < 3; i++) { const a = i * 2.094 + y; m.f.rod('iron', [Math.sin(a) * 0.1, y, Math.cos(a) * 0.1], [Math.sin(a) * (r - 0.06), y, Math.cos(a) * (r - 0.06)], 0.022, 5); } m.hull.add(new THREE.TorusGeometry(r, 0.11, 4, 18), [0, y, 0], [H, 0, 0]); m.sig.band(K.lamp, r + 0.103, 0.035, [0, y, 0], 22); }
  cu.lump(0xe6dcc8, [0, 2.12, 0], [0.19, 0.19, 0.19], undefined, 0, 2); m.sig.band(K.lamp, 0.196, 0.03, [0, 2.12, 0], 14); m.hull.add(new THREE.IcosahedronGeometry(0.19, 1), [0, 2.12, 0]);
  for (let q = 0; q < 6; q++) for (let j = 0; j < 2; j++) { const a = q * 1.047 + j * 0.5, [r0, y0] = V[j], [r1, y1] = V[j + 1], pts = Array.from({ length: 6 }, (_, i): P3 => { const u = i / 5, w = a + (i % 5 ? (hash(i, q, j) - 0.5) * 0.55 : 0), r = r0 + (r1 - r0) * u + 0.07; return [Math.sin(w) * r, y0 + (y1 - y0) * u, Math.cos(w) * r]; }); m.sig.line(K.heat, pts, 0.03, [Math.sin(a), 0, Math.cos(a)], (q * 0.37) % 1, (q * 0.37) % 1 + 0.2); }
  m.aim = [0, 1.32, 0]; m.aimR = 0.6;
  return (v, p) => { v.heat(0xc4ecff, p.state === 'lit' ? 2.2 + Math.sin(p.t * 41) * 0.8 : p.state === 'ready' ? 0.5 * Math.max(0, Math.sin(p.t * 5)) ** 6 : 0, 2, p.state === 'lit' ? 0 : 1); };
};

let drumMat: THREE.MeshStandardMaterial | null = null;
const faceMat = () => { if (!drumMat) { drumMat = new THREE.MeshStandardMaterial({ map: crestFace(), color: 0xd8c8a8, roughness: 0.5, metalness: 0.5, emissive: 0xffd8a0, emissiveMap: crestFace(), emissiveIntensity: 0.2 }); drumMat.name = 'vucda-side-drum'; drumMat.userData.surface = -1; } return drumMat; };
const trong: Draw = (m) => {
  // Giá sơn son: hai chân chữ X, thanh giằng, đầu bịt đồng
  for (const x of [-0.66, 0.66]) { for (const s of [-1, 1]) { m.box('red', 0.11, 1.36, 0.12, [x, 0.6, 0], [s * 0.52, 0, 0], { bevel: 0.02, size: 0.6 }); m.f.box('brass', 0.13, 0.1, 0.14, [x, 1.17, s * -0.325], [s * 0.52, 0, 0]); m.f.box('brass', 0.13, 0.08, 0.14, [x, 0.06, s * 0.31], [s * 0.52, 0, 0]); } m.f.cyl('brass', 0.07, 0.07, 0.17, [x, 0.6, 0], [0, 0, H], 10); }
  for (const [y, z] of [[0.6, 0], [0.24, 0.21], [0.24, -0.21]]) m.f.cyl('red', 0.045, 0.045, 1.3, [0, y, z], [0, 0, H], 8, { size: 0.6 });
  const bronze = (t: number, j: number) => (t < 0.1 ? 0x5a4524 : t > 0.86 ? 0xc49a54 : t > 0.42 && t < 0.5 ? 0xc09450 : (j + Math.floor(t * 9)) % 3 ? 0x8a6a36 : 0x745828), tilt = -1.0;
  m.part([0, 1.12, 0], (b) => {
    const q = b.flat('metal'); q.add(lathe(bronze, [[0.48, -0.5], [0.56, -0.44], [0.64, -0.24], [0.68, -0.02], [0.66, 0.18], [0.61, 0.3], [0.6, 0.34], [0.67, 0.36], [0.67, 0.4], [0, 0.4]], 26), 0); q.add(lathe(0x33260f, [[0, -0.3], [0.42, -0.36], [0.48, -0.5]], 18), 0);
    for (let i = 0; i < 4; i++) { const a = i * H + 0.785; q.add(new THREE.ConeGeometry(0.075, 0.34, 4), 0xd8b46c, [Math.sin(a) * 0.68, 0.43, Math.cos(a) * 0.68], [Math.cos(a) * -0.35, 0, Math.sin(a) * 0.35]); q.add(new THREE.TorusGeometry(0.1, 0.024, 4, 10, Math.PI), 0xa88044, [Math.sin(a - 0.785) * 0.67, 0.02, Math.cos(a - 0.785) * 0.67], [0, a - 0.785 - H, -H]); }
    b.ready(new THREE.CircleGeometry(0.63, 36).rotateX(-H).translate(0, 0.404, 0), faceMat()); b.hull.cyl(0.6, 0.46, 0.44, [0, -0.28, 0], undefined, 16).cyl(0.5, 0.68, 0.24, [0, 0.06, 0], undefined, 16).cyl(0.68, 0.66, 0.24, [0, 0.29, 0], undefined, 16);
    // Huy hiệu Mắt Khe và vành sáng trên mặt trống
    for (const { p, glow } of CREST_TRIS) { const [u, v, w] = p.map(([x, y]): P3 => [x * 0.455, 0.411, -y * 0.455]); b.sig.tri(glow ? K.lamp : K.heat, u, v, w); }
    b.sig.ring(K.lamp, 0.612, 0.64, [0, 0.41, 0], [-H, 0, 0], 40);
  }, [tilt, 0, 0]);
  m.aim = [0, 1.36, -0.36]; m.aimR = 0.5; for (const r of [0.92, 1.16, 1.4]) m.sig.dial(K.tell, [0, 1.36, -0.36], r, 0.05, 36, 1, 1, 0, 0.3);   // nhịp trống vừa vang: ba vòng quanh trống, thấy từ xa
  return (v, p) => { const o = v.parts[0]; o.rotation.x = tilt + 0.09 * p.kick * Math.sin(p.t * 34) + p.flash * 0.05; o.scale.setScalar(1 + 0.07 * p.kick); v.heat(p.state === 'lit' ? 0xffe9b0 : SIDE_HEX.ready, p.state === 'lit' ? 1.5 + 1.6 * p.kick : p.state === 'ready' ? 0.35 : 0); v.set(K.tell, SIDE_HEX.lit, p.state === 'lit' ? 1.6 * Math.max(0, 1 - p.since * 1.6) : 0); };
};

const DRAW: Record<SideLook, Draw> = { sot, ban, canLat, toaLat, van, da, bia, be, day, guong, moc, nhu, cuon, trong };
/** Tâm khối và tầm cao (m): chỗ đặt vòng đang hồi, vòng ngắm. */
const MID: Record<SideLook, P3> = { sot: [0, 0.45, 0], ban: [0, 2.72, 0.72], canLat: [0, 1.95, 0], toaLat: [0, 2.35, 0], van: [0, 2.15, 0], da: [0, 1.0, 0], bia: [0, 2.75, 0], be: [0, 1.85, -0.95], day: [-0.1, 1.16, 0], guong: [0, 2.2, -0.98], moc: [0, 1.56, 0], nhu: [0, -0.85, 0], cuon: [0, 2.65, 0], trong: [0, 1.36, -0.36] };
/** Chỗ treo chữ số và nền tối của nó. */
const TAG: Partial<Record<SideLook, P3>> = { moc: [0, 3.42, 0], trong: [0, 2.2, 0.1] };

// ───────────────────────── Dựng và diễn ─────────────────────────

interface Model { still: Layer[]; parts: PartGeo[]; wreck: PartGeo | null; sig: THREE.BufferGeometry; hull: THREE.BufferGeometry | null; pose: Motion }
const cache = new Map<SideLook, Model>(), tagged = new Map<string, THREE.BufferGeometry>();
function model(look: SideLook): Model {
  const old = cache.get(look); if (old) return old;
  const m = new Maker(new Hull()), pose = DRAW[look](m), s = m.sig, g = new Glyphs(), zone = SIDE_ZONE[look], mid = MID[look];
  if (m.aim) s.dial(K.aim, m.aim, m.aimR, 0.045, 4, 0.7, 5, 0.6, 0.7).cross(K.aim, m.aim, m.aimR * 0.62, m.aimR * 1.2, 0.04, 0.7).dial(K.aim, m.aim, 0.028, 0.045, 6, 1, 1, 0, 0.7);
  if (!TAG[look]) { s.bone = look === 'nhu' ? 1 : 0; s.dial(K.clock, mid, 0.26, 0.06, 28, 0.9, 1, 0, 0.5); }
  s.bone = 0;   // từ đây là dấu trên sàn: đứng yên khi thân lắc, vỡ (nhũ băng treo cao thì khớp này hạ xuống tới sàn)
  if (m.foot) s.ring(K.use, m.foot, m.foot + 0.1, [0, 0.03, 0], [-H, 0, 0], 20, 0.66);
  if (zone) s.ring(K.rim, zone, zone + (zone > 3 ? 0.12 : 0.09), [0, m.rimY || 0.035, 0], [-H, 0, 0], zone > 3 ? 60 : 24, 0.72);
  if (zone && zone > 3) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, P = (u: number, r: number): P3 => [Math.sin(a) * r + Math.cos(a) * u, 0.035, Math.cos(a) * r - Math.sin(a) * u]; s.tri(K.rim, P(-0.16, zone - 0.12), P(0.16, zone - 0.12), P(0, zone - 0.5), 0); }
  if (look === 'sot') for (let i = 0; i < 2; i++) g.strokes(K.tell, 0, [0, 1.0, 0], CHEVRON, 0.36, 0.05, 0.3, 0.2 + i * 0.16, 0.25 - i * 0.22);
  const sig = g.join(s.geometry()), y = look === 'nhu' ? -1.2 : 1.3; sig.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, y, 0), Math.max(3.4, (zone ?? 0) + 1.5));
  const out: Model = { still: m.layers(), parts: m.parts, wreck: m.wreck, sig, hull: m.hull.empty ? null : m.hull.geometry(), pose }; cache.set(look, out); return out;
}
/** Lưới tín hiệu có gắn chữ số `n`. */
function signalOf(look: SideLook, n: number): THREE.BufferGeometry {
  const at = TAG[look], base = model(look).sig; if (!at || n < 1 || n >= DIGIT.length) return base;
  const key = `${look}${n}`; let g = tagged.get(key); if (g) return g;
  g = new Glyphs().disc(K.clock, 0, at, 0.36, 0.3).strokes(K.use, 0, at, DIGIT[n], 0.44, 0.075, 0.42).join(base); tagged.set(key, g); return g;
}

const ZERO = new THREE.Matrix4().multiplyScalar(0), INK = 0x0c1416;
/** Một món đang hiện. */
class SideView implements Rig {
  readonly root = new THREE.Group(); readonly body = new THREE.Group(); readonly parts: THREE.Group[]; /** Sân của món đang mang; khung hình cuối còn thấy món. */ yard = -1; seen = -1;
  private readonly m: Model; private readonly mat: SignalMat = signalMat(); private readonly edge: HullMat = hullMat(0.9); private readonly glow: THREE.Mesh; private readonly hull: THREE.Mesh | null = null; private readonly wreck: THREE.Group | null = null; private readonly whole: THREE.Object3D[] = [];
  private readonly p: Pose = { t: 0, dt: 0, state: 'off', blink: 0, ready: 0, lit: 0, cool: 0, lvl: 0, flash: 0, kick: 0, use: false, back: 0, since: 0, go: 0, high: 0, mine: 0 };
  private fresh = true; private hp = 1; private from = 0; private until = 0; private span = 1; private n = 0; sweep = 1;
  constructor(readonly look: SideLook) {
    const m = this.m = model(look), mesh = (l: Layer) => { const o = new THREE.Mesh(l.geo, l.mat); o.castShadow = o.receiveShadow = true; o.userData.noBulletHoles = true; return o; }; this.root.name = `vucda-viec-${look}`; this.root.userData.shared = true;
    this.glow = new THREE.Mesh(m.sig, this.mat); this.glow.userData.noBulletHoles = true; this.root.add(this.glow, this.body);
    for (const l of m.still) { const o = mesh(l); this.body.add(o); this.whole.push(o); }
    this.parts = m.parts.map((q) => { const g = new THREE.Group(); g.position.set(...q.at); for (const l of q.layers) g.add(mesh(l)); this.body.add(g); return g; });
    if (m.wreck) { this.wreck = new THREE.Group(); for (const l of m.wreck.layers) this.wreck.add(mesh(l)); this.wreck.visible = false; this.body.add(this.wreck); }
    if (m.hull) { this.hull = new THREE.Mesh(m.hull, this.edge); this.hull.userData.noBulletHoles = true; this.hull.visible = false; this.body.add(this.hull); }
  }
  /** Lấy từ kho ra dùng cho món khác: quên tư thế cũ. */
  reset(yard: number) { this.yard = yard; this.fresh = true; this.root.scale.setScalar(1); }
  set(k: Kind, hex: number, v: number) { this.mat.uniforms.uC.value[k].setHex(hex).multiplyScalar(Math.max(0, v)); }
  heat(hex: number, v: number, fill = 2, run = 0) { this.set(K.heat, hex, v); this.mat.uniforms.uFill.value = fill; this.mat.uniforms.uRun.value = run; }

  update(n: SideNode, s: Side, t: number, dt: number, floor: number, carry: Character | null, mine: boolean, using: boolean) {
    const p = this.p, m = this.m, e = this.fresh ? 1 : 1 - Math.exp(-dt * 8), to = (a: number, b: number) => a + (b - a) * e, st = n.state, u = this.mat.uniforms, ready = st === 'ready', blink = 0.5 + 0.5 * Math.sin(t * 6);
    CLOCK.value = t % 3600;
    // Sọt đang được vác nằm trên lưng người vác; chính người đó không thấy (HUD báo thay)
    if (carry) { const b = 0.36; this.root.position.set(carry.pos.x + Math.sin(carry.yaw) * b, carry.pos.y + 0.82 - carry.crouchAmt * 0.35, carry.pos.z + Math.cos(carry.yaw) * b); this.root.rotation.y = carry.yaw; this.root.scale.setScalar(0.86); }
    else { this.root.position.set(n.x, n.y, n.z); this.root.scale.setScalar(1); const a = n.yaw - this.root.rotation.y; this.root.rotation.y = this.fresh ? n.yaw : this.root.rotation.y + Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 18)); }
    this.root.visible = !(carry && mine);
    p.t = t; p.dt = dt; p.blink = blink; p.use = ready && using; p.high = n.y - floor; this.sweep = n.yaw > 0 ? 1 : -1;
    if (this.fresh || st !== p.state) { p.kick = !this.fresh && (st === 'lit' || st === 'cool') ? 1 : 0; this.from = this.fresh ? t - 99 : t; } else p.kick *= Math.exp(-dt * 4);
    p.state = st; p.since = t - this.from; const hold = HOLD[this.look] ?? 0; p.go = to(p.go, st === 'lit' || (st === 'cool' && p.since < hold) ? 1 : 0);
    p.ready = to(p.ready, ready ? 1 : 0); p.lit = to(p.lit, st === 'lit' ? 1 : 0); p.cool = to(p.cool, st === 'cool' ? 1 : 0); p.mine = to(p.mine, mine ? 1 : 0); p.lvl = to(p.lvl, n.hp); if (!this.fresh && n.act === 'shoot' && n.hp < this.hp - 1e-4) p.flash = 1; else p.flash *= Math.exp(-dt * 9); this.hp = n.hp;
    // Giờ hồi: của cả việc (s.cool), hoặc của riêng món (bẫy, nhũ băng: tính từ lúc thấy nó vừa bật; gương: mức sáng nạp lại)
    if (st === 'cool') { const S = SIDE[s.kind], end = s.cool > t ? s.cool : 'back' in S && s.kind !== 'ray' ? this.from + S.back : 0; if (end !== this.until) { this.until = end; this.span = Math.max(1, end - Math.min(t, Math.max(this.from, t - 60))); } p.back = this.look === 'guong' && s.cool <= t ? n.hp : Math.min(1, Math.max(0, 1 - (end - t) / this.span)); } else { p.back = 0; this.until = 0; }
    if (n.n !== this.n) { this.n = n.n; this.glow.geometry = signalOf(this.look, n.n); }

    const hex = SIDE_HEX[st], lamp = st === 'off' ? 0.14 : ready ? 0.7 + 1.3 * blink : st === 'lit' ? 1.7 + p.kick * 1.4 : 0.3, shoot = n.act === 'shoot', area = n.act === 'stand' || !!SIDE_ZONE[this.look];
    const hurt = shoot && ready ? 1 - n.hp : 0; u.uGo.value = st === 'cool' && !TAG[this.look] ? p.back : 1.5; u.uCrack.value = hurt; u.uFill.value = 2; u.uRun.value = 0;
    this.set(K.lamp, hex, lamp); this.set(K.use, hex, n.act === 'use' ? (ready ? 0.5 + blink * 0.9 : st === 'lit' ? 1.2 : 0) : 0); this.set(K.aim, SIDE_HEX.ready, shoot && ready ? 1.15 + blink * 0.6 + p.flash * 1.6 : 0); this.set(K.rim, hex, !area || carry || st === 'off' || st === 'cool' ? 0 : ready ? 0.5 + blink * 0.6 : 1.1);
    this.set(K.crack, 0xd8fff6, hurt > 0 ? 0.5 + hurt * 0.8 + p.flash * 1.5 : 0); this.set(K.clock, SIDE_HEX.cool, st === 'cool' ? 1.3 : 0); this.set(K.tell, SIDE_HEX.ready, ready && !carry ? 1.25 : 0); this.set(K.heat, hex, 0);
    if (TAG[this.look] && n.n) { this.set(K.clock, INK, st === 'off' ? 0.35 : 0.6); this.set(K.use, st === 'off' ? 0x9aa6ac : hex, ready ? 1.5 + blink * 0.5 : st === 'lit' ? 1.8 + p.kick : st === 'cool' ? 0.6 : 0.7); }

    this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); this.body.scale.set(1, 1, 1); const broken = !!this.wreck && st !== 'ready'; for (const o of this.whole) o.visible = !broken; for (const o of this.parts) o.visible = !broken; if (this.wreck) this.wreck.visible = broken;
    m.pose(this, p);
    const B = u.uB.value; B[0].makeTranslation(0, floor - n.y, 0); this.body.updateMatrix(); if (broken) B[1].copy(ZERO); else B[1].copy(this.body.matrix); B[4].copy(broken ? this.body.matrix : ZERO);
    for (let i = 0; i < 2; i++) { const q = this.parts[i]; if (!q?.visible) { B[2 + i].copy(ZERO); continue; } q.updateMatrix(); B[2 + i].multiplyMatrices(this.body.matrix, q.matrix); }
    // Đang có người kéo thì phần cử động đã rời dáng của viền: tắt viền
    if (this.hull) { this.hull.visible = ready && !carry && !using && this.look !== 'guong'; if (this.hull.visible) this.edge.uniforms.uColor.value.setHex(hex).multiplyScalar(0.35 + blink * 1.0); }
    this.fresh = false;
  }
}

/** Món không chặn đường: mắt người xem lọt vào trong bán kính này (m) thì ẩn món đi, kẻo thấy ruột mô hình che kín màn hình. */
const INSIDE: Partial<Record<SideLook, number>> = { ban: 0.5, canLat: 0.5, toaLat: 1.3, van: 0.75, da: 1.05, bia: 0.6, be: 0.9, cuon: 0.7, trong: 0.85 };
/** Những gì phần hình cần biết về trận. */
export interface SideEnv { floorAt(x: number, z: number): number; char(id: number): Character | undefined; /** Có người đang giữ F ở món này. */ using(id: number): boolean; viewer: number }
/** Mọi món của việc riêng đang hiện; lấy từ kho dựng sẵn, đổi sân thì trả lại kho. */
export class SideScene {
  readonly root = new THREE.Group();
  private shelf = new Map<SideLook, SideView[]>(); private live = new Map<number, SideView>(); private stock: SideView[] = [];
  constructor() { this.root.name = 'vucda-viec'; for (const l of SIDE_LOOKS) { const q = Array.from({ length: STOCK[l] }, () => new SideView(l)); this.shelf.set(l, q); this.stock.push(...q); } }
  /** Gốc của mọi món trong kho, để nơi gọi vẽ ép một lần lúc màn chờ còn che. */
  get roots(): THREE.Object3D[] { return this.stock.map((v) => v.root); }
  uses(o: THREE.Object3D) { for (const v of this.live.values()) if (v.root === o) return true; return false; }
  update(s: Side | null, t: number, dt: number, env: SideEnv) {
    const f = ++this.frame, me = env.char(env.viewer)?.pos;
    if (s) for (const n of s.nodes) {
      let v = this.live.get(n.id); if (v && (v.yard !== s.yard || v.look !== n.look)) { this.shelve(n.id, v); v = undefined; }
      if (!v) { v = this.shelf.get(n.look)!.pop() ?? new SideView(n.look); v.reset(s.yard); this.live.set(n.id, v); this.root.add(v.root); }
      v.seen = f; const who = n.look === 'sot' && n.by >= 0 ? env.char(n.by) ?? null : null; v.update(n, s, t, dt, n.look === 'nhu' ? env.floorAt(n.x, n.z) : n.y, who, n.by === env.viewer, n.act === 'use' && env.using(n.id));
      const r = INSIDE[n.look]; if (r && me && Math.abs(me.y - n.y) < 2 && (me.x - n.x) ** 2 + (me.z - n.z) ** 2 < r * r) v.root.visible = false;
    }
    for (const [id, v] of this.live) if (v.seen !== f) this.shelve(id, v);
  }
  private frame = 0;
  private shelve(id: number, v: SideView) { this.live.delete(id); v.root.removeFromParent(); this.shelf.get(v.look)!.push(v); }
}
