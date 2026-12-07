import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

// ───────────────────────── Hậu kỳ ─────────────────────────

/**
 * Lọc điểm ảnh hỏng trên ảnh HDR: NaN / vô cực → 0, kẹp độ sáng tối đa.
 * Một điểm NaN (vd. chuẩn hoá vector 0 trong shader) bị bloom làm nhoè ra khắp ảnh → cả màn hình đen
 * (card NVIDIA giữ NaN, card Intel thường không). clamp() riêng không đủ vì kết quả với NaN tuỳ card.
 */
const SANITIZE_GLSL = /* glsl */ `
  // NaN / vô cực: số mũ toàn bit 1. Kiểm tra bằng bit vì trình biên dịch D3D (ANGLE) được phép bỏ qua isnan().
  bool dnBad(float x) { return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; }
  vec3 dnSafe(vec3 c) {
    c = vec3(dnBad(c.r) ? 0.0 : c.r, dnBad(c.g) ? 0.0 : c.g, dnBad(c.b) ? 0.0 : c.b);
    return clamp(c, 0.0, 64.0);
  }`;

/** Chỉnh màu + viền tối, chạy trên ảnh HDR tuyến tính (trước khi nén tông ACES). */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    vignette: { value: 0.32 },
    saturation: { value: 1.12 },
    contrast: { value: 1.06 },
    tint: { value: new THREE.Color(1.03, 1.0, 0.96) },
    shadowTint: { value: new THREE.Color(0.94, 0.98, 1.06) },
    grain: { value: 0.018 },
    time: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float vignette, saturation, contrast, grain, time;
    uniform vec3 tint, shadowTint;
    varying vec2 vUv;
    ${SANITIZE_GLSL}
    // Nhiễu hạt kiểu "interleaved gradient noise" theo điểm ảnh — không dùng sin() (rất chậm trên một số card Intel/D3D)
    float rnd(vec2 fc) { fc += floor(fract(time * 7.13) * 64.0) * vec2(5.588238, 5.588238); return fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715)))); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = dnSafe(c.rgb);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Bóng tối hơi xanh lạnh, vùng sáng ấm — tạo chiều sâu màu
      col *= mix(shadowTint, tint, smoothstep(0.05, 0.6, l));
      col = mix(vec3(l), col, saturation);
      // Tương phản quanh mức xám giữa (tính theo log để không làm cháy vùng sáng)
      col = max(col, 0.0);
      col = pow(col / 0.18, vec3(contrast)) * 0.18;
      vec2 d = vUv - 0.5;
      col *= 1.0 - vignette * smoothstep(0.25, 0.85, length(d * vec2(1.15, 1.0)));
      if (grain > 0.0) col += (rnd(gl_FragCoord.xy) - 0.5) * grain * (0.3 + l);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

/**
 * Đường ống vẽ: cảnh → súng trên tay → bloom → chỉnh màu → nén tông → khử răng cưa. Mức Thấp vẽ thẳng không hậu kỳ.
 * Khử răng cưa: MSAA trên ảnh HDR đẹp nhất nhưng rất nặng với card tích hợp (Intel: ~60 → ~27 FPS với 4×), nên
 * - mức Cao: card rời dùng MSAA 4×; card tích hợp dùng SMAA (cạnh gần mượt như MSAA, ~45–50 FPS ở 100% độ phân giải),
 * - mức Trung bình: FXAA (gần như không tốn, ~58 FPS).
 * SMAA / FXAA chạy trên ảnh đã nén tông (LDR) — đúng chỗ chúng được thiết kế.
 *
 * Để máy nào cũng chơi được ở mọi mức, có hai thang hạ dần (mức đồ họa người chơi chọn vẫn giữ nguyên):
 * - `safe` (card vẽ hỏng, màn hình đen): 1 tắt bloom + MSAA → 2 bộ đệm 8 bit thay HDR → 3 vẽ thẳng không hậu kỳ.
 * - `perf` (máy yếu, đã hạ độ phân giải tối đa mà vẫn giật): 1 khử răng cưa rẻ hơn → 2 tắt bloom / hạt nhiễu.
 */
