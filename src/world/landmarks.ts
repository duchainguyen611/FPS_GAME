import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapId } from './mapData';
import { pavilionGeometry } from './hue/temple';

/**
 * Cảnh nền ngoài bản đồ: các công trình, khu du lịch nổi tiếng của Hà Nội / Sài Gòn / Huế dựng bằng khối đơn giản
 * (không va chạm, chịu sương chiều như dãy nhà phía xa). Bản đồ bị bao kín bởi nhà 10–14 m nên công trình
 * được phóng to vừa phải để nhô lên khỏi mái nhà khi nhìn từ trong trận.
 *
 * Mỗi công trình dựng trong khung cục bộ: gốc ở chân công trình, mặt chính nhìn về +Z
 * (khi đặt sẽ tự quay mặt chính về giữa bản đồ).
 */

/** Vùng không đặt nhà cao tầng chung chung (đã có công trình / mặt nước): tâm x, z, bán kính. */
export interface Keepout { x: number; z: number; r: number }

class Kit {
  geos: THREE.BufferGeometry[] = [];
  /** Cờ bay (dựng riêng, không gộp vào khối tĩnh): toạ độ thế giới. */
  flags: FlagSpec[] = [];
  private m = new THREE.Matrix4();

  /**
   * Cột cờ + cờ đỏ sao vàng bay trong gió, chân cột ở (x, y, z) khung công trình, cột cao `pole`; cờ bay về +x
   * (rộng 3 × size). Ghi lại để buildFlags dựng (cột nghiêng, lá cờ gợn sóng).
   */
  flag(x: number, y: number, z: number, pole: number, size = 1) {
    const s = new THREE.Vector3().setFromMatrixScale(this.m).x;
    this.flags.push({
      base: new THREE.Vector3(x, y, z).applyMatrix4(this.m),
      height: pole * s,
      out: new THREE.Vector3(1, 0, 0).transformDirection(this.m).setY(0).normalize(),
      width: 3.0 * size * s,
      poleR: 0.15 * size * s,
    });
  }

  /** Đặt công trình tiếp theo tại (x, z), quay mặt chính về giữa bản đồ (hoặc theo `face` độ), phóng to `s`. */
  place(x: number, z: number, s: number, face?: number) {
    const ry = face !== undefined ? THREE.MathUtils.degToRad(face) : Math.atan2(-x, -z);
    this.m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
  }

  private push(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, ry = 0) {
    let geo = g.index ? g.toNonIndexed() : g;
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    geo.applyMatrix4(this.m);
    const c = new THREE.Color(color);
    const n = geo.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.geos.push(geo);
  }

  /** Hình dựng sẵn (đã có màu theo đỉnh) đặt theo khung công trình hiện tại. */
  geo(g: THREE.BufferGeometry) {
    const geo = g.index ? g.toNonIndexed() : g.clone();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.applyMatrix4(this.m);
    this.geos.push(geo);
  }

  /** Hộp, chân ở y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, ry = 0) {
    this.push(new THREE.BoxGeometry(w, h, d), col, x, y + h / 2, z, ry);
  }
  /** Trụ / nón cụt, chân ở y; sx, sz kéo dẹt mặt cắt (trụ elip). */
  cyl(x: number, y: number, z: number, rTop: number, rBot: number, h: number, col: number, seg = 12, sx = 1, sz = 1) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    this.push(g, col, x, y + h / 2, z);
  }
  /** Mái chóp 4 mặt (đáy w × d, cao h), chân ở y. */
  pyr(x: number, y: number, z: number, w: number, d: number, h: number, col: number) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
    g.rotateY(Math.PI / 4);
    g.scale(w, h, d);
    this.push(g, col, x, y + h / 2, z);
  }
  /** Mái hai dốc (dọc trục x dài w, sâu d, cao h), chân ở y. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, col: number) {
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    this.push(g, col, x, y, z);
  }
  sph(x: number, y: number, z: number, r: number, col: number, sy = 1, seg = 10) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1));
    if (sy !== 1) g.scale(1, sy, 1);
    this.push(g, col, x, y, z);
  }
  /** Thanh mảnh nối hai điểm (dây văng, giằng). */
  rod(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, col: number) {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
    const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 4);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    this.push(g, col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  }
  /** Đĩa tròn dựng đứng (mặt đồng hồ, cửa sổ hoa hồng) nhìn về +Z. */
  disk(x: number, y: number, z: number, r: number, col: number) {
    const g = new THREE.CylinderGeometry(r, r, 0.3, 16);
    g.rotateX(Math.PI / 2);
    this.push(g, col, x, y, z);
  }
  /** Ngôi sao 5 cánh dựng đứng nhìn về +Z (một đỉnh hướng lên), tâm (x, y, z), bán kính đỉnh r, dày d. */
  star(x: number, y: number, z: number, r: number, d: number, col: number) {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.382 : r;
      pts.push(new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
    }
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    this.push(g, col, x, y, z);
  }
  /** Vòm nửa vòng (cầu, cổng): bán kính r, ống dày t, nằm trong mặt phẳng x–y. */
  arch(x: number, y: number, z: number, r: number, t: number, col: number, ry = 0) {
    this.push(new THREE.TorusGeometry(r, t, 5, 14, Math.PI), col, x, y, z, ry);
  }
  /** Mặt nước / bãi cỏ phẳng (không theo khung công trình). */
  flat(x0: number, z0: number, x1: number, z1: number, y: number, col: number) {
    const save = this.m.clone();
    this.m.identity();
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-Math.PI / 2);
    this.push(g, col, (x0 + x1) / 2, y, (z0 + z1) / 2);
    this.m.copy(save);
  }
  disc(x: number, z: number, r: number, y: number, col: number) {
    const save = this.m.clone();
    this.m.identity();
    const g = new THREE.CircleGeometry(r, 28);
    g.rotateX(-Math.PI / 2);
    this.push(g, col, x, y, z);
    this.m.copy(save);
  }
}

// ─────────────────────────── màu ───────────────────────────
const TILE = 0x7a3a2a, DARKWOOD = 0x4a2e22, WATER = 0x6f8f8c, RIVER = 0x8a7c5e, GRASS = 0x6a8a4a;

/** Cờ: cột (thẳng hoặc nghiêng theo chiều cờ bay — tilt), lá cờ gợn sóng như bay trong gió. */
export const FLAG = {
  tilt: 0,           // độ: cột nghiêng về phía cờ bay (0 = cột thẳng đứng)
  aspect: 1.5,       // dài : rộng của lá cờ đỏ sao vàng
  wave: 0.17,        // biên độ gợn (lồi lõm) ở mép ngoài, theo chiều rộng lá cờ = 1
  waves: 5.5,        // số pha sóng dọc lá cờ
  flutter: 0.05,     // mép ngoài phấp phới lên xuống (đổi dáng viền khi nhìn thẳng)
  speed: 5,          // tốc độ gợn
  droop: 0.06,       // mép ngoài rủ xuống chút
};

