import * as THREE from 'three';
import { SWING } from '../mobPose';
import type { Down, MobNodes, MobPose, SpeciesDef } from '../zodiac';
import { plunge } from './khungB';
import { DA_CAO, DA_MAU, DA_VAN, DOI_DA, HAT_MIN, noiKhoi, VET_SUT } from './matNet';
import { khoaCho, muotLuoi } from './muotLuoi';

/**
 * Khung nặn và khung hoạt ảnh dùng chung cho 30 loài quái của sáu tầng (Tý, Sửu, Dần, Mão, Thìn, Tỵ).
 * Phần 1: bộ nặn {@link Nan} (khối bo mịn, giáp vát cạnh sắc như lợn và rồng, vân lông / vảy / gỗ / gấm / hồi văn khắc bằng shader theo bảng {@link Chat}).
 * Phần 2: tư thế {@link The}, chân hai khúc chạm đất đúng y = 0, ngã nằm nghiêng đúng mặt đất.
 * Hệ trục như zodiac.ts: gốc ở mặt đất, mặt trước −Z, mét.
 */
export type XYZ = [number, number, number];
/** Một vòng của khối đẽo: tâm x, y, z rồi nửa rộng ngang, nửa cao (bỏ trống: bằng nửa rộng). */
export type Vong = [number, number, number, number, number?];
/** Màu: một mã, hoặc hàm theo (vị trí dọc khối 0…1, pháp tuyến y −1…1, cạnh thứ mấy). */
export type Mau = number | ((t: number, ny: number, k: number) => number);

const PI2 = Math.PI * 2;
/** Số giả ngẫu nhiên cố định 0…1. */
export const so = (a: number, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();
const V = (p: XYZ) => new THREE.Vector3(...p);

// ───────────────────────── 0. Chất liệu ─────────────────────────

/** Mặt của từng màu: kim (đồng, vàng: bóng, khắc hồi văn), thep (bóng trơn), lông, vảy, gỗ, vải (gấm), ướt. Màu không khai là đá than. */
export type Chat = Partial<Record<'long' | 'vay' | 'go' | 'vai' | 'uot' | 'da' | 'kim' | 'thep', number[]>>;
const KIEU = { long: 1, vay: 2, go: 3, vai: 4, uot: 7, da: 8 } as const;
/** Bảng mặt của loài đang nặn (đặt trong {@link loai}). */
const bang = new Map<number, number>();
const datBang = (c: Chat = {}) => { bang.clear(); for (const [k, i] of Object.entries(KIEU)) for (const h of c[k as keyof typeof KIEU] ?? []) bang.set(h, i); for (const h of c.kim ?? []) bang.set(h, 16); for (const h of c.thep ?? []) bang.set(h, 21); };
/** Màu tự sáng nướng sẵn trên lưới (khe than hồng, vằn cháy); `k` độ sáng tới 6. */
export const nung = (hex: number, k = 1.6) => Math.round(k * 10) * 0x1000000 + hex;

let da: THREE.MeshStandardMaterial | null = null;
/**
 * Một vật liệu cho cả 30 loài, cùng ánh sáng với armorCarving của boss (ánh lạnh mép giáp, ánh hắt ấm, vân đá, vết sứt) nên quái và boss nhìn như một nhà.
 * Vân khắc vẽ trong shader theo toạ độ mặt (thuộc tính `khac`: u, v mét, kiểu mặt, độ nóng; `mep`: 0 ở mép phiến, 1 ở giữa), tự mờ khi ở xa; mặt sạch, không hạt vuông (matNet.ts). Đã có viền sáng của quái nên rimMob bỏ qua.
 */
function chatLieu(): THREE.MeshStandardMaterial {
  if (da) return da;
  da = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.2 }); da.name = 'vucda-quai-a'; da.userData.surface = -1; da.defines = { ...da.defines, VUCDA_RIM: 1 };
  da.customProgramCacheKey = () => 'vucda-quai-a';
  da.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec4 khac; attribute float mep; varying vec3 vStone; varying vec4 vKhac; varying float vMep;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = position; vKhac = khac; vMep = mep;');
    sh.fragmentShader = `varying vec3 vStone; varying vec4 vKhac; varying float vMep;
      ${HAT_MIN}
      const int HOI[7] = int[7](127, 65, 93, 85, 117, 5, 125);
      float mo(float x) { return 1.0 - smoothstep(0.3, 1.0, fwidth(x)); }
    ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float kim = step(15.5, vKhac.z), net = 1.0; int mat = int(vKhac.z - kim * 16.0 + 0.5); vec2 uv0 = vKhac.xy;
      if (kim > 0.5) { vec2 q = uv0 * 12.0; ivec2 o = ivec2(fract(q) * 7.0); float ro = float((HOI[o.y] >> o.x) & 1); if (vMep < 0.0 && mat == 0) net = mix(1.0, 0.62 + 0.5 * ro, mo(q.x * 2.0 + q.y * 2.0) * 0.8); }
      else if (mat == 1) { vec2 q = uv0 * vec2(52.0, 7.0); float s1 = may2(q), s2 = may2(q * vec2(2.3, 1.7) + 9.0); net = mix(1.0, 0.66 + 0.68 * s1, mo(q.x) * 0.9) * mix(1.0, 0.8 + 0.4 * s2, mo(q.x * 2.3) * 0.9); }
      else if (mat == 2) { net = max(0.05, 0.6 * (fwidth(uv0.x * 11.0) + fwidth(uv0.y * 9.0))); vec2 q = uv0 * vec2(11.0, 9.0); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = vec2(fract(q.x) - 0.5, fract(q.y)); float d = length(vec2(f.x * 1.3, f.y * 0.9)); net = mix(1.0, (1.3 - 0.5 * d) * (1.0 - 0.62 * smoothstep(0.64 - net, 0.64 + net, d)), mo(uv0.x * 11.0) * 0.9); }
      else if (mat == 3) { float w = uv0.x * 17.0; w += sin(uv0.y * 7.0 + floor(w) * 2.4) * 0.3; float l = abs(fract(w) - 0.5) * 2.0; net = mix(1.0, (0.5 + 0.62 * smoothstep(0.04, 0.4, l)) * (0.86 + 0.28 * grain(vec3(floor(w), 5.0, 9.0))), mo(uv0.x * 17.0)); }
      else if (mat == 4) { vec2 q = uv0 * 12.0, f = abs(fract(q) - 0.5); float d = f.x + f.y; net = mix(1.0, 0.9 + 0.5 * (1.0 - smoothstep(0.02, 0.08, abs(d - 0.34))) + 0.4 * (1.0 - smoothstep(0.05, 0.1, d)), mo(q.x) * 0.75); }
      float hoc = 0.0, san = 0.0; if (mat == 8) { ${DA_VAN.replace('float hoc', 'hoc')} net = ${DA_MAU}; }
      if (vMep >= 0.0 && mat != 1 && mat != 3) { float a = fwidth(vMep) + 0.012, m1 = 1.0 - smoothstep(0.03, 0.03 + a, abs(vMep - 0.36)), m2 = 1.0 - smoothstep(0.025, 0.025 + a, abs(vMep - 0.45)), g = mo(vMep * 5.0);
        net *= 1.0 - m1 * g * (0.34 + kim * 0.26) + m2 * g * (0.18 + kim * 0.4); if (kim > 0.5) net *= 1.0 - 0.5 * g * (1.0 - smoothstep(0.03, 0.03 + a, abs(vMep - 0.74))) + 0.4 * g * smoothstep(0.84, 0.9, vMep); }
      diffuseColor.rgb *= net;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = kim > 0.5 ? 0.34 : mat == 7 ? 0.2 : mat == 8 ? 0.94 : mat == 4 || mat == 1 ? 0.7 : roughnessFactor;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = kim > 0.5 ? 0.5 : mat == 0 || mat == 5 ? metalnessFactor : 0.05;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${noiKhoi('kim < 0.5 && (mat == 1 || mat == 3) ? net * 0.002 : mat == 8 ? ' + DA_CAO + ' : 0.0', 'mat == 0 && kim < 0.5 ? 1.0 : mat == 7 ? 0.35 : 0.0')}`).replace('#include <opaque_fragment>', `
      { vec3 eye = normalize(vViewPosition);
      float edge = 1.0 - abs(dot(normal, eye)), sky = smoothstep(-0.55, 0.86, normal.y);
      ${DOI_DA}
      vec3 rim = mix(vec3(0.5, 0.2, 0.09), vec3(0.56, 0.76, 1.0), sky);
      float shine = pow(max(dot(normalize(eye + vec3(-0.5, 0.8, 0.25)), normal), 0.0), 32.0);
      outgoingLight += diffuseColor.rgb * (0.27 + sky * 0.36) + rim * (0.4 * edge * edge * edge + (0.12 + kim * 0.14) * shine);
      outgoingLight *= 1.0 + patina * (mat == 4 || mat == 1 ? 0.14 : 0.24);
      if (mat == 5 || mat == 8) { ${VET_SUT} outgoingLight *= 1.0 - sut * 0.24; }
      if (vKhac.w > 0.05) outgoingLight = vColor.rgb * vKhac.w; }
      #include <opaque_fragment>`);
  };
  return da;
}

