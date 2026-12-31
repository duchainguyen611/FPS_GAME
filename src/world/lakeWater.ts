import * as THREE from 'three';
import { LIGHTING } from '../game/graphics';

/**
 * Mặt nước hồ Hà Nội (hồ có đảo và cầu đỏ) và kênh Sài Gòn. Trong .glb mặt nước chỉ là mặt phẳng tô một màu nên trông
 * như sàn sơn. Thay vật liệu "water" của .glb bằng shader nước: gợn sóng theo gió, nước xanh, ánh nắng lấp lánh,
 * lốm đốm sáng tối chậm, vòng gợn quanh người đang lội.
 *
 * Phản chiếu:
 * - Cao / Cực cao: phản chiếu thật (WaterReflection) — vẽ lại cảnh qua gương mặt nước vào ảnh nhỏ (nửa màn hình), có
 *   cả nhân vật của chính mình (bình thường ẩn vì nhìn góc thứ nhất) → đứng bờ / lội nước nhìn xuống thấy bóng mình.
 *   Chỉ vẽ khi mặt nước nằm trong khung nhìn và gần (LAKE.reflect.maxDist), không thì không tốn gì.
 * - Thấp / Trung bình: phản chiếu giả (màu trời / phố theo hướng tia phản xạ), như trước.
 */
export const LAKE = {
  /** Màu nước sâu (nhìn thẳng xuống), chung Hà Nội / Sài Gòn / Đà Nẵng — xanh ngọc trầm (2026-12-25, trước là xanh lam gắt như bể bơi); màu chân trời / đỉnh trời / phố của phản chiếu giả. */
  deep: 0x2c5f66, horizon: 0xe6d2ac, zenith: 0x7fa6cc, street: 0x6a5e4e, sun: 0xffe2b0,
  /** Độ mạnh gợn sóng (độ dốc mặt nước) và tốc độ. */
  wave: 1, speed: 1,
  reflect: {
    /** Độ phân giải ảnh phản chiếu so với màn hình (Cực cao / Cao / card yếu). */
    scale: { ultra: 0.6, high: 0.5, weak: 0.35 },
    /** Chỉ vẽ phản chiếu khi camera cách mặt nước không quá ngần này (m). */
    maxDist: 70,
    /** Số khung giữa hai lượt vẽ lại, cùng với giới hạn maxHz. */
    every: 2,
    maxHz: 30,
    /** Độ phản chiếu nhỏ nhất khi nhìn thẳng xuống (nước thật ~0,02 nhưng nước tối nên bóng vẫn rõ) và lớn nhất khi nhìn xiên. */
    min: 0.16, max: 0.8,
    /** Độ méo ảnh phản chiếu theo gợn sóng. */
    distort: 0.1,
    /** Lề quanh ô mặt nước trên màn hình (tọa độ chuẩn −1…1) để ảnh méo theo sóng không hụt mép. */
    margin: 0.06,
    /** Độ sáng lớn nhất của ảnh phản chiếu (kênh màu sáng nhất), ngang trời phản chiếu giả. */
    cap: 0.85,
    /** Quãng chuyển dần phản chiếu giả → thật trước maxDist (m). */
    fade: 15,
  },
  /** Vòng gợn quanh người lội: tối đa bao nhiêu người, độ mạnh khi đứng yên / khi chạy (m/s chạy tối đa ~5). */
  ripple: { max: 6, idle: 0.25, perSpeed: 0.2, cap: 1.2 },
};

const RIP_N = LAKE.ripple.max;