export class PostFX {
  private composer: EffectComposer;
  private vmPass: RenderPass;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  private fxaa: ShaderPass;
  private smaa: SMAAPass;
  enabled = true;
  /** Bậc an toàn cho card vẽ hỏng (0..SAFE_MAX). */
  safe = 0;
  /** Bậc giảm tải cho máy yếu (0..3; bóng đổ do Game xử lý). */
  perf = 0;
  private quality: Quality = 'medium';
  private weakGpu = false;
  /** Card vẽ được vào bộ đệm số thực (HDR). Không có thì dùng bộ đệm 8 bit. */
  private floatOk: boolean;
  private maxSamples: number;
  static readonly SAFE_MAX = 3;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.Camera,
    private vmScene: THREE.Scene, private vmCamera: THREE.Camera) {
    this.floatOk = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    const gl = renderer.getContext() as WebGL2RenderingContext;
    this.maxSamples = Number(gl.getParameter(gl.MAX_SAMPLES)) || 0;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: this.floatOk ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 0 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.vmPass = new RenderPass(vmScene, vmCamera);
    this.vmPass.clear = false;
    this.vmPass.clearDepth = true;
    this.composer.addPass(this.vmPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.5, 0.95);
    // Bloom chỉ lấy ảnh đã lọc điểm hỏng, để một điểm NaN không lan ra cả màn hình
    const hp = this.bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader
      .replace('void main() {', `${SANITIZE_GLSL}
void main() {`)
      .replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = dnSafe( texel.rgb );');
    if (!hp.fragmentShader.includes('dnSafe( texel')) console.warn('PostFX: không vá được shader bloom');
    hp.needsUpdate = true;
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.fxaa = new ShaderPass(FXAAShader);
    this.composer.addPass(this.fxaa);
    this.smaa = new SMAAPass();
    this.composer.addPass(this.smaa);
  }

  /** `weakGpu`: card đồ họa tích hợp (Intel, AMD Radeon Graphics trong CPU…) — mức Cao dùng SMAA thay MSAA. */
  setQuality(q: Quality, weakGpu = false) {
    this.quality = q;
    this.weakGpu = weakGpu;
    this.apply();
  }
  setSafe(level: number) { this.safe = Math.max(0, Math.min(PostFX.SAFE_MAX, level)); this.apply(); }
  setPerf(level: number) { this.perf = Math.max(0, Math.min(3, level)); this.apply(); }

  private apply() {
    const q = this.quality;
    this.enabled = q !== 'low' && this.safe < 3;
    this.bloom.enabled = this.safe < 1 && this.perf < 2;
    // Mức Trung bình: bloom nhẹ hơn, không hạt nhiễu
    this.bloom.strength = q === 'high' || q === 'ultra' ? 0.32 : 0.25;
    this.grade.uniforms.grain.value = (q === 'high' || q === 'ultra') && this.perf < 2 ? 0.018 : 0;
    let aa: 'msaa' | 'smaa' | 'fxaa' = q === 'medium' ? 'fxaa' : this.weakGpu ? 'smaa' : 'msaa';
    if (aa === 'msaa' && (this.safe >= 1 || this.maxSamples < 2)) aa = 'fxaa';
    if (this.perf >= 1) aa = aa === 'msaa' ? 'smaa' : 'fxaa';
    const samples = aa === 'msaa' ? Math.min(this.quality === 'ultra' ? 8 : 4, this.maxSamples) : 0;
    this.fxaa.enabled = aa === 'fxaa';
    this.smaa.enabled = aa === 'smaa';
    const type = this.floatOk && this.safe < 2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    // Đổi số mẫu / kiểu phải tạo lại bộ đệm (đổi thuộc tính trên bộ đệm đã cấp phát khiến driver chạy đường chậm)
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (rt.samples !== samples || rt.texture.type !== type) { rt.samples = samples; rt.texture.type = type; rt.dispose(); }
    }
  }

  /** Mô tả ngắn cho bảng F3. */
  describe() {
    const aa = !this.enabled ? '—' : this.smaa.enabled ? 'SMAA' : this.fxaa.enabled ? 'FXAA' : `MSAA ${this.composer.renderTarget1.samples}×`;
    return `hậu kỳ ${this.enabled ? 'bật' : 'tắt'}, AA ${aa}${this.safe ? `, an toàn ${this.safe}` : ''}${this.perf ? `, giảm tải ${this.perf}` : ''}${this.floatOk ? '' : ', không HDR'}`;
  }

  setSize(w: number, h: number) {
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    // Bloom: tự nó đã tính ở 1/2 độ phân giải; truyền 1/2 nữa → 1/4 (quầng sáng vốn mờ, đỡ tải đáng kể)
    this.bloom.setSize(Math.ceil(w * this.renderer.getPixelRatio() / 2), Math.ceil(h * this.renderer.getPixelRatio() / 2));
    const pr = this.renderer.getPixelRatio();
    this.fxaa.material.uniforms.resolution.value.set(1 / Math.max(1, w * pr), 1 / Math.max(1, h * pr));
  }

  private probe = new Uint8Array(0);
  /**
   * Ảnh vừa vẽ ra màn hình đen tuyệt đối? Đọc 2 hàng điểm ảnh ngang màn hình (gọi ngay sau render, cùng khung hình).
   * Dùng để phát hiện card không chạy được hậu kỳ và tự hạ đồ họa.
   */
  isBlack(): boolean {
    const gl = this.renderer.getContext();
    if (gl.isContextLost()) return false;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (w < 64 || h < 8) return false;
    if (this.probe.length !== w * 4) this.probe = new Uint8Array(w * 4);
    for (const fy of [0.35, 0.6]) {
      gl.readPixels(0, Math.floor(h * fy), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.probe);
      for (let i = 0; i < w * 4; i += 4) if (this.probe[i] + this.probe[i + 1] + this.probe[i + 2] > 6) return false;
    }
    return true;
  }

  render(withViewModel: boolean, time: number) {
    if (!this.enabled) {
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      if (withViewModel) {
        this.renderer.clearDepth();
        this.renderer.render(this.vmScene, this.vmCamera);
      }
      return;
    }
    this.vmPass.enabled = withViewModel;
    this.grade.uniforms.time.value = time % 100;
    this.composer.render();
  }
}