// ───────────────────────── 1. Bộ nặn ─────────────────────────

/** Nét của một khối đẽo. `n` số cạnh; `meo` độ sứt; `he` hệ số bán kính từng cạnh (sống lưng, bụng phẳng); `ngang` trục bề rộng; `lech` xoay mặt cắt; `min` chia nhỏ theo đường cong. */
export interface Net { n?: number; meo?: number; he?: number[]; ngang?: XYZ; lech?: number; min?: number; /** Giữ mặt phẳng gãy cạnh (giấy gấp, tinh thể). */ phang?: boolean }

export class Nan {
  private P: number[] = []; private C: number[] = []; private N: number[] = []; private U: number[] = []; private Me: number[] = [];
  private M = new THREE.Matrix4(); private lat = false; private id = 0;
  /** `sang`: khối tự sáng (không nhuộm bóng). `lem`: độ loang màu từng mặt. */
  constructor(private sang = false, private lem = 0.13) { this.id = sang ? 500 : 0; }
  /** Nặn `f` trong một hệ trục con (đặt, xoay, co giãn; co giãn âm = soi gương). */
  dat(at: XYZ, rot: XYZ, scale: XYZ | number, f: (m: this) => void): this {
    const giu = this.M.clone(), lat = this.lat, s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    this.M.multiply(_m.compose(_p.set(...at), _q.setFromEuler(_e.set(...rot)), _s.set(s[0], s[1], s[2]))); if (s[0] * s[1] * s[2] < 0) this.lat = !lat;
    f(this); this.M.copy(giu); this.lat = lat; return this;
  }
  /** Nặn hai bên đối xứng; `f` nhận k = 1 (phải) rồi −1 (trái), toạ độ luôn viết cho bên phải. */
  doi(f: (m: this, k: 1 | -1) => void): this { f(this, 1); return this.dat([0, 0, 0], [0, 0, 0], [-1, 1, 1], (m) => f(m, -1)); }
  /**
   * Nhận tam giác thô (9 số mỗi mặt). Khối kín tự lật cho mặt hướng ra ngoài. `mem`: cos góc gãy, mặt kề lệch ít hơn thì bo mịn (bỏ trống: phẳng từng mặt).
   * `uv`: 6 số mỗi mặt (mét), `mep`: 3 số mỗi mặt (0 mép phiến … 1 giữa).
   */
  private xong(q: number[], mau: (i: number, ny: number) => number, o: { ho?: boolean; mem?: number; uv?: number[]; mep?: number[] } = {}) {
    let v = 0;
    if (!o.ho) for (let i = 0; i < q.length; i += 9) v += q[i] * (q[i + 4] * q[i + 8] - q[i + 5] * q[i + 7]) + q[i + 1] * (q[i + 5] * q[i + 6] - q[i + 3] * q[i + 8]) + q[i + 2] * (q[i + 3] * q[i + 7] - q[i + 4] * q[i + 6]);
    const doi = (v < 0) !== this.lat, id = this.id++, F: { p: number[]; n: XYZ; f: number; u: number[]; m: number[] }[] = [], ke = new Map<number, number[]>(), khoa = (p: number[], j: number) => khoaCho(p[j], p[j + 1], p[j + 2]);
    for (let i = 0, f = 0; i < q.length; i += 9, f++) {
      const t = doi ? [0, 2, 1] : [0, 1, 2], p: number[] = [], u: number[] = [], m: number[] = [];
      for (const j of t) { _a.set(q[i + j * 3], q[i + j * 3 + 1], q[i + j * 3 + 2]).applyMatrix4(this.M); p.push(_a.x, _a.y, _a.z); u.push(o.uv?.[f * 6 + j * 2] ?? _a.x + _a.z, o.uv?.[f * 6 + j * 2 + 1] ?? _a.y); m.push(o.mep?.[f * 3 + j] ?? -1); }
      _b.set(p[3] - p[0], p[4] - p[1], p[5] - p[2]).cross(_d.set(p[6] - p[0], p[7] - p[1], p[8] - p[2])); if (_b.length() < 1e-9) continue;
      if (o.mem !== undefined) for (let j = 0; j < 9; j += 3) { const k = khoa(p, j), l = ke.get(k); if (l) l.push(F.length); else ke.set(k, [F.length]); }
      F.push({ p, n: [_b.x, _b.y, _b.z], f, u, m });
    }
    for (const t of F) {
      const L = Math.hypot(...t.n), ny = t.n[1] / L, ma = mau(t.f, ny), hex = ma % 0x1000000, nong = Math.floor(ma / 0x1000000) / 10; _c.setHex(hex);
      const lem = this.sang || nong || o.mem !== undefined ? 0 : (so(t.f, id, 3) - 0.5) * 2 * this.lem, mat = o.mem === undefined ? hex : mau(t.f, 0), kieu = bang.get(mat < 0x1000000 ? mat : hex) ?? (o.mem === undefined ? 5 : 0);   // mặt phẳng không khai là đá, giáp (5: có vết sứt), mặt cong là da (0); một khối cong chỉ một kiểu vân (lấy ở sườn), không đổi vân giữa lưng và bụng
      for (let j = 0; j < 9; j += 3) {
        _n.set(t.n[0], t.n[1], t.n[2]);
        if (o.mem !== undefined) { _n.set(0, 0, 0); for (const g of ke.get(khoa(t.p, j))!) { const w = F[g].n, d = (w[0] * t.n[0] + w[1] * t.n[1] + w[2] * t.n[2]) / (Math.hypot(...w) * L); if (d > o.mem) _n.add(_p.set(w[0], w[1], w[2])); } }
        // Mặt cong: màu lưng, sườn, bụng lấy theo từng đỉnh nên chuyển đều, không lộ mảng tam giác
        _n.normalize(); if (o.mem !== undefined && !nong) { const m = mau(t.f, _n.y); _c.setHex(m < 0x1000000 ? m : hex); }
        const k = this.sang ? 1 - so(t.f, id) * 0.12 : nong ? 1 : (1 + lem) * (0.74 + 0.36 * (_n.y * 0.5 + 0.5));
        this.P.push(t.p[j], t.p[j + 1], t.p[j + 2]); this.N.push(_n.x, _n.y, _n.z); this.C.push(_c.r * k, _c.g * k, _c.b * k); this.U.push(t.u[(j / 3) * 2], t.u[(j / 3) * 2 + 1], kieu, nong); this.Me.push(t.m[j / 3]);
      }
    }
    return this;
  }
  /** Khối đẽo đi qua các vòng, hai đầu bịt kín. Dùng cho thân, đùi, đầu, sừng, đuôi. */
  khoi(mau: Mau, vong: Vong[], o: Net = {}): this {
    const n = o.n ?? 7, meo = o.meo ?? 0.05, id = this.id, ds = o.min ? muot(vong, o.min) : vong, N = ds.length, R: THREE.Vector3[][] = [];
    const ngang = V(o.ngang ?? [1, 0, 0]), t = new THREE.Vector3(), w = new THREE.Vector3(), h = new THREE.Vector3();
    // Cạnh ở góc 90° luôn là lưng (khối nằm) hoặc mặt trước (khối đứng), giữ một chiều suốt khối để không xoắn.
    t.set(ds[N - 1][0] - ds[0][0], ds[N - 1][1] - ds[0][1], ds[N - 1][2] - ds[0][2]).normalize(); w.copy(ngang).addScaledVector(t, -t.dot(ngang)).normalize(); h.crossVectors(w, t);
    const chieu = Math.abs(h.y) > 0.5 ? Math.sign(h.y) : h.z > 0 ? -1 : 1;
    for (let i = 0; i < N; i++) {
      const a = ds[Math.max(0, i - 1)], b = ds[Math.min(N - 1, i + 1)], c = ds[i]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      w.copy(ngang).addScaledVector(t, -t.dot(ngang)); if (w.lengthSq() < 0.02) w.set(0, 0, 1).addScaledVector(t, -t.z); w.normalize(); h.crossVectors(w, t).normalize().multiplyScalar(chieu);
      R.push(Array.from({ length: n }, (_, k) => {
        const g = (k / n) * PI2 + (o.lech ?? 0), e = (o.he?.[k] ?? 1) * (1 + (so(i, k, id) - 0.5) * 2 * meo);
        return new THREE.Vector3(c[0], c[1], c[2]).addScaledVector(w, Math.cos(g) * c[3] * e).addScaledVector(h, Math.sin(g) * (c[4] ?? c[3]) * e);
      }));
    }
    const q: number[] = [], T: number[] = [], K: number[] = [], U: number[] = [], dai = [0], cv = (Math.max(...ds.map((d) => (d[3] + (d[4] ?? d[3])) / 2)) * PI2) / n; for (let i = 1; i < N; i++) dai.push(dai[i - 1] + Math.hypot(ds[i][0] - ds[i - 1][0], ds[i][1] - ds[i - 1][1], ds[i][2] - ds[i - 1][2]));
    const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, s: number, k: number, u: number[]) => { q.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); T.push(s); K.push(k); U.push(...u); };
    const nhon = (i: number) => ds[i][3] < 0.004, tam = (i: number) => new THREE.Vector3(ds[i][0], ds[i][1], ds[i][2]);
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, s = (i + 0.5) / (N - 1), A = R[i][k], B = R[i][j], C = R[i + 1][k], D = R[i + 1][j], a = [k * cv, dai[i]], b = [k * cv + cv, dai[i]], c = [k * cv, dai[i + 1]], d = [k * cv + cv, dai[i + 1]];
      if (nhon(i + 1)) tri(A, B, tam(i + 1), s, k, [...a, ...b, ...c]); else if (nhon(i)) tri(tam(i), D, C, s, k, [...a, ...d, ...c]); else if ((k + i) % 2) { tri(A, B, C, s, k, [...a, ...b, ...c]); tri(C, B, D, s, k, [...c, ...b, ...d]); } else { tri(A, B, D, s, k, [...a, ...b, ...d]); tri(A, D, C, s, k, [...a, ...d, ...c]); }
    }
    for (const [i, x] of [[0, 1], [N - 1, 0]] as const) if (!nhon(i)) { const c = tam(i); for (let k = 0; k < n; k++) { const a = R[i][k], b = R[i][(k + 1) % n]; const u = [k * cv, 0, k * cv + cv, 0, k * cv, cv]; if (x) tri(b, a, c, 0, k, u); else tri(a, b, c, 1, k, u); } }
    return this.xong(q, typeof mau === 'number' ? () => mau : (f, ny) => mau(T[f], ny, K[f]), { uv: U, mem: n < 5 || o.phang ? undefined : Math.min(0.55, Math.cos(PI2 / n) - 0.1) });
  }
  /** Ống thon theo đường cong (dây, đuôi, cổ). */
  ong(mau: Mau, pts: XYZ[], r0: number, r1: number, n = 5, min = 2, meo = 0.03) { const L = pts.length - 1; return this.khoi(mau, pts.map((p, i) => [...p, r0 + (r1 - r0) * (i / L)] as Vong), { n, min, meo }); }
  /** Sừng, gai, nanh, vuốt: gốc to, ngọn nhọn, theo đường cong. */
  gai(mau: Mau, pts: XYZ[], r: number, n = 5, min = 1) { const L = pts.length - 1; return this.khoi(mau, pts.map((p, i) => [...p, i === L ? 0 : r * (1 - (i / L) * 0.72)] as Vong), { n, min, meo: 0.04 }); }
  /** Phiến giáp than: sáu cạnh sứt, viền vát sáng, sống giữa gồ; `doc` là vectơ từ gốc tới mũi phiến, `ra` hướng lật ra ngoài. */
  vay(mau: number, vien: number, at: XYZ, doc: XYZ, ra: XYZ, rong: number, day: number, sut = 0.16): this {
    const n = V(ra).normalize(), d = V(doc), u = d.clone().cross(n).normalize(), p = V(at), id = this.id; n.crossVectors(u, d).normalize(); if (n.dot(_n.set(...ra)) < 0) n.negate();
    const ngoai = [[-0.4, 0], [-0.52, 0.52], [-0.2, 0.9], [0.06, 1.04], [0.46, 0.66], [0.42, 0]].map(([x, y], i) => p.clone().addScaledVector(u, rong * (x + (so(i, id) - 0.5) * sut)).addScaledVector(d, y + (y ? (so(id, i, 4) - 0.5) * sut : 0)));
    const giua = p.clone().addScaledVector(d, 0.5).addScaledVector(n, day * 1.25), trong = ngoai.map((a) => a.clone().lerp(giua, 0.17).addScaledVector(n, day * 0.35)), day0 = p.clone().addScaledVector(d, 0.45).addScaledVector(n, -day);
    const q: number[] = [], K: number[] = [], U: number[] = [], E: number[] = [], tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, k: number, e: number[]) => { q.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); K.push(k); E.push(...e); for (const w of [a, b, c]) { _s.subVectors(w, p); U.push(_s.dot(u), _s.dot(d) / d.length()); } };
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri(giua, trong[j], trong[i], 0, [1, 0.16, 0.16]); tri(trong[i], trong[j], ngoai[i], 1, [0.16, 0.16, 0]); tri(ngoai[i], trong[j], ngoai[j], 1, [0, 0.16, 0]); tri(day0, ngoai[i], ngoai[j], 2, [-1, -1, -1]); }
    const toi = mau >= 0x1000000 ? 0x17161b : _c.setHex(mau).multiplyScalar(0.42).getHex(); return this.xong(q, (f) => [mau, vien, toi][K[f]], { uv: U, mep: E });
  }
  /**
   * Lợp phiến giáp như ngói lên mặt một {@link khoi} (cùng dãy vòng, cùng `ngang`). `hang` hàng từ t = `tu` tới `den`, mỗi hàng `cot` phiến trải từ góc `goc[0]` tới `goc[1]`
   * (90° là lưng hoặc mặt trước). `xuoi`: 1 mũi phiến chỉ về cuối khối, −1 về đầu khối.
   */
  ngoi(vong: Vong[], o: { hang: number; cot: number; tu: number; den: number; goc: [number, number]; dai: number; rong: number; day: number; mau: number[]; vien: number; xuoi?: 1 | -1; venh?: number; ngang?: XYZ }): this {
    const N = vong.length - 1, ng = V(o.ngang ?? [1, 0, 0]), t = new THREE.Vector3(vong[N][0] - vong[0][0], vong[N][1] - vong[0][1], vong[N][2] - vong[0][2]).normalize(), w = ng.clone().addScaledVector(t, -t.dot(ng)).normalize(), h = new THREE.Vector3().crossVectors(w, t), chieu = Math.abs(h.y) > 0.5 ? Math.sign(h.y) : h.z > 0 ? -1 : 1, s = o.xuoi ?? 1;
    for (let r = 0; r < o.hang; r++) for (let i = 0; i < o.cot; i++) {
      const u = (o.tu + ((o.den - o.tu) * r) / Math.max(1, o.hang - 1)) * N, j = Math.min(N - 1, Math.floor(u)), f = u - j, a = vong[j], b = vong[j + 1], g = ((o.goc[0] + ((o.goc[1] - o.goc[0]) * (i + (r % 2) * 0.5 + 0.25)) / o.cot) * Math.PI) / 180, c = Math.cos(g), sn = Math.sin(g);
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); w.copy(ng).addScaledVector(t, -t.dot(ng)).normalize(); h.crossVectors(w, t).normalize().multiplyScalar(chieu);
      const rx = a[3] + (b[3] - a[3]) * f, ry = (a[4] ?? a[3]) * (1 - f) + (b[4] ?? b[3]) * f, n = w.clone().multiplyScalar(c / rx).addScaledVector(h, sn / ry).normalize(), p = new THREE.Vector3(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f).addScaledVector(w, c * rx * 0.96).addScaledVector(h, sn * ry * 0.96), dg = ((b[3] - a[3]) * c * c + ((b[4] ?? b[3]) - (a[4] ?? a[3])) * sn * sn) / Math.max(0.05, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
      const d = t.clone().multiplyScalar(s * o.dai).addScaledVector(n, s * o.dai * dg + (o.venh ?? 0.12) * o.dai); this.vay(o.mau[(i * 2 + r) % o.mau.length], o.vien, [p.x, p.y, p.z], [d.x, d.y, d.z], [n.x, n.y, n.z], o.rong, o.day);
    }
    return this;
  }
  /** Phiến phẳng cắt theo hình (lưỡi, vây, cánh, vải). `cong`: độ võng z theo (x, y); `vat`: phần vát mép 0…0,4 (mép mỏng, giữa dày). */
  phien(mau: number, vien: number, hinh: [number, number][], day: number, o: { at?: XYZ; rot?: XYZ; cong?: (x: number, y: number) => number; vat?: number } = {}): this {
    const f = () => {
      const pts = hinh.map(([x, y]) => new THREE.Vector2(x, y)), cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length, L = pts.length, z = o.cong ?? (() => 0), vat = o.vat ?? 0;
      const mat = THREE.ShapeUtils.triangulateShape(pts, []), q: number[] = [], K: number[] = [], U: number[] = [];
      const v = (i: number, s: number, l: number) => { const x = pts[i].x + (cx - pts[i].x) * l, y = pts[i].y + (cy - pts[i].y) * l; return [x, y, z(x, y) + s] as const; };
      const tri = (a: readonly number[], b: readonly number[], c: readonly number[], k: number) => { q.push(...a, ...b, ...c); K.push(k); U.push(a[0], a[1], b[0], b[1], c[0], c[1]); };
      const cw = THREE.ShapeUtils.area(pts) < 0;
      for (const [a, b, c] of mat) { const [p, r] = cw ? [c, a] : [a, c]; tri(v(p, day / 2, vat), v(b, day / 2, vat), v(r, day / 2, vat), 0); tri(v(r, -day / 2, vat), v(b, -day / 2, vat), v(p, -day / 2, vat), 0); }
      for (let i = 0; i < L; i++) {
        const j = (i + 1) % L, [a, b] = cw ? [j, i] : [i, j];
        if (vat) for (const s of [1, -1]) { const A = v(a, 0, 0), B = v(b, 0, 0), C = v(b, (s * day) / 2, vat), D = v(a, (s * day) / 2, vat); if (s > 0) { tri(A, B, C, 1); tri(A, C, D, 1); } else { tri(B, A, D, 1); tri(B, D, C, 1); } }
        else { const A = v(a, -day / 2, 0), B = v(b, -day / 2, 0), C = v(b, day / 2, 0), D = v(a, day / 2, 0); tri(A, B, C, 1); tri(A, C, D, 1); }
      }
      this.xong(q, (i) => (K[i] ? vien : mau), { uv: U });
    };
    return this.dat(o.at ?? [0, 0, 0], o.rot ?? [0, 0, 0], 1, f);
  }
  /** Khối tiện quanh trục Y: chuông, đèn, bình, mũ. `hinh`: các điểm [bán kính, cao]; hở hai đầu thì bịt phẳng. */
  tien(mau: Mau, hinh: [number, number][], n = 10, at: XYZ = [0, 0, 0], rot: XYZ = [0, 0, 0], meo = 0): this {
    return this.dat(at, rot, 1, () => {
      const id = this.id, N = hinh.length, q: number[] = [], T: number[] = [], K: number[] = [], U: number[] = [], cv = (Math.max(...hinh.map((h) => h[0])) * PI2) / n, dai = [0]; for (let i = 1; i < N; i++) dai.push(dai[i - 1] + Math.hypot(hinh[i][0] - hinh[i - 1][0], hinh[i][1] - hinh[i - 1][1]));
      const v = (i: number, k: number) => { const [r, y] = hinh[i], a = ((k % n) / n) * PI2, e = r * (1 + (so(i, k % n, id) - 0.5) * 2 * meo); return [Math.sin(a) * e, y, Math.cos(a) * e]; };
      const tri = (a: number[], b: number[], c: number[], t: number, k: number, u: number[]) => { q.push(...a, ...b, ...c); T.push(t); K.push(k); U.push(...u); };
      for (let i = 0; i < N - 1; i++) for (let k = 0; k < n; k++) { const t = (i + 0.5) / (N - 1), A = v(i, k), B = v(i, k + 1), C = v(i + 1, k), D = v(i + 1, k + 1), a = [k * cv, dai[i]], b = [k * cv + cv, dai[i]], c = [k * cv, dai[i + 1]], d = [k * cv + cv, dai[i + 1]]; if (hinh[i][0] > 0.003) tri(A, B, D, t, k, [...a, ...b, ...d]); if (hinh[i + 1][0] > 0.003) tri(A, D, C, t, k, [...a, ...d, ...c]); }
      for (const [i, x] of [[0, 1], [N - 1, 0]] as const) if (hinh[i][0] > 0.003) for (let k = 0; k < n; k++) { const c = [0, hinh[i][1], 0], u = [k * cv, 0, k * cv + cv, 0, k * cv, cv]; if (x) tri(v(i, k + 1), v(i, k), c, 0, k, u); else tri(v(i, k), v(i, k + 1), c, 1, k, u); }
      this.xong(q, typeof mau === 'number' ? () => mau : (f, ny) => mau(T[f], ny, K[f]), { uv: U, mem: n < 5 ? undefined : n < 7 ? 0.62 : Math.min(0.62, Math.cos(PI2 / n) - 0.05) });
    });
  }
  /** Tấm vải / màng có nếp: lưới `nx`×`ny` ô theo hàm mặt cong (u ngang 0…1, v dọc 0…1), dày `day`, hai mặt. */
  vai(mau: Mau, nx: number, ny: number, f: (u: number, v: number) => XYZ, day = 0.02): this {
    const G = (u: number, v: number) => V(f(u, v)), A: THREE.Vector3[][] = [], B: THREE.Vector3[][] = [], d = 0.01;
    for (let j = 0; j <= ny; j++) { A.push([]); B.push([]); for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, p = G(u, v), n = G(Math.min(1, u + d), v).sub(G(Math.max(0, u - d), v)).cross(G(u, Math.min(1, v + d)).sub(G(u, Math.max(0, v - d)))).normalize().multiplyScalar(day / 2); A[j].push(p.clone().add(n)); B[j].push(p.sub(n)); } }
    let W = 0, H = 0; const m = Math.floor(ny / 2), g = Math.floor(nx / 2); for (let i = 0; i < nx; i++) W += A[m][i].distanceTo(A[m][i + 1]) / nx; for (let j = 0; j < ny; j++) H += A[j][g].distanceTo(A[j + 1][g]) / ny;
    const q: number[] = [], T: number[] = [], K: number[] = [], U: number[] = [], tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number, k: number, u: number[]) => { q.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); T.push(t); K.push(k); U.push(...u); };
    const o4 = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3, t: number, k: number, u: number[] = [0, 0, 0, 0, 0, 0, 0, 0]) => { tri(a, b, c, t, k, u.slice(0, 6)); tri(a, c, e, t, k, [u[0], u[1], u[4], u[5], u[6], u[7]]); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const t = (j + 0.5) / ny, x = i * W, y = j * H; o4(A[j][i], A[j][i + 1], A[j + 1][i + 1], A[j + 1][i], t, i, [x, y, x + W, y, x + W, y + H, x, y + H]); o4(B[j][i], B[j + 1][i], B[j + 1][i + 1], B[j][i + 1], t, i, [x, y, x, y + H, x + W, y + H, x + W, y]); }
    for (let i = 0; i < nx; i++) { o4(A[0][i + 1], A[0][i], B[0][i], B[0][i + 1], 0, i); o4(A[ny][i], A[ny][i + 1], B[ny][i + 1], B[ny][i], 1, i); }
    for (let j = 0; j < ny; j++) { const t = (j + 0.5) / ny; o4(A[j][0], A[j + 1][0], B[j + 1][0], B[j][0], t, 0); o4(A[j + 1][nx], A[j][nx], B[j][nx], B[j + 1][nx], t, nx); }
    return this.xong(q, typeof mau === 'number' ? () => mau : (i, ny_) => mau(T[i], ny_, K[i]), { uv: U, mem: 0.6 });
  }
  /** Vằn ôm sát mặt một {@link khoi} nằm trong mặt phẳng dọc (x = 0): tại `t` dọc khối, từ góc `g0` tới `g1` (độ, 90° là lưng / mặt trước), rộng `rong` (phần của khối), nhọn hai đầu. Một lớp mỏng, 2 tam giác mỗi đoạn. */
  van(mau: Mau, vong: Vong[], t: number, g0: number, g1: number, rong: number, o: { noi?: number; xeo?: number; nx?: number } = {}): this { const n = o.nx ?? 4; return this.khe(mau, vong, Array.from({ length: n + 1 }, (_, i) => [t + (o.xeo ?? 0) * Math.abs(i / n - 0.5) * 2, g0 + ((g1 - g0) * i) / n] as [number, number]), rong, o.noi); }
  /** Khe nứt chạy trên mặt khối qua các điểm [t dọc khối, góc độ]; `rong` theo phần của khối. Dùng với màu {@link nung} thì thành khe than hồng. */
  khe(mau: Mau, vong: Vong[], diem: [number, number][], rong: number, noi = 1.06): this {
    const L = diem.length - 1, q: number[] = [], T: number[] = [], mep = (i: number, s: number): XYZ => { const u = i / L, d = rong * 0.5 * (i === 0 || i === L ? 0.06 : 0.55 + 0.45 * Math.sin(Math.PI * u)), a = diem[Math.max(0, i - 1)], b = diem[Math.min(L, i + 1)], dt = b[0] - a[0], dg = (b[1] - a[1]) / 160, l = Math.hypot(dt, dg) || 1; return matKhoi(vong, diem[i][0] - (dg / l) * d * s, diem[i][1] + (dt / l) * d * s * 160, noi); };
    for (let i = 0; i < L; i++) {
      const a = mep(i, 1), b = mep(i, -1), c = mep(i + 1, 1), d = mep(i + 1, -1), tam = matKhoi(vong, diem[i][0], diem[i][1], 0);
      for (const [x, y, z] of [[a, b, d], [a, d, c]]) { _a.set(...x); _b.set(...y).sub(_a); _d.set(...z).sub(_a); const ra = _b.cross(_d).dot(_n.set(x[0] - tam[0], x[1] - tam[1], x[2] - tam[2])) > 0; q.push(...x, ...(ra ? y : z), ...(ra ? z : y)); T.push((i + 0.5) / L); }
    }
    return this.xong(q, typeof mau === 'number' ? () => mau : (f, ny) => mau(T[f], ny, Math.floor(f / 2)), { ho: true, mem: 0.3 });
  }
  /** Hộp; `vat` > 0 thì vát tám góc cho đỡ thô. */
  hop(mau: number, w: number, h: number, d: number, at: XYZ, rot: XYZ = [0, 0, 0], vat = 0, vien = mau): this {
    if (vat) return this.dat(at, rot, 1, () => { const x = w / 2, y = h / 2, v = vat; this.phien(mau, vien, [[-x + v, -y], [x - v, -y], [x, -y + v], [x, y - v], [x - v, y], [-x + v, y], [-x, y - v], [-x, -y + v]], d); });
    return this.nhan(new THREE.BoxGeometry(w, h, d), mau, at, rot);
  }
  /** Hòn: khối 20 mặt (chi tiết 0) hoặc 80 mặt (1), sứt nhẹ. */
  hon(mau: Mau, at: XYZ, scale: XYZ | number, rot: XYZ = [0, 0, 0], chia = 0, meo = 0.08): this { return this.nhan(new THREE.IcosahedronGeometry(1, chia), mau, at, rot, scale, meo); }
  /** Vòng xuyến (đai, khuyên). */
  vong(mau: Mau, r: number, day: number, at: XYZ, rot: XYZ = [0, 0, 0], n = 10, m = 4): this { return this.nhan(new THREE.TorusGeometry(r, day, m, n), mau, at, rot); }
  /** Trụ. */
  tru(mau: Mau, r0: number, r1: number, h: number, at: XYZ, rot: XYZ = [0, 0, 0], n = 8): this { return this.tien(mau, [[r0, -h / 2], [r1, h / 2]], n, at, rot); }
  /** Xích: mắt xích đan vuông góc dọc các điểm. `r`: nửa bề ngang mắt. */
  xich(mau: number, pts: XYZ[], r: number, dayTron = r * 0.3): this {
    const c = new THREE.CatmullRomCurve3(pts.map(V)), L = c.getLength(), N = Math.max(1, Math.round(L / (r * 2.3))), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < N; i++) { c.getPointAt((i + 0.5) / N, _p); const at: XYZ = [_p.x, _p.y, _p.z]; c.getTangentAt((i + 0.5) / N, _d); e.setFromQuaternion(q.setFromUnitVectors(_n.set(0, 1, 0), _d)); this.dat(at, [e.x, e.y, e.z], 1, () => this.dat([0, 0, 0], [0, (i % 2) * (Math.PI / 2), 0], [1, 1.5, 1], () => this.vong(mau, r, dayTron, [0, 0, 0], [0, 0, 0], 6, 3))); }
    return this;
  }
  /** Nhận hình học kín của three. */
  nhan(g: THREE.BufferGeometry, mau: Mau, at: XYZ = [0, 0, 0], rot: XYZ = [0, 0, 0], scale: XYZ | number = 1, meo = 0): this {
    const id = this.id, o = g.index ? g.toNonIndexed() : g, a = o.attributes.position.array, q: number[] = [];
    for (let i = 0; i < a.length; i += 3) { const k = meo ? 1 + (so(Math.round(a[i] * 40), Math.round(a[i + 1] * 40), Math.round(a[i + 2] * 40) + id) - 0.5) * 2 * meo : 1; q.push(a[i] * k, a[i + 1] * k, a[i + 2] * k); }
    g.dispose(); if (o !== g) o.dispose();
    const hop = g.type === 'BoxGeometry'; return this.dat(at, rot, scale, () => { this.xong(q, typeof mau === 'number' ? () => mau : (f, ny) => mau(0, ny, f), hop ? {} : { mem: 0.5 }); });
  }
  /** Xuất lưới. */
  luoi(m: THREE.Material): THREE.Mesh {
    const lit = !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial; let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    if (lit) { g.setAttribute('khac', new THREE.Float32BufferAttribute(this.U, 4)); g.setAttribute('mep', new THREE.Float32BufferAttribute(this.Me, 1)); }
    g = muotLuoi(g); if (!lit) g.deleteAttribute('normal'); const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = lit; o.userData.noBulletHoles = true; return o;
  }
}
/** Chia nhỏ dãy vòng theo đường cong mượt. */
function muot(v: Vong[], k: number): Vong[] {
  if (k < 2 || v.length < 3) return v;
  const c = new THREE.CatmullRomCurve3(v.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), N = (v.length - 1) * k, out: Vong[] = [];
  for (let i = 0; i <= N; i++) { const j = Math.min(v.length - 2, Math.floor(i / k)), f = i / k - j, p = c.getPoint(i / N), a = v[j], b = v[j + 1]; out.push([p.x, p.y, p.z, a[3] + (b[3] - a[3]) * f, (a[4] ?? a[3]) * (1 - f) + (b[4] ?? b[3]) * f]); }
  return out;
}
/** Điểm trên mặt một khối có trục nằm trong mặt phẳng x = 0: `t` dọc khối 0…1, `goc` độ (0 phải, 90 lưng / mặt trước), `noi` phóng ra ngoài (0: tâm). */
export function matKhoi(v: Vong[], t: number, goc: number, noi = 1): XYZ {
  const N = v.length - 1, u = kep(t) * N, j = Math.min(N - 1, Math.floor(u)), f = u - j, a = v[j], b = v[j + 1], y = b[1] - a[1], z = b[2] - a[2], L = Math.hypot(y, z), g = (goc * Math.PI) / 180;
  const Y = v[N][1] - v[0][1], Z = v[N][2] - v[0][2], s = Math.abs(Z) > 0.5 * Math.hypot(Y, Z) ? Math.sign(-Z) : Y > 0 ? -1 : 1;
  const r = (a[3] + (b[3] - a[3]) * f) * noi, h = ((a[4] ?? a[3]) * (1 - f) + (b[4] ?? b[3]) * f) * noi * Math.sin(g) * s;
  return [a[0] + (b[0] - a[0]) * f + Math.cos(g) * r, a[1] + y * f - (z / L) * h, a[2] + z * f + (y / L) * h];
}
/** Vật liệu thân quái (một vật liệu cho mọi mặt; loại mặt lấy theo {@link Chat}). */
export const DA = chatLieu, THEP = chatLieu, UOT = chatLieu;
/** Nhóm khớp đặt tại `at`. */
export function khop(at: XYZ, ...con: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); g.position.set(...at); g.add(...con); return g; }

