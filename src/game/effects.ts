import * as THREE from 'three';
import { bulletHoleTexture, muzzleFlashTexture } from './graphics';
import type { WallMark } from './infection/wallMarks';
import { SurfaceGrid } from './surfaceGrid';
import { ArcFx } from './arcFx';
import { Blasts, type BlastKind } from './blastFx';
import { GasFx } from './gasFx';

/** Màu vệt đạn thường. */
const TRACER_COLOR = 0xffe6a0;

/** Kiểu hạt khi đạn trúng từng loại vật liệu. */
interface ImpactStyle { color: number; count: number; speed: number; size: number; life: number; gravity: number; decal: boolean; spark?: number }
export const IMPACT: Record<string, ImpactStyle> = {
  wall: { color: 0xcab89a, count: 7, speed: 1.6, size: 0.06, life: 0.55, gravity: 3, decal: true },       // bụi gạch, vữa
  boundary: { color: 0xcab89a, count: 7, speed: 1.6, size: 0.06, life: 0.55, gravity: 3, decal: true },
  floor: { color: 0x8c8a85, count: 6, speed: 1.8, size: 0.05, life: 0.45, gravity: 5, decal: true },
  wood: { color: 0x9b6b3c, count: 7, speed: 3.2, size: 0.045, life: 0.6, gravity: 11, decal: true },     // mảnh gỗ
  crate: { color: 0x8a5a2b, count: 7, speed: 3.2, size: 0.045, life: 0.6, gravity: 11, decal: true },
  stall: { color: 0x8a5a2b, count: 6, speed: 2.8, size: 0.04, life: 0.5, gravity: 11, decal: true },
  foliage: { color: 0x3f6b2e, count: 8, speed: 2.2, size: 0.05, life: 0.7, gravity: 4, decal: false },   // lá vụn, không để vết
  planter: { color: 0x6b5a40, count: 6, speed: 2, size: 0.05, life: 0.5, gravity: 9, decal: true },    // đất
  car: { color: 0xffd27a, count: 7, speed: 6.5, size: 0.022, life: 0.28, gravity: 14, decal: true, spark: 0xfff0b0 }, // tia lửa kim loại
  truck: { color: 0xffd27a, count: 7, speed: 6.5, size: 0.022, life: 0.28, gravity: 14, decal: true, spark: 0xfff0b0 },
  moto: { color: 0xffd27a, count: 6, speed: 6, size: 0.022, life: 0.28, gravity: 14, decal: true, spark: 0xfff0b0 },
};

// ───────────────────────── Bước 4: hiệu ứng chiến đấu (chỉ mức Cao / Cực cao) ─────────────────────────

/** Loại lỗ đạn theo vật liệu trúng. */
type HoleKind = 'plaster' | 'floor' | 'wood' | 'metal';
const HOLE_OF: Record<string, HoleKind> = { foliage: 'wood', wall: 'plaster', boundary: 'plaster', planter: 'plaster', floor: 'floor', wood: 'wood', crate: 'wood', stall: 'wood', car: 'metal', truck: 'metal', moto: 'metal' };

/**
 * Thông số hiệu ứng chiến đấu mức Cao / Cực cao (chỉnh ở đây).
 * holeSize: cạnh lỗ đạn (m); holes: số lỗ giữ lại mỗi loại; dust: bụi bung ra khi trúng (màu, cỡ đầu → cuối m, đời s, độ đặc);
 * sparks: số tia lửa (kim loại / đá), xác suất có tia lửa ở tường đá; muzzleSmoke: khói đầu nòng sau mỗi phát.
 */
export const COMBAT_FX = {
  holes: 260,
  holeSize: { plaster: 0.17, floor: 0.16, wood: 0.15, metal: 0.13 } as Record<HoleKind, number>,
  dust: {
    plaster: { color: 0xd8cbb2, size: [0.16, 0.85], life: 1.2, alpha: 0.65, n: 3 },
    floor: { color: 0xb5ad9e, size: [0.14, 0.75], life: 1.1, alpha: 0.6, n: 3 },
    wood: { color: 0xa98058, size: [0.1, 0.45], life: 0.8, alpha: 0.35, n: 2 },
    metal: { color: 0x6c6a66, size: [0.08, 0.4], life: 0.6, alpha: 0.28, n: 2 },
  } as Record<HoleKind, { color: number; size: [number, number]; life: number; alpha: number; n: number }>,
  sparks: { metal: 12, stoneChance: 0.3, stone: 3 },
  muzzleSmoke: { size: [0.06, 0.4] as [number, number], life: 0.9, alpha: 0.16 },
};