const VS = `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const FS = `
uniform float uTime, uWave, uReflOn, uReflMin, uReflMax, uReflCap, uDistort, uOpacity, uPlane;
uniform vec3 uSun, uDeep, uHorizon, uZenith, uSunCol, uStreet;
uniform sampler2D uRefl;
uniform mat4 uTexMat;
uniform vec4 uRip[${RIP_N}];
varying vec3 vW;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vW.xz;
  float t = uTime;
  // Độ dốc mặt nước: vài lớp sóng gió chéo nhau (dài → ngắn) + nhiễu nhỏ cho đỡ đều
  vec2 g = vec2(0.0);
  g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 1.6 + t * 1.3) * 0.05;
  g += vec2(-0.6, 0.8) * cos(dot(p, vec2(-0.6, 0.8)) * 2.9 + t * 1.9) * 0.035;
  g += vec2(0.3, -0.95) * cos(dot(p, vec2(0.3, -0.95)) * 5.3 + t * 2.6) * 0.022;
  g += vec2(-0.9, -0.4) * cos(dot(p, vec2(-0.9, -0.4)) * 9.1 + t * 3.4) * 0.014;
  g += (vec2(n(p * 1.7 + t * 0.35), n(p * 1.7 - t * 0.3 + 7.0)) - 0.5) * 0.05;
  g *= uWave;
  // Vòng gợn lan ra quanh người đang lội (xy = vị trí, z = độ mạnh, w = lệch pha)
  for (int i = 0; i < ${RIP_N}; i++) {
    vec4 r = uRip[i];
    if (r.z <= 0.0) continue;
    vec2 d = p - r.xy;
    float L = length(d) + 1e-3;
    g += d / L * sin(L * 13.0 - t * 7.5 + r.w) * exp(-L * 1.6) * smoothstep(0.0, 0.35, L) * r.z * 0.16;
  }
  vec3 nrm = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(nrm, v), 0.0), 5.0);
  vec3 rd = reflect(-v, nrm);
  // Nước sâu lốm đốm sáng tối chậm (rong, bóng mây)
  vec3 deep = uDeep * (0.85 + 0.3 * n(p * 0.18 + t * 0.02));
  // Phản chiếu giả: sát chân trời là phố quanh hồ (tối, ấm), cao hơn là trời
  vec3 sky = mix(uHorizon, uZenith, clamp((rd.y - 0.2) * 1.5, 0.0, 1.0));
  vec3 col = mix(deep, mix(uStreet, sky, smoothstep(0.08, 0.3, rd.y)), clamp(fres, 0.0, 0.85));
  // Chỉ mặt nước ở đúng độ cao mặt gương (bể nước nhỏ trên sân Đà Nẵng cao hơn kênh 3 m: giữ phản chiếu giả)
  if (uReflOn > 0.0 && abs(vW.y - uPlane) < 0.3) {
    // Phản chiếu thật: ảnh cảnh qua gương mặt nước, méo theo gợn sóng. Ảnh HDR: trời sáng gấp mấy lần mức 1 → kìm độ
    // sáng về ngang trời của phản chiếu giả, không thì lại gần nước bạc trắng (người dùng 2026-12-13: nhìn xa xanh, lại
    // gần đổi màu). Chuyển dần theo khoảng cách (uReflOn 0…1), không bật / tắt đột ngột.
    vec4 c = uTexMat * vec4(vW, 1.0);
    vec2 uv = c.xy / c.w + g * uDistort;
    vec3 refl = texture2D(uRefl, uv).rgb;
    refl /= max(1.0, max(max(refl.r, refl.g), refl.b) / uReflCap);
    col = mix(col, mix(deep, refl, mix(uReflMin, uReflMax, fres)), uReflOn);
  }
  col += uSunCol * pow(max(dot(rd, uSun), 0.0), 300.0) * 4.0;
  gl_FragColor = vec4(col, mix(uOpacity, 1.0, fres));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Vật liệu nước hồ (dùng chung, đồng hồ chạy theo khung hình). deep: màu nước sâu thay LAKE.deep (hồ sen Huế). */
export function lakeWaterMaterial(deep: number = LAKE.deep, refl?: LakeWaterOpts['refl'], opacity = 1): THREE.ShaderMaterial {
  const R = LAKE.reflect;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uWave: { value: LAKE.wave },
      uOpacity: { value: opacity },
      uSun: { value: new THREE.Vector3(...LIGHTING.sunPosition).normalize() },
      uDeep: { value: new THREE.Color(deep) }, uHorizon: { value: new THREE.Color(LAKE.horizon) },
      uZenith: { value: new THREE.Color(LAKE.zenith) }, uSunCol: { value: new THREE.Color(LAKE.sun) },
      uStreet: { value: new THREE.Color(LAKE.street) },
      uReflOn: { value: 0 }, uPlane: { value: 0 }, uRefl: { value: null }, uTexMat: { value: new THREE.Matrix4() },
      uReflMin: { value: refl?.min ?? R.min }, uReflMax: { value: refl?.max ?? R.max }, uReflCap: { value: refl?.cap ?? R.cap }, uDistort: { value: R.distort },
      uRip: { value: Array.from({ length: RIP_N }, () => new THREE.Vector4()) },
    },
    vertexShader: VS, fragmentShader: FS,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
  });
  mat.name = 'lake_water';
  return mat;
}