// ───────────────────────── 2. Tư thế và khớp ─────────────────────────

/** Tư thế đã tính sẵn cho một khung hình (dùng lại một đối tượng, không cấp phát). */
export interface The {
  t: number; /** 0…1 đang chạy. */ r: number; /** Vòng bước chân. */ g: number;
  /** Mức lấy đà đòn đặc biệt 0…1 (còn giữ lúc bắt đầu bung). */ w: number; /** Tiến độ báo đòn thô 0…1. */ w0: number; /** Mức bung đòn 0…1. */ h: number;
  /** Vung đòn thường: kéo về −1, đánh ra 1. */ a: number; /** Choáng 0…1 và nhịp lảo đảo −1…1 (đã nhân độ choáng). */ s: number; lao: number;
  /** Đổ 0…1 và phần còn sống 1 − d. */ d: number; o: number; /** Nhịp thở −1…1. */ b: number; /** Rung khi dồn lực (nhỏ dần khi hết). */ rung: number;
}
const E: The = { t: 0, r: 0, g: 0, w: 0, w0: 0, h: 0, a: 0, s: 0, lao: 0, d: 0, o: 1, b: 0, rung: 0 };
export const kep = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** Bậc mượt từ a tới b. */
export const mem = (a: number, b: number, x: number) => { const k = kep((x - a) / (b - a)); return k * k * (3 - 2 * k); };
function tinh(p: MobPose): The {
  const u = 1 - p.strike, no = p.strike > 0, o = 1 - p.dead;
  E.t = p.t + p.seed * 9; E.g = p.gait; E.r = kep(p.speed / 1.2) * o; E.w0 = p.wind;
  E.w = Math.max(mem(0, 0.45, p.wind), no ? 1 - mem(0, 0.16, u) : 0) * o; E.h = (no ? mem(0.02, 0.18, u) * (1 - mem(0.42, 1, u)) : 0) * o;
  E.a = (p.swing <= 0 ? 0 : p.swing < SWING.go ? -mem(0, SWING.back, p.swing) : p.swing < SWING.hold ? -1 + 2 * mem(SWING.go, 1, p.swing) : 1 - mem(SWING.hold, SWING.end, p.swing)) * o;
  E.s = p.stun * o; E.lao = Math.sin(E.t * 7.5) * E.s; E.d = p.dead; E.o = o; E.b = Math.sin(E.t * 2.1) * o; E.rung = Math.sin(E.t * 47) * p.wind * o;
  return E;
}