/** Một lá cờ cần dựng: chân cột, chiều cao cột, hướng cờ bay (ngang), chiều dài lá cờ, bán kính cột (thế giới). */
export interface FlagSpec { base: THREE.Vector3; height: number; out: THREE.Vector3; width: number; poleR: number }

function flag(k: Kit, x: number, y: number, z: number, pole: number, size = 1) {
  k.flag(x, y, z, pole, size);
}

let flagTex: THREE.Texture | null = null;
/** Ảnh lá cờ đỏ sao vàng (sao 5 cánh giữa, bán kính = 1/5 chiều dài). */
function flagTexture(): THREE.Texture {
  if (flagTex) return flagTex;
  const W = 300, H = 200;
  const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!cv) return (flagTex = new THREE.Texture());
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#da251d'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffde00'; c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? (W / 5) * 0.382 : W / 5;
    c.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
  }
  c.closePath(); c.fill();
  flagTex = new THREE.CanvasTexture(cv);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  flagTex.anisotropy = 4;
  return flagTex;
}

const flagTime = { value: 0 };
/** Vật liệu vải cờ: gợn sóng trong shader (chạy theo thời gian, lệch pha theo vị trí từng lá cờ). */
function flagMaterial(): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ map: flagTexture(), side: THREE.DoubleSide });
  m.name = 'flag-cloth';
  const F = FLAG;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFlagTime = flagTime;
    sh.vertexShader = ('uniform float uFlagTime;\n' + sh.vertexShader)
      .replace('#include <beginnormal_vertex>', `
        float fFx = uv.x;
        float fPh = fFx * ${F.waves.toFixed(1)} - uFlagTime * ${F.speed.toFixed(1)} + uv.y * 1.5 + modelMatrix[3][0] * 0.13 + modelMatrix[3][2] * 0.07;
        float fA = ${F.wave.toFixed(3)} * ${F.aspect.toFixed(2)};
        float fDzDx = (cos(fPh) * ${F.waves.toFixed(1)} * fA * fFx + sin(fPh) * fA) / ${F.aspect.toFixed(2)};
        float fDzDy = cos(fPh) * 1.5 * fA * fFx;
        vec3 objectNormal = normalize(vec3(-fDzDx, -fDzDy, 1.0));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(tangent.xyz);
        #endif`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        transformed.z += sin(fPh) * fA * fFx;
        transformed.y += sin(fPh * 0.7 + 1.3) * ${F.flutter.toFixed(3)} * fFx - fFx * fFx * ${F.droop.toFixed(3)};
        transformed.x -= (1.0 - cos(fPh)) * fA * 0.25 * fFx;`);
  };
  return m;
}

/**
 * Dựng các cột cờ nghiêng + lá cờ bay. Cột nghiêng FLAG.tilt độ về phía cờ bay; mép lá cờ bám dọc cột, đỉnh lá cờ
 * sát quả cầu đầu cột.
 */
export function buildFlags(specs: FlagSpec[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'flags';
  if (!specs.length) return g;
  const poleGeos: THREE.BufferGeometry[] = [];
  const cloth = new THREE.PlaneGeometry(FLAG.aspect, 1, 24, 12);
  cloth.translate(FLAG.aspect / 2, -0.5, 0);
  const mat = flagMaterial();
  const up = new THREE.Vector3(0, 1, 0), t = THREE.MathUtils.degToRad(FLAG.tilt);
  for (const f of specs) {
    const dir = up.clone().multiplyScalar(Math.cos(t)).addScaledVector(f.out, Math.sin(t)).normalize();
    const top = f.base.clone().addScaledVector(dir, f.height);
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    const pole = new THREE.CylinderGeometry(f.poleR * 0.7, f.poleR, f.height, 8);
    pole.applyQuaternion(q); pole.translate(...f.base.clone().addScaledVector(dir, f.height / 2).toArray());
    const ball = new THREE.SphereGeometry(f.poleR * 1.6, 8, 6);
    ball.translate(...top.toArray());
    poleGeos.push(pole.toNonIndexed(), ball.toNonIndexed());
    // Lá cờ: trục y dọc cột, trục x ra phía cờ bay (vuông góc cột)
    const x = f.out.clone().addScaledVector(dir, -f.out.dot(dir)).normalize(), z = new THREE.Vector3().crossVectors(x, dir);
    const h = f.width / FLAG.aspect;
    const m = new THREE.Mesh(cloth, mat);
    m.matrixAutoUpdate = false;
    m.matrix.makeBasis(x, dir, z).scale(new THREE.Vector3(h, h, h))
      .setPosition(top.clone().addScaledVector(dir, -f.poleR * 2));
    m.onBeforeRender = () => { flagTime.value = performance.now() / 1000; };
    m.userData.keepMaterial = true;   // giữ shader gợn sóng (không đổi sang PBR / chi tiết bề mặt)
    g.add(m);
  }
  for (const pg of poleGeos) pg.deleteAttribute('uv');
  const poles = new THREE.Mesh(mergeGeometries(poleGeos)!, new THREE.MeshLambertMaterial({ color: 0xd8d8d8 }));
  poles.name = 'flag-poles';
  g.add(poles);
  return g;
}

// ─────────────────────────── Hà Nội ───────────────────────────

/** Cột cờ Hà Nội: ba tầng đế vuông xây gạch + thân bát giác + vọng canh + cờ đỏ sao vàng. */
function cotCo(k: Kit) {
  const B = 0xc8a46a, B2 = 0xb8935a;
  k.box(0, 0, 0, 42, 3.1, 42, B2);
  k.box(0, 3.1, 0, 30, 5.1, 30, B);
  k.box(0, 8.2, 0, 18, 5.3, 18, B2);
  for (const sx of [-1, 1]) k.box(sx * 9.5, 3.1, 0, 2.2, 3.2, 3, 0x3a2e24);         // cửa vòm
  k.cyl(0, 13.5, 0, 3.0, 3.5, 18.2, B, 8);
  for (let i = 0; i < 4; i++) k.box(0, 16 + i * 4, 0, 7.2, 0.8, 0.8, 0x3a2e24, i * Math.PI / 4);  // ô cửa sổ
  k.cyl(0, 31.7, 0, 4.4, 4.0, 2.6, B2, 8);
  k.cyl(0, 34.3, 0, 2.2, 2.2, 1.4, B, 8);
  flag(k, 0, 35.7, 0, 9, 1.2);
}

/** Nhà thờ Lớn Hà Nội: tường đá xám, hai tháp chuông vuông, cửa sổ hoa hồng. */
function nhaThoLon(k: Kit) {
  const S = 0x8e8a84, D = 0x5e5a56;
  k.box(0, 0, -12, 22, 20, 40, S);
  k.gable(0, 20, -12, 40, 22, 8, D);
  for (const sx of [-1, 1]) {
    k.box(sx * 8.5, 0, 9, 9, 32, 9, S);
    k.box(sx * 8.5, 32, 9, 9.6, 1.2, 9.6, D);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.pyr(sx * 8.5 + a * 3.6, 33.2, 9 + b * 3.6, 1.6, 1.6, 3, D);   // tháp nhọn nhỏ ở góc
    k.box(sx * 8.5, 22, 13.55, 3, 6, 0.3, 0x2a2624);                                  // ô cửa chuông
  }
  k.box(0, 0, 8, 8, 24, 7, S);
  k.pyr(0, 24, 8, 8, 7, 5, D);
  k.disk(0, 16, 11.6, 3, 0x3a3f58);
  for (const sx of [-3, 0, 3]) k.box(sx, 0, 11.6, 2.2, 7, 0.4, 0x2a2624);              // ba cửa chính
}

/** Nhà hát Lớn Hà Nội: khối kiểu Pháp màu kem, mái vòm xám giữa, hai cánh. */
function nhaHatLon(k: Kit) {
  const W = 0xe8dcc0, T = 0xc9b98e, R = 0x6a7078;
  k.box(0, 0, 0, 56, 18, 34, W);
  k.box(0, 18, 0, 56, 1.4, 34, T);
  k.box(0, 0, 18, 26, 22, 4, W);                                                       // tiền sảnh
  for (let i = 0; i < 7; i++) k.cyl(-10.5 + i * 3.5, 4, 20.5, 0.7, 0.7, 13, 0xf3ecd8, 8);   // hàng cột
  k.box(0, 0, 20, 24, 4, 3, T);                                                        // bậc thềm
  k.pyr(0, 22, 18, 26, 4, 5, T);
  k.cyl(0, 19.4, -2, 10, 12, 8, R, 16); k.sph(0, 27.4, -2, 10, R, 0.6, 16);            // mái vòm
  k.cyl(0, 33, -2, 1.2, 1.6, 4, 0xd8c070, 8);
  for (const sx of [-1, 1]) { k.box(sx * 22, 19.4, 0, 12, 4, 30, R); k.pyr(sx * 22, 23.4, 0, 12, 30, 3, R); }
}

/** Hồ Gươm: mặt hồ, đảo nhỏ có Tháp Rùa, cầu Thê Húc đỏ dẫn ra Đền Ngọc Sơn. */
function hoGuom(k: Kit, x: number, z: number) {
  k.disc(x, z, 60, 0.05, WATER);
  k.place(x, z + 6, 4.2);
  // Tháp Rùa trên gò đất
  k.sph(0, -0.4, 0, 6, GRASS, 0.25, 12);
  const T = 0xd7cdb0, Dk = 0x3a342a;
  k.box(0, 0.8, 0, 8, 5, 6, T); k.box(0, 5.8, 0, 6, 4, 4.6, T); k.box(0, 9.8, 0, 4.2, 3, 3.4, T);
  for (const sx of [-2.4, 0, 2.4]) k.box(sx, 1.4, 3.05, 1.4, 2.6, 0.2, Dk);
  for (const sx of [-1.4, 1.4]) k.box(sx, 6.4, 2.35, 1.1, 2.2, 0.2, Dk);
  k.box(0, 10.4, 1.75, 1.2, 1.6, 0.2, Dk);
  k.pyr(0, 12.8, 0, 3.6, 3, 2.2, T);
  // Cầu Thê Húc (cong, đỏ) + Đền Ngọc Sơn
  k.place(x - 30, z - 30, 3.0);
  for (let i = 0; i < 5; i++) k.arch(-8 + i * 4, 0, 0, 2.2, 0.35, 0xb0221a);
  k.box(0, 1.8, 0, 20, 0.4, 2.4, 0xb0221a);
  for (let i = 0; i < 9; i++) k.box(-8 + i * 2, 2.2, 1.1, 0.2, 1, 0.2, 0xb0221a);
  k.box(16, 0, 0, 10, 4, 8, 0x9a6a3a); k.pyr(16, 4, 0, 13, 10, 3.5, TILE);             // Đền Ngọc Sơn
  k.box(8, 0, 0, 3, 6, 3, 0xd8c8a0); k.pyr(8, 6, 0, 3.4, 3.4, 1.8, TILE);              // Đài Nghiên, Tháp Bút
}

/** Chùa Một Cột trên hồ vuông. */
function chuaMotCot(k: Kit) {
  k.box(0, -0.2, 0, 22, 0.4, 22, 0x9a9a92);
  k.box(0, 0.05, 0, 19, 0.2, 19, WATER);
  k.cyl(0, 0, 0, 1.1, 1.2, 4.2, 0x8a8478, 10);
  k.box(0, 4.2, 0, 5.6, 0.5, 5.6, DARKWOOD);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 2.6, 4.2, b * 2.6, 0.3, 2.4, 0.3, DARKWOOD);
  k.box(0, 4.7, 0, 4.4, 2, 4.4, 0xa0522d);
  k.pyr(0, 6.4, 0, 7.6, 7.6, 2.6, TILE); k.pyr(0, 8.2, 0, 3.2, 3.2, 1.6, TILE);
  k.cyl(0, 9.6, 0, 0.25, 0.4, 1, 0xd8c070, 6);
  k.box(0, 0, 11.8, 6, 0.5, 1.6, 0x9a9a92);                                            // bậc lên
  for (let i = 0; i < 4; i++) k.box(0, 0.5 + i * 0.5, 9.6 - i * 0.7, 3, 0.5, 0.8, 0x9a9a92);
}

/** Khuê Văn Các (Văn Miếu): bệ gạch bốn cửa vòm + gác gỗ cửa sổ tròn + mái hai tầng. */
function khueVanCac(k: Kit) {
  const Br = 0xb47a52;
  k.box(0, 0, 0, 9, 3.6, 9, Br);
  for (const r of [0, Math.PI / 2]) k.box(0, 0, 0, 9.2, 2.4, 2.2, 0x3a2e24, r);
  k.box(0, 3.6, 0, 10, 0.4, 10, 0xc9b88a);
  k.box(0, 4.0, 0, 6.4, 3.2, 6.4, 0x7a2a1e);
  for (const [dx, dz] of [[0, 3.25], [0, -3.25], [3.25, 0], [-3.25, 0]] as const) {
    const s = 1.1;
    k.box(dx, 5.0, dz, dz ? 2.6 : 0.3, 1.2, dx ? 2.6 : 0.3, 0xd9b84a);                  // cửa sổ tròn (khung)
    k.box(dx * 1.01, 5.25, dz * 1.01, dz ? s : 0.32, s * 0.7, dx ? s : 0.32, 0x2a2420);
  }
  k.pyr(0, 7.2, 0, 10.4, 10.4, 1.8, TILE);
  k.box(0, 8.4, 0, 4.4, 1.2, 4.4, 0x7a2a1e);
  k.pyr(0, 9.6, 0, 7.6, 7.6, 2.2, TILE);
  k.box(0, 0, 6, 26, 0.2, 2, 0x9a9a92);
}

/** Cầu Long Biên vắt qua sông Hồng: trụ đá, dầm thép với các vòm giàn nối tiếp. */
function longBien(k: Kit, z: number, sc: number) {
  k.flat(-320, z - 60, 320, z + 50, 0.04, RIVER);
  k.place(0, z, sc, 0);
  const STEEL = 0x4a3e36;
  const span = 38, n = 11, x0 = -span * (n - 1) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * span;
    k.cyl(x - span / 2, 0, 0, 2.4, 3, 14, 0x8a8278, 8);                                 // trụ cầu
    k.box(x, 14, 0, span, 1.2, 9, STEEL);                                              // mặt cầu
    for (const sz of [-4.2, 4.2]) {
      k.arch(x, 15.2, sz, span / 2 - 0.5, 0.45, STEEL);
      k.arch(x, 15.2, sz, span / 2 - 6, 0.3, STEEL);
      for (let j = -3; j <= 3; j++) k.box(x + j * 5, 15.2, sz, 0.35, Math.max(1, 13.5 * Math.cos((j * 5) / (span / 2) * Math.PI / 2) ** 0.6), 0.35, STEEL);
    }
  }
}

/** Lotte Center Hà Nội: tòa kính cao, đế khối, đỉnh khung hở. */
function lotte(k: Kit) {
  const G = 0x7f97a8, G2 = 0x6a8292, F = 0xb8c0c4;
  k.box(0, 0, 0, 70, 26, 52, 0xb8b6ae);
  k.box(0, 26, 0, 40, 150, 30, G);
  for (let i = -3; i <= 3; i++) k.box(i * 5.6, 26, 15.1, 0.6, 150, 0.4, F);            // gờ đứng
  k.box(0, 176, 0, 36, 34, 27, G2);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 16, 210, b * 11.5, 3, 14, 3, F);   // khung đỉnh
  k.box(0, 222, 0, 36, 2.5, 27, F);
}

/** Keangnam: tháp chính 72 tầng + hai tháp phụ, mặt cắt bo tròn. */
function keangnam(k: Kit) {
  const G = 0x8aa0b0, F = 0xc8d0d4;
  k.box(0, 0, 0, 110, 22, 50, 0xb4b2ac);
  k.cyl(0, 22, 0, 1, 1, 230, G, 8, 26, 17);
  k.cyl(0, 252, 0, 0.7, 1, 12, F, 8, 26, 17);
  for (const sx of [-1, 1]) { k.cyl(sx * 40, 22, 4, 1, 1, 150, G, 8, 20, 14); k.cyl(sx * 40, 172, 4, 0.8, 1, 6, F, 8, 20, 14); }
}

// ─────────────────────────── Sài Gòn ───────────────────────────

/** Landmark 81: chùm khối kính vuông cao thấp như bó tre, đỉnh có chóp. */
function landmark81(k: Kit) {
  const G = 0x8fa6b8, G2 = 0x7a94a8, F = 0xd0d8dc;
  const hs = [[150, 135, 120], [165, 190, 140], [110, 128, 100]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const h = hs[i][j], x = (j - 1) * 11, z = (i - 1) * 11;
    k.box(x, 0, z, 10.6, h, 10.6, (i + j) % 2 ? G : G2);
    k.box(x, h, z, 11, 1.2, 11, F);
  }
  k.cyl(0, 191, 0, 0.6, 3.5, 22, F, 8);
  k.box(0, 0, 0, 60, 14, 60, 0xb8b6b0);
}

/** Bitexco: tháp búp sen thon dần, sân đáp trực thăng chìa ra. */
function bitexco(k: Kit) {
  const G = 0x7e9cb4, S = 0xc8d0d8;
  k.box(0, 0, 0, 44, 12, 34, 0xb8b6b0);
  k.cyl(0, 12, 0, 13, 15, 60, G, 16, 1, 0.68);
  k.cyl(0, 72, 0, 9.5, 13, 50, G, 16, 1, 0.68);
  k.cyl(0, 122, 0, 3, 9.5, 18, G, 16, 1, 0.68);
  for (let i = 0; i < 6; i++) k.box(Math.cos(i) * 2, 12, 0, 0.5, 110, 0.5, S);
  k.cyl(13, 98, 0, 9, 9, 1.4, S, 20);                                                   // sân đáp trực thăng
  k.cyl(10, 94, 0, 1.5, 3, 4, S, 8);
  k.cyl(0, 140, 0, 0.2, 0.8, 10, S, 6);
}

/** Nhà thờ Đức Bà: gạch đỏ, hai tháp chuông với chóp nhọn xám, cửa sổ hoa hồng. */
function ducBa(k: Kit) {
  const B = 0xb5523b, B2 = 0xa04632, SP = 0x5e6a76;
  k.box(0, 0, -14, 22, 18, 44, B);
  k.gable(0, 18, -14, 44, 22, 7, 0x6a3a30);
  for (const sx of [-1, 1]) {
    k.box(sx * 9, 0, 9, 8.5, 34, 8.5, B2);
    k.box(sx * 9, 34, 9, 9.2, 1, 9.2, 0xd8cfc0);
    k.box(sx * 9, 35, 9, 7, 5, 7, B2);
    k.pyr(sx * 9, 40, 9, 7.4, 7.4, 20, SP);
    k.cyl(sx * 9, 60, 9, 0.15, 0.25, 3, 0xd8d0c0, 6); k.box(sx * 9, 61.6, 9, 1.4, 0.25, 0.25, 0xd8d0c0);   // thánh giá
    k.box(sx * 9, 24, 13.3, 2.6, 6, 0.3, 0x2a2624);
  }
  k.box(0, 0, 8, 9.5, 22, 8, B);
  k.pyr(0, 22, 8, 9.5, 8, 4.5, 0x6a3a30);
  k.disk(0, 15, 12.1, 3.2, 0x2f3a5a);
  for (const sx of [-3, 0, 3]) k.box(sx, 0, 12.1, 2.2, 7, 0.4, 0x2a2624);
  k.box(0, 0, 22, 4, 4, 4, 0xe8e4dc); k.sph(0, 6.5, 22, 1.3, 0xf2f0ea); k.cyl(0, 4, 22, 0.6, 0.9, 2.5, 0xf2f0ea, 8);   // tượng Đức Mẹ
}

/** Bưu điện Thành phố: dãy nhà dài vàng kiểu Pháp, khối giữa có vòm cửa và đồng hồ. */
function buuDien(k: Kit) {
  const Y = 0xe3c27a, Wt = 0xf1e6cc, R = 0x6a6e74;
  k.box(0, 0, 0, 68, 14, 22, Y);
  k.box(0, 14, 0, 68, 1, 22, Wt);
  k.box(0, 15, 0, 66, 4, 20, R);
  k.box(0, 0, 1, 16, 21, 22, Y);
  k.box(0, 21, 1, 16, 1, 22, Wt);
  k.arch(0, 9, 12.1, 5, 0.6, Wt);
  k.box(0, 0, 12.1, 9, 9, 0.3, 0x2a2a30);
  k.disk(0, 17, 12.2, 2.2, 0xf6f2e6); k.disk(0, 17, 12.4, 0.3, 0x222222);
  for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) k.box(i * 4.8, 3, 11.1, 2, 7, 0.3, 0x3a4a3a);   // cửa sổ xanh
  for (const sx of [-1, 1]) { k.box(sx * 31, 0, 1, 6, 17, 22, Y); k.pyr(sx * 31, 17, 1, 6, 22, 3, R); }
}

/** Chợ Bến Thành: hội trường thấp mái xám + tháp đồng hồ ở cửa Nam. */
function benThanh(k: Kit) {
  const W = 0xe6dcc0, R = 0x7a7c80, T = 0xc9b68e;
  k.box(0, 0, -14, 64, 10, 40, W);
  k.gable(0, 10, -14, 64, 40, 7, R);
  k.box(0, 0, 8, 22, 14, 8, W);
  k.box(0, 0, 12, 8, 28, 8, W);
  k.box(0, 28, 12, 8.6, 1, 8.6, T);
  for (const [dx, dz] of [[0, 4.35], [4.35, 0], [-4.35, 0]] as const) {
    k.box(dx, 21, 12 + dz, dz ? 4 : 0.3, 4, dx ? 4 : 0.3, 0xf6f2e6);
    k.box(dx * 1.03, 22.6, 12 + dz * 1.03, dz ? 0.3 : 0.3, 1.4, 0.3, 0x222222);
  }
  k.box(0, 29, 12, 6.5, 4, 6.5, W);
  k.pyr(0, 33, 12, 7.5, 7.5, 3.5, R);
  k.cyl(0, 36.5, 12, 0.15, 0.3, 3, 0x888888, 6);
  k.arch(0, 0, 16.2, 2.6, 0.5, T);
  k.box(0, 0, 16.2, 4.4, 3.6, 0.3, 0x2a2a2a);
}

/** Dinh Độc Lập: khối trắng hiện đại ba tầng với hàng lam đứng, mái đua, bãi cỏ + đài phun nước. */
function dinhDocLap(k: Kit) {
  const Wt = 0xf0eee6, Dk = 0x2a2e34;
  k.box(0, 0, 0, 84, 4, 34, Wt);
  k.box(0, 4, 0, 80, 14, 30, Dk);
  for (let i = 0; i < 40; i++) k.cyl(-39 + i * 2, 4, 15.5, 0.35, 0.35, 14, Wt, 6);     // lam hình đốt tre
  k.box(0, 18, 0, 88, 1.4, 36, Wt);
  k.box(0, 19.4, -4, 30, 5, 18, Wt);
  k.box(0, 24.4, -4, 34, 0.8, 22, Wt);
  flag(k, 0, 25, -4, 10, 1.3);
  k.box(0, 0, 26, 10, 1, 10, 0xb0b0a8); k.cyl(0, 1, 26, 2.8, 3.2, 1, 0xb0c8d0, 12);   // đài phun nước
  k.box(0, -0.2, 30, 90, 0.3, 22, GRASS);
}

/** Trụ sở UBND Thành phố: tòa vàng kiểu Pháp, tháp đồng hồ giữa, hai cánh. */
function ubnd(k: Kit) {
  const Y = 0xe8c46a, Wt = 0xf4ecd8, R = 0x8a4a3a;
  k.box(0, 0, 0, 64, 16, 20, Y);
  k.box(0, 16, 0, 64, 1, 20, Wt);
  k.gable(0, 17, 0, 64, 20, 5, R);
  for (const sx of [-1, 1]) { k.box(sx * 26, 0, 3, 12, 20, 18, Y); k.pyr(sx * 26, 20, 3, 12.6, 18.6, 6, R); }
  k.box(0, 0, 4, 14, 24, 18, Y);
  k.box(0, 24, 4, 8, 12, 8, Y);
  k.disk(0, 31, 8.2, 2.4, 0xf6f2e6); k.disk(0, 31, 8.4, 0.3, 0x222222);
  k.cyl(0, 36, 4, 3, 4.6, 4, R, 8); k.cyl(0, 40, 4, 0.4, 1.2, 4, R, 8);
  flag(k, 0, 44, 4, 6, 0.9);
  for (let i = -6; i <= 6; i++) k.box(i * 4.6, 2, 10.1, 1.8, 10, 0.3, 0xf4ecd8);
  k.box(0, 0, 18, 14, 0.4, 16, GRASS); k.box(0, 0.4, 18, 2.2, 5, 2.2, 0xd8d0c0);        // tượng đài trước
}

/** Bến Nhà Rồng: nhà trắng hai tầng mái ngói đỏ, đôi rồng chầu trên nóc, cột cờ. */
function nhaRong(k: Kit) {
  const Wt = 0xf0ebe0, R = 0xa84a32, G = 0x3e8a5a;
  k.box(0, 0, 0, 40, 6, 18, Wt);
  k.box(0, 6, 0, 36, 5, 16, Wt);
  k.pyr(0, 11, 0, 38, 18, 6, R);
  k.box(0, 0, 9.1, 30, 5, 0.3, 0x7a8a9a);
  for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) {                              // rồng: chuỗi khúc xanh uốn lượn
    k.sph(sx * (3 + i * 1.6), 15.5 + Math.sin(i * 1.3) * 0.9 - i * 0.35, 0, 0.9 - i * 0.07, G, 1, 8);
  }
  k.sph(0, 17.3, 0, 1.2, 0xe8c040, 1, 8);                                               // ngọc giữa đôi rồng
  k.box(-24, 0, 4, 4, 14, 4, Wt);
  flag(k, -24, 14, 4, 10, 1.1);
}

/** Cầu Ba Son: cầu dây văng qua sông Sài Gòn, một trụ tháp cao, dây xòe xuống mặt cầu. */
function baSon(k: Kit) {
  const C = 0xe0e0dc, D = 0x9a9a96;
  const L = 150;
  k.box(0, 10, 0, 16, 1.4, L, D);
  for (let i = -3; i <= 3; i++) if (i) k.cyl(0, 0, i * 28, 1.6, 2, 10, D, 8);
  k.box(0, 0, 0, 6, 62, 4, C);
  k.box(0, 62, 0, 4, 10, 3, C);
  for (const s of [-1, 1]) for (let i = 1; i <= 8; i++) {                              // dây văng (thanh mảnh, xiên)
    k.rod(0, 66 - i * 1.2, 0, 0, 11.4, s * i * 10.5, 0.12, C);
  }
}

// ─────────────────────────── Huế ───────────────────────────

const YTILE = 0xd9a52a, RWOOD = 0x8a2418, HSTONE = 0x8c8576, MOSS = 0x6b6a5c;

/** Mái kiểu cung đình Huế: mái chóp 4 dốc + bờ nóc + 4 đầu đao cong vểnh ở góc. */
function hueRoof(k: Kit, x: number, y: number, z: number, w: number, d: number, h: number, col: number) {
  k.pyr(x, y, z, w, d, h, col);
  k.box(x, y + h * 0.82, z, w * 0.45, h * 0.22, 0.5, col);                              // bờ nóc
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    k.rod(x + a * w * 0.42, y + 0.2, z + b * d * 0.42, x + a * (w * 0.5 + 0.9), y + 1.3, z + b * (d * 0.5 + 0.9), 0.22, col);   // đầu đao
  }
}

/** Ngọ Môn: đài đá hình chữ U với 5 cửa, trên là lầu Ngũ Phụng gỗ đỏ mái ngói vàng hai tầng. */
function ngoMon(k: Kit) {
  k.box(0, 0, 0, 58, 10, 18, HSTONE);
  for (const sx of [-1, 1]) k.box(sx * 23, 0, 16, 12, 10, 16, HSTONE);                  // hai cánh chữ U
  k.box(0, 10, 0, 60, 0.8, 19, 0xb8ae96);
  for (const [gx, gw] of [[0, 4.6], [-9, 3.4], [9, 3.4]] as const) { k.box(gx, 0, 9.05, gw, 5.6, 0.2, 0x2a2420); k.arch(gx, 5.6, 9.1, gw / 2, 0.3, 0xb8ae96); }
  for (const sx of [-1, 1]) k.box(sx * 23, 0, 24.05, 3.4, 5, 0.2, 0x2a2420);            // cửa Tả, Hữu dịch môn
  // Lầu Ngũ Phụng
  k.box(0, 10.8, 0, 40, 5, 12, RWOOD);
  for (let i = -6; i <= 6; i++) k.box(i * 3.2, 10.8, 6.1, 0.5, 5, 0.5, 0xc89a40);       // hàng cột sơn son
  hueRoof(k, 0, 15.8, 0, 44, 15, 3.6, YTILE);
  k.box(0, 19, 0, 18, 3.2, 8, RWOOD);
  hueRoof(k, 0, 22.2, 0, 22, 11, 3.4, YTILE);
  for (const sx of [-1, 1]) {                                                            // hai lầu nhỏ trên cánh
    k.box(sx * 23, 10.8, 18, 8, 3.6, 8, RWOOD);
    hueRoof(k, sx * 23, 14.4, 18, 11, 11, 2.8, YTILE);
  }
}

/** Kỳ Đài: ba tầng đài gạch vuông thu nhỏ dần, cột cờ cao với cờ đỏ sao vàng. */
function kyDai(k: Kit) {
  k.box(0, 0, 0, 34, 6, 30, MOSS);
  k.box(0, 6, 0, 26, 6, 22, HSTONE);
  k.box(0, 12, 0, 18, 6, 15, MOSS);
  for (const [y, w, d] of [[6, 34, 30], [12, 26, 22], [18, 18, 15]] as const) {          // lan can trắng quanh mỗi tầng
    for (const s of [-1, 1]) { k.box(0, y, s * d / 2, w, 0.8, 0.4, 0xe8e2d0); k.box(s * w / 2, y, 0, 0.4, 0.8, d, 0xe8e2d0); }
  }
  k.box(0, 0, 15.2, 6, 4, 0.3, 0x2a2420);
  flag(k, 0, 18, 0, 30, 2.4);   // cột cờ cao từ đỉnh tầng ba
}

/** Phu Văn Lâu: lầu gỗ nhỏ hai tầng mái bên bờ sông Hương. */
function phuVanLau(k: Kit) {
  k.box(0, 0, 0, 18, 1.2, 12, 0xd8d0bc);
  k.box(0, 1.2, 0, 13, 4, 8, RWOOD);
  hueRoof(k, 0, 5.2, 0, 16, 11, 2.4, YTILE);
  k.box(0, 7.4, 0, 8, 2.4, 5, RWOOD);
  hueRoof(k, 0, 9.8, 0, 10, 7, 2.2, YTILE);
}

/** Chùa Thiên Mụ: tháp Phước Duyên bát giác 7 tầng, đình Hương Nguyện và cổng tam quan. */
function thienMu(k: Kit) {
  k.box(0, 0, 0, 26, 1.4, 34, 0xc8bfa8);                                                // nền chùa
  let r = 4.2, y = 1.4;
  for (let i = 0; i < 7; i++) {
    const h = 4.2 - i * 0.25;
    k.cyl(0, y, 0, r * 0.97, r, h, 0xe0c590, 8);
    for (let j = 0; j < 8; j++) {                                                         // ô cửa vòm trên 8 mặt
      const a = (j + 0.5) * Math.PI / 4, rr = r * 0.97;
      k.box(Math.sin(a) * rr, y + h * 0.3, Math.cos(a) * rr, r * 0.32, h * 0.45, 0.2, 0x4a3a2c, a);
    }
    k.cyl(0, y + h, 0, r * 1.05, r * 1.28, 0.6, 0x7a3a2a, 8);                              // mái đua từng tầng
    y += h + 0.6; r *= 0.88;
  }
  k.cyl(0, y, 0, 0.3, 0.9, 1.4, 0xc0a040, 8); k.sph(0, y + 1.9, 0, 0.6, 0xc0a040); k.cyl(0, y + 2.4, 0, 0.08, 0.2, 3, 0xc0a040, 6);   // chóp đồng
  k.box(0, 1.4, -12, 12, 4, 7, RWOOD); hueRoof(k, 0, 5.4, -12, 15, 10, 2.6, 0x7a3a2a);   // đình Hương Nguyện
  k.box(0, 0, 16, 14, 5, 2, 0xd8ceb6); hueRoof(k, 0, 5, 16, 16, 3.6, 1.8, 0x7a3a2a);     // cổng tam quan
  for (const gx of [-4.4, 0, 4.4]) k.box(gx, 0, 17.05, gx ? 2.2 : 2.8, 3.2, 0.2, 0x2a2420);
  for (let i = 0; i < 6; i++) k.box(0, 0, 18 + i * 1.2, 10, Math.max(0.2, 1.4 - i * 0.25), 1.2, 0xc8bfa8);   // bậc lên từ bến sông
}

/** Cầu Trường Tiền: 6 nhịp vòm "răng lược" bằng thép sơn trắng bạc, trụ đá. Dựng dọc trục x của khung. */
function truongTien(k: Kit) {
  const STEEL = 0xd8dce0, span = 15, n = 6, x0 = -span * (n - 1) / 2;
  k.box(0, 4.6, 0, span * n + 4, 0.6, 7, 0x8a8a86);                                   // mặt cầu
  for (let i = 0; i <= n; i++) k.cyl(x0 - span / 2 + i * span, 0, 0, 1.2, 1.5, 4.6, 0x9a948a, 8);   // trụ
  for (let i = 0; i < n; i++) {
    const xc = x0 + i * span;
    for (const sz of [-3.3, 3.3]) {
      const N = 6;
      const pt = (t: number) => [xc - span / 2 + span * t, 5.2 + 6 * Math.sin(Math.PI * t) ** 0.7] as const;
      for (let j = 0; j < N; j++) {                                                      // vòm gấp khúc (răng lược)
        const [ax, ay] = pt(j / N), [bx, by] = pt((j + 1) / N);
        k.rod(ax, ay, sz, bx, by, sz, 0.22, STEEL);
        if (j) k.rod(ax, 5.2, sz, ax, ay, sz, 0.1, STEEL);                               // thanh treo
        if (j && j < N - 1) k.rod(ax, ay, sz, (ax + bx) / 2, 5.2, sz, 0.08, STEEL);      // giằng chéo
      }
      k.rod(xc - span / 2, 5.2, sz, xc + span / 2, 5.2, sz, 0.18, STEEL);
    }
    k.rod(xc, 11.2, -3.3, xc, 11.2, 3.3, 0.12, STEEL);                                  // giằng ngang đỉnh vòm
  }
}

/** Thuyền rồng trên sông Hương: thân thuyền, mui, đầu rồng vàng xanh. */
function thuyenRong(k: Kit) {
  k.box(0, 0, 0, 3.2, 1.2, 14, 0xb8301e);
  k.box(0, 1.2, -1, 2.8, 2, 8, 0x6a2a1a);
  k.pyr(0, 3.2, -1, 3.6, 9, 1.4, YTILE);
  k.rod(0, 1, 7, 0, 3.6, 9, 0.45, 0x2f8a4a);                                              // cổ rồng
  k.sph(0, 3.9, 9.3, 0.8, 0xd9b030, 1, 8);                                                 // đầu rồng
  k.rod(0, 1, -7, 0, 2.6, -8.6, 0.3, 0x2f8a4a);                                           // đuôi
}

/** Lăng Khải Định: đá xám sẫm, các tầng sân bậc cấp, nhà bia bát giác và cung Thiên Định trên cùng. */
function khaiDinh(k: Kit) {
  const S = 0x6e6c66, S2 = 0x5a5852, W = 0x8a8880;
  k.box(0, 0, 0, 34, 3, 60, S);
  k.box(0, 3, -8, 28, 3, 40, S2);
  k.box(0, 6, -16, 22, 3, 24, S);
  for (const [y, z] of [[0, 30], [3, 12], [6, -4]] as const) {                            // bậc thang có lan can rồng
    for (let i = 0; i < 5; i++) k.box(0, y + i * 0.6, z + 2.4 - i * 0.6, 8, 0.6, 1.2, W);
    for (const sx of [-4.5, 4.5]) k.rod(sx, y + 0.5, z + 3, sx, y + 3.5, z - 1, 0.4, S2);
  }
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) k.box(sx * 9, 3, 12 - i * 4, 1.4, 3.2, 1.4, W);   // tượng quan lại hai hàng
  k.cyl(0, 6, 4, 4, 4.4, 6, W, 8); k.cyl(0, 12, 4, 0.5, 5.4, 2.6, S2, 8);                  // nhà bia bát giác
  k.box(0, 9, -20, 18, 8, 12, W);                                                         // cung Thiên Định
  for (let i = -3; i <= 3; i++) k.box(i * 2.4, 9, -13.9, 0.8, 8, 0.4, 0xa8a69c);
  hueRoof(k, 0, 17, -20, 20, 14, 3.4, S2);
  for (const sx of [-1, 1]) { k.cyl(sx * 13, 6, -4, 0.8, 1.1, 12, W, 8); k.sph(sx * 13, 18.6, -4, 1, W); }   // trụ biểu
}

/** Núi Ngự Bình: núi đất tròn đỉnh bằng như bức bình phong, cây thông xanh. */
function nguBinh(k: Kit) {
  k.cyl(0, 0, 0, 22, 70, 46, 0x5a7a44, 20, 1.4, 0.7);
  k.cyl(0, 46, 0, 18, 22, 3, 0x6a8a4a, 20, 1.4, 0.7);
  // Rừng thông phủ kín sườn (người dùng 2026-12-12: núi ít cây quá): rải theo dãy số đều (không ngẫu nhiên, lần nào dựng cũng như nhau); chân cây chìm vào sườn cho khỏi lơ lửng
  const PINE = [0x2f5a32, 0x264d2b, 0x3a6a3a], BROAD = [0x4a7a3a, 0x3f6e34];
  const slopeY = (rr: number) => 46 * (70 - rr) / 48;                        // mặt sườn ở bán kính rr (chưa co dãn)
  for (let i = 0; i < NGU_BINH_TREES.slope; i++) {
    // dãy R2 (góc, bán kính độc lập nhau): rải đều mặt sườn, không xếp thành vệt xoắn
    const a = ((i * 0.7548777) % 1) * Math.PI * 2, f = (i * 0.5698403 + 0.5) % 1;
    const rr = 23 + 45 * f;                                                  // đều theo bán kính: sườn trên cũng dày
    const x = Math.cos(a) * rr * 1.4, z = Math.sin(a) * rr * 0.7, y = slopeY(rr) - 1.2;
    const s = 0.8 + ((i * 7) % 5) * 0.12;
    if (i % 5 === 4) { k.cyl(x, y, z, 0.35, 0.45, 3 * s, 0x5a4030, 5); k.sph(x, y + 3 * s + 2 * s, z, 2.6 * s, BROAD[i % 2]); }   // cây tán tròn
    else k.cyl(x, y, z, 0, 3.2 * s, 9 * s, PINE[i % 3], 6);                                                                   // thông
  }
  // Mấy cây trên đỉnh bằng (đỉnh cao 49, mặt đỉnh bán kính ~18)
  for (let i = 0; i < NGU_BINH_TREES.top; i++) {
    const a = ((i * 0.7548777 + 0.3) % 1) * Math.PI * 2, rr = 4 + 12 * ((i * 0.5698403) % 1);
    k.cyl(Math.cos(a) * rr * 1.4, 48.4, Math.sin(a) * rr * 0.7, 0, 2.8, 8 + (i % 3), PINE[i % 3], 6);
  }
}
/** Số cây trên núi Ngự Bình: sườn, đỉnh. */
const NGU_BINH_TREES = { slope: 360, top: 30 };

/** Hiển Lâm Các: gác gỗ ba tầng mái, mái ngói vàng xen xanh, hồ lô đồng trên nóc (hình chi tiết ở hue/temple.ts). */
function hienLamCac(k: Kit) {
  k.geo(pavilionGeometry());
}

/** Nhà thờ chính tòa Phủ Cam: mặt tiền chữ A nhọn cao vút, thánh giá trên đỉnh, gian giữa mái dốc, tháp chuông bên cạnh. */
function phuCam(k: Kit) {
  const W = 0xeeeae0, G = 0x8a8f96, D = 0x3a4048;
  k.box(0, 0, -14, 26, 14, 40, W);                                                       // gian giữa
  k.pyr(0, 14, -14, 28, 42, 16, G);
  k.pyr(0, 0, 8, 34, 5, 58, W);                                                          // mặt tiền chữ A
  k.pyr(0, 0, 10.6, 12, 0.6, 30, D);                                                     // kính màu giữa mặt tiền
  k.box(0, 0, 10.8, 6, 6, 0.4, 0x2a2420);                                                // cửa chính
  k.cyl(0, 56, 8, 0.25, 0.5, 8, 0xd8d0c0, 6); k.box(0, 61, 8, 3.2, 0.5, 0.5, 0xd8d0c0);  // thánh giá
  k.box(22, 0, -4, 7, 36, 7, W); k.pyr(22, 36, -4, 7.4, 7.4, 10, G);                     // tháp chuông
  k.box(22, 26, -0.45, 3, 5, 0.3, D);
  for (let i = -3; i <= 3; i++) for (const sx of [-1, 1]) k.box(sx * 13.05, 3, -14 + i * 5, 0.3, 8, 1.6, D);   // cửa sổ dọc
}

/** Cầu ngói Thanh Toàn: cầu gỗ có mái ngói vắt qua mương, hai đầu bậc gạch. */
function cauNgoi(k: Kit) {
  k.box(0, 0, 0, 40, 0.06, 12, 0x5f8a86);   // mương nước dưới cầu (theo khung công trình; flat() dùng tọa độ thế giới nên rơi vào giữa bản đồ)
  k.box(0, 0, 0, 18, 1.4, 4.4, 0x8a8478);
  k.box(0, 1.4, 0, 17, 0.3, 4, 0x6a4a30);
  for (let i = 0; i < 7; i++) for (const sz of [-1.8, 1.8]) k.box(-8 + i * 2.66, 1.7, sz, 0.3, 2.6, 0.3, 0x5a3a22);
  k.gable(0, 4.3, 0, 18, 6, 1.8, 0x8a3a2a);
  k.box(0, 6.1, 0, 18.4, 0.3, 0.4, 0x8a3a2a);
}

// ─────────────────────────── dàn cảnh theo bản đồ ───────────────────────────

/**
 * Dựng cảnh nền cho bản đồ; trả về mesh (1 lệnh vẽ) + các vùng không đặt nhà chung chung,
 * hoặc null nếu bản đồ không có cảnh riêng.
 */
export function buildLandmarks(mapId: MapId): { mesh: THREE.Mesh; flags: THREE.Group; keepout: Keepout[] } | null {
  const k = new Kit();
  const keep: Keepout[] = [];
  const at = (x: number, z: number, s: number, fn: (k: Kit) => void, r: number, face?: number) => {
    k.place(x, z, s, face); fn(k); keep.push({ x, z, r });
  };
  if (mapId === 'ha_noi') {
    longBien(k, -150, 1.5);                              // cầu Long Biên qua sông Hồng (bắc)
    at(88, -92, 2.0, cotCo, 45);                         // Cột cờ Hà Nội (đông bắc)
    hoGuom(k, 124, 18);                                  keep.push({ x: 124, z: 18, r: 60 });   // Hồ Gươm, Tháp Rùa (đông)
    at(108, 122, 1.5, nhaHatLon, 45);                     // Nhà hát Lớn (đông nam)
    at(-8, 128, 2.3, nhaThoLon, 45);                     // Nhà thờ Lớn (nam)
    at(-98, 98, 4.2, chuaMotCot, 46);                    // Chùa Một Cột (tây nam)
    at(-128, 18, 4.6, khueVanCac, 42);                   // Văn Miếu – Khuê Văn Các (tây)
    at(-185, -62, 0.62, keangnam, 45);                   // Keangnam (tây, xa)
    at(-118, -128, 0.62, lotte, 40);                     // Lotte Center (tây bắc)
  } else if (mapId === 'sai_gon') {
    k.flat(-330, -260, 330, -88.5, 0.04, 0x5f7f7a);                                      // sông Sài Gòn phía bắc (map v5 rộng ±84 m)
    keep.push({ x: 0, z: -150, r: 70 });
    at(95, -165, 0.85, landmark81, 45);                  // Landmark 81 (bên kia sông, đông bắc)
    at(-40, -178, 1.35, baSon, 0, 0);                    // cầu Ba Son vắt qua sông
    at(-118, -100, 2.4, nhaRong, 0);                     // Bến Nhà Rồng (bờ sông, tây bắc)
    at(150, 20, 0.95, bitexco, 40);                      // Bitexco (đông)
    at(-125, -8, 1.45, ducBa, 45);                       // Nhà thờ Đức Bà (tây)
    at(-118, 78, 2.0, buuDien, 70);                      // Bưu điện Thành phố (tây nam)
    at(-48, 128, 1.7, dinhDocLap, 70);                   // Dinh Độc Lập (nam)
    at(52, 125, 2.0, benThanh, 55);                      // Chợ Bến Thành (nam)
    at(122, 92, 1.7, ubnd, 55);                          // UBND Thành phố (đông nam)
  } else if (mapId === 'hue') {
    // Huế: Kinh thành, Kỳ Đài, Ngọ Môn sau Đại Nội; sông Hương chảy ngang ngay sau Bến sông (toạ độ dưới đây theo
    // bản cũ: Đại Nội bắc, Bến sông nam; bản v4 xoay cả cảnh 180° ở cuối hàm).
    // Công trình phóng to, đặt gần như Hà Nội / Sài Gòn để nhìn thấy từ trong trận.
    k.flat(-330, 84, 330, 132, 0.04, 0x5f8a86);                                          // sông Hương
    k.flat(-330, 132, 330, 144, 0.05, 0x6a8a4a);                                         // bãi cỏ bờ nam
    keep.push({ x: 0, z: 108, r: 30 });
    k.place(0, -124, 1); k.box(0, 0, 0, 640, 8, 6, 0x6f6a5c, 0);                         // tường Kinh thành
    at(-75, -150, 2.4, kyDai, 45);                        // Kỳ Đài (bắc, cột cờ cao nhất)
    at(62, -195, 3.4, ngoMon, 100);                        // Ngọ Môn (đông bắc, sau tường thành)
    at(-70, 96, 2.6, phuVanLau, 22);                      // Phu Văn Lâu (bờ bắc sông Hương)
    at(150, 108, 3.0, truongTien, 0, 90);                 // cầu Trường Tiền vắt qua sông
    at(-150, 100, 3.2, thienMu, 45);                      // chùa Thiên Mụ (bờ sông, phía tây)
    for (const [x, z, f] of [[20, 104, 80], [-115, 118, 100], [95, 120, 260]] as const) at(x, z, 2.0, thuyenRong, 0, f);   // thuyền rồng
    at(-10, 190, 2.2, nguBinh, 90);                       // núi Ngự Bình (nam, bên kia sông)
    at(150, 170, 4.0, khaiDinh, 70, 180);                 // lăng Khải Định (đông nam, bên kia sông)
    at(-135, 22, 4.2, hienLamCac, 50);                    // Hiển Lâm Các (tây; bản v4 sau xoay: đông, sau Sân Điện)
    at(135, -20, 1.8, phuCam, 45);                        // nhà thờ Phủ Cam (đông)
    at(-120, 165, 4.0, cauNgoi, 40);                     // cầu ngói Thanh Toàn (tây nam, bên kia sông)
  } else return null;
  const geo = mergeGeometries(k.geos)!;
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'landmarks';
  const flags = buildFlags(k.flags);
  // Huế bản v4: Bến sông (phe Công) ở phía bắc, Đại Nội ở phía nam → cả cảnh xa xoay 180° để sông Hương nằm sau
  // Bến sông, Kinh thành / Kỳ Đài / Ngọ Môn nằm sau Đại Nội
  if (mapId === 'hue') {
    geo.rotateY(Math.PI);
    flags.rotation.y = Math.PI;
    for (const p of keep) { p.x = -p.x; p.z = -p.z; }
  }
  return { mesh, flags, keepout: keep.filter((p) => p.r > 0) };
}