/** Tuỳ chọn thay nước: tên vật liệu nước trong .glb, màu nước sâu, chỉ ở Cao / Cực cao. */
export interface LakeWaterOpts {
  names?: string[];
  deep?: number;
  /** Độ đục khi nhìn từ trên xuống. Nước Huế cần nhìn thấy cá ở dưới mặt nước. */
  opacity?: number;
  /**
   * true: giữ mặt nước cũ cho Thấp / Trung bình (đánh dấu userData.lq) và thêm bản sao dùng nước hồ chỉ hiện ở
   * Cao / Cực cao (userData.hq) — game bật / tắt theo mức đồ họa.
   */
  hqOnly?: boolean;
  /** Độ phản chiếu thật riêng của bản đồ (mặc định LAKE.reflect): kênh hẹp tường cao (Đà Nẵng) lấy trời ngay trên đầu. */
  refl?: { min?: number; max?: number; cap?: number };
}

/**
 * Thay vật liệu "water" của .glb bản đồ bằng nước hồ. Trả về số mảnh đã thay.
 * Gọi lại nhiều lần không sao (mảnh đã thay thì bỏ qua).
 */
export function applyLakeWater(glb: THREE.Object3D, opts: LakeWaterOpts = {}): number {
  const names = opts.names ?? ['water'];
  let mat: THREE.ShaderMaterial | null = null;
  let count = 0;
  const found: THREE.Mesh[] = [];
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.lq) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.some((x) => names.includes(x.name))) found.push(m);
  });
  for (const src of found) {
    mat ??= lakeWaterMaterial(opts.deep, opts.refl, opts.opacity);
    const water = mat;
    let m = src;
    if (opts.hqOnly) {
      m = src.clone();
      src.userData.lq = true;
      m.userData.hq = true;
      src.parent!.add(m);
    }
    m.material = Array.isArray(m.material) ? m.material.map((x) => (names.includes(x.name) ? water : x)) : water;
    if (water.transparent) m.renderOrder = 1; // Vẽ mặt nước sau vây cá và các lớp trong suốt bên dưới.
    m.receiveShadow = false;
    m.castShadow = false;
    const prev = m.onBeforeRender;
    m.onBeforeRender = function (...args) {
      water.uniforms.uTime.value = performance.now() / 1000 * LAKE.speed;
      prev.apply(this, args);
    };
    count++;
  }
  return count;
}

/** Độ phản chiếu thật (0…1) khi mặt nước gần nhất cách camera `d` m: đủ trong maxDist − fade, nhạt dần tới 0 ở maxDist. */
export function reflFade(d: number): number {
  const R = LAKE.reflect;
  return Math.max(0, Math.min(1, (R.maxDist - d) / R.fade));
}

/** Một người đang lội: vị trí và tốc độ ngang (m/s). */
export interface Wader { x: number; z: number; speed: number; seed: number }

const _bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const _box = new THREE.Box3(), _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4();
const _camPos = new THREE.Vector3(), _rot = new THREE.Matrix4(), _look = new THREE.Vector3(), _target = new THREE.Vector3();
const _view = new THREE.Vector3(), _planePt = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _plane = new THREE.Plane(), _clip = new THREE.Vector4(), _q = new THREE.Vector4(), _size = new THREE.Vector2();
const _crop = new THREE.Matrix4(), _c = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
const _poly: THREE.Vector4[] = Array.from({ length: 8 }, () => new THREE.Vector4());