// ───────────────────────── Chi tiết bề mặt ─────────────────────────

const NOISE_GLSL = /* glsl */ `
  float dnHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dnNoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dnHash(i), dnHash(i + vec3(1,0,0)), f.x), mix(dnHash(i + vec3(0,1,0)), dnHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dnHash(i + vec3(0,0,1)), dnHash(i + vec3(1,0,1)), f.x), mix(dnHash(i + vec3(0,1,1)), dnHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

/**
 * Thêm vết bẩn, loang màu, vệt nước chảy trên tường, hạt nhám mặt đường và độ gồ ghề (bump)
 * — tính bằng nhiễu theo tọa độ thế giới nên không cần UV hay ảnh, các khối cạnh nhau liền mạch.
 */
export function addSurfaceDetail(mat: THREE.Material, strength = 1, bump = 1) {
  const std = mat instanceof THREE.MeshStandardMaterial;
  if ((mat as any).userData.surfaceDetail || !(std || mat instanceof THREE.MeshLambertMaterial)) return;
  mat.userData.surfaceDetail = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.dnStrength = { value: strength };
    sh.uniforms.dnBump = { value: bump };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vDnPos;
varying vec3 vDnNrm;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vDnPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec3 dnWn = mat3(modelMatrix) * objectNormal;
        vDnNrm = dnWn / max(length(dnWn), 1e-6);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDnPos;
varying vec3 vDnNrm;
uniform float dnStrength, dnBump;
float dnBig;
${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 p = vDnPos;
          float up = abs(vDnNrm.y);
          // Loang màu lớn + bẩn vừa
          dnBig = dnNoise(p * 0.35) * 0.6 + dnNoise(p * 1.3) * 0.4;
          float g = mix(0.82, 1.07, dnBig);
          // Tường: vệt nước mưa chảy dọc + chân tường bẩn hơn
          float streak = dnNoise(vec3((p.x + p.z) * 2.6, p.y * 0.12, (p.x - p.z) * 0.5));
          g *= mix(1.0, mix(0.84, 1.04, streak) * mix(0.86, 1.0, smoothstep(0.0, 1.4, p.y)), 1.0 - up);
          // Mặt ngang (đường, mái): hạt nhám nhỏ + mảng vá
          float grain = dnNoise(p * 9.0) * 0.6 + dnNoise(p * 23.0) * 0.4;
          float dnPatch = smoothstep(0.62, 0.66, dnNoise(p * 0.22 + 7.0));
          g *= mix(1.0, mix(0.88, 1.06, grain) * mix(1.0, 0.88, dnPatch), up);
          diffuseColor.rgb *= mix(1.0, g, dnStrength);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Bump theo nhiễu: tường vữa sần, mặt đường nhám. Mờ dần ở xa để không nhấp nháy.
          float fade = smoothstep(28.0, 4.0, length(vViewPosition)) * dnBump;
          if (fade > 0.001) {
            vec3 p = vDnPos;
            float h = dnNoise(p * 7.0) * 0.55 + dnNoise(p * 21.0) * 0.3 + dnNoise(p * 55.0) * 0.15;
            vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
            float hx = dFdx(h), hy = dFdy(h);
            vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
            float det = dot(dpx, r1);
            vec3 grad = sign(det) * (hx * r1 + hy * r2);
            // Nhìn sát mép mặt phẳng: det = 0 và grad = 0 → normalize(vec3 0) ra NaN (màn hình đen trên card NVIDIA)
            vec3 bn = abs(det) * normal - grad * 0.012 * fade;
            if (dot(bn, bn) > 1e-20) normal = normalize(bn);
          }
        }`);
    if (std) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(0.8, 1.1, dnBig), 0.04, 1.0);`);
    }
  };
  mat.customProgramCacheKey = () => `surfaceDetail${std ? 's' : 'l'}${strength}_${bump}`;
  mat.needsUpdate = true;
}

/** Tắt chi tiết bề mặt (khi card không biên dịch được shader của nó): vật liệu về shader gốc của three. */
export function removeSurfaceDetail(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!mt?.userData.surfaceDetail) continue;
      mt.onBeforeCompile = () => {};
      mt.customProgramCacheKey = () => 'plain';
      mt.needsUpdate = true;
    }
  });
}

/** Đổi vật liệu Lambert sang PBR (có phản chiếu môi trường, độ nhám), giữ nguyên màu và ảnh. */
const pbrCache = new Map<THREE.Material, THREE.MeshStandardMaterial>();
export function toPBR(m: THREE.MeshLambertMaterial): THREE.MeshStandardMaterial {
  let s = pbrCache.get(m);
  if (s) return s;
  s = new THREE.MeshStandardMaterial({
    color: m.color, map: m.map, vertexColors: m.vertexColors,
    emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
    flatShading: m.flatShading, transparent: m.transparent, opacity: m.opacity, side: m.side,
    roughness: (m.userData.roughness as number | undefined) ?? (m.map ? 0.9 : 0.72),
    metalness: (m.userData.metalness as number | undefined) ?? 0,
    roughnessMap: (m.userData.roughnessMap as THREE.Texture | undefined) ?? null,
  });
  s.name = m.name;
  pbrCache.set(m, s);
  return s;
}

/** Nâng mọi vật liệu tĩnh trong cảnh: Lambert → PBR + chi tiết bề mặt (bỏ qua mesh nhân bản). */
export function detailStatic(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as any).isInstancedMesh || o.name === 'sky') return;
    if (m.material instanceof THREE.MeshLambertMaterial) m.material = toPBR(m.material);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mt of mats) addSurfaceDetail(mt);
  });
}

// ───────────────────────── Bầu trời ─────────────────────────

/** Bầu trời chiều: dải màu theo độ cao, quầng mặt trời và mây trôi chậm (nhiễu fbm). */
export function skyMaterial(sunDir: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sunDir: { value: sunDir.clone().normalize() },
      time: { value: 0 },
      top: { value: new THREE.Color(0x6f9ccc) },
      mid: { value: new THREE.Color(0xf3d6a6) },
      low: { value: new THREE.Color(0xf6c58e) },
      sunCol: { value: new THREE.Color(0xffd9a0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sunDir, top, mid, low, sunCol;
      uniform float time;
      varying vec3 vDir;
      ${NOISE_GLSL}
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * dnNoise(p); p *= 2.03; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.12 ? mix(mid, top, clamp((h - 0.12) / 0.6, 0.0, 1.0)) : mix(low, mid, clamp((h + 0.1) / 0.22, 0.0, 1.0));
        float sd = max(dot(d, sunDir), 0.0);
        // Quầng mặt trời: lõi sáng (bloom bắt được) + tán rộng ấm
        col += sunCol * (pow(sd, 900.0) * 2.4 + pow(sd, 60.0) * 0.22 + pow(sd, 6.0) * 0.1);
        // Mây: chiếu lên mặt phẳng cao, mỏng dần về chân trời
        if (h > 0.02) {
          vec2 uv = d.xz / (h + 0.18) * 1.6 + vec2(time * 0.004, time * 0.0015);
          float c = fbm(vec3(uv, time * 0.002));
          c = smoothstep(0.48, 0.78, c) * smoothstep(0.02, 0.25, h);
          vec3 cloud = mix(vec3(1.0, 0.92, 0.82), vec3(1.15, 1.0, 0.85), pow(sd, 4.0));
          col = mix(col, cloud * mix(0.85, 1.05, sd), c * 0.75);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ───────────────────────── Súng trên tay ─────────────────────────

let envTex: THREE.Texture | null = null;
/** Môi trường phản chiếu nướng sẵn cho súng trên tay (kim loại có ánh sáng loang thật). */
export function viewModelEnvironment(renderer: THREE.WebGLRenderer, rebuild = false): THREE.Texture {
  // Mất ngữ cảnh WebGL thì nội dung ảnh đã nướng mất theo → nướng lại
  if (envTex && !rebuild) return envTex;
  const pm = new THREE.PMREMGenerator(renderer);
  // Cảnh nhỏ: trời ấm phía trên, đất tối phía dưới, một mảng sáng như mặt trời chiều
  const s = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 32, 16);
  const cols = new Float32Array(g.attributes.position.count * 3);
  const c = new THREE.Color(), sky = new THREE.Color(0xf6dcb0), ground = new THREE.Color(0x4a3e32);
  for (let i = 0; i < g.attributes.position.count; i++) {
    c.copy(ground).lerp(sky, THREE.MathUtils.smoothstep(g.attributes.position.getY(i) / 10, -0.3, 0.4));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe0b0).multiplyScalar(8) }));
  sun.position.set(-5, 6, 4);
  s.add(sun);
  // Mảng sáng phụ bên phải: trắng ấm trung tính (trước là xanh lam → găng tay tối màu ánh lên vệt xanh)
  const fill = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0dc).multiplyScalar(2) }));
  fill.position.set(6, 3, -5);
  fill.lookAt(0, 0, 0);
  s.add(fill);
  envTex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return envTex;
}

// ───────────────────────── Ảnh hiệu ứng ─────────────────────────

function canvas(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let flashTex: THREE.Texture | null = null;
/** Lửa đầu nòng: lõi trắng nóng + các tia nhọn tỏa ra. */
export function muzzleFlashTexture() {
  return flashTex ??= canvas(128, (g, s) => {
    const c = s / 2;
    g.translate(c, c);
    g.globalCompositeOperation = 'lighter';
    const spikes = 7;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2 + (i % 2) * 0.2;
      const len = c * (i % 2 ? 0.62 : 0.95);
      g.save();
      g.rotate(a);
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, 'rgba(255,240,200,0.9)'); gr.addColorStop(0.5, 'rgba(255,170,60,0.5)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, -c * 0.09); g.lineTo(len, 0); g.lineTo(0, c * 0.09); g.fill();
      g.restore();
    }
    const core = g.createRadialGradient(0, 0, 0, 0, 0, c * 0.5);
    core.addColorStop(0, 'rgba(255,255,240,1)'); core.addColorStop(0.3, 'rgba(255,210,120,0.8)'); core.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = core; g.fillRect(-c, -c, s, s);
  });
}

let holeTex: THREE.Texture | null = null;
/** Vết đạn: lỗ tối ở giữa, viền vỡ, mạt bụi văng quanh. */
export function bulletHoleTexture() {
  return holeTex ??= canvas(64, (g, s) => {
    const c = s / 2;
    // Viền bụi / cháy xém mờ
    const halo = g.createRadialGradient(c, c, 0, c, c, c);
    halo.addColorStop(0, 'rgba(30,25,20,0.9)'); halo.addColorStop(0.3, 'rgba(50,42,34,0.55)'); halo.addColorStop(1, 'rgba(60,50,40,0)');
    g.fillStyle = halo; g.fillRect(0, 0, s, s);
    // Mạt vỡ
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r = c * (0.25 + Math.random() * 0.6);
      g.fillStyle = `rgba(35,30,25,${0.3 + Math.random() * 0.4})`;
      g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    // Lỗ
    g.fillStyle = 'rgba(8,6,5,1)';
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2, r = c * (0.16 + Math.random() * 0.06);
      if (i === 0) g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); else g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.fill();
    g.strokeStyle = 'rgba(200,190,170,0.35)'; g.lineWidth = 1;
    g.beginPath(); g.arc(c, c, c * 0.25, 0, Math.PI * 2); g.stroke();
  });
}
