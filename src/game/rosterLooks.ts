import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { RosterLook } from './roster';

/**
 * Ngoại hình dựng lúc nạp cho roster 16 người (roster.ts). Không sửa file .glb:
 * 1. {@link buildLook}: 3 khuôn mặt đặc nhiệm mới và 3 trang phục khủng bố mới. Nhân vật là các khối hộp rời gắn cứng vào
 *    từng xương, nên mỗi khối được bỏ / đổi màu / đổi vật liệu, và thêm khối nhỏ gắn cùng xương.
 * 2. {@link sampleArms} + {@link dressThiefArms}: tay góc nhìn thứ nhất của khủng bố lấy màu, chất liệu, hoa văn từ chính
 *    cánh tay của mô hình người thứ ba, nên hai góc nhìn luôn khớp. Chỉ đổi màu / vật liệu, không đổi hình bàn tay hay tư thế.
 */

const linear = (hex: number) => new THREE.Color().setHex(hex);
type V3 = readonly [number, number, number];

/** Một khối liền của mesh: danh sách đỉnh, tam giác, hộp bao (tư thế gắn), xương chính, màu trung bình. */
interface Block { verts: number[]; tris: number[]; lo: THREE.Vector3; hi: THREE.Vector3; bone: string; color: THREE.Color }

function mainBone(geo: THREE.BufferGeometry, bones: THREE.Bone[], i: number): string {
  const J = geo.getAttribute('skinIndex'), W = geo.getAttribute('skinWeight');
  let best = 0;
  for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, best)) best = k;
  return bones[J.getComponent(i, best)]?.name ?? '';
}

/** Tách mesh thành các khối liền (đỉnh trùng chỗ coi là một). */
function blocksOf(mesh: THREE.SkinnedMesh): Block[] {
  const geo = mesh.geometry, pos = geo.getAttribute('position'), col = geo.getAttribute('color');
  const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: pos.count }, (_, i) => i);
  const weld = new Map<string, number>(), parent: number[] = [];
  const at = (i: number) => {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    let w = weld.get(k);
    if (w === undefined) { w = parent.length; parent.push(w); weld.set(k, w); }
    return w;
  };
  const find = (x: number): number => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  const ids = Array.from({ length: pos.count }, (_, i) => at(i));
  for (let t = 0; t + 2 < idx.length; t += 3) for (const k of [1, 2]) parent[find(ids[idx[t + k]])] = find(ids[idx[t]]);
  const out = new Map<number, Block>();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const r = find(ids[i]);
    let b = out.get(r);
    if (!b) out.set(r, b = { verts: [], tris: [], lo: new THREE.Vector3(Infinity, Infinity, Infinity), hi: new THREE.Vector3(-Infinity, -Infinity, -Infinity), bone: mainBone(geo, mesh.skeleton.bones, i), color: new THREE.Color(0, 0, 0) });
    b.verts.push(i);
    v.fromBufferAttribute(pos, i);
    b.lo.min(v); b.hi.max(v);
    if (col) { b.color.r += col.getX(i); b.color.g += col.getY(i); b.color.b += col.getZ(i); }
  }
  for (let t = 0; t + 2 < idx.length; t += 3) out.get(find(ids[idx[t]]))!.tris.push(idx[t], idx[t + 1], idx[t + 2]);
  for (const b of out.values()) { if (col) b.color.multiplyScalar(1 / b.verts.length); else b.color.setRGB(1, 1, 1); }
  return [...out.values()];
}