/**
 * Phản chiếu thật cho mặt nước phẳng (mặt nước hồ / kênh nằm ngang ở cùng một độ cao). Cách làm như Reflector của
 * three: camera ảo đối xứng qua mặt nước, mặt phẳng cắt gần nghiêng theo mặt nước (bỏ phần dưới nước: chân đang lội,
 * thành kênh dưới nước), vẽ cảnh vào ảnh nhỏ; shader nước chiếu ảnh đó lên mặt nước.
 */
export class WaterReflection {
  /** Bật ở Cao / Cực cao. */
  enabled = false;
  /** Tắt hẳn (công cụ đo: scripts/gfx-shots.mjs --refl=off), không phụ thuộc mức đồ họa. */
  forceOff = false;
  /** Độ phân giải ảnh phản chiếu so với khung vẽ. */
  scale = 0.5;
  private meshes: THREE.Mesh[] = [];
  /** Tam giác mặt nước (tọa độ thế giới, 9 số / tam giác) — để tính ô mặt nước trên màn hình. */
  private tris = new Float32Array(0);
  private boxes: THREE.Box3[] = [];
  /** Phần mặt nước nằm ở độ cao mặt gương (`planeY`): tam giác và hộp của từng tam giác. */
  private planeTris = new Float32Array(0);
  private planeBoxes: THREE.Box3[] = [];
  private mat: THREE.ShaderMaterial | null = null;
  private planeY = 0;
  private rt: THREE.WebGLRenderTarget | null = null;
  /** Đếm khung (vẽ lại mỗi LAKE.reflect.every khung) và độ phản chiếu lần vẽ trước (0 = lần trước không vẽ). */
  private frame = 0;
  private lastOn = 0;
  private nextReflectionAt = 0;
  private cam = new THREE.PerspectiveCamera();