/** Vẽ ảnh vuông có kênh trong suốt (canvas → texture sRGB). */
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, h = size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = h;
  draw(c.getContext('2d')!, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Hạt ngẫu nhiên cố định (lỗ đạn vẽ một lần, giống nhau mỗi lần tải). */
function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

/** Đa giác méo quanh tâm (miệng hố vỡ lởm chởm). */
function jagged(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, rough: number, n: number, R: () => number) {
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, rr = r * (1 - rough + R() * rough * 2);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}

/**
 * Lỗ đạn theo vật liệu: vữa (hố vỡ sáng màu vữa, lõi đen, vết nứt), nền (hố xám, cháy xém), gỗ (lỗ dẹt, dăm gỗ
 * theo thớ), kim loại (lỗ nhỏ tròn, viền kim loại sáng bị móp, quầng xém).
 */
export function holeTexture(kind: HoleKind) {
  return canvasTex(128, (g, s) => {
    const R = rng(kind.length * 7919 + 13), c = s / 2;
    if (kind === 'metal') {
      const sc = g.createRadialGradient(c, c, 0, c, c, c * 0.95);
      sc.addColorStop(0, 'rgba(20,18,16,0.55)'); sc.addColorStop(0.5, 'rgba(30,26,22,0.25)'); sc.addColorStop(1, 'rgba(30,26,22,0)');
      g.fillStyle = sc; g.fillRect(0, 0, s, s);
      const ring = g.createRadialGradient(c, c, c * 0.18, c, c, c * 0.48);
      ring.addColorStop(0, 'rgba(235,235,240,0.95)'); ring.addColorStop(0.55, 'rgba(160,162,168,0.8)'); ring.addColorStop(1, 'rgba(120,120,125,0)');
      g.fillStyle = ring; g.beginPath(); g.arc(c, c, c * 0.48, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(8,8,8,1)'; jagged(g, c, c, c * 0.2, 0.12, 14, R); g.fill();
      return;
    }
    if (kind === 'wood') {
      // Dăm gỗ theo thớ (dọc trục y của ảnh)
      g.strokeStyle = 'rgba(214,176,124,0.85)'; g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = c + (R() - 0.5) * c * 0.55, len = c * (0.35 + R() * 0.5), w = 1.5 + R() * 3;
        g.lineWidth = w; g.beginPath(); g.moveTo(x, c - len); g.lineTo(x + (R() - 0.5) * 6, c + len); g.stroke();
      }
      const sh = g.createRadialGradient(c, c, 0, c, c, c * 0.5);
      sh.addColorStop(0, 'rgba(25,16,8,0.9)'); sh.addColorStop(1, 'rgba(40,26,12,0)');
      g.fillStyle = sh; g.save(); g.translate(c, c); g.scale(0.7, 1.15); g.beginPath(); g.arc(0, 0, c * 0.5, 0, Math.PI * 2); g.restore(); g.fill();
      g.fillStyle = 'rgba(6,4,2,1)'; g.save(); g.translate(c, c); g.scale(0.75, 1.25); jagged(g, 0, 0, c * 0.17, 0.25, 12, R); g.restore(); g.fill();
      return;
    }
    // Vữa / nền: hố vỡ lởm chởm, đáy hố tối dần vào lõi, vài vết nứt
    const floor = kind === 'floor';
    g.fillStyle = floor ? 'rgba(70,66,60,0.35)' : 'rgba(40,34,28,0.18)';
    jagged(g, c, c, c * 0.92, 0.3, 22, R); g.fill();
    g.fillStyle = floor ? 'rgba(205,200,190,0.75)' : 'rgba(240,232,214,0.9)';
    jagged(g, c, c, c * 0.62, 0.32, 18, R); g.fill();
    const pit = g.createRadialGradient(c, c, c * 0.08, c, c, c * 0.5);
    pit.addColorStop(0, 'rgba(10,9,8,1)'); pit.addColorStop(0.35, 'rgba(60,54,46,0.95)'); pit.addColorStop(1, 'rgba(150,140,124,0)');
    g.fillStyle = pit; jagged(g, c, c, c * 0.5, 0.25, 16, R); g.fill();
    g.strokeStyle = 'rgba(30,26,22,0.75)'; g.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      let a = R() * Math.PI * 2, x = c + Math.cos(a) * c * 0.3, y = c + Math.sin(a) * c * 0.3;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * c * 0.12; y += Math.sin(a) * c * 0.12; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(4,4,4,1)'; jagged(g, c, c, c * 0.13, 0.2, 12, R); g.fill();
  });
}

/** Ngọn lửa đầu nòng nhìn ngang: gốc sáng trắng, thon dài ra trước, viền cam, vài tia lởm chởm. Trục dài = trục y ảnh (gốc ở dưới). */
export function flameTexture() {
  return canvasTex(64, (g, s) => {
    const w = s, h = s * 4, R = rng(4242);
    for (let layer = 0; layer < 3; layer++) {
      const k = 1 - layer * 0.3;
      const grd = g.createLinearGradient(0, h, 0, h * (0.05 + layer * 0.15));
      grd.addColorStop(0, layer === 2 ? 'rgba(255,255,240,1)' : 'rgba(255,230,160,1)');
      grd.addColorStop(0.35, layer === 0 ? 'rgba(255,150,50,0.85)' : 'rgba(255,210,120,0.9)');
      grd.addColorStop(1, 'rgba(255,110,30,0)');
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(w / 2 - w * 0.16 * k, h);
      const steps = 8;
      for (let i = 1; i <= steps; i++) { const t = i / steps; g.lineTo(w / 2 - w * 0.42 * k * Math.sin(t * Math.PI) * (0.7 + R() * 0.5), h - t * h * (0.95 - layer * 0.15)); }
      for (let i = steps; i >= 1; i--) { const t = i / steps; g.lineTo(w / 2 + w * 0.42 * k * Math.sin(t * Math.PI) * (0.7 + R() * 0.5), h - t * h * (0.95 - layer * 0.15)); }
      g.lineTo(w / 2 + w * 0.16 * k, h); g.closePath(); g.fill();
    }
  }, 256);
}

/** Ảnh khói mềm (đốm tròn mờ có vân), dùng cho bụi trúng đạn và khói đầu nòng. */
function puffTexture() {
  return canvasTex(64, (g, s) => {
    const R = rng(99), c = s / 2;
    for (let i = 0; i < 14; i++) {
      const x = c + (R() - 0.5) * s * 0.42, y = c + (R() - 0.5) * s * 0.42, r = s * (0.14 + R() * 0.2);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, s, s);
    }
  });
}

/** Ngọn lửa phụt dọc theo nòng: 2 tấm bắt chéo chứa trục nòng (nhìn ngang thấy lửa thon dài, nhìn thẳng thấy chữ thập). */
export function buildFlameProngs(mat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);      // gốc ở đầu nòng, kéo dài theo +y
  geo.rotateX(Math.PI / 2);      // trục dài → +z
  for (const rz of [0, Math.PI / 2]) {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.z = rz;
    grp.add(m);
  }
  return grp;
}