/** Dựng hình khối gọn từ các khối giữ lại (sao mọi thuộc tính), `paint` đổi màu đỉnh của khối. */
function pack(src: THREE.BufferGeometry, blocks: readonly { b: Block; color?: THREE.Color }[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry(), n = blocks.reduce((s, x) => s + x.b.verts.length, 0);
  for (const [name, a] of Object.entries(src.attributes) as [string, THREE.BufferAttribute][]) {
    const arr = new (a.array.constructor as new (n: number) => THREE.TypedArray)(n * a.itemSize);
    const out = new THREE.BufferAttribute(arr, a.itemSize, a.normalized);
    let o = 0;
    for (const { b } of blocks) for (const i of b.verts) { for (let k = 0; k < a.itemSize; k++) out.setComponent(o, k, a.getComponent(i, k)); o++; }
    geo.setAttribute(name, out);
  }
  const index: number[] = [], c = geo.getAttribute('color');
  let o = 0;
  for (const { b, color } of blocks) {
    const at = new Map(b.verts.map((v, i) => [v, o + i]));
    for (const t of b.tris) index.push(at.get(t)!);
    if (color && c) for (let i = 0; i < b.verts.length; i++) c.setXYZ(o + i, color.r, color.g, color.b);
    o += b.verts.length;
  }
  geo.setIndex(index);
  return geo;
}

/** UV chiếu theo pháp tuyến (khối hộp), `k` ô ảnh mỗi mét. */
function boxUv(geo: THREE.BufferGeometry, k: number) {
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = Math.abs(nor.getX(i)), y = Math.abs(nor.getY(i)), z = Math.abs(nor.getZ(i));
    uv[i * 2] = (x >= y && x >= z ? pos.getZ(i) : pos.getX(i)) * k;
    uv[i * 2 + 1] = (y > x && y > z ? pos.getZ(i) : pos.getY(i)) * k;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// ---------- Ảnh vải (canvas, dùng chung) ----------
let denimTex: THREE.Texture | null = null;
/** Vải bò: sợi chéo sáng tối quanh màu trắng (màu thật nằm ở màu đỉnh). */
function denim(): THREE.Texture {
  if (denimTex) return denimTex;
  const N = 64, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d')!, px = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const twill = (x + y) % 4 < 2 ? 1 : 0.84;
    const wear = 0.985 + 0.015 * Math.sin((x * 2 * Math.PI) / N) * Math.cos((y * 4 * Math.PI) / N);   // bạc màu nhẹ, lặp khít
    const l = Math.round(255 * twill * wear), i = (y * N + x) * 4;
    px.data[i] = px.data[i + 1] = px.data[i + 2] = l; px.data[i + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  denimTex = new THREE.CanvasTexture(cv);
  denimTex.wrapS = denimTex.wrapT = THREE.RepeatWrapping;
  denimTex.colorSpace = THREE.SRGBColorSpace;
  denimTex.anisotropy = 4;
  return denimTex;
}
/** Số ô vải bò mỗi mét. */
const DENIM_K = 9;

// ---------- Luật cho từng ngoại hình ----------
/** Cách xử lý một khối: bỏ, hoặc đổi màu; `to`: chuyển sang vải bò / vải trơn (bỏ hoa văn cũ). Không trả gì = giữ nguyên. */
type Edit = 'drop' | { color: number; to?: 'denim' | 'plain' } | undefined;
interface AddBox { lo: V3; hi: V3; bone: string; color: number }
interface LookDef { edit(b: Block, mat: string): Edit; add: AddBox[] }

const both = (lo: V3, hi: V3, bone: string, color: number): AddBox[] => [
  { lo, hi, bone: bone + '_L', color },
  { lo: [-hi[0], lo[1], lo[2]], hi: [-lo[0], hi[1], hi[2]], bone: bone + '_R', color },
];
const isRed = (c: THREE.Color) => c.r > 0.4 && c.g < 0.25;
const near = (a: number, b: number) => Math.abs(a - b) < 0.006;

/** Khuôn mặt đặc nhiệm: `skin` màu da; các khối tóc mày, môi giữ tông riêng. Không đụng mũ, áo, giáp. */
const face = (skin: number, brow: number, add: AddBox[], extra?: (b: Block, mat: string) => Edit): LookDef => ({
  add,
  edit(b, mat) {
    const e = extra?.(b, mat);
    if (e) return e;
    if (mat !== 'skin' || b.bone !== 'Head') return undefined;
    if (b.color.r > 0.8) return { color: skin };                                    // mặt, mũi
    if (near(b.lo.y, 1.722)) return { color: brow };                                // lông mày
    if (near(b.lo.y, 1.632)) return { color: new THREE.Color(skin).multiplyScalar(0.5).getHex() };   // môi
    return undefined;
  },
});
const HAIR = 0x17120f;
/** Mọi nhân vật cùng một tông da sáng (người dùng 2026-12-24): màu mặt gốc của đặc nhiệm. */
const SKIN = 0xf1cead;
/** Ô cánh tay xăm trong ảnh char_atlas của thief_xam_tro (điểm ảnh, trên ảnh 512): nền da nâu, nét xăm xanh đen. */
const TATTOO = { x: 128, y: 64, w: 128, h: 128 };

/**
 * Đưa da của mô hình gốc về {@link SKIN}, giữ chênh lệch sáng tối giữa các khối (mũi, cổ, tay). Gọi một lần mỗi file, trước
 * khi dựng ngoại hình và đọc tay, nên góc nhìn thứ nhất và chân dung tự theo. `tattoo`: tô lại cả nền da của ảnh xăm.
 */
export function lightenSkin(root: THREE.Object3D, tattoo = false) {
  const goal = linear(SKIN), done = new Set<THREE.Texture>();
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (tattoo && mat.map && !done.has(mat.map)) { mat.map = lightTattoo(mat.map); done.add(mat.map); }
    if (mat.name !== 'skin') return;
    const c = m.geometry.getAttribute('color');
    if (!c) return;
    // Màu da chính: màu sáng có nhiều đỉnh nhất (lông mày, mắt, môi tối hơn nên bỏ qua)
    const tally = new Map<string, number>();
    let base: number[] | null = null, most = 0;
    for (let i = 0; i < c.count; i++) {
      const v = [c.getX(i), c.getY(i), c.getZ(i)];
      if (v[0] < 0.55) continue;
      const k = v.map((x) => x.toFixed(3)).join(), n = (tally.get(k) ?? 0) + 1;
      tally.set(k, n);
      if (n > most) { most = n; base = v; }
    }
    if (!base) return;
    const f = [goal.r / base[0], goal.g / base[1], goal.b / base[2]];
    for (let i = 0; i < c.count; i++) if (c.getX(i) >= 0.55) c.setXYZ(i, Math.min(1, c.getX(i) * f[0]), Math.min(1, c.getY(i) * f[1]), Math.min(1, c.getZ(i) * f[2]));
    c.needsUpdate = true;
  });
}

/** Bản sao ảnh hoa văn có nền da của ô xăm đổi sang {@link SKIN}; chỗ càng gần màu mực càng giữ nguyên. */
function lightTattoo(src: THREE.Texture): THREE.Texture {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  if (typeof document === 'undefined' || !img?.width) return src;
  const cv = document.createElement('canvas'), k = img.width / 512;
  cv.width = img.width; cv.height = img.height;
  const g = cv.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const px = g.getImageData(TATTOO.x * k, TATTOO.y * k, TATTOO.w * k, TATTOO.h * k), d = px.data;
  const to = [(SKIN >> 16) & 255, (SKIN >> 8) & 255, SKIN & 255];
  for (let i = 0; i < d.length; i += 4) {
    const t = Math.max(0, Math.min(1, (d[i] - 45) / 120));   // kênh đỏ: mực ~40, da ~180
    for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * (1 - t) + to[j] * t;
  }
  g.putImageData(px, TATTOO.x * k, TATTOO.y * k);
  const out = src.clone();
  out.source = new THREE.Source(cv);
  out.needsUpdate = true;
  return out;
}

/** Phần đồ chung của ba bộ khủng bố dựng từ mẫu cảnh sát: bỏ chữ, phù hiệu, cầu vai, ve đỏ, huy hiệu mũ. */
function civilian(b: Block, mat: string): Edit {
  if (mat === 'pattern' && b.verts.length === 4) return 'drop';                      // chữ CẢNH SÁT
  if (mat === 'cloth' && isRed(b.color) && b.bone !== 'Head') return 'drop';         // ve cổ, phù hiệu tay
  if (mat === 'cloth' && near(b.lo.y, 1.509) && near(b.hi.y, 1.521)) return 'drop';  // cầu vai
  if (mat === 'metal' && b.bone === 'Head') return 'drop';                           // huy hiệu mũ
  return undefined;
}
const isTop = (b: Block) => /Spine|Chest|Hips|UpperArm|LowerArm/.test(b.bone) && !/Leg/.test(b.bone) && b.hi.y > 1.1;
const isLeg = (b: Block) => /Leg/.test(b.bone);
/** Giày: ống giày và mu bàn chân (đế giữ màu gốc). */
const isShoe = (b: Block, mat: string) => mat === 'gear' && (isLeg(b) || (/Foot/.test(b.bone) && b.hi.y > 0.03));
/** Quần: chân và mảnh hông dưới thắt lưng. */
const isPants = (b: Block) => isLeg(b) || (b.bone === 'Hips' && b.hi.y < 1.1);

/** Phe tấn công không mặc xanh dương, kẻo lẫn với đồ rằn ri của phe phòng thủ (người dùng 2027-01-02): áo bò nâu vàng, quần bò đen. */
const DENIM = 0xad7630, DENIM_DARK = 0x885a22, DENIM_TRIM = 0x6b4519, DENIM_BLACK = 0x35312e, TRACK_RED = 0x85373a, TRACK_WHITE = 0xd8d6d0, KHAKI = 0xa3946f, KHAKI_DARK = 0x857859;

const LOOKS: Record<RosterLook, LookDef> = {
  // Bỏ kính, ria mép
  ct_face_a: face(SKIN, HAIR, [
    { lo: [-0.034, 1.646, 0.102], hi: [0.034, 1.658, 0.112], bone: 'Head', color: HAIR },
  ], (b, mat) => (mat === 'glass' || (mat === 'gear' && near(b.lo.y, 1.693) && b.lo.z > 0.1) ? 'drop' : undefined)),
  // Râu quai nón, mày rậm
  ct_face_b: face(SKIN, 0x241a14, [
    { lo: [-0.0985, 1.598, 0.03], hi: [0.0985, 1.626, 0.1085], bone: 'Head', color: 0x2c211a },
    { lo: [-0.0985, 1.62, 0.03], hi: [-0.05, 1.668, 0.1085], bone: 'Head', color: 0x2c211a },
    { lo: [0.05, 1.62, 0.03], hi: [0.0985, 1.668, 0.1085], bone: 'Head', color: 0x2c211a },
    { lo: [-0.05, 1.647, 0.1], hi: [0.05, 1.658, 0.11], bone: 'Head', color: 0x2c211a },
    { lo: [-0.074, 1.72, 0.1], hi: [-0.016, 1.735, 0.1115], bone: 'Head', color: 0x241a14 },
    { lo: [0.016, 1.72, 0.1], hi: [0.074, 1.735, 0.1115], bone: 'Head', color: 0x241a14 },
  ]),
  // Khăn ống xanh xám trùm nửa mặt thay khẩu trang đen
  ct_face_c: face(SKIN, HAIR, [
    { lo: [-0.0985, 1.597, -0.108], hi: [0.0985, 1.672, 0.1085], bone: 'Head', color: 0x465262 },
    { lo: [-0.05, 1.67, 0.1], hi: [0.05, 1.684, 0.1085], bone: 'Head', color: 0x465262 },
    { lo: [-0.021, 1.66, 0.1], hi: [0.021, 1.692, 0.1275], bone: 'Head', color: 0x465262 },
  ], (b, mat) => (mat === 'gear' && near(b.lo.y, 1.626) ? 'drop' : undefined)),

  // Áo cộc xăm trổ: giữ nguyên mẫu, chỉ quần bò xanh thành đen
  t_xam_tro: { edit: (b, mat) => ((mat === 'cloth' || mat === 'pattern') && isPants(b) ? { color: DENIM_BLACK, to: 'denim' } : undefined), add: [] },

  // Áo khoác bò nâu vàng dài tay, áo phông trắng ở cổ, quần xám đậm, mũ lưỡi trai đen; tay trần
  t_denim: {
    edit(b, mat) {
      const c = civilian(b, mat);
      if (c) return c;
      if (mat === 'cloth' && b.bone === 'Head') return { color: 0x26262a };
      if (mat === 'cloth' && near(b.lo.y, 1.4) && near(b.lo.x, 0.055)) return { color: DENIM_DARK, to: 'denim' };
      if (mat === 'cloth' && near(b.lo.y, 1.5) && b.bone === 'Chest') return { color: DENIM_DARK, to: 'denim' };   // cổ áo
      if (mat === 'cloth' && isTop(b)) return { color: DENIM, to: 'denim' };
      if (mat === 'skin' && /LowerArm/.test(b.bone)) return { color: DENIM, to: 'denim' };
      if (mat === 'cloth' && isPants(b)) return { color: 0x4a4a4e };
      if (isShoe(b, mat)) return { color: 0x63503f };
      return undefined;
    },
    add: [
      { lo: [-0.125, 1.4, 0.104], hi: [-0.055, 1.46, 0.108], bone: 'Chest', color: DENIM_DARK },   // túi ngực còn lại
      { lo: [-0.128, 1.452, 0.105], hi: [-0.052, 1.466, 0.1105], bone: 'Chest', color: DENIM_TRIM },
      { lo: [0.052, 1.452, 0.105], hi: [0.128, 1.466, 0.1105], bone: 'Chest', color: DENIM_TRIM },
      { lo: [-0.045, 1.505, 0.05], hi: [0.045, 1.538, 0.079], bone: 'Chest', color: 0xdedbd4 },     // áo phông
      ...both([0.143, 0.905, -0.047], [0.237, 0.935, 0.047], 'LowerArm', DENIM_DARK),               // cổ tay áo
    ],
  },

  // Áo khoác thể thao đỏ sẫm sọc trắng, quần đen sọc trắng, giày trắng, đầu trần
  t_the_thao: {
    edit(b, mat) {
      const c = civilian(b, mat);
      if (c) return c;
      if (mat === 'glass') return 'drop';
      if (mat === 'cloth' && b.bone === 'Head') return 'drop';                         // mũ
      if (mat === 'gear' && b.bone === 'Chest') return 'drop';                         // áo giáp
      if (mat === 'gear' && near(b.lo.y, 0.94)) return 'drop';
      if (mat === 'pattern') return { color: 0x2c2c30, to: 'plain' };
      if (mat === 'cloth' && isTop(b)) return { color: TRACK_RED };
      if (mat === 'skin' && /LowerArm/.test(b.bone)) return { color: TRACK_RED };
      if (isShoe(b, mat)) return { color: 0xc4c2bc };
      return undefined;
    },
    add: [
      { lo: [-0.1, 1.79, -0.11], hi: [0.1, 1.85, 0.1], bone: 'Head', color: HAIR },                 // tóc
      { lo: [-0.099, 1.7, -0.11], hi: [0.099, 1.8, -0.05], bone: 'Head', color: HAIR },
      { lo: [-0.02, 1.612, 0.1], hi: [0.02, 1.628, 0.1105], bone: 'Head', color: HAIR },            // chòm râu
      { lo: [-0.007, 1.06, 0.1], hi: [0.007, 1.52, 0.109], bone: 'Chest', color: TRACK_WHITE },     // khoá kéo
      { lo: [-0.084, 1.5, -0.079], hi: [0.084, 1.545, 0.079], bone: 'Chest', color: TRACK_RED },    // cổ đứng
      { lo: [-0.0855, 1.53, -0.0805], hi: [0.0855, 1.538, 0.0805], bone: 'Chest', color: TRACK_WHITE },
      ...both([0.24, 1.185, -0.018], [0.247, 1.47, -0.006], 'UpperArm', TRACK_WHITE),
      ...both([0.24, 1.185, 0.006], [0.247, 1.47, 0.018], 'UpperArm', TRACK_WHITE),
      ...both([0.231, 0.93, -0.018], [0.2385, 1.17, -0.006], 'LowerArm', TRACK_WHITE),
      ...both([0.231, 0.93, 0.006], [0.2385, 1.17, 0.018], 'LowerArm', TRACK_WHITE),
      ...both([0.144, 0.905, -0.046], [0.236, 0.93, 0.046], 'LowerArm', 0x5c2628),                  // bo tay
      ...both([0.174, 0.53, -0.014], [0.181, 0.94, 0.014], 'UpperLeg', TRACK_WHITE),
      ...both([0.16, 0.2, -0.014], [0.1665, 0.52, 0.014], 'LowerLeg', TRACK_WHITE),
    ],
  },

  // Áo khoác kaki nhiều túi, găng nâu, mũ bảo hiểm nửa đầu, quần rêu sẫm
  t_kaki: {
    edit(b, mat) {
      const c = civilian(b, mat);
      if (c) return c;
      if (mat === 'gear' && b.bone === 'Chest') return 'drop';                         // áo phản quang
      if (mat === 'cloth' && b.color.r > 0.85) return 'drop';                          // vạch phản quang
      if (mat === 'gear' && near(b.lo.y, 0.94)) return 'drop';
      if (mat === 'plastic' && b.color.r > 0.8) return 'drop';
      if (mat === 'plastic' && b.color.r > 0.3) return { color: 0x6b2a22 };
      if (mat === 'cloth' && near(b.lo.y, 1.4) && near(b.lo.x, 0.055)) return { color: KHAKI_DARK };
      if (mat === 'cloth' && isTop(b)) return { color: KHAKI };
      if (mat === 'cloth' && isPants(b)) return { color: 0x4b4e40 };
      if (mat === 'gear' && /Hand/.test(b.bone)) return { color: 0x4d3524 };
      if (isShoe(b, mat)) return { color: 0x443830 };
      return undefined;
    },
    add: [
      { lo: [-0.125, 1.4, 0.104], hi: [-0.055, 1.46, 0.108], bone: 'Chest', color: KHAKI_DARK },
      { lo: [-0.135, 1.13, 0.094], hi: [-0.045, 1.24, 0.107], bone: 'Spine', color: KHAKI_DARK },
      { lo: [0.045, 1.13, 0.094], hi: [0.135, 1.24, 0.107], bone: 'Spine', color: KHAKI_DARK },
      { lo: [-0.137, 1.222, 0.1], hi: [-0.043, 1.243, 0.111], bone: 'Spine', color: 0x6f6040 },
      { lo: [0.043, 1.222, 0.1], hi: [0.137, 1.243, 0.111], bone: 'Spine', color: 0x6f6040 },
      ...both([0.143, 0.905, -0.047], [0.237, 0.93, 0.047], 'LowerArm', KHAKI_DARK),
    ],
  },
};

/** Mô hình mới từ bản gốc `src` theo ngoại hình `look` (bản sao riêng; `src` không đổi). */
export function buildLook(src: THREE.Object3D, look: RosterLook): THREE.Object3D {
  const def = LOOKS[look], root = cloneSkinned(src);
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  let host: THREE.SkinnedMesh | null = null;
  const add = (like: THREE.SkinnedMesh, geo: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.name = name;
    m.castShadow = like.castShadow; m.receiveShadow = like.receiveShadow; m.frustumCulled = like.frustumCulled;
    m.position.copy(like.position); m.quaternion.copy(like.quaternion); m.scale.copy(like.scale);
    m.bind(like.skeleton, like.bindMatrix);
    like.parent!.add(m);
  };
  for (const mesh of meshes) {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (Array.isArray(mesh.material)) continue;
    // Khối thêm vào dùng vật liệu nhám màu đỉnh: áo, không có thì da
    if (mat.name === 'cloth' || (!host && mat.name === 'skin')) host = mesh;
    const edits = blocksOf(mesh).map((b) => ({ b, e: def.edit(b, mat.name) }));
    if (!edits.some((x) => x.e)) continue;
    const src = mesh.geometry, paint = (x: { b: Block; e: Edit }) => ({ b: x.b, color: x.e && x.e !== 'drop' ? linear(x.e.color) : undefined });
    const to = (x: { e: Edit }) => (x.e && x.e !== 'drop' ? x.e.to : undefined);
    const keep = edits.filter((x) => x.e !== 'drop' && !to(x));
    for (const kind of ['denim', 'plain'] as const) {
      const moved = edits.filter((x) => to(x) === kind);
      if (!moved.length) continue;
      const g = pack(src, moved.map(paint)), m = mat.clone();
      if (kind === 'denim') boxUv(g, DENIM_K);
      m.name = 'cloth'; m.map = kind === 'denim' ? denim() : null; m.color.setScalar(1); m.roughness = 0.95; m.metalness = 0;
      add(mesh, g, m, `${mesh.name}_${kind}`);
    }
    if (keep.length) mesh.geometry = pack(src, keep.map(paint));
    else { mesh.visible = false; mesh.removeFromParent(); }
  }
  const limb = (a: AddBox) => /Arm|Leg/.test(a.bone);
  if (host) for (const boxes of [def.add.filter(limb), def.add.filter((a) => !limb(a))]) {
    if (!boxes.length) continue;
    const h: THREE.SkinnedMesh = host, bones = h.skeleton.bones, n = boxes.length * 24;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), J = new Uint16Array(n * 4), W = new Float32Array(n * 4), I: number[] = [];
    boxes.forEach((a, k) => {
      const g = new THREE.BoxGeometry(a.hi[0] - a.lo[0], a.hi[1] - a.lo[1], a.hi[2] - a.lo[2]).translate((a.hi[0] + a.lo[0]) / 2, (a.hi[1] + a.lo[1]) / 2, (a.hi[2] + a.lo[2]) / 2);
      const o = k * 24, c = linear(a.color), bone = Math.max(0, bones.findIndex((b) => b.name === a.bone));
      P.set(g.getAttribute('position').array, o * 3); N.set(g.getAttribute('normal').array, o * 3);
      for (let i = o; i < o + 24; i++) { C.set([c.r, c.g, c.b], i * 3); J[i * 4] = bone; W[i * 4] = 1; }
      for (const i of g.index!.array) I.push(o + i);
      g.dispose();
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    g.setIndex(I);
    // Khối dán nổi 2–6 mm. Đầu và thân: chỉ dịch độ sâu theo hằng số, vì dịch theo độ nghiêng (factor) làm mặt nằm ngang
    // lộ xuyên qua mặt / áo thành vệt mảnh. Tay và chân (sọc, bo tay): lớp cao hơn vải, không thì vải nhìn nghiêng đè mất sọc.
    const m = (h.material as THREE.Material).clone();
    m.polygonOffset = true; m.polygonOffsetFactor = limb(boxes[0]) ? -3 : 0; m.polygonOffsetUnits = limb(boxes[0]) ? -12 : -8;
    add(h, g, m, h.name + '_them');
  }
  return root;
}

// ---------- Tay góc nhìn thứ nhất của khủng bố ----------
interface ArmPart { color: THREE.Color; map: THREE.Texture | null; uv: number[] | null }
/** Tay áo trên, cẳng tay (áo dài tay hoặc da), cổ tay, bàn tay (da hoặc găng). */
export interface ArmLook { upper: ArmPart; fore: ArmPart; wrist: THREE.Color; hand: THREE.Color }

/** Đọc cánh tay phải của mô hình người thứ ba. Gọi trước khi dựng nhân vật nào (TpHands dồn đỉnh bàn tay về một điểm). */
export function sampleArms(model: THREE.Object3D): ArmLook | null {
  const found: { bone: string; size: number; b: Block; mat: THREE.MeshStandardMaterial; geo: THREE.BufferGeometry }[] = [];
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || Array.isArray(m.material)) return;
    for (const b of blocksOf(m)) if (/^(UpperArm|LowerArm|Hand)_R$/.test(b.bone)) found.push({ bone: b.bone, size: b.hi.y - b.lo.y, b, mat: m.material as THREE.MeshStandardMaterial, geo: m.geometry });
  });
  // Khối to nhất của mỗi đoạn (sọc trang trí mảnh hơn nên so thể tích)
  const vol = (b: Block) => (b.hi.x - b.lo.x) * (b.hi.y - b.lo.y) * (b.hi.z - b.lo.z);
  const big = (bone: string) => found.filter((f) => f.bone === bone).sort((a, b) => vol(b.b) - vol(a.b))[0];
  const part = (f: (typeof found)[number]): ArmPart => {
    const uv = f.mat.map ? f.geo.getAttribute('uv') : null;
    return { color: f.b.color.clone().multiply(f.mat.color), map: f.mat.map, uv: uv && f.b.verts.length === 24 ? f.b.verts.flatMap((i) => [uv.getX(i), uv.getY(i)]) : null };
  };
  const u = big('UpperArm_R'), l = big('LowerArm_R'), h = big('Hand_R');
  if (!u || !l || !h) return null;
  // Cổ tay: khối bo tay ở cuối cẳng tay nếu có, không thì theo bàn tay
  const cuff = found.find((f) => f.bone === 'LowerArm_R' && f !== l && f.b.lo.y < 0.91);
  const hand = h.b.color.clone().multiply(h.mat.color);
  return { upper: part(u), fore: part(l), wrist: cuff ? cuff.b.color.clone() : hand, hand };
}