/** Chân hai khúc: số đo để vừa nặn vừa tính khớp. Đế chân ở khoảng `L2` dưới gối. */
export interface Chan {
  /** Hông lúc đứng, điểm đặt chân x, z. */ hong: THREE.Vector3; x: number; z: number; L1: number; L2: number;
  /** 1: gối gập về trước (chân người, chân sau thú); −1: gập ra sau (chân trước thú). */ goi: 1 | -1;
  /** Mũi, gót tính từ tâm đế. */ mui: number; got: number; /** Độ cao gốc của khớp thân lúc đứng. */ cao: number; /** Độ nghiêng bàn chân lúc nặn để đế phẳng khi đứng. */ bu: number; /** Độ nghiêng ngang của bàn chân lúc nặn (chân choãi) để đế phẳng. */ ngh: number;
}
const _k = { h: 0, g: 0, z: 0 };
function giai(L1: number, L2: number, dx: number, dy: number, dz: number, goi: number) {
  const D = kep(Math.hypot(dx, dy, dz), Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.999), p = Math.asin(kep(-dz / D, -1, 1));
  const al = Math.acos(kep((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), K = Math.acos(kep((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
  _k.h = p + goi * al; _k.g = -goi * (Math.PI - K); _k.z = Math.atan2(dx, -dy);
}
export function chan(hong: XYZ, dat: [number, number], L1: number, L2: number, goi: 1 | -1, mui: number, got: number, cao = 0): Chan {
  giai(L1, L2, dat[0] - hong[0], -hong[1], dat[1] - hong[2], goi);
  return { hong: V(hong).setY(hong[1] - cao), cao, x: dat[0], z: dat[1], L1, L2, goi, mui, got, bu: -(_k.h + _k.g), ngh: -_k.z };
}
/** Đổi bên trái ↔ phải. */
export const guong = (c: Chan): Chan => ({ ...c, hong: new THREE.Vector3(-c.hong.x, c.hong.y, c.hong.z), x: -c.x });
/** Chu kỳ bước: chân trụ lùi đều (đứng yên trên đất), chân đưa nhấc lên quay về trước. Ghi vào {@link B}. */
export const B = { z: 0, y: 0 };
export function buoc(ph: number, tru = 0.5) { const f = ph - Math.floor(ph); if (f < tru) { B.z = -1 + (2 * f) / tru; B.y = 0; } else { const u = (f - tru) / (1 - tru), k = u * u * (3 - 2 * u); B.z = 1 - 2 * k; B.y = Math.sin(Math.PI * u); } }
/**
 * Đặt một chân hai khúc. `than`: khớp thân (hông đi theo thân), `ph`: pha bước, `A`: nửa sải (m), `nhac`: độ nhấc (m), `dx dz`: lệch thêm điểm đặt, `co`: co chân lên (m).
 * Đế luôn vừa chạm y = 0 khi trụ, kể cả lúc bàn chân nghiêng.
 */
export function dungChan(dui: THREE.Object3D, cang: THREE.Object3D, c: Chan, than: THREE.Object3D, e: The, ph: number, A: number, nhac: number, dz = 0, co = 0, dx = 0, tru = 0.55) {
  than.updateMatrix(); dui.position.copy(c.hong).applyMatrix4(than.matrix); buoc(ph, tru);
  const z = c.z + B.z * A * e.r + dz - dui.position.z, x = c.x + dx - dui.position.x; let de = 0;
  // Nâng cổ chân đúng bằng phần mũi / gót thò xuống khi bàn chân nghiêng (lặp có giảm chấn, hội tụ nhanh).
  for (let i = 0; ; i++) { giai(c.L1, c.L2, x, B.y * nhac * e.r + co + de - dui.position.y, z, c.goi); if (i === 7) break; const s = Math.sin(_k.h + _k.g + c.bu); de += (-Math.min(c.mui * s, -c.got * s) - de) * 0.6; }
  dui.rotation.set(_k.h, 0, _k.z, 'ZXY'); cang.rotation.set(_k.g, 0, 0);
}
/** Chân một khúc (quái nhỏ): xoay ở hông, hông tự nâng hạ cho đế chạm đất. `L`: cao hông, `mui`/`got`: đế. */
export function dungChanDon(o: THREE.Object3D, x: number, L: number, z: number, e: The, ph: number, A: number, nhac: number, mui: number, got: number, dz = 0, co = 0, tru = 0.45) {
  buoc(ph, tru); const g = Math.asin(kep(-(B.z * A * e.r + dz) / L, -0.9, 0.9)), s = Math.sin(g);
  o.position.set(x, L * Math.cos(g) - Math.min(mui * s, -got * s) + B.y * nhac * e.r + co, z); o.rotation.set(g, 0, 0);
}
/**
 * Chân xô: một lưới chứa mọi chân cùng pha (chéo nhau, hay cả cụm chân bọ). Gốc chân ở độ cao `hy` đứng yên trong thân, đế trượt song song mặt đất
 * nên đế luôn phẳng, đúng y = 0 và không trượt; ít lưới hơn hẳn chân có khớp. `dz`: đặt chân lệch thêm, `co`: co cả cụm lên, `ep`: ép vào thân (lúc nằm nghiêng).
 */
export function xoChan(o: THREE.Object3D, hy: number, ph: number, A: number, nhac: number, e: The, dz = 0, co = 0, tru = 0.5, ep = 0) {
  buoc(ph, tru); const z = B.z * A * e.r + dz, y = B.y * nhac * e.r + co;
  o.matrixAutoUpdate = false; o.matrix.set(1 - ep, 0, 0, 0, 0, 1 - y / hy, 0, y, 0, -z / hy, 1, z, 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true;
}

type Nut = MobNodes & { nga: THREE.Object3D };
/** Bản nặn của một loài: các khối gắn vào `goc` (nhóm sẽ đổ khi chết) và các khớp có tên. */
export interface Mau3D { goc: THREE.Object3D[]; nodes: MobNodes }
export interface Loai {
  /** Màu nhấn của loài (tia lửa, sáng). */ mau: number; /** Mặt của từng màu. */ chat?: Chat;
  nan(sang: THREE.MeshBasicMaterial): Mau3D;
  dong(n: MobNodes, e: The, p: MobPose): void;
  /** Đổ về bên nào (1 phải, −1 trái) và nằm nghiêng tới góc nào (rad). */ do?: number; goc?: number; /** Phóng cả con (đế vẫn ở y = 0). */ to?: number;
  /** Độ sáng: lúc thường, lúc báo đòn đầy. */ sang?: [number, number];
  /**
   * Cú gục riêng, thay cho đổ nghiêng kiểu chung (cần cả `down`). `guc` đặt thân và đầu cho phần `k` 0…1, ngã lệch bên `s` (1 phải, −1 trái), trả về độ cao còn bay (m);
   * khung hạ thân cho các khớp đỡ (`down.on`) vừa chạm đất rồi gọi `buong` đặt tay chân, `dat`: cao độ mặt đất trong hệ của con vật; `sau`: việc cuối cùng (kéo dây).
   */
  guc?(n: MobNodes, k: number, s: 1 | -1): number; buong?(n: MobNodes, k: number, s: 1 | -1, dat: number): void; sau?(n: MobNodes): void; down?: Down;
}
/** Thế đã chụp của một khớp. */
interface The0 { p: THREE.Vector3; q: THREE.Quaternion; /** Bộ ba góc xoay gốc: có khớp chỉ được đặt lại một trục mỗi khung. */ r: THREE.Euler; s: THREE.Vector3; m: THREE.Matrix4 | null }
const chup = (n: MobNodes, to: Record<string, The0>) => { for (const k in n) { const o = n[k], v = to[k] ??= { p: new THREE.Vector3(), q: new THREE.Quaternion(), r: new THREE.Euler(), s: new THREE.Vector3(), m: null }; v.p.copy(o.position); v.q.copy(o.quaternion); v.r.copy(o.rotation); v.s.copy(o.scale); v.m = o.matrixAutoUpdate ? null : (v.m ?? new THREE.Matrix4()).copy(o.matrix); } };
const veNghi = (n: MobNodes, from: Record<string, The0>) => { for (const k in from) { const o = n[k], v = from[k]; o.position.copy(v.p); o.rotation.copy(v.r); o.scale.copy(v.s); } };
/** Nối thế cũ `a` sang thế đang có, `w` 0…1. */
const noi = (n: MobNodes, a: Record<string, The0>, w: number) => {
  for (const k in a) { const o = n[k], v = a[k]; if (v.m && !o.matrixAutoUpdate) { const e = o.matrix.elements, f = v.m.elements; for (let i = 0; i < 16; i++) e[i] = f[i] + (e[i] - f[i]) * w; o.matrixWorldNeedsUpdate = true; } else { _q.copy(v.q).slerp(o.quaternion, w); o.quaternion.copy(_q); o.position.lerpVectors(v.p, o.position, w); o.scale.lerpVectors(v.s, o.scale, w); } }
};
/** Độ nóng còn lại của mắt, than, khe lửa khi đã chết. */
const NGUOI = 0.1;
/** Bản nguội của một lưới: dùng chung mọi thuộc tính, chỉ hạ độ nóng của màu tự sáng. Lưới không có màu tự sáng: null. */
function nguoi(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const a = g.attributes.khac; if (!a) return null; let co = false; for (let i = 0; i < a.count && !co; i++) co = a.getW(i) > 0.05; if (!co) return null;
  const c = new THREE.BufferGeometry(), b = a.clone(); for (let i = 0; i < b.count; i++) if (b.getW(i) > 0.05) b.setW(i, Math.max(0.06, b.getW(i) * NGUOI));
  for (const k in g.attributes) c.setAttribute(k, k === 'khac' ? b : g.attributes[k]); c.setIndex(g.index); g.computeBoundingSphere(); c.boundingSphere = g.boundingSphere!.clone(); if (g.boundingBox) c.boundingBox = g.boundingBox.clone(); return c;
}
const TINH: The = { t: 0, r: 0, g: 0, w: 0, w0: 0, h: 0, a: 0, s: 0, lao: 0, d: 0, o: 0, b: 0, rung: 0 };
const BAC = 40;
/** Ghép một loài thành {@link SpeciesDef}: khuôn nặn một lần, mỗi con là bản chép dùng chung lưới, riêng vật liệu sáng. */
export function loai(l: Loai): SpeciesDef {
  let khuon: { root: THREE.Group; glow: THREE.MeshBasicMaterial; nodes: Nut } | null = null;
  const [thuong, bao] = l.sang ?? [1.25, 3.4], ben = l.do ?? 1, nam = l.goc ?? 1.5;
  // ── Cú gục riêng ──
  const nghi: Record<string, The0> = {}, song: Record<string, The0> = {}, lanh = new Map<THREE.BufferGeometry, THREE.BufferGeometry>(), am = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  let lun: [number[], number[]] | null = null;
  const tatLua = (n: MobNodes, tat: boolean) => { const u = n.nga.userData; if (!!u.tat === tat) return; u.tat = tat; const doi = tat ? lanh : am; n.nga.traverse((o) => { const m = o as THREE.Mesh, c = m.isMesh && doi.get(m.geometry); if (c) m.geometry = c; }); };
  const gucRieng = (n: MobNodes, p: MobPose) => {
    const D = l.down!, k = p.dead, s = p.seed < 0.5 ? 1 : -1, w = mem(0, 0.14, k), f = n.nga;
    veNghi(n, nghi); if (w < 1) { l.dong(n, tinh({ ...p, dead: 0 }), p); chup(n, song); veNghi(n, nghi); }
    l.dong(n, TINH, p); const air = l.guc!(n, k, s); f.position.y = 0; f.rotation.set(0, 0, 0);
    if (lun) {
      const c = lun[s > 0 ? 0 : 1], x = k * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x)), len = c[i] + (c[i + 1] - c[i]) * (x - i);
      // Lún thì nâng ngay; còn hở thì rơi nhanh dần cho tới lúc chạm đất
      f.position.y = air + (len < 0 ? len * plunge(k, D.from, D.hit) : len); l.buong?.(n, k, s, -f.position.y / f.scale.y);
    }
    if (w < 1) noi(n, song, w); l.sau?.(n);
  };
  const animate = (n: MobNodes, p: MobPose, g: THREE.MeshBasicMaterial) => {
    if (l.guc && l.down) {
      tatLua(n, p.dead > 0.4);
      if (p.dead > 0) { n.nga.userData.guc = true; gucRieng(n, p); const e = tinh(p); g.color.setScalar((thuong + (bao - thuong) * p.wind) * e.o * e.o + 0.04 * e.d); return; }
      if (n.nga.userData.guc) { n.nga.userData.guc = false; veNghi(n, nghi); }
    }
    const e = tinh(p), f = n.nga, d = e.d, roi = d < 0.8 ? (d / 0.8) ** 2.2 : 1 - Math.sin((d - 0.8) * 5 * Math.PI) * 0.035 * (1 - d) * 5;
    f.rotation.z = -ben * nam * roi + e.lao * 0.1; f.rotation.x = e.s * Math.cos(e.t * 5.3) * 0.05;
    f.position.y = 0; const c = f.userData.nang as number[] | undefined; if (d > 0 && c) { const x = d * BAC, i = Math.min(BAC - 1, Math.floor(x)); f.position.y = c[i] + (c[i + 1] - c[i]) * (x - i); }
    l.dong(n, e, p);
    const chop = e.s ? 0.55 + 0.45 * Math.sin(e.t * 31) : 1;
    g.color.setScalar(((thuong + e.b * 0.12 + (bao - thuong) * Math.max(p.wind, 0) * (0.86 + 0.14 * Math.sin(e.t * 26)) + e.h * 1.6) * chop * (1 - e.s * 0.35)) * e.o * e.o + 0.04 * d);
  };
  const lam = () => {
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); glow.name = 'light'; glow.userData.hex = l.mau;
    datBang(l.chat); const { goc, nodes } = l.nan(glow), nga = khop([0, 0, 0], ...goc);
    nga.scale.setScalar(l.to ?? 1); const root = new THREE.Group(); root.add(nga); khuon = { root, glow, nodes: { ...nodes, nga } };
    if (l.guc && l.down) {
      chup(khuon.nodes, nghi); for (const k in nghi) nghi[k].m = null;
      root.traverse((o) => { const m = o as THREE.Mesh, c = m.isMesh && m.material !== glow && !lanh.has(m.geometry) ? nguoi(m.geometry) : null; if (c) { lanh.set(m.geometry, c); am.set(c, m.geometry); } });
      const N = 48, P: MobPose = { t: 0, seed: 0, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, stun: 0, dead: 0 }, nut = khuon.nodes, on = l.down.on.map((k) => nut[k]), rieng = new Set<THREE.Object3D>(Object.values(nut));
      const dem = (seed: number) => Array.from({ length: N + 1 }, (_, i) => { if (!i) return 0; P.seed = seed; P.dead = i / N; animate(nut, P, glow); return -thapKhop(root, on, rieng); });
      lun = [dem(0.2), dem(0.8)]; P.dead = 0; animate(nut, P, glow); veNghi(nut, nghi); return khuon;
    }
    // Đo thật bằng đỉnh lưới: ở mỗi nấc đổ phải nâng thân bao nhiêu để điểm thấp nhất vừa chạm đất.
    const P: MobPose = { t: 0, seed: 0, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, stun: 0, dead: 0 }, nang: number[] = [];
    for (let i = 0; i <= BAC; i++) { P.dead = i / BAC; nga.userData = {}; animate(khuon.nodes, P, glow); nang.push(-thap(root)); }
    nang[0] = 0; nga.userData.nang = nang; P.dead = 0; animate(khuon.nodes, P, glow);
    return khuon;
  };
  return {
    animate, down: l.down,
    build() {
      const k = khuon ?? lam(), map = new Map<THREE.Object3D, THREE.Object3D>(), g = k.glow.clone(); g.userData = { ...k.glow.userData };
      const chep = (o: THREE.Object3D): THREE.Object3D => { const c = o.clone(false), m = c as THREE.Mesh; if (m.isMesh && m.material === k.glow) m.material = g; map.set(o, c); for (const x of o.children) c.add(chep(x)); return c; };
      const root = chep(k.root) as THREE.Group; return { root, glow: g, nodes: Object.fromEntries(Object.entries(k.nodes).map(([a, o]) => [a, map.get(o)!])) };
    },
  };
}
/** Điểm thấp nhất của các khớp `on`, chỉ tính lưới gắn thẳng vào khớp, bỏ lưới tự nó là một khớp (`rieng`, như sợi dây) (m). */
function thapKhop(root: THREE.Object3D, on: THREE.Object3D[], rieng: Set<THREE.Object3D>): number {
  let y = Infinity; root.updateMatrixWorld(true);
  for (const k of on) for (const o of k.children) { const m = o as THREE.Mesh; if (!m.isMesh || rieng.has(m)) continue; const a = m.geometry.attributes.position, e = m.matrixWorld.elements; for (let i = 0; i < a.count; i++) y = Math.min(y, e[1] * a.getX(i) + e[5] * a.getY(i) + e[9] * a.getZ(i) + e[13]); }
  return y;
}
/** Điểm thấp nhất của mọi lưới (m). */
export function thap(root: THREE.Object3D): number {
  let y = Infinity; root.updateMatrixWorld(true);
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const a = m.geometry.attributes.position, e = m.matrixWorld.elements; for (let i = 0; i < a.count; i++) { const v = e[1] * a.getX(i) + e[5] * a.getY(i) + e[9] * a.getZ(i) + e[13]; if (v < y) y = v; } });
  return y;
}
/** Màu theo hướng mặt: lưng, sườn, bụng. */
export const bong = (lung: number, suon: number, bung: number): Mau => (_t, ny) => (ny > 0.42 ? lung : ny < -0.35 ? bung : suon);
/** Màu khoanh dọc khối: `n` khoanh xen kẽ hai màu. */
export const khoanh = (a: number, b: number, n: number): Mau => (t) => (Math.floor(t * n) % 2 ? b : a);
/** Bàn chân có vuốt, tâm đế ở gốc toạ độ, đế phẳng tại y = 0. `r`: nửa rộng, `dai`: dài tới mũi, `got`: dài gót, `cao`: cổ chân. */
export function banVuot(m: Nan, mau: number, vuot: number, r: number, dai: number, got: number, cao: number, so_ = 3) {
  m.khoi(mau, [[0, cao * 0.5, got, r * 0.6, cao * 0.5], [0, cao * 0.62, 0, r * 0.85, cao * 0.7], [0, cao * 0.36, -dai * 0.6, r, cao * 0.41]], { n: 6, meo: 0 });
  for (let i = 0; i < so_; i++) { const x = (i - (so_ - 1) / 2) * ((r * 2) / so_); m.gai(vuot, [[x, cao * 0.34, -dai * 0.5], [x * 1.12, cao * 0.42, -dai * 0.8], [x * 1.18, 0, -dai]], r * 0.34, 4); }
}
/** Ủng / bàn chân người, tâm đế ở gốc toạ độ. */
export function banUng(m: Nan, mau: number, de: number, r: number, dai: number, got: number, cao: number) {
  m.khoi(mau, [[0, cao * 0.62, got, r * 0.75, cao * 0.62], [0, cao * 0.7, 0, r * 0.95, cao * 0.75], [0, cao * 0.42, -dai * 0.6, r, cao * 0.45], [0, cao * 0.3, -dai, r * 0.62, cao * 0.3]], { n: 6, meo: 0 });
  m.hop(de, r * 1.9, cao * 0.22, got + dai * 0.72, [0, cao * 0.11, (got - dai * 0.72) / 2]);
}
/** Móng (trâu, bò): hai mảnh, tâm đế ở gốc. */
export function banMong(m: Nan, mau: number, r: number, cao: number) { for (const k of [-1, 1]) m.khoi(mau, [[k * r * 0.5, 0, -r * 0.12, r * 0.52, r * 1.05], [k * r * 0.47, cao * 0.6, 0, r * 0.5, r * 0.85], [k * r * 0.36, cao, r * 0.05, r * 0.42, r * 0.62]], { n: 6, meo: 0 }); }
/** Đĩa mặt trời khắc (dấu chung của đàn Sửu và các đai đồng), mặt hướng −Z, tâm ở `at`. */
export function matTroi(m: Nan, dong: number, sang: number, at: XYZ, r: number, nghieng = 0) {
  m.dat(at, [nghieng, 0, 0], 1, (q) => { q.tien((t) => (t < 0.5 ? dong : sang), [[r * 0.96, -r * 0.1], [r, r * 0.12], [r * 0.82, r * 0.2], [r * 0.76, r * 0.06], [0, r * 0.08]], 10, [0, 0, 0], [-Math.PI / 2, 0, 0]); q.phien(sang, dong, Array.from({ length: 16 }, (_, i) => { const g = (i / 16) * PI2, R = r * (i % 2 ? 0.28 : 0.7); return [Math.cos(g) * R, Math.sin(g) * R] as [number, number]; }), r * 0.14, { at: [0, 0, -r * 0.12] }).hon(sang, [0, 0, -r * 0.2], [r * 0.2, r * 0.2, r * 0.12]); });
}