  /** Tìm mặt nước trong bản đồ vừa dựng (gọi sau mỗi lần dựng bản đồ). */
  attach(root: THREE.Object3D) {
    this.meshes = []; this.boxes = []; this.planeBoxes = []; this.mat = null;
    this.frame = this.lastOn = this.nextReflectionAt = 0;
    const tris: number[] = [], v = new THREE.Vector3();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || m.material.name !== 'lake_water') return;
      this.mat = m.material as THREE.ShaderMaterial;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
      this.meshes.push(m); this.boxes.push(b);
      const pos = m.geometry.getAttribute('position'), idx = m.geometry.getIndex();
      const n = idx ? idx.count : pos.count;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld); tris.push(v.x, v.y, v.z); }
    });
    this.tris = new Float32Array(tris);
    this.pickPlane();
  }

  /**
   * Mặt gương = độ cao có diện tích nước lớn nhất. Một khối nước có thể gộp nhiều độ cao (Đà Nẵng: kênh 1,8 m và bể
   * nước trên sân 4,8 m); lấy điểm cao nhất của khối thì gương nằm trên trời, kênh không soi bóng.
   */
  private pickPlane() {
    const t = this.tris, area = new Map<number, number>(), key = (i: number) => Math.round((t[i + 1] + t[i + 4] + t[i + 7]) / 3 * 10);
    for (let i = 0; i + 8 < t.length; i += 9) {
      const a = Math.abs((t[i + 3] - t[i]) * (t[i + 8] - t[i + 2]) - (t[i + 6] - t[i]) * (t[i + 5] - t[i + 2])) / 2;
      area.set(key(i), (area.get(key(i)) ?? 0) + a);
    }
    let best = 0, top = -1;
    for (const [k, a] of area) if (a > top) { top = a; best = k; }
    const keep: number[] = [];
    let sum = 0;
    for (let i = 0; i + 8 < t.length; i += 9) {
      if (Math.abs(key(i) - best) > 1) continue;
      for (let k = 0; k < 9; k++) keep.push(t[i + k]);
      sum += t[i + 1] + t[i + 4] + t[i + 7];
      this.planeBoxes.push(new THREE.Box3().setFromArray(t.subarray(i, i + 9)));
    }
    this.planeTris = new Float32Array(keep);
    this.planeY = keep.length ? sum / (keep.length / 3) : 0;
    if (this.mat?.uniforms.uPlane) this.mat.uniforms.uPlane.value = this.planeY;
  }

  /** Có mặt nước trên bản đồ này không. */
  get present() { return this.meshes.length > 0; }

  /** Giao điểm với lưới mặt nước thật, kể cả khi tắt phản chiếu. */
  hitDistance(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number): number | null {
    if (direction.y >= -1e-6 || !this.boxes.length) return null;
    const ray = this.shotRay.set(origin, direction);
    if (!this.boxes.some((box) => ray.intersectsBox(box))) return null;
    const [a, b, c, hit] = this.shotPoints;
    let nearest = Infinity;
    for (let i = 0; i < this.tris.length; i += 9) {
      a.fromArray(this.tris, i); b.fromArray(this.tris, i + 3); c.fromArray(this.tris, i + 6);
      if (ray.intersectTriangle(a, b, c, false, hit)) nearest = Math.min(nearest, hit.distanceTo(origin));
    }
    return nearest <= maxDistance ? nearest : null;
  }
  private shotRay = new THREE.Ray();
  private shotPoints = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  /** Vòng gợn quanh những người đang lội (gần camera trước). */
  setWaders(list: Wader[]) {
    if (!this.mat) return;
    const R = LAKE.ripple, rip = this.mat.uniforms.uRip.value as THREE.Vector4[];
    for (let i = 0; i < rip.length; i++) {
      const w = list[i];
      rip[i].set(w?.x ?? 0, w?.z ?? 0, w ? Math.min(R.cap, R.idle + w.speed * R.perSpeed) : 0, w ? w.seed * 2.3 : 0);
    }
  }

  /**
   * Vẽ ảnh phản chiếu cho khung hình này (trước khi vẽ cảnh chính). `before` / `after`: hiện / ẩn những thứ chỉ có
   * trong phản chiếu (nhân vật của chính mình). Trả về có vẽ không.
   */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, before?: () => void, after?: () => void): boolean {
    const mat = this.mat;
    if (!mat) return false;
    mat.uniforms.uReflOn.value = 0;
    if (!this.enabled || this.forceOff) { this.lastOn = 0; return false; }
    renderer.getDrawingBufferSize(_size);
    const w = Math.max(64, Math.round(_size.x * this.scale)), h = Math.max(64, Math.round(_size.y * this.scale));
    const now = performance.now() / 1000;
    const interval = 1 / LAKE.reflect.maxHz;
    const due = ++this.frame % LAKE.reflect.every === 0 && now + 0.001 >= this.nextReflectionAt;
    const canReuse = this.lastOn > 0 && this.rt?.width === w && this.rt.height === h;
    // Giữ ma trận chiếu cùng ảnh đã lưu. Vẽ lại ngay khi đổi map hoặc kích thước vùng vẽ.
    if (canReuse && !due) {
      mat.uniforms.uReflOn.value = this.lastOn;
      return true;
    }
    this.lastOn = 0;
    camera.getWorldPosition(_camPos);
    if (_camPos.y <= this.planeY + 0.02) return false;
    // Mặt nước có trong khung nhìn và đủ gần?
    _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_pv);
    let near = Infinity;
    for (const b of this.planeBoxes) if (_frustum.intersectsBox(_box.copy(b).expandByScalar(0.5))) near = Math.min(near, b.distanceToPoint(_camPos));
    if (near >= LAKE.reflect.maxDist) return false;

    // Ảnh phản chiếu theo kích thước khung vẽ
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true });
      this.rt.texture.generateMipmaps = false;
      this.rt.texture.name = 'water_reflection';
    }

    // Camera ảo đối xứng qua mặt nước (như three/examples Reflector)
    _planePt.set(0, this.planeY, 0);
    _view.set(_camPos.x, 2 * this.planeY - _camPos.y, _camPos.z);
    _rot.extractRotation(camera.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(_camPos);
    _target.copy(_look); _target.y = 2 * this.planeY - _look.y;
    const cam = this.cam;
    cam.position.copy(_view);
    cam.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_up);
    cam.lookAt(_target);
    cam.far = camera.far; cam.near = camera.near;
    cam.layers.mask = camera.layers.mask & 1;   // bỏ lớp vẽ trước độ sâu của camera chính (shadeMerge.ts)
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    // Chỉ vẽ phần cảnh nhìn qua ô mặt nước trên màn hình: thu khung nhìn camera gương về ô đó (ít vật phải vẽ hơn,
    // ảnh phản chiếu nét hơn). Điểm trên mặt nước là ảnh của chính nó nên chiếu bằng camera gương ra đúng ô cần.
    const r = this.waterRect(cam);
    if (!r) return false;
    const [x0, y0, x1, y1] = r;
    _crop.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1);
    cam.projectionMatrix.premultiply(_crop);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    mat.uniforms.uTexMat.value.copy(_bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);

    // Mặt phẳng cắt gần = mặt nước (bỏ mọi thứ dưới mặt nước)
    _plane.setFromNormalAndCoplanarPoint(_up, _planePt).applyMatrix4(cam.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const e = cam.projectionMatrix.elements;
    _q.set((Math.sign(_clip.x) + e[8]) / e[0], (Math.sign(_clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    _clip.multiplyScalar(2 / _clip.dot(_q));
    e[2] = _clip.x; e[6] = _clip.y; e[10] = _clip.z + 1 - 0.003; e[14] = _clip.w;

    // Vẽ: ẩn mặt nước, không vẽ lại bóng đổ (đã có của khung trước / khung chính)
    for (const m of this.meshes) m.visible = false;
    const prevRT = renderer.getRenderTarget(), shadowNeeds = renderer.shadowMap.needsUpdate, prevAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    before?.();
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(prevRT);
    after?.();
    renderer.shadowMap.autoUpdate = prevAuto; renderer.shadowMap.needsUpdate = shadowNeeds;
    for (const m of this.meshes) m.visible = true;

    mat.uniforms.uRefl.value = this.rt.texture;
    mat.uniforms.uReflOn.value = this.lastOn = reflFade(near);
    this.nextReflectionAt = canReuse ? Math.max(now + interval / 2, this.nextReflectionAt + interval) : now + interval;
    return true;
  }

  /**
   * Ô chứa mặt nước trong ảnh của camera `cam` (tọa độ chuẩn −1…1: x0, y0, x1, y1), thêm lề cho độ méo sóng.
   * Tam giác cắt bỏ phần sau lưng camera trước khi chiếu. null = không thấy mặt nước.
   */
  private waterRect(cam: THREE.PerspectiveCamera): [number, number, number, number] | null {
    _pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const t = this.planeTris, eps = 1e-3;
    let X0 = 1, Y0 = 1, X1 = -1, Y1 = -1;
    for (let i = 0; i + 8 < t.length; i += 9) {
      for (let k = 0; k < 3; k++) _c[k].set(t[i + k * 3], t[i + k * 3 + 1], t[i + k * 3 + 2], 1).applyMatrix4(_pv);
      // Cắt tam giác theo w > eps (bỏ phần sau lưng camera)
      let n = 0;
      for (let k = 0; k < 3; k++) {
        const a = _c[k], b = _c[(k + 1) % 3];
        if (a.w > eps) _poly[n++].copy(a);
        if ((a.w > eps) !== (b.w > eps)) _poly[n++].lerpVectors(a, b, (eps - a.w) / (b.w - a.w));
      }
      if (!n) continue;
      let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity;
      for (let k = 0; k < n; k++) {
        const x = _poly[k].x / _poly[k].w, y = _poly[k].y / _poly[k].w;
        a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y);
      }
      if (a1 < -1 || a0 > 1 || b1 < -1 || b0 > 1) continue;   // tam giác ngoài màn hình
      X0 = Math.min(X0, a0); X1 = Math.max(X1, a1); Y0 = Math.min(Y0, b0); Y1 = Math.max(Y1, b1);
    }
    const m = LAKE.reflect.margin;
    X0 = Math.max(-1, X0 - m); Y0 = Math.max(-1, Y0 - m); X1 = Math.min(1, X1 + m); Y1 = Math.min(1, Y1 + m);
    return X1 - X0 > 0.01 && Y1 - Y0 > 0.01 ? [X0, Y0, X1, Y1] : null;
  }

  dispose() { this.rt?.dispose(); this.rt = null; }
}