/** Hệ số tối của tay sát camera (như ARM_LOOK trong fpHand.ts). */
const FP_DIM = 0.6;
/** Găng / tay áo quá tối thì nâng tới mức này để còn đọc được ngón và nếp áo. */
const FP_MIN = 0.03;
let white: THREE.Texture | null = null;
const whiteTex = () => {
  if (!white) { white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.colorSpace = THREE.SRGBColorSpace; white.needsUpdate = true; }
  return white;
};
/** Hình khối và vật liệu gốc của từng mesh tay, để thay đồ lại (xem người khác) mà không dựng lại súng. */
const originals = new WeakMap<THREE.Mesh, { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }>();
const dressed = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
const armMats = new Map<string, THREE.MeshStandardMaterial>();

function armMaterial(skin: string, role: string, src: THREE.MeshStandardMaterial, map: THREE.Texture | null): THREE.MeshStandardMaterial {
  const key = `${skin}|${role}`;
  let m = armMats.get(key);
  if (!m) {
    m = src.clone();
    m.color.setScalar(FP_DIM);
    // Tay áo và cẳng tay luôn có ảnh (trắng khi trơn) → mọi bộ đồ dùng chung một chương trình shader, đổi người xem không phải biên dịch
    m.map = role === 'gear' ? null : map ?? whiteTex();
    m.vertexColors = true; m.roughness = 0.9; m.metalness = 0;
    armMats.set(key, m);
  }
  return m;
}
const readable = (c: THREE.Color) => {
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return l < FP_MIN ? c.clone().addScalar(FP_MIN - l) : c;
};