const PUFF_VS = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
attribute float aRot;
varying float vAlpha;
varying vec3 vColor;
varying float vRot;
uniform float uScale;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aSize * uScale / max(0.1, -mv.z), 512.0);
  vAlpha = aAlpha; vColor = aColor; vRot = aRot;
}`;
const PUFF_FS = `
uniform sampler2D map;
varying float vAlpha;
varying vec3 vColor;
varying float vRot;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float c = cos(vRot), s = sin(vRot);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
  float a = texture2D(map, p).a * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}`;

/** Bụi / khói mềm: một Points (1 lệnh vẽ), mỗi hạt to dần, mờ dần, trôi chậm. */
class Puffs {
  readonly N = 160;
  points: THREE.Points;
  private pos: Float32Array; private vel: Float32Array; private size: Float32Array; private alpha: Float32Array;
  private color: Float32Array; private rot: Float32Array;
  private s0 = new Float32Array(this.N); private s1 = new Float32Array(this.N); private a0 = new Float32Array(this.N);
  private life = new Float32Array(this.N); private max = new Float32Array(this.N); private spin = new Float32Array(this.N);
  private idx = 0;
  private col = new THREE.Color();
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.N * 3); this.vel = new Float32Array(this.N * 3);
    this.size = new Float32Array(this.N); this.alpha = new Float32Array(this.N); this.color = new Float32Array(this.N * 3); this.rot = new Float32Array(this.N);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      vertexShader: PUFF_VS, fragmentShader: PUFF_FS, transparent: true, depthWrite: false,
      uniforms: { map: { value: puffTexture() }, uScale: { value: 800 } },
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    scene.add(this.points);
  }
  /** Cỡ hạt tính theo chiều cao khung hình (điểm ảnh trên 1 m ở khoảng cách 1 m). */
  setViewport(heightPx: number, fovDeg: number) {
    (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
  }
  emit(p: THREE.Vector3, v: THREE.Vector3, color: number, s0: number, s1: number, life: number, alpha: number) {
    const i = this.idx++ % this.N;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
    // Bụi ngoài trời nhận ánh sáng chung: làm tối nhẹ để không phát sáng trong chỗ râm
    this.col.set(color).convertSRGBToLinear().multiplyScalar(0.8);
    this.color[i * 3] = this.col.r; this.color[i * 3 + 1] = this.col.g; this.color[i * 3 + 2] = this.col.b;
    this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = alpha; this.life[i] = this.max[i] = life * (0.8 + Math.random() * 0.4);
    this.rot[i] = Math.random() * Math.PI * 2; this.spin[i] = (Math.random() - 0.5) * 1.2;
    this.size[i] = s0; this.alpha[i] = alpha;
  }
  update(dt: number) {
    let any = false;
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      const t = 1 - Math.max(0, this.life[i]) / this.max[i];       // 0 → 1
      const j = i * 3, drag = Math.max(0, 1 - dt * 2.5);
      this.vel[j] *= drag; this.vel[j + 2] *= drag; this.vel[j + 1] = this.vel[j + 1] * drag + dt * 0.25;  // bụi bốc lên nhẹ
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * (1 - (1 - t) * (1 - t));
      this.alpha[i] = this.life[i] > 0 ? this.a0[i] * Math.min(1, t * 8) * (1 - t) * (1 - t) : 0;
      this.rot[i] += this.spin[i] * dt;
    }
    if (!any) return;
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = a.aColor.needsUpdate = a.aRot.needsUpdate = true;
  }
  clear() { this.life.fill(0); this.alpha.fill(0); (this.points.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true; }
}

/** Tia lửa: đoạn thẳng sáng (HDR, cộng màu → bloom) kéo dài theo hướng bay, rơi theo trọng lực. */
class Sparks {
  readonly N = 120;
  lines: THREE.LineSegments;
  private pos: Float32Array; private col: Float32Array;
  private p = new Float32Array(this.N * 3); private v = new Float32Array(this.N * 3);
  private life = new Float32Array(this.N); private max = new Float32Array(this.N);
  private tint: (THREE.Color | undefined)[] = [];
  private idx = 0;
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.N * 6); this.col = new Float32Array(this.N * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }
  emit(at: THREE.Vector3, n: THREE.Vector3, count: number, speed: number, tint?: THREE.Color) {
    for (let k = 0; k < count; k++) {
      const i = this.idx++ % this.N, j = i * 3;
      this.p[j] = at.x; this.p[j + 1] = at.y; this.p[j + 2] = at.z;
      // Bật ra theo pháp tuyến, toả hình nón rộng
      const sp = speed * (0.5 + Math.random() * 0.7);
      this.v[j] = (n.x * 0.8 + (Math.random() - 0.5) * 1.3) * sp;
      this.v[j + 1] = (n.y * 0.8 + (Math.random() - 0.2) * 1.1) * sp;
      this.v[j + 2] = (n.z * 0.8 + (Math.random() - 0.5) * 1.3) * sp;
      this.tint[i] = tint;
      this.life[i] = this.max[i] = tint ? 0.12 + Math.random() * 0.12 : 0.18 + Math.random() * 0.3;
    }
  }
  update(dt: number) {
    let any = false;
    for (let i = 0; i < this.N; i++) {
      const j = i * 3, o = i * 6;
      if (this.life[i] <= 0) {
        if (this.col[o] !== 0) { this.col.fill(0, o, o + 6); any = true; }
        continue;
      }
      any = true;
      this.life[i] -= dt;
      this.v[j + 1] -= 9.8 * dt;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      // Đuôi = vị trí lùi lại theo vận tốc (vệt nhoè chuyển động ~ 22 ms)
      const tail = 0.022;
      this.pos[o] = this.p[j]; this.pos[o + 1] = this.p[j + 1]; this.pos[o + 2] = this.p[j + 2];
      this.pos[o + 3] = this.p[j] - this.v[j] * tail; this.pos[o + 4] = this.p[j + 1] - this.v[j + 1] * tail; this.pos[o + 5] = this.p[j + 2] - this.v[j + 2] * tail;
      const f = Math.max(0, this.life[i] / this.max[i]);
      // Tia cận chiến có đầu trắng, đuôi theo màu vũ khí / vuốt.
      const tint = this.tint[i];
      if (tint) {
        const hot = 2 * f * f * f;
        this.col[o] = 5 * f * tint.r + hot; this.col[o + 1] = 5 * f * tint.g + hot; this.col[o + 2] = 5 * f * tint.b + hot;
        this.col[o + 3] = f * tint.r; this.col[o + 4] = f * tint.g; this.col[o + 5] = f * tint.b;
        continue;
      }
      // Trắng vàng → cam đỏ khi nguội
      const r = 6 * f + 1.2, gg = 4.2 * f * f + 0.35, b = 2.2 * f * f * f;
      this.col[o] = r * f; this.col[o + 1] = gg * f; this.col[o + 2] = b * f;
      this.col[o + 3] = r * f * 0.25; this.col[o + 4] = gg * f * 0.2; this.col[o + 5] = 0;
    }
    if (!any) return;
    const a = this.lines.geometry.attributes;
    a.position.needsUpdate = a.color.needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}

/** Vết dao: vài đường khía sẫm, mép sáng (vữa/gỗ lộ ra), hai đầu thon nhọn. */
function slashTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d')!;
  const line = (y0: number, y1: number, w: number, color: string) => {
    x.strokeStyle = color; x.lineCap = 'round';
    // Vẽ nhiều đoạn ngắn để nét dày ở giữa, thon ở hai đầu
    const N = 40;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, tm = (t0 + t1) / 2;
      x.lineWidth = Math.max(0.5, w * Math.sin(tm * Math.PI));
      x.beginPath();
      x.moveTo(12 + t0 * 232, y0 + (y1 - y0) * t0 + Math.sin(t0 * 3) * 2);
      x.lineTo(12 + t1 * 232, y0 + (y1 - y0) * t1 + Math.sin(t1 * 3) * 2);
      x.stroke();
    }
  };
  line(30, 26, 9, 'rgba(235,225,205,0.55)');
  line(32, 28, 5, 'rgba(25,20,15,0.95)');
  line(41, 39, 4, 'rgba(235,225,205,0.4)');
  line(42, 40, 2.2, 'rgba(25,20,15,0.85)');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Vết cào của quái vật: bốn rãnh song song, sâu và sẫm hơn vết dao. */
function clawTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const x = c.getContext('2d')!;
  x.lineCap = 'round';
  [[22, 8, 238, 13], [58, 0, 250, 17], [96, 4, 246, 16], [132, 14, 226, 12]].forEach(([y, x0, x1, w]) => {
    for (const [color, k, dy] of [['rgba(232,222,204,0.6)', 1, -2.5], ['rgba(18,13,10,0.97)', 0.62, 1]] as const) {
      x.strokeStyle = color;
      for (let i = 0; i < 44; i++) {
        const at = (t: number) => [x0 + 8 + (x1 - x0 - 8) * t, y + dy + Math.sin(t * 2.6 + y) * 4 - t * 8] as const;
        x.lineWidth = Math.max(0.5, w * k * Math.sin(((i + 0.5) / 44) * Math.PI) ** 0.7);
        x.beginPath(); x.moveTo(...at(i / 44)); x.lineTo(...at((i + 1) / 44)); x.stroke();
      }
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _zAxis = new THREE.Vector3(0, 0, 1), _mark = new THREE.Vector3(), _markX = new THREE.Vector3(), _markY = new THREE.Vector3(), _markQ = new THREE.Quaternion();
/** Vết đạn, tia lửa/mảnh vụn, đường đạn, lửa đầu nòng (gom pool để không tạo rác). */
/** Đèn điểm dùng chung: màu theo nguồn; ánh lửa bom xăng: cường độ, tầm (m), chỉ khi mắt ở trong khoảng `near` (m). */
const LAMP = { muzzle: 0xffb050, blast: 0xffa058, fire: 0xff7a2a, fireK: 16, fireRange: 9, near: 26 } as const;

export class Effects {
  private muzzleAt = new THREE.Vector3();
  /** Vết đạn: 1 InstancedMesh = 1 lệnh vẽ cho cả 150 vết. */
  private decals: THREE.InstancedMesh;
  private readonly D = 150;
  private decalIdx = 0;
  /** Vết chém dao (tối đa 40). */
  private slashes: THREE.Mesh[] = [];
  private slashRoot = new THREE.Group();
  private slashMaterial: THREE.MeshBasicMaterial;
  private clawMaterial: THREE.MeshBasicMaterial;
  private slashIdx = 0;
  private dummy = new THREE.Object3D();
  private particles: THREE.InstancedMesh;
  private pPos: Float32Array;
  private pVel: Float32Array;
  private pLife: Float32Array;
  private pSize: Float32Array;
  private pGrav: Float32Array;
  private pIdx = 0;
  private readonly P = 400;
  /** Tia điện nảy của Lươn Điện. */
  readonly arcs = new ArcFx();
  private tracers: { line: THREE.Line; life: number }[] = [];
  private tracerIdx = 0;
  private flashes: { mesh: THREE.Mesh; life: number }[] = [];
  private flashIdx = 0;
  private light: THREE.PointLight;
  private lightLife = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private v = new THREE.Vector3();
  private col = new THREE.Color();
  /** Mức Cao / Cực cao: lỗ đạn theo vật liệu (có nhận sáng / bóng), bụi mềm, tia lửa, khói nòng, lửa nòng dọc. */
  private fancy = false;
  private holes = new Map<HoleKind, { mesh: THREE.InstancedMesh; idx: number }>();
  private puffs: Puffs;
  private sparks: Sparks;
  private prongs: { g: THREE.Group; life: number }[] = [];
  private prongIdx = 0;
  /** Lưới tam giác hình bản đồ: dời lỗ đạn ra đúng mặt tường nhìn thấy (dựng dần khi ở mức Cao / Cực cao). */
  private surfRoot: THREE.Object3D | null = null;
  /** Vùng không để lại vết: khung bao từng lá cờ, từng di tích. */
  private untouchable: THREE.Sphere[] = [];
  private noMark(p: THREE.Vector3) { return this.untouchable.some((b) => b.containsPoint(p)); }
  private grid: SurfaceGrid | null = null;
  private _hp = new THREE.Vector3();
  private _hn = new THREE.Vector3();

  /** Hình bản đồ đang chơi (đổi bản đồ thì gọi lại). */
  /** Lưới hình bản đồ khi đã dựng xong (đối chiếu đường đạn với hình thật), null khi chưa có. */
  get surfaces(): SurfaceGrid | null { return this.grid?.ready ? this.grid : null; }
  setSurfaces(root: THREE.Object3D | null) {
    this.surfRoot = root;
    this.grid = null;
    this.untouchable = [];
    // Cờ (người dùng 2026-12-21): cả tường quanh lá cờ cũng không để lại vết đạn, vết dao
    root?.traverse((o) => {
      for (const [x, y, z, r] of (o.userData.noMarkSpheres ?? []) as number[][]) {
        this.untouchable.push(new THREE.Sphere(new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld), r));
      }
    });
    this.clearSlashes();
  }

  /** Bật / tắt hiệu ứng chiến đấu kiểu mới (bước 4). Tắt thì y như cũ. */
  setFancy(on: boolean) {
    if (on === this.fancy) return;
    this.fancy = on;
    this.clearDecals();
  }
  get isFancy() { return this.fancy; }

  /** Cỡ hạt bụi / khói theo khung hình (gọi khi đổi cỡ cửa sổ / FOV). */
  setViewport(heightPx: number, fovDeg: number) { this.puffs.setViewport(heightPx, fovDeg); }

  /** Khói, lửa, cầu lửa, bụi của lựu đạn và bom: một lưới, một lệnh vẽ. */
  readonly gas: GasFx;
  readonly blasts: Blasts;
  /** Vụ nổ (chỉ hình): `floor` = mặt đất ngay dưới chỗ nổ. */
  blast(kind: BlastKind, p: THREE.Vector3, floor: number) { this.blasts.spawn(kind, p.x, p.y, p.z, floor); }

  constructor(scene: THREE.Scene) {
    this.gas = new GasFx(scene);
    this.blasts = new Blasts(this.gas);
    const dGeo = new THREE.PlaneGeometry(0.14, 0.14);
    const dMat = new THREE.MeshBasicMaterial({ map: bulletHoleTexture(), transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    this.decals = new THREE.InstancedMesh(dGeo, dMat, this.D);
    this.decals.frustumCulled = false;
    this.decals.count = 0;
    scene.add(this.decals);
    this.slashMaterial = new THREE.MeshBasicMaterial({ map: slashTexture(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -1, depthWrite: false });
    this.clawMaterial = this.slashMaterial.clone();
    this.clawMaterial.map = clawTexture();
    scene.add(this.slashRoot);
    this.particles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), this.P);
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particles.frustumCulled = false;
    this.pPos = new Float32Array(this.P * 3);
    this.pVel = new Float32Array(this.P * 3);
    this.pLife = new Float32Array(this.P);
    this.pSize = new Float32Array(this.P);
    this.pGrav = new Float32Array(this.P);
    for (let i = 0; i < this.P; i++) {
      this.particles.setMatrixAt(i, this.m4.makeScale(0, 0, 0));
      this.particles.setColorAt(i, this.col.set(0xffffff));
    }
    scene.add(this.particles, this.arcs.mesh);

    const tMat = new THREE.LineBasicMaterial({ color: new THREE.Color(TRACER_COLOR).multiplyScalar(2.5), transparent: true, opacity: 0.6 });
    for (let i = 0; i < 40; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(g, tMat.clone());
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.tracers.push({ line, life: 0 });
    }
    const fMat = new THREE.MeshBasicMaterial({ map: muzzleFlashTexture(), color: new THREE.Color(1, 0.9, 0.75).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), fMat);
      mesh.visible = false;
      scene.add(mesh);
      this.flashes.push({ mesh, life: 0 });
    }
    this.light = new THREE.PointLight(LAMP.muzzle, 0, 8, 2);
    scene.add(this.light);

    // ── Bước 4 ──
    for (const k of ['plaster', 'floor', 'wood', 'metal'] as HoleKind[]) {
      const mat = new THREE.MeshStandardMaterial({
        map: holeTexture(k), transparent: true, depthWrite: false, roughness: k === 'metal' ? 0.5 : 0.95, metalness: k === 'metal' ? 0.15 : 0,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, COMBAT_FX.holes);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.receiveShadow = true;
      scene.add(mesh);
      this.holes.set(k, { mesh, idx: 0 });
    }
    this.puffs = new Puffs(scene);
    this.sparks = new Sparks(scene);
    const prongMat = new THREE.MeshBasicMaterial({ map: flameTexture(), color: new THREE.Color(1, 0.85, 0.6).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    for (let i = 0; i < 12; i++) {
      const g = buildFlameProngs(prongMat);
      g.visible = false;
      scene.add(g);
      this.prongs.push({ g, life: 0 });
    }
  }

  /** Lỗ đạn kiểu mới: theo vật liệu, cỡ và góc xoay ngẫu nhiên. */
  private hole(p: THREE.Vector3, n: THREE.Vector3, k: HoleKind) {
    if (this.noMark(p)) return;
    const h = this.holes.get(k)!;
    const i = h.idx++ % COMBAT_FX.holes;
    const d = this.dummy;
    d.position.copy(p).addScaledVector(n, 0.005);
    d.lookAt(this.v.copy(d.position).add(n));
    // Gỗ: dăm theo thớ đứng (không xoay ngẫu nhiên hết vòng)
    d.rotateZ(k === 'wood' ? (Math.random() - 0.5) * 0.4 : Math.random() * Math.PI * 2);
    d.scale.setScalar(COMBAT_FX.holeSize[k] * (0.8 + Math.random() * 0.45));
    d.updateMatrix();
    h.mesh.setMatrixAt(i, d.matrix);
    h.mesh.count = Math.min(COMBAT_FX.holes, Math.max(h.mesh.count, i + 1));
    h.mesh.instanceMatrix.needsUpdate = true;
    d.scale.set(1, 1, 1);
  }

  /** Bụi bung ra từ chỗ đạn trúng + tia lửa (kim loại; đá thỉnh thoảng). */
  private impactFancy(p: THREE.Vector3, n: THREE.Vector3, k: HoleKind) {
    const du = COMBAT_FX.dust[k];
    for (let i = 0; i < du.n; i++) {
      this.v.set(n.x * (0.5 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.5, n.y * 0.6 + Math.random() * 0.35, n.z * (0.5 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.5);
      this.s.copy(p).addScaledVector(n, 0.05 + i * 0.04);
      this.puffs.emit(this.s, this.v, du.color, du.size[0] * (0.8 + Math.random() * 0.4), du.size[1] * (0.7 + Math.random() * 0.6), du.life, du.alpha);
    }
    if (k === 'metal') this.sparks.emit(p, n, COMBAT_FX.sparks.metal, 7);
    else if ((k === 'plaster' || k === 'floor') && Math.random() < COMBAT_FX.sparks.stoneChance) this.sparks.emit(p, n, COMBAT_FX.sparks.stone, 5);
  }

  /** Khói mỏng bốc ra đầu nòng sau phát bắn. */
  muzzleSmoke(p: THREE.Vector3, dir: THREE.Vector3 | null) {
    if (!this.fancy) return;
    const m = COMBAT_FX.muzzleSmoke;
    this.v.set((Math.random() - 0.5) * 0.2, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.2);
    if (dir) this.v.addScaledVector(dir, 0.6);
    this.puffs.emit(p, this.v, 0xbcb8b0, m.size[0], m.size[1], m.life, m.alpha);
  }

  /** Đạn trúng vật: vết đạn + hạt theo vật liệu (bụi gạch, mảnh gỗ, tia lửa kim loại). */
  /**
   * Đạn xuyên qua một vật (hộp va chạm từ a tới b theo hướng d): để lỗ vào ở mặt hình thật đầu tiên đạn chạm,
   * lỗ ra ở mặt hình thật cuối cùng (dò ngược từ b). exit = false: đạn dừng trong vật (trúng người ở giữa) → chỉ lỗ vào.
   * Chưa có lưới mặt hình (đang dựng) thì đặt ở mặt hộp như cũ.
   */
  pierce(a: THREE.Vector3, b: THREE.Vector3, kind: string, exit: boolean) {
    const d = this._pd.copy(b).sub(a);
    const len = d.length();
    if (len < 1e-4) return;
    d.divideScalar(len);
    const grid = this.grid?.ready ? this.grid : null;
    const m = 0.06;   // dò rộng hơn hộp một chút (hình có thể nhô ra ngoài hộp)
    if (!grid) {
      this.impact(a, this._pn.copy(d).negate(), kind);
      if (exit) this.impact(b, this._pn.copy(d), kind);
      return;
    }
    const o = this._po.copy(a).addScaledVector(d, -m);
    const t = grid.along(o, d, len + 2 * m, this._pn);
    if (t === null) {   // chỉ qua tán lá: vụn lá bay, không để vết; lọt khoảng trống thì không có gì
      const leaf = grid.along(o, d, len + 2 * m, this._pn, true);
      if (leaf !== null) this.leaves(this._pp.copy(o).addScaledVector(d, leaf), this._pn);
      return;
    }
    this.impact(this._pp.copy(o).addScaledVector(d, t), this._pn, kind, true, true);
    if (!exit) return;
    const o2 = this._po.copy(b).addScaledVector(d, m), back = this._pb.copy(d).negate();
    const t2 = grid.along(o2, back, len + 2 * m, this._pn);
    if (t2 !== null && t2 < len + 2 * m - t - 0.01) this.impact(this._pp.copy(o2).addScaledVector(back, t2), this._pn, kind, true, true);
  }
  private _pd = new THREE.Vector3(); private _po = new THREE.Vector3(); private _pp = new THREE.Vector3(); private _pn = new THREE.Vector3(); private _pb = new THREE.Vector3();

  /** placed: chỗ trúng đã nằm đúng trên mặt hình (không dò lại theo pháp tuyến). */
  impact(p: THREE.Vector3, n: THREE.Vector3, kind: string, decal = true, placed = false) {
    if (kind === 'water') {
      this.burst(p, n, 0xc9ebf4, 12, 2.6, 0.035, 0.48, 12);
      return;
    }
    // Cây (người dùng 2026-12-30): thân cây có vết như trên gỗ, tán lá thì không có vết đạn, vết dao
    const on = this.surfaces?.what(p, n) ?? null;
    if (on === 'leaf' || (kind === 'foliage' && on === null)) { this.leaves(p, n); return; }
    if (on === 'bark' || kind === 'foliage') kind = 'wood';
    const st = IMPACT[kind] ?? IMPACT.wall;
    if (this.fancy) {
      const k = HOLE_OF[kind] ?? 'plaster';
      // Hộp va chạm nằm lùi sau mặt tường nhìn thấy: dời chỗ trúng ra mặt thật (lưới tam giác), theo pháp tuyến mặt đó
      const off = placed ? null : this.grid?.probe(p, n, this._hn) ?? null;
      if (off !== null) { p = this._hp.copy(p).addScaledVector(n, off); n = this._hn; }
      if (decal && st.decal) this.hole(p, n, k);
      // Mảnh vụn ít và nhỏ hơn (bụi mềm làm phần chính), kim loại không bắn vụn
      if (k !== 'metal') this.burst(p, n, this.col.set(st.color).multiplyScalar(0.7).getHex(), Math.ceil(st.count * 0.6), st.speed * 1.2, st.size * 0.6, st.life, Math.max(st.gravity, 8));
      this.impactFancy(p, n, k);
      return;
    }
    if (decal && st.decal && !this.noMark(p)) {
      const i = this.decalIdx++ % this.D;
      const d = this.dummy;
      d.position.copy(p).addScaledVector(n, 0.01);
      d.lookAt(this.v.copy(d.position).add(n));
      d.rotateZ(Math.random() * Math.PI);
      d.updateMatrix();
      this.decals.setMatrixAt(i, d.matrix);
      this.decals.count = Math.min(this.D, Math.max(this.decals.count, i + 1));
      this.decals.instanceMatrix.needsUpdate = true;
    }
    this.burst(p, n, st.color, st.count, st.speed, st.size, st.life, st.gravity);
    if (st.spark) this.burst(p, n, st.spark, 3, st.speed * 1.4, 0.015, 0.15, 6);
  }

  /** Trúng tán lá: vài mảnh lá bay ra. */
  private leaves(p: THREE.Vector3, n: THREE.Vector3) { const st = IMPACT.foliage; this.burst(p, n, st.color, st.count, st.speed, st.size, st.life, st.gravity); }
  /** Chỗ chém là tán lá (không để vết)? */
  private onLeaves(p: THREE.Vector3, n: THREE.Vector3, kind: string) { const on = this.surfaces?.what(p, n) ?? null; return on === 'leaf' || (kind === 'foliage' && on === null); }

  /** Dao chém vào tường: vết khía (nhẹ = vệt dài chéo, đâm = vết ngắn sâu) + vụn vật liệu. */
  slash(p: THREE.Vector3, n: THREE.Vector3, kind: string, heavy: boolean) {
    if (this.noMark(p)) return;
    if (this.onLeaves(p, n, kind)) { this.leaves(p, n); return; }
    this.scar(p, n, heavy ? Math.PI / 2 : -0.35, heavy ? 0.6 : 0.4, heavy ? 0.14 : 0.42, heavy ? 0.06 : 0.1, this.slashMaterial);
    this.impact(p, n, kind, false, true);
  }
  /**
   * Quái vật cào vào tường: mỗi bàn tay một chùm bốn rãnh, đúng chỗ và đúng độ nghiêng của nhát vừa cào (`wallMarks` trong infection/wallMarks.ts).
   * `right`: bên phải của người đánh.
   */
  claw(p: THREE.Vector3, n: THREE.Vector3, kind: string, heavy: boolean, marks: readonly WallMark[], right: THREE.Vector3) {
    if (this.noMark(p)) return;
    if (this.onLeaves(p, n, kind)) { this.leaves(p, n); return; }
    this.scars(p, n, marks, right, heavy ? 0.38 : 0.34, this.clawMaterial);
    this.impact(p, n, kind, false, true);
  }
  /** Chiến Giáp: mỗi lưỡi khía một rãnh. Chỉ bung bụi một lần, chừa chỗ cho chớp và tia sáng ở tâm. */
  sword(p: THREE.Vector3, n: THREE.Vector3, kind: string, heavy: boolean, marks: readonly WallMark[], right: THREE.Vector3) {
    if (this.noMark(p)) return;
    if (this.onLeaves(p, n, kind)) { this.leaves(p, n); return; }
    this.scars(p, n, marks, right, heavy ? 0.24 : 0.16, this.slashMaterial);
    if (this.fancy) this.impactFancy(p, n, HOLE_OF[kind] ?? 'plaster');
  }
  meleeSparks(p: THREE.Vector3, n: THREE.Vector3, color: number, heavy: boolean) {
    this.sparks.emit(p, n, heavy ? 16 : 10, heavy ? 4.6 : 3.6, new THREE.Color(color));
  }
  /** Các vết của một nhát, đặt theo mắt người đánh: `side`, `up` đo trên mặt bị đánh, nên tường xiên hay sàn, trần đều đúng chiều vung. */
  private scars(p: THREE.Vector3, n: THREE.Vector3, marks: readonly WallMark[], right: THREE.Vector3, h: number, material: THREE.MeshBasicMaterial) {
    const x = _markX.copy(right).addScaledVector(n, -right.dot(n));
    if (x.lengthSq() < 0.04) x.set(n.z, 0, -n.x);   // nhìn dọc theo mặt tường
    const y = _markY.crossVectors(n, x.normalize());
    _markQ.setFromRotationMatrix(this.m4.makeBasis(x, y, n));
    for (const m of marks) this.scar(_mark.copy(p).addScaledVector(x, m.side).addScaledVector(y, m.up), n, m.angle, 0.05, m.long, h, material, _markQ);
  }
  private scar(p: THREE.Vector3, n: THREE.Vector3, angle: number, jitter: number, w: number, h: number, material: THREE.MeshBasicMaterial, turned?: THREE.Quaternion) {
    const d = this.dummy;
    d.position.copy(p);
    if (turned) d.quaternion.copy(turned); else d.lookAt(this.v.copy(d.position).add(n));
    d.rotateZ(angle + (Math.random() - 0.5) * jitter);
    const size = this.s.set(w, h, 0.09);
    const geometry = this.surfaces?.slashDecal(p, n, d.rotation, size);
    if (geometry) {
      const i = this.slashIdx++ % 40;
      const existing = this.slashes[i];
      if (existing) {
        existing.geometry.dispose();
        existing.geometry = geometry;
        existing.material = material;
      } else {
        const mesh = new THREE.Mesh(geometry, material);
        this.slashes[i] = mesh;
        this.slashRoot.add(mesh);
      }
    }
  }

  burst(p: THREE.Vector3, n: THREE.Vector3, color: number, count: number, speed: number, size: number, life = 0.45, gravity = 12) {
    for (let k = 0; k < count; k++) {
      const i = this.pIdx++ % this.P;
      this.pPos[i * 3] = p.x; this.pPos[i * 3 + 1] = p.y; this.pPos[i * 3 + 2] = p.z;
      this.pVel[i * 3] = n.x * speed + (Math.random() - 0.5) * speed;
      this.pVel[i * 3 + 1] = n.y * speed + Math.random() * speed * 0.8;
      this.pVel[i * 3 + 2] = n.z * speed + (Math.random() - 0.5) * speed;
      this.pLife[i] = life * (0.75 + Math.random() * 0.5);
      this.pSize[i] = size;
      this.pGrav[i] = gravity;
      this.particles.setColorAt(i, this.col.set(color));
      this.s.setScalar(size);
      this.particles.setMatrixAt(i, this.m4.compose(this.v.copy(p), this.q, this.s));
    }
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;
  }

  /** Vệt đạn; `color`: màu riêng của khẩu (Than Hồng, Lươn Điện). */
  tracer(a: THREE.Vector3, b: THREE.Vector3, color = TRACER_COLOR) {
    const t = this.tracers[this.tracerIdx++ % this.tracers.length];
    (t.line.material as THREE.LineBasicMaterial).color.set(color).multiplyScalar(2.5);
    const arr = t.line.geometry.attributes.position.array as Float32Array;
    arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z;
    t.line.geometry.attributes.position.needsUpdate = true;
    t.line.visible = true;
    t.life = 0.07;
  }

  muzzleFlash(p: THREE.Vector3, camera: THREE.Camera, dir: THREE.Vector3 | null = null, big = false) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.mesh.position.copy(p);
    f.mesh.quaternion.copy(camera.quaternion);
    f.mesh.rotateZ(Math.random() * Math.PI);
    f.mesh.visible = true;
    f.life = 0.05;
    if (this.fancy && dir) {
      // Lửa phụt dọc nòng (nhìn ngang thấy ngọn lửa dài), lõi tròn nhỏ lại
      f.mesh.scale.setScalar(0.55 + Math.random() * 0.2);
      const pr = this.prongs[this.prongIdx++ % this.prongs.length];
      pr.g.position.copy(p);
      pr.g.quaternion.setFromUnitVectors(_zAxis, dir);
      pr.g.rotateZ(Math.random() * Math.PI);
      const len = (big ? 0.55 : 0.38) * (0.8 + Math.random() * 0.4);
      pr.g.scale.set(len * 0.42, len * 0.42, len);
      pr.g.visible = true;
      pr.life = 0.05;
      this.muzzleSmoke(p, dir);
    } else f.mesh.scale.setScalar(1);
    this.muzzleAt.copy(p);
    this.lightLife = 0.05;
  }

  /** Chỉ ánh sáng đầu nòng (súng trên tay mình đã có chớp lửa riêng). */
  muzzleLight(p: THREE.Vector3) {
    this.muzzleAt.copy(p);
    this.lightLife = 0.05;
  }

  clearDecals() {
    this.decals.count = 0; this.decalIdx = 0;
    this.clearSlashes();
    for (const h of this.holes.values()) { h.mesh.count = 0; h.idx = 0; }
    this.puffs?.clear(); this.sparks?.clear(); this.blasts.clear(); this.gas.clear();
  }

  private clearSlashes() {
    for (const mesh of this.slashes) mesh.geometry.dispose();
    this.slashRoot.clear();
    this.slashes.length = 0;
    this.slashIdx = 0;
  }

  update(dt: number) {
    let any = false;
    for (let i = 0; i < this.P; i++) {
      if (this.pLife[i] <= 0) continue;
      any = true;
      this.pLife[i] -= dt;
      const j = i * 3;
      this.pVel[j + 1] -= this.pGrav[i] * dt;
      // Bụi nhẹ bị cản không khí
      if (this.pGrav[i] < 6) { this.pVel[j] *= 1 - dt * 3; this.pVel[j + 2] *= 1 - dt * 3; }
      this.pPos[j] += this.pVel[j] * dt;
      this.pPos[j + 1] += this.pVel[j + 1] * dt;
      this.pPos[j + 2] += this.pVel[j + 2] * dt;
      const sc = this.pLife[i] > 0 ? this.pSize[i] * Math.min(1, this.pLife[i] * 4) : 0;
      this.s.setScalar(sc);
      this.particles.setMatrixAt(i, this.m4.compose(this.v.set(this.pPos[j], this.pPos[j + 1], this.pPos[j + 2]), this.q, this.s));
    }
    if (any) this.particles.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      (t.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, t.life / 0.07) * 0.6;
      if (t.life <= 0) t.line.visible = false;
    }
    for (const f of this.flashes) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) f.mesh.visible = false;
    }
    for (const pr of this.prongs) {
      if (pr.life <= 0) continue;
      pr.life -= dt;
      if (pr.life <= 0) pr.g.visible = false;
    }
    this.arcs.update(dt);
    this.puffs.update(dt);
    this.sparks.update(dt);
    // Dựng dần lưới tam giác (~20 nghìn tam giác mỗi khung): mức Cao / Cực cao đặt mọi lỗ đạn lên mặt hình thật;
    // mọi mức dùng nó để đặt lỗ đạn xuyên vật (pierce)
    if (this.surfRoot) {
      this.grid ??= new SurfaceGrid(this.surfRoot);
      if (!this.grid.ready) this.grid.build(20000);
    }
    this.blasts.update(dt);
    this.gas.flush();
    this.lightLife -= dt;
    // Một đèn điểm dùng chung (thêm đèn là phải biên dịch lại cả cảnh): vụ nổ > đám lửa gần mắt > chớp đầu nòng
    const b = this.blasts.light, f = this.gas.fire, L = this.light;
    if (b) { L.position.set(b.x, b.y, b.z); L.intensity = b.k; L.distance = b.range; L.color.setHex(LAMP.blast); }
    else if (f.k > 0 && f.d2 < LAMP.near ** 2) { L.position.set(f.x, f.y, f.z); L.intensity = LAMP.fireK * f.k; L.distance = LAMP.fireRange; L.color.setHex(LAMP.fire); }
    else if (this.lightLife > 0) { L.intensity = 6; L.distance = 8; L.color.setHex(LAMP.muzzle); L.position.copy(this.muzzleAt); }
    else L.intensity = 0;
  }
}