/**
 * Mặc cho tay góc nhìn thứ nhất (mesh fp_arms*) đúng tay áo, da / găng của bộ đồ `skin`. Gọi lại được với bộ khác:
 * chỉ đổi hình khối màu và vật liệu (đều có cache), không dựng lại súng, không đụng xương hay tư thế ngón.
 */
export function dressThiefArms(root: THREE.Object3D, skin: string, look: ArmLook) {
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || !m.name.startsWith('fp_arms') || Array.isArray(m.material)) return;
    let org = originals.get(m);
    if (!org) originals.set(m, org = { geo: m.geometry, mat: m.material as THREE.MeshStandardMaterial });
    const role = org.mat.name;
    if (role !== 'cloth' && role !== 'skin' && role !== 'gear') return;
    const part = role === 'cloth' ? look.upper : role === 'skin' ? look.fore : null;
    m.material = armMaterial(skin, role, org.mat, part?.map ?? null);
    let by = dressed.get(org.geo);
    if (!by) dressed.set(org.geo, by = new Map());
    let geo = by.get(skin);
    if (!geo) by.set(skin, geo = m.userData.handSkin ? tintHand(org.geo, readable(look.hand)) : armGeometry(m, org.geo, part, look));
    m.geometry = geo;
  });
}

/** Bàn tay 5 ngón: giữ độ đậm nhạt giữa các khối, thay màu gốc (màu nhiều đỉnh nhất) bằng màu mới. */
function tintHand(src: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const c = src.getAttribute('color'), g = src.clone();
  if (!c) return g;
  const tally = new Map<string, number>();
  let base = [c.getX(0), c.getY(0), c.getZ(0)], most = 0;
  for (let i = 0; i < c.count; i++) {
    const v = [c.getX(i), c.getY(i), c.getZ(i)], k = v.map((x) => x.toFixed(3)).join(), n = (tally.get(k) ?? 0) + 1;
    tally.set(k, n);
    if (n > most) { most = n; base = v; }
  }
  const out = g.getAttribute('color'), s = (a: number, b: number) => a / Math.max(b, 1e-3);
  for (let i = 0; i < c.count; i++) out.setXYZ(i, Math.min(1, color.r * s(c.getX(i), base[0])), Math.min(1, color.g * s(c.getY(i), base[1])), Math.min(1, color.b * s(c.getZ(i), base[2])));
  return g;
}

/** Ống tay, cẳng tay, cổ tay: bỏ mảnh dán mỏng (không có ở người thứ ba), tô màu và UV theo mẫu người thứ ba. */
function armGeometry(mesh: THREE.SkinnedMesh, src: THREE.BufferGeometry, part: ArmPart | null, look: ArmLook): THREE.BufferGeometry {
  const d = new THREE.Vector3(), items: { b: Block; color: THREE.Color }[] = [];
  const probe = { geometry: src, skeleton: mesh.skeleton } as THREE.SkinnedMesh;
  for (const b of blocksOf(probe)) {
    d.subVectors(b.hi, b.lo);
    if (Math.max(d.x, d.y, d.z) < 1e-5) continue;                                     // bàn tay khối cũ đã dồn về một điểm
    if (Math.min(d.x, d.y, d.z) < 0.012 && !/Hand/.test(b.bone)) continue;            // mảnh dán
    items.push({ b, color: part ? readable(part.color) : /Hand/.test(b.bone) ? readable(look.hand) : readable(look.wrist) });
  }
  const g = pack(src, items);
  if (part) {
    const uv = new Float32Array(g.getAttribute('position').count * 2);
    let o = 0;
    for (const { b } of items) { if (part.uv && b.verts.length === 24) uv.set(part.uv, o * 2); o += b.verts.length; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  return g;
}
