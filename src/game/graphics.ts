import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { addFlagWaveToOverride } from '../world/meshFlags';
import { CSM } from 'three/examples/jsm/csm/CSM.js';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

/**
 * Cân bằng ánh sáng cảnh (mọi mức đồ họa). Trước: nắng 1,4 / trời 0,8 / môi trường 0,45 → chỗ khuất nắng sáng gần
 * bằng chỗ có nắng, bóng đổ và che sáng gần như không thấy, cảnh phẳng và bạc. Nay nắng mạnh, ánh sáng trời yếu và
 * hơi lạnh (bóng ngả xanh nhẹ như trời thật), phơi sáng thấp hơn để mặt đường sáng không cháy trắng.
 * Chọn bằng ảnh so sánh 4 tổ hợp (production/qa/evidence/gfx/diag_L*.png). Mặt khuất nắng vẫn đủ sáng để thấy địch.
 */
export const LIGHTING = {
  // 2026-12-24: nắng, sương, chân trời, chỉnh màu cùng ngả vàng → cả 4 map xỉn một màu be. Giữ nắng ấm nhẹ, sương và
  // chân trời về xám sáng để màu nhà, mái, biển hiệu tách nhau.
  sunColor: 0xfff0dc, sunIntensity: 3.0,
  /** Vị trí mặt trời (hướng nắng chiều); mặt nước, sương lấy hướng từ đây. */
  sunPosition: [-50, 70, 35] as [number, number, number],
  skyColor: 0xc8d8f0, groundColor: 0x6a6055, skyIntensity: 0.48,
  environmentIntensity: 0.24,
  exposure: 0.76,
  /** Sương xa; dải trời giữa và sát chân trời; quầng mặt trời trên trời. */
  fogColor: 0xdcd8ce, horizonMid: 0xe6ddcd, horizonLow: 0xeed2ae, sunGlow: 0xffe2b8,
};

/** Không khí riêng của một bản đồ: chỉ đổi số đưa vào shader (màu, cường độ), không biên dịch lại. */
export interface Mood {
  sun: number; sunK: number; sky: number; ground: number; skyK: number; env: number;
  /** Độ sáng thấp nhất của màu bề mặt map (tuyến tính), xem {@link setSurfaceTone}; bỏ trống = 0. */ floor?: number;
  /** Màu bề mặt sáng hơn mức này được nén lại; bỏ trống = không nén. */ ceil?: number;
  /** Độ tươi của màu bề mặt map (1 = như tô); súng, nhân vật không đổi. */ sat?: number;
  /** Phơi sáng so với {@link LIGHTING}.exposure; bỏ trống = 1. Hạ số này thì sân nắng hết bạc; chỗ râm giữ bằng skyK, env. */ expo?: number;
  /** Hệ số tăng ánh trời ở sảnh; bỏ trống: LOBBY_FRAMING.skyBoost. */ lobby?: number;
  fog: number; /** Tầm nhìn của sương không khí (m). */ visibility: number;
  top: number; mid: number; low: number; glow: number; cloud: number;
  /** Mây: ngưỡng dưới, ngưỡng trên (thấp hơn: nhiều mây hơn), độ đục, cỡ (số lớn: mây nhỏ), chỗ lấy mẫu. Bỏ trống: mây chiều chung. */ clouds?: readonly [number, number, number, number, number];
  /** Trăng trên trời: hướng (x, y, z) và bán kính (rad). */ moon?: readonly [number, number, number, number];
}
/** Mây mặc định của mọi bản đồ. */
export const CLOUDS = [0.48, 0.78, 0.75, 1.6, 0] as const;
const DAY: Mood = {
  sun: LIGHTING.sunColor, sunK: LIGHTING.sunIntensity, sky: LIGHTING.skyColor, ground: LIGHTING.groundColor, skyK: LIGHTING.skyIntensity, env: LIGHTING.environmentIntensity,
  fog: LIGHTING.fogColor, visibility: 380, top: 0x6f9ccc, mid: LIGHTING.horizonMid, low: LIGHTING.horizonLow, glow: LIGHTING.sunGlow, cloud: 0xffffff, ceil: 0.45, sat: 0.85, expo: 0.85,
};
/** Di Tích Cổ: chiều tối, sương nhẹ, vẫn đọc được dáng người (Đại Dịch mục 7). Bản đồ khác: nắng chiều chung. */
const DUSK: Mood = {
  sun: 0xffc69c, sunK: 3.1, sky: 0xb2c4e6, ground: 0x6a625e, skyK: 1.5, env: 0.42,
  fog: 0x85808f, visibility: 210, top: 0x27456f, mid: 0x9c8a96, low: 0xe29c68, glow: 0xffbe88, cloud: 0xd09a8c, sat: 0.84, expo: 0.92,
};
/** Khe Vọng: chiều vừa tạnh mưa, nắng ấm xiên qua hơi ẩm và bụi than, trời hửng xanh sau mây; chỗ khuất nắng hơi lạnh nhưng không đen để còn đọc được quái. */
const MINE: Mood = {
  sun: 0xffd2a0, sunK: 3.6, sky: 0xb6c8de, ground: 0x7c7266, skyK: 1.5, env: 0.38,
  fog: 0x9ba4a8, visibility: 230, top: 0x44688f, mid: 0xb4bbbe, low: 0xa2aaae, glow: 0xffc48e, cloud: 0xeeddc8, sat: 0.84, expo: 0.9,
};
/** Bản Mây: sáng mùa đông trên núi, nắng xiên vàng nhạt, bóng râm xanh lạnh được tuyết hắt sáng, sương mỏng trong thung. */
const WINTER: Mood = {
  sun: 0xffe4c2, sunK: 2.5, sky: 0xb4caec, ground: 0xa8abb4, skyK: 1.6, env: 0.46,
  fog: 0xc6d0dc, visibility: 280, top: 0x4f80b8, mid: 0xc0cfde, low: 0xe2d8cc, glow: 0xffe0b4, cloud: 0xf4f7ff, floor: 0.05, ceil: 0.4, sat: 0.84, expo: 0.72,
};
/** Đích của cảnh kết Vực Đá: nắng sớm tràn xuống giếng mỏ. */
export const VUC_DAWN = { sun: 0xffd6a0, sunK: 4.6, sky: 0xffe2c0, skyK: 1.9, fog: 0xe8b48c };
/**
 * 4 map đặt lõi (người dùng 2027-01-01: để Cao mà map tối đen như mức Thấp): trước dùng ánh trời 0,48 của DAY nên tường khuất nắng, gầm ban công,
 * lòng quán gần đen; ba map làm sau đã ở 1,05–1,5. Thành Phố, Ngõ Nhỏ sân sáng màu nên thấp hơn một nấc cho khỏi bạc. Nay tăng ánh trời và ánh nắng hắt từ mặt đường lên, nắng giữ nguyên nên bóng đổ vẫn rõ.
 * Đo bằng scripts/dark-spots.mjs.
 */
// 2027-01-02, người dùng: "màu các map sao sáng thế đâu có giống màu các game FPS". Nắng bớt vàng, phơi sáng hạ theo từng map (sân càng trắng hạ càng
// nhiều), ánh trời bù lại một phần cho chỗ râm; màu bớt tươi và tương phản rõ hơn ở GradeShader. Đo bằng scripts/map-look.mjs.
const CITY: Mood = { ...DAY, sun: 0xfff3e4, skyK: 1.75, ground: 0xa0937f, env: 0.5, floor: 0.08, ceil: 0.36, sat: 0.76, lobby: 1, expo: 0.7 };
/** Trời của 4 map đặt bom, hợp cảnh thiên nhiên bao quanh (world/outside): chỉ đổi màu dải trời, nắng và sương trong phố giữ nguyên. */
const SKIES: Record<string, Mood> = {
  hue: { ...CITY, expo: 0.68, top: 0x5f95cc, mid: 0xd4dfe5, low: 0xe6e1d6 }, ha_noi: { ...CITY, skyK: 1.4, ceil: 0.34, expo: 0.66, top: 0x669ad0, mid: 0xdce2e1, low: 0xeee0c8 },
  sai_gon: { ...CITY, skyK: 1.4, ceil: 0.32, expo: 0.62, top: 0x5c98d2, mid: 0xd9e3e4, low: 0xeee1ca }, da_nang: { ...CITY, top: 0x4c92d4, mid: 0xc9e0ec, low: 0xe6e6de },
};
export const moodOf = (map: string): Mood => (map === 'co_lang' ? DUSK : map === 'khe_vong' ? MINE : map === 'sa_pa' ? WINTER : SKIES[map] ?? DAY);

// ───────────────────────── Bóng đổ nhiều tầng ─────────────────────────

/** Cấu hình bóng đổ nhiều tầng theo mức đồ họa (null = một bản đồ bóng phủ cả bản đồ như cũ). */
export interface CascadeConfig { cascades: number; size: number; maxFar: number }

/** Vật liệu có tính ánh sáng (nhận bóng). Vật liệu không sáng (Basic, Shader tự viết) không cần gắn. */
const isLit = (m: THREE.Material) =>
  (m as THREE.MeshStandardMaterial).isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial ||
  (m as THREE.MeshPhongMaterial).isMeshPhongMaterial;

/**
 * Bóng đổ nhiều tầng (cascaded shadow maps) cho mặt trời. Bản đồ bóng cũ phủ cả bản đồ 150 × 150 m bằng một ảnh,
 * mỗi điểm ảnh bóng rộng ~5 cm → bóng gần nhòe, răng cưa. Ở đây khung nhìn chia thành 3–4 đoạn theo khoảng cách,
 * mỗi đoạn một ảnh bóng riêng: đoạn gần người chơi ~1 cm/điểm ảnh (bóng chân, lan can, dây điện sắc nét).
 *
 * Cách gắn của three (CSM.setupMaterial) ghi đè `onBeforeCompile` của vật liệu → mất chi tiết bề mặt. Ở đây nối hai
 * hàm lại. Mọi vật liệu có ánh sáng trong cảnh đều phải gắn (vật liệu sót sẽ nhận cả 3–4 đèn của các tầng → sáng gấp
 * nhiều lần), nên mỗi khung quét cảnh tìm vật liệu mới (nhân vật, súng rơi, lựu…) trước khi vẽ.
 */
export class SunShadows {
  private csm: CSM | null = null;
  private cfg: CascadeConfig | null = null;
  /** Bộ bóng đang dùng, để tạm sang bên trong lúc biên dịch trước cho cấu hình khác ({@link trial}). */
  private parked: { csm: CSM | null; cfg: CascadeConfig | null } | null = null;
  /** Vật liệu còn sống đã gắn bóng nhiều tầng. */
  private hooked = new Set<THREE.Material>();
  /** Vật liệu đã nối thêm hàm biên dịch (chỉ nối một lần trong đời vật liệu). */
  private wrapped = new WeakSet<THREE.Material>();
  /**
   * Tham số bóng nhiều tầng dùng chung cho mọi vật liệu, mọi cấu hình. Shader đã biên dịch của từng mức đồ họa vì thế dùng
   * lại được khi đổi qua đổi lại; trước đây mỗi lần đổi là biên dịch mới hết, đứng hình 4–7 giây (đo 2026-12-27).
   */
  private uniforms = { CSM_cascades: { value: [] as THREE.Vector2[] }, cameraNear: { value: 0.1 }, shadowFar: { value: 1 } };

  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private sun: THREE.DirectionalLight) {}

  get active() { return !!this.csm; }
  /** Đang chạy đúng cấu hình này. */
  is(cfg: CascadeConfig | null) {
    const a = this.cfg;
    return a === cfg || (!!a && !!cfg && cfg.cascades === a.cascades && cfg.size === a.size && cfg.maxFar === a.maxFar);
  }

  /** Bật / đổi / tắt (null) bóng nhiều tầng. */
  configure(cfg: CascadeConfig | null) {
    if (this.is(cfg)) return;
    this.free(this.csm);
    this.use(cfg && this.create(cfg), cfg);
  }

  /** Chạy `compile` như thể đang dùng cấu hình `cfg`, rồi trả lại đúng bộ bóng đang dùng (ảnh bóng giữ nguyên). */
  trial(cfg: CascadeConfig | null, compile: () => void) {
    if (this.is(cfg)) { compile(); return; }
    this.parked = { csm: this.csm, cfg: this.cfg };
    this.csm?.remove();
    this.use(cfg && this.create(cfg), cfg);
    try { compile(); }
    finally {
      const old = this.parked;
      this.parked = null;
      this.free(this.csm);
      for (const l of old.csm?.lights ?? []) this.scene.add(l, l.target);
      this.use(old.csm, old.cfg);
    }
  }

  private create(cfg: CascadeConfig) {
    const csm = new CSM({
      camera: this.camera, parent: this.scene, cascades: cfg.cascades, maxFar: cfg.maxFar, mode: 'practical',
      shadowMapSize: cfg.size, lightDirection: this.sun.position.clone().negate().normalize(), lightIntensity: this.sun.intensity,
      lightNear: 1, lightFar: 420, lightMargin: 140, shadowBias: -0.00015,
    });
    csm.fade = true;
    for (const l of csm.lights) {
      l.color.copy(this.sun.color);
      l.shadow.normalBias = 0.02;
      l.shadow.camera.layers.enable(1);   // SELF_LAYER (game.ts): bóng của chính mình
    }
    return csm;
  }
  private free(csm: CSM | null) {
    if (!csm) return;
    csm.remove();
    for (const l of csm.lights) l.dispose();   // trả bộ nhớ ảnh bóng
    csm.dispose();
  }
  private use(csm: CSM | null, cfg: CascadeConfig | null) {
    this.csm = csm;
    this.cfg = cfg;
    this.sun.visible = !cfg;
    this.sync();
    for (const mt of this.hooked) this.define(mt);
    this.track(this.scene);
  }
  /** Chép các đoạn bóng hiện tại vào tham số dùng chung. */
  private sync() {
    if (!this.csm) return;
    (this.csm as unknown as { _getExtendedBreaks(t: THREE.Vector2[]): void })._getExtendedBreaks(this.uniforms.CSM_cascades.value);
    this.uniforms.cameraNear.value = this.camera.near;
    this.uniforms.shadowFar.value = Math.min(this.camera.far, this.csm.maxFar);
  }
  private define(mt: THREE.Material) {
    const d: Record<string, unknown> = { ...mt.defines };
    delete d.USE_CSM; delete d.CSM_CASCADES; delete d.CSM_FADE;
    if (this.cfg) Object.assign(d, { USE_CSM: 1, CSM_CASCADES: this.cfg.cascades, CSM_FADE: '' });
    mt.defines = d as THREE.Material['defines'];
    mt.needsUpdate = true;
  }

  /** Mặt trời đổi màu / cường độ (đổi bản đồ): chép sang đèn của các tầng. */
  retint() { for (const l of this.csm?.lights ?? []) { l.color.copy(this.sun.color); l.intensity = this.sun.intensity; } }

  private hook(mt: THREE.Material) {
    if (this.hooked.has(mt) || !isLit(mt)) return;
    if (!this.wrapped.has(mt)) {
      this.wrapped.add(mt);
      const prev = mt.onBeforeCompile, shared = this.uniforms;
      // Khoá shader mặc định lấy theo chữ của onBeforeCompile: giữ theo hàm gốc, không theo hàm nối (giống nhau ở mọi vật liệu)
      if (mt.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey) { const key = prev.toString(); mt.customProgramCacheKey = () => key; }
      mt.onBeforeCompile = function (this: THREE.Material, sh, r) {
        prev.call(this, sh, r);
        // Luôn có đủ tham số dù bản này không dùng: đổi mức thì three lấy lại shader cũ mà không gọi hàm này nữa
        Object.assign(sh.uniforms, shared, fillU);
        if (mt.defines?.USE_CSM) patchLocalFill(sh);   // bù sáng vùng có mái che: đi cùng bóng nhiều tầng (Cao / Cực cao)
      };
      mt.addEventListener('dispose', () => this.hooked.delete(mt));
    }
    this.hooked.add(mt);
    this.define(mt);
  }

  /** Gắn bóng nhiều tầng cho mọi vật liệu có ánh sáng chưa gắn trong `root`. Rẻ: chỉ tra bảng khi đã gắn. */
  track(root: THREE.Object3D, visibleOnly = false) {
    if (!this.csm) return;
    const visit = (o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (Array.isArray(m.material)) {
        for (const material of m.material) if (material) this.hook(material);
      } else if (m.material) this.hook(m.material);
    };
    if (visibleOnly) root.traverseVisible(visit);
    else root.traverse(visit);
  }

  private turn = 0;
  private facing = new THREE.Vector3();
  /**
   * Gọi trong khung hình sẽ vẽ lại bóng: dời các tầng theo camera. `stagger` (đang chạy nhanh, xem SHADE_FAST): tầng gần vẽ
   * mọi khung, các tầng xa thay phiên nhau, trễ nhất một khung (~5 ms, người chạy lệch chưa tới một điểm ảnh bóng của tầng đó).
   * Tầng không vẽ giữ nguyên ảnh bóng lẫn vị trí cũ nên vẫn khớp nhau. Quay nhanh thì vẽ đủ, để mép màn hình không thiếu bóng.
   */
  update(stagger = false) {
    if (!this.csm) return;
    this.camera.updateMatrixWorld();
    this.csm.update();
    const e = this.camera.matrixWorld.elements, steady = this.facing.x * e[8] + this.facing.y * e[9] + this.facing.z * e[10] > 0.9986;   // dưới ~3°
    this.facing.set(e[8], e[9], e[10]);
    this.turn++;
    this.csm.lights.forEach((l, i) => {
      l.shadow.autoUpdate = !(stagger && steady) || i === 0;
      if (!l.shadow.autoUpdate) l.shadow.needsUpdate = i % 2 === this.turn % 2;
    });
  }

  /** Camera đổi góc nhìn / FOV → tính lại các đoạn. */
  updateFrustums() { this.csm?.updateFrustums(); this.sync(); }
}

// ───────────────────────── Bù sáng vùng có mái che ─────────────────────────

/** Một vùng bù sáng: hộp thế giới (min, max), màu, độ mạnh, độ mềm mép (m); `ceil`: thêm sáng cho mặt úp (trần gỗ sẫm được đèn lồng hắt lên). */
export interface LocalFill { min: [number, number, number]; max: [number, number, number]; color: number; strength: number; soft: number; ceil?: number }

const fillU = {
  lfOn: { value: 0 }, lfSoft: { value: 1 }, lfCeil: { value: 0 },
  lfMin: { value: new THREE.Vector3() }, lfMax: { value: new THREE.Vector3() }, lfCol: { value: new THREE.Color() },
};

/**
 * Đặt vùng bù sáng của bản đồ (null = không có). Chỗ có mái che rộng (chợ khu B Sài Gòn) chỉ nhận ánh trời hắt nên
 * tối hẳn từ bước 1 → cộng thêm ánh sáng tán xạ đều (như đèn ống treo dưới mái) cho mọi bề mặt và nhân vật trong hộp,
 * mép hộp mờ dần. Tính trong shader bằng một phép thử hộp: rẻ hơn nhiều so với đèn điểm (đèn điểm bắt mọi điểm ảnh
 * của cả bản đồ tính thêm ánh sáng). Có ở mọi mức: vật liệu bề mặt của map tự gắn (addSurfaceDetail), vật liệu khác
 * (nhân vật, súng) gắn cùng bóng nhiều tầng (Cao / Cực cao).
 */
export function setLocalFill(f: LocalFill | null) {
  fillU.lfOn.value = f ? 1 : 0;
  if (!f) return;
  fillU.lfMin.value.set(...f.min); fillU.lfMax.value.set(...f.max);
  fillU.lfCol.value.set(f.color).multiplyScalar(f.strength);
  fillU.lfSoft.value = f.soft;
  fillU.lfCeil.value = f.ceil ?? 0;
}

function patchLocalFill(sh: THREE.WebGLProgramParametersWithUniforms) {
  // Gắn một lần: vật liệu bề mặt đã tự gắn (mọi mức), móc bóng nhiều tầng gọi lại thì bỏ qua
  if (!sh.fragmentShader.includes('#include <lights_fragment_end>') || sh.fragmentShader.includes('uniform float lfOn')) return;
  Object.assign(sh.uniforms, fillU);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
uniform float lfOn, lfSoft, lfCeil;
uniform vec3 lfMin, lfMax, lfCol;`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (lfOn > 0.5) {
    // Vị trí thế giới từ vị trí trong không gian camera (không cần thêm biến nội suy)
    vec3 lfW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
    vec3 lfD = max(lfMin - lfW, lfW - lfMax);
    float lfK = 1.0 - smoothstep(0.0, lfSoft, max(max(lfD.x, lfD.y), lfD.z));
    if (lfK > 0.0) {
      // Đèn ở trên: mặt ngửa lên sáng hơn mặt đứng, mặt úp xuống tối nhất
      float lfUp = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
      reflectedLight.indirectDiffuse += lfCol * lfK * (0.7 + 0.3 * lfUp + lfCeil * max(-lfUp, 0.0)) * BRDF_Lambert(material.diffuseColor);
    }
  }`);
}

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
    /** Quầng sáng (bloom) cộng ở đây luôn, khỏi thêm một lượt phủ màn hình 4 mẫu. */
    tBloom: { value: null as THREE.Texture | null },
    bloomOn: { value: 0 },
    vignette: { value: 0.32 },
    saturation: { value: 0.96 },
    /** Tương phản phía trên và phía dưới mức xám giữa: phần sáng tách rõ, phần tối giữ nguyên để chỗ râm không thành đen. */
    contrast: { value: 1.28 }, contrastLow: { value: 1.04 },
    tint: { value: new THREE.Color(1.0, 1.0, 0.995) },
    shadowTint: { value: new THREE.Color(0.9, 0.985, 1.09) },
    grain: { value: 0.018 },
    time: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse, tBloom;
    uniform float vignette, saturation, contrast, contrastLow, grain, time, bloomOn;
    uniform vec3 tint, shadowTint;
    varying vec2 vUv;
    ${SANITIZE_GLSL}
    // Nhiễu hạt kiểu "interleaved gradient noise" theo điểm ảnh — không dùng sin() (rất chậm trên một số card Intel/D3D)
    float rnd(vec2 fc) { fc += floor(fract(time * 7.13) * 64.0) * vec2(5.588238, 5.588238); return fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715)))); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (bloomOn > 0.0) c.rgb += texture2D(tBloom, vUv).rgb * bloomOn;
      vec3 col = dnSafe(c.rgb);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Bóng tối hơi xanh lạnh, vùng sáng ấm — tạo chiều sâu màu
      col *= mix(shadowTint, tint, smoothstep(0.05, 0.6, l));
      col = mix(vec3(l), col, saturation);
      // Tương phản quanh mức xám giữa (tính theo log để không làm cháy vùng sáng)
      col = max(col, 0.0);
      vec3 mid = col / 0.18;
      col = mix(pow(mid, vec3(contrastLow)), pow(mid, vec3(contrast)), step(1.0, mid)) * 0.18;
      vec2 d = vUv - 0.5;
      col *= 1.0 - vignette * smoothstep(0.25, 0.85, length(d * vec2(1.15, 1.0)));
      if (grain > 0.0) col += (rnd(gl_FragCoord.xy) - 0.5) * grain * (0.3 + l);
      // Vẽ thẳng ra màn hình (không có bước khử răng cưa nào sau đó) thì nén tông, đổi màu luôn ở đây, khỏi một lượt phủ màn hình và một ảnh
      // trung gian. Làm tròn về số 16 bit như khi còn đi qua ảnh trung gian để từng điểm ảnh ra y như cũ. Vẽ vào bộ đệm thì hai dòng include không làm gì.
      #ifdef TONE_MAPPING
        col = vec3(unpackHalf2x16(packHalf2x16(col.rg)), unpackHalf2x16(packHalf2x16(vec2(col.b, 0.0))).x);
      #endif
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/**
 * GTAO đã chỉnh cho game: bán kính 1,5 m (góc tường, chân sạp hàng), không tính vật trong suốt / không sáng
 * (khói, lửa, vết đạn, kính, bầu trời, chữ phát sáng): bản gốc vẽ chúng vào ảnh pháp tuyến như vật đặc →
 * quầng tối vuông quanh khói.
 */
function makeGtao(scene: THREE.Scene, camera: THREE.Camera) {
  const p = new GTAOPass(scene, camera, 1, 1);
  // Lá cờ gợn sóng bằng shader: ảnh pháp tuyến / độ sâu của GTAO cũng phải gợn theo (không thì góc tối của tường sau
  // lá cờ phủ lên mặt cờ)
  addFlagWaveToOverride((p as unknown as { normalMaterial: THREE.Material }).normalMaterial);
  // Bán kính 1,2 m: thấy dưới ban công, mái sạp, chân tường. `thickness` nhỏ: vật đứng trước (lan can, cột) chỉ làm tối mặt tường ngay sát
  // nó; để 2 m với scale 1,5 như trước thì tường phía sau có vệt đen như muội khói, mép trần có chấm đen (người dùng 2027-01-01)
  p.updateGtaoMaterial({ radius: 1.2, distanceExponent: 1, thickness: 0.6, scale: 1, samples: 12, distanceFallOff: 0.6, screenSpaceRadius: false });
  p.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  p.blendIntensity = 0.7;   // góc tối nhất vẫn còn 30 % sáng
  const hidden: THREE.Object3D[] = [];
  const q = p as unknown as { _overrideVisibility(): void; _restoreVisibility(): void };
  q._overrideVisibility = () => {
    scene.traverse((o) => {
      if (!o.visible) return;
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      const mt = Array.isArray(m) ? m[0] : m;
      const skip = (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite ||
        (mt && (mt.transparent || !mt.depthWrite || !isLit(mt)));
      if (skip) { o.visible = false; hidden.push(o); }
    });
  };
  q._restoreVisibility = () => { for (const o of hidden) o.visible = true; hidden.length = 0; };
  // Độ sâu lấy thẳng từ lượt vẽ chính, pháp tuyến suy ra từ độ sâu đó bằng một lượt phủ màn hình. Trước đây GTAO vẽ lại cả cảnh
  // lần nữa chỉ để có hai ảnh này: thêm ~170 lệnh vẽ và ~800 nghìn tam giác mỗi khung (2026-12-31)
  const n = p as unknown as AoFromDepth, redraw = p.render.bind(p);
  n.normalFromDepth = normalFromDepthMaterial();
  n.calmAo = calmAoMaterial();
  let past = calmTarget(), next = calmTarget(), last = 0;
  const seen = new THREE.Matrix4(), cam = camera as THREE.PerspectiveCamera;
  // Khói, cầu lửa (gasFx.ts) không ghi độ sâu: góc tối của tường SAU khói sẽ in đè lên khói, đứng trong khói vẫn thấy viền nhà và người.
  // Xa quá 80 m thì bán kính 1,2 m chỉ còn vài điểm ảnh, góc tối chỉ là hạt nháy trên rừng, núi: tan dần tới 160 m là hết.
  // Bộ khói trừ dần kênh trong suốt của ảnh cảnh; bước khử nhiễu đọc kênh đó để bỏ góc tối ở chỗ có khói, bước nhân trả kênh về 1.
  n.pdMaterial.uniforms.tGas = { value: null };
  n.pdMaterial.fragmentShader = n.pdMaterial.fragmentShader.replace('varying vec2 vUv;', 'varying vec2 vUv; uniform sampler2D tGas;').replace(/}\s*$/, '  gl_FragColor = vec4(mix(vec3(1.0), gl_FragColor.rgb, clamp(texture2D(tGas, vUv).a, 0.0, 1.0) * (1.0 - smoothstep(80.0, 160.0, -viewPos.z))), 1.0);\n}');
  if (!n.pdMaterial.fragmentShader.includes('uniform sampler2D tGas')) throw new Error('Shader khử nhiễu GTAO của three đã đổi: khói sẽ lộ viền tường');
  n.blendMaterial.blendSrcAlpha = THREE.OneFactor;
  // Nhân thẳng góc tối vào ảnh cảnh, không chép ảnh cảnh sang bộ đệm khác trước (mỗi lần chép là một lượt khử răng cưa 4 mẫu)
  p.needsSwap = false;
  p.output = GTAOPass.OUTPUT.Off;
  p.render = (renderer, writeBuffer, readBuffer, dt, mask) => {
    const depth = n.redrawScene ? null : readBuffer.depthTexture;
    const tDepth = depth ?? n.normalRenderTarget.depthTexture;
    for (const m of [n.gtaoMaterial, n.pdMaterial]) m.uniforms.tDepth.value = tDepth;
    n._renderGBuffer = !depth;
    if (depth) {
      n.normalFromDepth.uniforms.tDepth.value = depth;
      n.normalFromDepth.uniforms.unproject.value.copy((camera as THREE.PerspectiveCamera).projectionMatrixInverse);
      n._renderPass(renderer, n.normalFromDepth, n.normalRenderTarget, 0x7777ff, 1);
    }
    n.pdMaterial.uniforms.tGas.value = readBuffer.texture;
    redraw(renderer, writeBuffer, readBuffer, dt, mask);
    n.blendMaterial.uniforms.intensity.value = p.blendIntensity;
    let ao = n.pdRenderTarget;
    if (depth) {
      const { width, height } = ao, u = n.calmAo.uniforms, now = performance.now(), fresh = past.width !== width || past.height !== height;
      if (fresh) { past.setSize(width, height); next.setSize(width, height); }
      u.tNow.value = ao.texture; u.tPast.value = past.texture; u.tDepth.value = depth;
      u.unproject.value.copy(cam.projectionMatrixInverse); u.back.value.multiplyMatrices(seen, cam.matrixWorld);
      u.k.value = fresh ? 1 : Math.max(0.05, 1 - Math.exp((last - now) / AO_CALM_MS));
      n._renderPass(renderer, n.calmAo, next); ao = next; next = past; past = ao;
      seen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); last = now;
    }
    n.blendMaterial.uniforms.tDiffuse.value = ao.texture;
    // Còn vẽ đè tiếp vào cùng bộ đệm khử răng cưa (súng trên tay) thì khỏi gộp mẫu ở đây: lượt đó sẽ gộp
    const quad = n._fsQuad._mesh, samples = readBuffer.samples;
    if (n.drawnOver) quad.onAfterRender = () => { readBuffer.samples = 0; };
    try { n._renderPass(renderer, n.blendMaterial, readBuffer); }
    finally { readBuffer.samples = samples; quad.onAfterRender = THREE.Object3D.prototype.onAfterRender; }
  };
  p.enabled = false;
  return p;
}
interface AoFromDepth {
  normalFromDepth: THREE.ShaderMaterial; calmAo: THREE.ShaderMaterial; gtaoMaterial: THREE.ShaderMaterial; pdMaterial: THREE.ShaderMaterial;
  blendMaterial: THREE.ShaderMaterial; normalRenderTarget: THREE.WebGLRenderTarget; pdRenderTarget: THREE.WebGLRenderTarget; _renderGBuffer: boolean;
  /** Vẽ lại cả cảnh lấy pháp tuyến như bản cũ (để so ảnh). */
  redrawScene?: boolean;
  /** Sau bước này còn lượt vẽ đè vào cùng bộ đệm. */
  drawnOver?: boolean;
  _fsQuad: { _mesh: THREE.Mesh };
  _renderPass(r: THREE.WebGLRenderer, m: THREE.Material, to: THREE.WebGLRenderTarget, color?: number, alpha?: number): void;
}
const calmTarget = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
/** Sau chừng này (ms) góc tối theo kịp khoảng hai phần ba khi cảnh đổi. */
const AO_CALM_MS = 60;
/**
 * Trộn góc tối của khung này với các khung trước, lấy lại đúng chỗ đó trên khung trước theo góc quay và chỗ đứng cũ. Ở cỏ, lá, thanh mảnh chỗ nào
 * cũng là mép nên góc tối tính lại mỗi khung một khác, cứ nhích chuột là lấm tấm nháy (người dùng 2027-01-02). Kẹp trong khoảng sáng tối của 3×3 ô
 * quanh nó ở khung này, nên người chạy qua hay quay phắt không để lại vệt.
 */
function calmAoMaterial() {
  return new THREE.ShaderMaterial({
    name: 'goc-toi-em', depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: { tNow: { value: null }, tPast: { value: null }, tDepth: { value: null }, unproject: { value: new THREE.Matrix4() }, back: { value: new THREE.Matrix4() }, k: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tNow, tPast; uniform highp sampler2D tDepth; uniform mat4 unproject, back; uniform float k;
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(tNow, 0) - 1; float now = texelFetch(tNow, p, 0).r, lo = now, hi = now;
        for (int i = 0; i < 9; i++) { float a = texelFetch(tNow, clamp(p + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), top), 0).r; lo = min(lo, a); hi = max(hi, a); }
        vec4 v = unproject * vec4(vec3(vUv, textureLod(tDepth, vUv, 0.0).r) * 2.0 - 1.0, 1.0), q = back * vec4(v.xyz / v.w, 1.0);
        vec2 uv = q.xy / q.w * 0.5 + 0.5, in2 = step(vec2(0.0), uv) * step(uv, vec2(1.0));
        float past = clamp(textureLod(tPast, uv, 0.0).r, lo, hi);
        gl_FragColor = vec4(vec3(mix(past, now, q.w > 0.0 && in2.x * in2.y > 0.0 ? k : 1.0)), 1.0);
      }`,
  });
}
/** Pháp tuyến từ ảnh độ sâu: mỗi chiều lấy phía nào nối tiếp mặt phẳng tốt hơn, để mép vật không bị bẻ cong (như GTAOShader). */
function normalFromDepthMaterial() {
  return new THREE.ShaderMaterial({
    name: 'phap-tuyen-tu-do-sau', depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: { tDepth: { value: null }, unproject: { value: new THREE.Matrix4() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform highp sampler2D tDepth; uniform mat4 unproject;
      float at(ivec2 p) { return texelFetch(tDepth, p, 0).r; }
      vec3 view(vec2 px, vec2 size, float d) { vec4 v = unproject * vec4(vec3((px + 0.5) / size, d) * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
      void main() {
        vec2 size = vec2(textureSize(tDepth, 0)); ivec2 p = clamp(ivec2(vUv * size), ivec2(2), ivec2(size) - 3); vec2 f = vec2(p);
        float c = at(p), l = at(p - ivec2(1, 0)), r = at(p + ivec2(1, 0)), b = at(p - ivec2(0, 1)), t = at(p + ivec2(0, 1));
        float dl = abs(2.0 * l - at(p - ivec2(2, 0)) - c), dr = abs(2.0 * r - at(p + ivec2(2, 0)) - c);
        float db = abs(2.0 * b - at(p - ivec2(0, 2)) - c), dt = abs(2.0 * t - at(p + ivec2(0, 2)) - c);
        vec3 o = view(f, size, c);
        vec3 dx = dl < dr ? o - view(f - vec2(1, 0), size, l) : view(f + vec2(1, 0), size, r) - o;
        vec3 dy = db < dt ? o - view(f - vec2(0, 1), size, b) : view(f + vec2(0, 1), size, t) - o;
        gl_FragColor = vec4(normalize(cross(dx, dy)) * 0.5 + 0.5, 1.0);
      }`,
  });
}

/**
 * Đường ống vẽ: cảnh → che sáng môi trường (GTAO, mức Cao / Cực cao) → súng trên tay → bloom → chỉnh màu → nén tông → khử răng cưa. Mức Thấp vẽ thẳng không hậu kỳ.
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
  /** Quầng sáng mạnh bằng mấy phần. Phim Vượt ải quay sát boss dưới nắng nên lông trắng (Hổ, Gà) loá mất nét: trong phim thì bớt đi. */ glow = 1;
  private grade: ShaderPass;
  /** Nén tông, đổi màu: chỉ cần khi sau đó còn khử răng cưa trên ảnh đã nén tông (FXAA / SMAA); không thì bước chỉnh màu làm luôn. */
  private output = new OutputPass();
  private fxaa: ShaderPass;
  private smaa: SMAAPass;
  /** Che sáng môi trường (GTAO): góc tường, gầm xe, khe cửa tối lại tự nhiên. Chỉ mức Cao (card rời) và Cực cao. */
  private gtao: GTAOPass;
  /** GTAO đang chạy: bộ khói phải ghi độ che vào kênh trong suốt (makeGtao). */
  get aoOn() { return this.enabled && this.gtao.enabled; }
  /** GTAO tính ở bao nhiêu phần độ phân giải (0 = tắt). */
  private aoScale = 0;
  private size = { w: 1, h: 1 };
  private pixelRatio = 0;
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
    const main = new RenderPass(scene, camera), drawMain = main.render.bind(main);
    // Độ sâu chỉ cần gộp mẫu một lần, sau lượt vẽ cảnh (GTAO đọc); các lượt vẽ đè sau đó thì không
    main.render = (r, w, read, dt, mask) => { read.resolveDepthBuffer = this.gtao.enabled; drawMain(r, w, read, dt, mask); read.resolveDepthBuffer = false; };
    this.composer.addPass(main);
    this.gtao = makeGtao(scene, camera);
    this.composer.addPass(this.gtao);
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
    // Bước cuối của bloom (cộng quầng sáng vào ảnh cảnh) do bước chỉnh màu làm, xem GradeShader
    const quad = (this.bloom as unknown as { _fsQuad: { material: THREE.Material; render(r: THREE.WebGLRenderer): void } })._fsQuad, drawQuad = quad.render.bind(quad);
    quad.render = (r) => { if (quad.material !== this.bloom.blendMaterial) drawQuad(r); };
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(this.output);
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
    // MSAA 4× cả Cao lẫn Cực cao: Cực cao đã vẽ gấp 1,5 lần độ phân giải (tự khử răng cưa), 8× tốn thêm ~2,5 ms / khung
    // ở 2880×1620 mà ảnh không khác (đo bằng scripts/gfx-cost.mjs, 2026-12-14)
    const samples = aa === 'msaa' ? Math.min(4, this.maxSamples) : 0;
    // GTAO (Cao trên card rời, Cực cao) ở nửa độ phân giải: GTAO vẽ lại cả cảnh lấy độ sâu / pháp tuyến, đủ độ phân giải ở
    // Cực cao tốn ~4,5 ms / khung mà ảnh lệch trung bình ~1/255 (production/qa/evidence/gfx/cuc-cao-so-sanh/).
    // Máy yếu / card lỗi / đang giảm tải → tắt
    this.aoScale = this.safe >= 1 || this.perf >= 1 ? 0 : q === 'ultra' || (q === 'high' && !this.weakGpu) ? 0.5 : 0;
    this.gtao.enabled = this.aoScale > 0;
    this.resizeAo();
    this.fxaa.enabled = aa === 'fxaa';
    this.smaa.enabled = aa === 'smaa';
    this.output.enabled = aa !== 'msaa';
    const type = this.floatOk && this.safe < 2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    // Đổi số mẫu / kiểu phải tạo lại bộ đệm (đổi thuộc tính trên bộ đệm đã cấp phát khiến driver chạy đường chậm)
    // Cảnh, góc tối, súng trên tay vẽ vào bộ đệm 2 (khử răng cưa nhiều mẫu); các bước chỉnh ảnh phủ màn hình chỉ cần bộ đệm 1 thường
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      const main = rt === this.composer.renderTarget2, n = main ? samples : 0;
      // GTAO đọc độ sâu của lượt vẽ chính (makeGtao); tắt GTAO thì khỏi giữ
      const deep = main && this.gtao.enabled;
      if (rt.samples !== n || rt.texture.type !== type || deep !== !!rt.depthTexture) {
        rt.dispose();
        rt.samples = n; rt.texture.type = type;
        rt.depthTexture = deep ? new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType) : null;
      }
    }
  }

  /** Khung nào cũng bắt đầu bằng bộ đệm 2, dù số bước hậu kỳ là chẵn hay lẻ. */
  private resetBuffers() { const c = this.composer; c.readBuffer = c.renderTarget2; c.writeBuffer = c.renderTarget1; }

  /** Mô tả ngắn cho bảng F3. */
  describe() {
    const aa = !this.enabled ? '—' : this.smaa.enabled ? 'SMAA' : this.fxaa.enabled ? 'FXAA' : `MSAA ${this.composer.renderTarget2.samples}×`;
    return `hậu kỳ ${this.enabled ? 'bật' : 'tắt'}, AA ${aa}${this.gtao.enabled ? `, AO ${Math.round(this.aoScale * 100)}%` : ''}${this.safe ? `, an toàn ${this.safe}` : ''}${this.perf ? `, giảm tải ${this.perf}` : ''}${this.floatOk ? '' : ', không HDR'}`;
  }

  setSize(w: number, h: number) {
    const pr = this.renderer.getPixelRatio();
    if (w === this.size.w && h === this.size.h && pr === this.pixelRatio) return;
    if (pr !== this.pixelRatio) this.composer.setPixelRatio(pr);
    if (w !== this.size.w || h !== this.size.h) this.composer.setSize(w, h);
    this.pixelRatio = pr;
    this.size = { w, h };
    this.resizeAo();
    // Bloom: tự nó đã tính ở 1/2 độ phân giải; truyền 1/2 nữa → 1/4 (quầng sáng vốn mờ, đỡ tải đáng kể)
    this.bloom.setSize(Math.ceil(w * this.renderer.getPixelRatio() / 2), Math.ceil(h * this.renderer.getPixelRatio() / 2));
    this.fxaa.material.uniforms.resolution.value.set(1 / Math.max(1, w * pr), 1 / Math.max(1, h * pr));
  }

  private withSceneTarget<T>(compile: () => T): T {
    const previous = this.renderer.getRenderTarget();
    // Three chọn biến thể shader theo đích vẽ, bao gồm tone mapping và không gian màu.
    this.renderer.setRenderTarget(this.enabled ? this.composer.readBuffer : null);
    try { return compile(); }
    finally { this.renderer.setRenderTarget(previous); }
  }

  precompileScene() {
    this.withSceneTarget(() => {
      this.renderer.compile(this.scene, this.camera);
      this.renderer.compile(this.vmScene, this.vmCamera);
    });
  }

  /** Biên dịch riêng `root` với đèn của `scene`, vào đích vẽ cảnh (đúng biến thể màu / nén tông như khi vẽ thật). */
  precompileWith(root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene) {
    this.withSceneTarget(() => { this.renderer.compile(root, camera, scene); });
  }

  /**
   * Ảnh pháp tuyến của GTAO vẽ bằng vật liệu thay thế (overrideMaterial) mà renderer.compile không biên dịch: lưới instanced
   * đục đầu tiên (khói) làm +1 shader giữa trận. Biên dịch sẵn bản đó cho các lưới `meshes` (chỉ khi GTAO bật).
   */
  precompileAoOverride(meshes: THREE.Mesh[], force = false) {
    if (!force || !meshes.length || (this.gtao as unknown as AoFromDepth).redrawScene !== true) return;   // AO không còn vẽ lại cảnh bằng vật liệu thay thế
    const nm = (this.gtao as unknown as { normalMaterial: THREE.Material }).normalMaterial;
    const keep = meshes.map((m) => m.material);
    for (const m of meshes) m.material = nm;
    try { this.withSceneTarget(() => { for (const m of meshes) this.renderer.compile(m, this.camera, this.scene); }); }
    finally { meshes.forEach((m, i) => { m.material = keep[i]; }); }
  }

  /** Biên dịch `root` cho cảnh chính rồi chờ xong mà không chặn khung hình ({@link settle}). */
  precompileMap(root: THREE.Object3D) {
    this.withSceneTarget(() => { this.renderer.compile(root, this.camera, this.scene); });
    return this.settle();
  }

  /** Shader đã nhận sẵn danh sách tham số (lần dùng đầu khỏi hỏi card). */
  private known = new WeakSet<object>();
  private pinned = new WeakSet<object>();
  /**
   * Giữ mọi shader đang có, không cho three xoá khi vật liệu cuối cùng dùng nó bị bỏ (thoát trận, đổi nhân vật): trận sau
   * cần lại thì có ngay. Số bản khác nhau có hạn vì khoá shader không còn đánh số theo lần đổi đồ họa.
   */
  pinPrograms() {
    for (const p of this.renderer.info.programs ?? []) if (!this.pinned.has(p)) { this.pinned.add(p); (p as unknown as { usedTimes: number }).usedTimes++; }
  }
  /**
   * Chờ card biên dịch xong các shader vừa giao rồi hỏi sẵn tham số từng cái, tối đa ~6 ms mỗi khung. Thiếu bước này thì
   * khung đầu tiên dùng tới phải chờ card (getProgramInfoLog), khựng 0,2–4 giây.
   */
  async settle(maxMs = 20000) {
    this.pinPrograms();
    type P = { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown };
    const end = performance.now() + maxMs;
    let left = ([...(this.renderer.info.programs ?? [])] as unknown as P[]).filter((p) => !this.known.has(p));
    while (left.length && performance.now() < end) {
      // Còn cái chưa xong thì chưa hỏi cái nào: một câu hỏi phải chờ card làm hết hàng đang xếp (đo được 4,9 giây)
      if (left.every((p) => p.isReady())) {
        const t0 = performance.now();
        let n = 0;
        while (n < left.length && performance.now() - t0 < 6) { const p = left[n++]; p.getUniforms(); p.getAttributes(); this.known.add(p); }
        left = left.slice(n);
      }
      if (left.length) await new Promise<void>((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 60); });
    }
  }

  /** Mức này có qua hậu kỳ không (mức Thấp vẽ thẳng ra màn hình nên cần bản shader khác). */
  usesPost(q: Quality) { return q !== 'low' && this.safe < 3; }
  /** Chạy `compile` như thể hậu kỳ đang bật / tắt. */
  trial(on: boolean, compile: () => void) {
    const was = this.enabled;
    this.enabled = on;
    try { compile(); } finally { this.enabled = was; }
  }
  /** Biên dịch sẵn mọi bước hậu kỳ và ảnh pháp tuyến của GTAO, kể cả bước đang tắt. */
  compilePasses() {
    const mats = new Set<THREE.Material>();
    const scan = (o: unknown, deep: number) => {
      if (!o || typeof o !== 'object') return;
      if ((o as THREE.Material).isMaterial) { mats.add(o as THREE.Material); return; }
      if (deep > 0 && (Array.isArray(o) || deep === 2)) for (const v of Object.values(o)) scan(v, Array.isArray(o) ? deep : deep - 1);
    };
    for (const p of [this.gtao, this.bloom, this.grade, this.fxaa, this.smaa, ...this.composer.passes]) if (!(p instanceof RenderPass)) scan(p, 2);
    const tri = new THREE.PlaneGeometry(1, 1), g = new THREE.Scene();
    for (const m of mats) g.add(new THREE.Mesh(tri, m));
    const was = this.renderer.getRenderTarget();
    try { for (const rt of [this.composer.readBuffer, null]) { this.renderer.setRenderTarget(rt); this.renderer.compile(g, this.camera); } }
    finally { this.renderer.setRenderTarget(was); tri.dispose(); }
  }

  /** Composer đặt cỡ mọi pass theo màn hình; GTAO đặt lại theo tỉ lệ riêng (nửa độ phân giải ở mức Cao). */
  private resizeAo() {
    if (!this.aoScale) return;
    const pr = this.renderer.getPixelRatio();
    this.gtao.setSize(Math.max(1, Math.round(this.size.w * pr * this.aoScale)), Math.max(1, Math.round(this.size.h * pr * this.aoScale)));
  }

  private probe = new Uint8Array(0);
  private pendingProbe: { buffer: WebGLBuffer; fence: WebGLSync; size: number } | null = null;

  resetBlackProbe() {
    if (!this.pendingProbe) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    gl.deleteSync(this.pendingProbe.fence);
    gl.deleteBuffer(this.pendingProbe.buffer);
    this.pendingProbe = null;
  }

  /**
   * Lấy mẫu hai hàng ngay sau khi vẽ. Chỉ đọc về CPU khi GPU báo đã xong.
   * undefined: GPU còn bận; null: chưa lấy được mẫu hợp lệ.
   */
  isBlack(): boolean | null | undefined {
    // Game yêu cầu WebGL 2 trước khi khởi tạo renderer.
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl.isContextLost()) { this.resetBlackProbe(); return null; }
    const pending = this.pendingProbe;
    if (pending) {
      const status = gl.clientWaitSync(pending.fence, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) return undefined;
      if (status === gl.WAIT_FAILED) { this.resetBlackProbe(); return null; }
      const previous = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING) as WebGLBuffer | null;
      if (this.probe.length !== pending.size) this.probe = new Uint8Array(pending.size);
      try {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pending.buffer);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.probe);
      } finally {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, previous);
        this.resetBlackProbe();
      }
      for (let i = 0; i < this.probe.length; i += 4) {
        if (this.probe[i] + this.probe[i + 1] + this.probe[i + 2] > 6) return false;
      }
      return true;
    }
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (w < 64 || h < 8) return null;
    const buffer = gl.createBuffer();
    if (!buffer) return null;
    const previous = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING) as WebGLBuffer | null;
    const rowSize = w * 4;
    try {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, rowSize * 2, gl.STREAM_READ);
      gl.readPixels(0, Math.floor(h * 0.35), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.readPixels(0, Math.floor(h * 0.6), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, rowSize);
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!fence) return null;
      this.pendingProbe = { buffer, fence, size: rowSize * 2 };
      gl.flush();
      return undefined;
    } finally {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, previous);
      if (!this.pendingProbe) gl.deleteBuffer(buffer);
    }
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
    (this.gtao as unknown as AoFromDepth).drawnOver = withViewModel;
    this.grade.uniforms.time.value = time % 100;
    this.grade.uniforms.bloomOn.value = this.bloom.enabled ? this.glow : 0;
    this.grade.uniforms.tBloom.value = this.bloom.enabled ? this.bloom.renderTargetsHorizontal[0].texture : null;
    this.resetBuffers();
    this.composer.render();
    this.resetBuffers();
  }
}

// ───────────────────────── Chi tiết bề mặt ─────────────────────────

const NOISE_GLSL = /* glsl */ `
  float dnHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dnNoise(vec3 x) {
    // Lệch ~1 mm: tường có toạ độ tròn (x = 40) nằm đúng mép ô nhiễu, mỗi điểm ảnh rơi vào một ô khác nhau nên mảng gạch nháy hạt li ti
    x += vec3(0.00137, 0.00119, 0.00153);
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dnHash(i), dnHash(i + vec3(1,0,0)), f.x), mix(dnHash(i + vec3(0,1,0)), dnHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dnHash(i + vec3(0,0,1)), dnHash(i + vec3(1,0,1)), f.x), mix(dnHash(i + vec3(0,1,1)), dnHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// Chống lộ ô lặp: ảnh thứ hai lấy ở toạ độ xoay / dời (dnTwist), trộn theo mảng nhiễu chừng 3 m; pháp tuyến ảnh thứ hai xoay ngược lại
const UNTILE_GLSL = /* glsl */ `
uniform mat2 dnTwist; uniform float dnMixIn; float dnWeave;`;
const UNTILE_MAP = /* glsl */ `
#ifdef USE_MAP
        vec2 dnUv2 = dnTwist * vMapUv + vec2(0.37, 0.61);
        dnWeave = dnMixIn * smoothstep(0.4, 0.6, dnNoise(vDnPos * 0.33 + 3.0) * 0.8 + dnNoise(vDnPos * 1.9) * 0.2);
        diffuseColor *= mix(texture2D(map, vMapUv), texture2D(map, dnUv2), dnWeave);
#endif`;
const MAP_N = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
const UNTILE_NORMAL = THREE.ShaderChunk.normal_fragment_maps.replace(MAP_N, `${MAP_N}
  #ifdef USE_MAP
        vec3 dnN2 = texture2D( normalMap, dnUv2 ).xyz * 2.0 - 1.0; dnN2.xy = dnN2.xy * dnTwist * 1.2;
        mapN = mix(mapN, dnN2, dnWeave);
  #endif`);
// ───────────── Ảnh bề mặt thật (PBR, mức Cao / Cực cao) ─────────────

/**
 * Lớp ảnh bề mặt, đúng thứ tự trong public/assets/tex/surf_detail.jpg và surf_normal.jpg (scripts/pack-surfaces.py,
 * ảnh gốc CC0 của ambientCG trong assets-src/textures/). Map chỉ có màu theo đỉnh, không có UV: ảnh được chiếu theo
 * tọa độ thế giới lên mặt hướng chính của khối (triplanar một hướng — khối nhà đều vuông góc nên chỉ cần 1 lần đọc).
 */
export const SURFACE_LAYERS = ['plaster', 'concrete', 'asphalt', 'paving', 'wood', 'metal'] as const;
/**
 * Mỗi lớp: số mét một lần lặp ảnh, độ đậm vân màu (0 = giữ màu phẳng), độ sâu pháp tuyến, mức lấy độ nhám từ ảnh.
 * Chỉnh bằng mắt qua ảnh so sánh production/qa/evidence/gfx/b2_*.
 */
export const SURFACE_TUNING = {
  tile:     [2.5, 3.5, 4.0, 2.0, 1.2, 1.5],
  contrast: [0.8, 0.6, 0.45, 0.9, 0.8, 0.6],
  normal:   [1.0, 1.0, 0.9, 1.0, 0.8, 0.6],
  rough:    [0.6, 0.6, 0.7, 0.6, 0.5, 0.6],
};
const glslArr = (a: number[]) => `float[${a.length}](${a.map((v) => v.toFixed(3)).join(', ')})`;

/** Ảnh mảng 1×1 trung tính (chi tiết ×1, pháp tuyến thẳng) — dùng tới khi ảnh thật tải xong. */
function flatLayers() {
  const n = SURFACE_LAYERS.length, d = new Uint8Array(4 * n);
  for (let i = 0; i < n; i++) d.set([128, 128, 255, 255], i * 4);
  const t = new THREE.DataArrayTexture(d, 1, 1, n);
  t.needsUpdate = true;
  return t;
}
const surfU = {
  dnDetail: { value: flatLayers() as THREE.DataArrayTexture },
  dnNormalTex: { value: flatLayers() as THREE.DataArrayTexture },
  dnTexOn: { value: 0 },
  dnFloor: { value: 0 }, dnCeil: { value: 0 }, dnSat: { value: 1 },
};
/**
 * Sàn độ sáng của màu bề mặt map: vật thật tối nhất (gỗ cháy, sơn đen) vẫn phản xạ chừng 4 % ánh sáng, còn màu tô trong map nhiều chỗ gần 0 nên
 * ở chỗ râm thành mảng đen đặc. Màu tối hơn `floor` được nâng lên, giữ sắc. Ngược lại, gạch lát, vữa tô gần trắng (bê tông thật chỉ phản xạ chừng
 * 35–40 %) nên sân nắng bạc phếch: phần sáng hơn `ceil` được nén, mặt nền nén mạnh hơn tường. `sat` bớt độ tươi của riêng bề mặt map, cho nền
 * trung tính như các game FPS còn súng, người vẫn nổi (người dùng 2027-01-02). Mọi mức đồ họa đều có.
 */
export function setSurfaceTone(floor = 0, ceil = 0, sat = 1) { surfU.dnFloor.value = floor; surfU.dnCeil.value = ceil; surfU.dnSat.value = sat; }

/** Bật / tắt ảnh bề mặt (đổi giá trị uniform, không biên dịch lại shader). */
export function setSurfaceTextures(on: boolean) { surfU.dnTexOn.value = on ? 1 : 0; }

let surfLoad: Promise<void> | null = null;
/**
 * Tải 2 ảnh dải dọc (mỗi lớp một ô vuông) thành ảnh mảng có mipmap. `size` = cạnh một ô sau khi thu nhỏ
 * (card tích hợp: 512 cho nhẹ bộ nhớ). Gọi lại thì dùng lần tải đầu. Lỗi chỉ ghi log: bề mặt giữ như mức Trung bình.
 */
export function loadSurfaceTextures(baseUrl: string, size: number): Promise<void> {
  surfLoad ??= Promise.all(['surf_detail.jpg', 'surf_normal.jpg'].map(async (f) => {
    const img = new Image();
    img.src = baseUrl + f;
    await img.decode();
    const n = Math.round(img.height / img.width);
    const c = document.createElement('canvas');
    c.width = size; c.height = size * n;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, size, size * n);
    const data = new Uint8Array(ctx.getImageData(0, 0, size, size * n).data.buffer);
    const t = new THREE.DataArrayTexture(data, size, size, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  })).then(([detail, normal]) => {
    surfU.dnDetail.value = detail;
    surfU.dnNormalTex.value = normal;
  }).catch((e) => { surfLoad = null; console.warn('Không tải được ảnh bề mặt', e); });   // trận sau tải lại
  return surfLoad;
}

/**
 * Vật liệu nhận lớp ảnh nào: số ≥ 0 = lớp cố định, −2 tự chọn theo màu và hướng mặt (khối nhà / đường của map),
 * −3 không nhận ảnh bề mặt nhưng vẫn nhận vết bẩn / vệt nước theo nhiễu (vật liệu có ảnh riêng như Đà Nẵng, atlas
 * Hà Nội / Sài Gòn; sơn bóng; khối phẳng màu như tán cây), −1 không nhận gì (kính, đèn, vải, biển hiệu, decal,
 * nước, trong suốt — bẩn và vệt nước làm chúng lem nhem).
 */
export function surfaceLayerOf(mat: THREE.Material): number {
  const m = mat as THREE.MeshStandardMaterial;
  if (m.userData.surface !== undefined) return m.userData.surface as number;
  if (m.name === 'metal') return SURFACE_LAYERS.indexOf('metal');
  if (m.transparent || /glass|lamp|light|lantern|cloth|fabric|canopy|flag|sign|menu|decal|water|sea|aquarium|ember/i.test(m.name)) return -1;
  if (m.map || m.flatShading) return -3;
  if ((m.userData.metalness ?? 0) > 0 || (m.userData.roughness ?? 1) < 0.4) return -3;
  return -2;
}

/**
 * Thêm vết bẩn, loang màu, vệt nước chảy trên tường, hạt nhám mặt đường và độ gồ ghề (bump)
 * — tính bằng nhiễu theo tọa độ thế giới nên không cần UV hay ảnh, các khối cạnh nhau liền mạch.
 * Mức Cao / Cực cao thêm ảnh bề mặt thật (vữa, bê tông, nhựa đường, gạch lát, gỗ, kim loại): vân, độ nhám,
 * che khuất và pháp tuyến từ ảnh, màu vẫn là màu gốc của map.
 */
export function addSurfaceDetail(mat: THREE.Material, strength = 1, bump = 1) {
  const std = mat instanceof THREE.MeshStandardMaterial;
  if ((mat as any).userData.surfaceDetail || !(std || mat instanceof THREE.MeshLambertMaterial)) return;
  mat.userData.surfaceDetail = true;
  const layer = surfaceLayerOf(mat);
  // Vải căng (ô dù, mái bạt): mặt dưới úp xuống chỉ nhận ánh hắt từ đất → đen kịt (nhất là mức Thấp, không có vùng bù
  // sáng nâng tối). Vải thật để nắng xuyên qua: mặt úp xuống cộng thêm ánh sáng tán xạ (DN_CLOTH_LIGHT, bằng mắt).
  const cloth = layer === -1 && /cloth|fabric|canopy|umbrella|awning/i.test(mat.name) ? 1 : 0;
  // Ảnh lặp (đất, đá vách, đá xây): trộn thêm một lượt ảnh xoay / dời theo mảng nhiễu nên không lộ ô. 0: giữ một lượt (gạch lát) nhưng chung shader
  const untile = mat.userData.untile as number | undefined, twist = untile === 1 ? new THREE.Matrix2(0.73, -0.47, 0.47, 0.73) : new THREE.Matrix2(0.79, 0, 0, 0.79);
  mat.onBeforeCompile = (sh) => {
    if (untile !== undefined) { sh.uniforms.dnTwist = { value: twist }; sh.uniforms.dnMixIn = { value: untile ? 1 : 0 }; }
    sh.uniforms.dnStrength = { value: strength };
    sh.uniforms.dnBump = { value: bump };
    Object.assign(sh.uniforms, surfU);
    sh.defines = { ...sh.defines, DN_LAYER: layer, ...(cloth ? { DN_CLOTH: 1, DN_CLOTH_LIGHT: '1.1' } : {}) };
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
// Mức Thấp vẽ thẳng ra màn hình nên three nén tông ngay trong shader (TONE_MAPPING), mức khác thì để hậu kỳ làm. Bản nhẹ cho card yếu:
// một lượt nhiễu thay vì chín, không ảnh bề mặt, không gồ ghề; độ sáng trung bình giữ nguyên
#ifdef TONE_MAPPING
  #define DN_LITE
#endif
varying vec3 vDnPos;
varying vec3 vDnNrm;
uniform float dnStrength, dnBump;
uniform highp sampler2DArray dnDetail, dnNormalTex;
uniform float dnTexOn, dnFloor, dnCeil, dnSat;
const float DN_TILE[${SURFACE_LAYERS.length}] = ${glslArr(SURFACE_TUNING.tile)};
const float DN_CONTRAST[${SURFACE_LAYERS.length}] = ${glslArr(SURFACE_TUNING.contrast)};
const float DN_NSTR[${SURFACE_LAYERS.length}] = ${glslArr(SURFACE_TUNING.normal)};
const float DN_ROUGH[${SURFACE_LAYERS.length}] = ${glslArr(SURFACE_TUNING.rough)};
float dnBig;
float dnUse = 0.0;
int dnLayer = 0;
vec3 dnT, dnB;
vec4 dnDt = vec4(0.5, 0.5, 1.0, 1.0);
vec3 dnTn = vec3(0.0, 0.0, 1.0);
${NOISE_GLSL}${untile === undefined ? '' : UNTILE_GLSL}`)
      .replace('#include <map_fragment>', untile === undefined ? '#include <map_fragment>' : UNTILE_MAP)
      .replace('#include <color_fragment>', `#include <color_fragment>
#if (DN_LAYER >= 0 || DN_LAYER == -2) && !defined(DN_LITE)
        if (dnTexOn > 0.5) {
          // Chiếu ảnh lên mặt hướng chính của khối; v = −y để ảnh đứng đúng chiều trên tường
          vec3 an = abs(vDnNrm);
          vec2 uv;
          if (an.y >= an.x && an.y >= an.z) { uv = vDnPos.xz; dnT = vec3(1.0, 0.0, 0.0); dnB = vec3(0.0, 0.0, 1.0); }
          else if (an.x >= an.z) { uv = vDnPos.zy; dnT = vec3(0.0, 0.0, 1.0); dnB = vec3(0.0, 1.0, 0.0); }
          else { uv = vDnPos.xy; dnT = vec3(1.0, 0.0, 0.0); dnB = vec3(0.0, 1.0, 0.0); }
  #if DN_LAYER == -2
          // Tự chọn lớp theo màu đỉnh (tuyến tính) và hướng mặt:
          // mặt ngang tối = nhựa đường, mặt ngang sáng sát đất = gạch lát, mái = bê tông;
          // tường nâu sẫm = gỗ, tường xám trung tính = bê tông, còn lại (tường sơn) = vữa
          vec3 c = diffuseColor.rgb;
          float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / max(mx, 1e-4);
          if (vDnNrm.y > 0.7) dnLayer = L < 0.36 ? 2 : (vDnPos.y < 1.2 ? 3 : 1);
          else if (sat > 0.3 && L < 0.3 && c.r > c.b) dnLayer = 4;
          else if (sat < 0.08) dnLayer = 1;
          else dnLayer = 0;
  #else
          dnLayer = DN_LAYER;
  #endif
          vec3 uvw = vec3(uv.x / DN_TILE[dnLayer], -uv.y / DN_TILE[dnLayer], float(dnLayer));
          dnDt = texture(dnDetail, uvw);
          dnTn = texture(dnNormalTex, uvw).xyz * 2.0 - 1.0;
          dnUse = 1.0;
          diffuseColor.rgb *= mix(1.0, dnDt.r * 2.0, DN_CONTRAST[dnLayer]) * mix(1.0, dnDt.b, 0.7);
        }
#endif
#if DN_LAYER != -1
        {
          vec3 p = vDnPos;
          float up = abs(vDnNrm.y);
  #ifdef DN_LITE
          dnBig = dnNoise(p * 0.5);
          float g = mix(0.82, 1.07, dnBig) * mix(0.97, 0.94 * mix(0.86, 1.0, smoothstep(0.0, 1.4, p.y)), 1.0 - up);
  #else
          // Loang màu lớn + bẩn vừa
          dnBig = dnNoise(p * 0.35) * 0.6 + dnNoise(p * 1.3) * 0.4;
          float g = mix(0.82, 1.07, dnBig);
          // Mỗi mặt chỉ tính phần nhiễu có góp vào màu của nó: mặt đứng khỏi tính hạt nhám đường, mặt ngang khỏi tính vệt mưa
          if (up < 0.998) {
            // Tường: vệt nước mưa chảy dọc + chân tường bẩn hơn
            float streak = dnNoise(vec3((p.x + p.z) * 2.6, p.y * 0.12, (p.x - p.z) * 0.5));
            g *= mix(1.0, mix(0.84, 1.04, streak) * mix(0.86, 1.0, smoothstep(0.0, 1.4, p.y)), 1.0 - up);
          }
          if (up > 0.002) {
            // Mặt ngang (đường, mái): hạt nhám nhỏ + mảng vá
            float grain = dnNoise(p * 9.0) * 0.6 + dnNoise(p * 23.0) * 0.4;
            float dnPatch = smoothstep(0.62, 0.66, dnNoise(p * 0.22 + 7.0));
            // (có ảnh bề mặt thì hạt nhám theo nhiễu nhẹ đi: ảnh đã có vân thật)
            g *= mix(1.0, mix(mix(0.88, 1.06, grain), 1.0, 0.7 * dnUse) * mix(1.0, 0.88, dnPatch), up);
          }
  #endif
          diffuseColor.rgb *= mix(1.0, g, dnStrength);
        }
#endif
        if (dnFloor > 0.0) {
          float dnMx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          diffuseColor.rgb += dnFloor * (1.0 - smoothstep(0.0, dnFloor * 4.0, dnMx)) * mix(vec3(1.0), diffuseColor.rgb / max(dnMx, 1e-4), 0.8);
        }
        if (dnCeil > 0.0) {
          float dnTop = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          diffuseColor.rgb *= 1.0 - max(dnTop - dnCeil, 0.0) * mix(0.35, 0.65, clamp(vDnNrm.y, 0.0, 1.0)) / max(dnTop, 1e-4);
        }
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, dnSat);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#if DN_LAYER != -1 && !defined(DN_LITE)
        {
          // Bump theo nhiễu: tường vữa sần, mặt đường nhám. Mờ dần ở xa để không nhấp nháy.
          float fade = smoothstep(28.0, 4.0, length(vViewPosition)) * dnBump;
          if (dnUse > 0.0) {
            // Pháp tuyến từ ảnh: T, B là hướng thế giới của u, v trên mặt chiếu (−v ↔ ảnh lật dọc)
            vec3 wn = normalize(vDnNrm + (dnT * dnTn.x + dnB * dnTn.y) * DN_NSTR[dnLayer]);
            vec3 vn = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
            if (gl_FrontFacing) normal = vn;
          } else if (fade > 0.001) {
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
        }
#endif
`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#ifdef DN_CLOTH
        {
          // Nắng xuyên qua vải: mặt úp xuống nhận thêm ánh sáng tán xạ đều (không theo bóng đổ → như nhau ở mọi mức)
          float dnDown = -dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
          reflectedLight.indirectDiffuse += DN_CLOTH_LIGHT * smoothstep(0.0, 0.5, dnDown) * BRDF_Lambert(material.diffuseColor);
        }
#endif`);
    if (untile !== undefined) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', UNTILE_NORMAL);
    patchLocalFill(sh);
    if (std) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, dnDt.g, dnUse * DN_ROUGH[dnLayer]);
        roughnessFactor = clamp(roughnessFactor * mix(0.8, 1.1, dnBig), 0.04, 1.0);`);
    }
  };
  mat.customProgramCacheKey = () => `surfaceDetail${std ? 's' : 'l'}${strength}_${bump}_${layer}${cloth ? 'c' : ''}${untile === undefined ? '' : 'u'}`;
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
    polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
    roughness: (m.userData.roughness as number | undefined) ?? (m.map ? 0.9 : 0.72),
    metalness: (m.userData.metalness as number | undefined) ?? 0,
    roughnessMap: (m.userData.roughnessMap as THREE.Texture | undefined) ?? null,
    normalMap: (m.userData.normalMap as THREE.Texture | undefined) ?? null,
  });
  if (m.userData.normalScale !== undefined) s.normalScale.setScalar(m.userData.normalScale as number);
  if (m.userData.untile !== undefined) s.userData.untile = m.userData.untile;
  s.name = m.name;
  pbrCache.set(m, s);
  return s;
}

/** Nâng mọi vật liệu tĩnh trong cảnh: Lambert → PBR + chi tiết bề mặt (bỏ qua mesh nhân bản, mesh userData.keepMaterial). */
export function detailStatic(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    // keepMaterial: vật liệu có shader riêng (cờ bay gợn sóng…) — đổi sang PBR / gắn chi tiết sẽ mất shader đó
    if (!m.isMesh || (m as any).isInstancedMesh || o.name === 'sky' || m.userData.keepMaterial) return;
    if (m.material instanceof THREE.MeshLambertMaterial) m.material = toPBR(m.material);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mt of mats) addSurfaceDetail(mt);
  });
}

// ───────────────────────── Sương mù không khí ─────────────────────────

/**
 * Sương mù không khí (mức Cao / Cực cao): dày theo khoảng cách, loãng dần theo độ cao (mái nhà, đồi xa nhạt hơn
 * chân phố), sáng và ấm lên khi nhìn về phía mặt trời. Không có trong 30 m đầu để địch ở tầm bắn luôn rõ.
 * Bật bằng `fog.near < 0` (thay chunk sương của three một lần, đổi mức đồ họa chỉ đổi số → không biên dịch lại);
 * `fog.near ≥ 0` giữ sương thẳng như mức Trung bình.
 */
export const ATMOSPHERE = {
  /** Mét đầu tiên không có sương. */
  start: 30,
  /** Tầm nhìn (m): sương dày 63% sau chừng này mét ở mặt đất. */
  visibility: 380,
  /** Độ loãng theo độ cao (1/m): lên 17 m sương còn một nửa. */
  heightFalloff: 0.04,
  /** Màu sương phía mặt trời (cộng vào màu sương thường) và độ tập trung của quầng. */
  sunColor: [1.0, 0.9, 0.74],
  sunPower: 6,
  sunAmount: 0.55,
};

let atmosphereInstalled = false;
/** Thay chunk sương của three (gọi trước khi biên dịch vật liệu nào). `sunDir`: hướng tới mặt trời. */
export function installAtmosphere(sunDir: THREE.Vector3) {
  if (atmosphereInstalled) return;
  atmosphereInstalled = true;
  const d = sunDir.clone().normalize(), A = ATMOSPHERE;
  const v3 = (a: number[]) => `vec3(${a.map((x) => x.toFixed(4)).join(', ')})`;
  THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif`;
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  // Vị trí thế giới từ vị trí trong không gian camera (phép quay của viewMatrix trực chuẩn)
  vFogWorld = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
  #else
    if ( fogNear < 0.0 ) {
      // Sương không khí: mật độ k·e^(−b·y), tích phân dọc tia từ camera tới điểm
      vec3 fogRay = vFogWorld - cameraPosition;
      float fogDist = length( fogRay );
      float fogB = ${A.heightFalloff.toFixed(4)};
      float fogDy = fogRay.y * fogB;
      float fogH = abs( fogDy ) > 1e-3 ? ( 1.0 - exp( - fogDy ) ) / fogDy : 1.0;
      float fogOptical = max( fogDist + fogNear, 0.0 ) / fogFar * exp( - fogB * max( cameraPosition.y, 0.0 ) ) * fogH;
      float fogFactor = 1.0 - exp( - fogOptical );
      float fogSun = pow( max( dot( fogRay / max( fogDist, 1e-4 ), ${v3([d.x, d.y, d.z])} ), 0.0 ), ${A.sunPower.toFixed(1)} );
      vec3 fogCol = mix( fogColor, ${v3(A.sunColor)} * 1.15, fogSun * ${A.sunAmount.toFixed(3)} );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, fogCol, fogFactor );
    } else {
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
    }
  #endif
#endif`;
}

/** Sương theo mức đồ họa: Cao / Cực cao = sương không khí; còn lại sương thẳng `near`..`far` như cũ. */
export function setAtmosphere(fog: THREE.Fog, on: boolean, near: number, far: number, visibility = ATMOSPHERE.visibility) {
  fog.near = on ? -ATMOSPHERE.start : near;
  fog.far = on ? visibility : far;
}

// ───────────────────────── Bầu trời ─────────────────────────

/** Bầu trời chiều: dải màu theo độ cao, quầng mặt trời và mây trôi chậm (nhiễu fbm). */
export function skyMaterial(sunDir: THREE.Vector3, mood: Mood = DAY) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sunDir: { value: sunDir.clone().normalize() },
      time: { value: 0 },
      top: { value: new THREE.Color(mood.top) },
      mid: { value: new THREE.Color(mood.mid) },
      low: { value: new THREE.Color(mood.low) },
      sunCol: { value: new THREE.Color(mood.glow) },
      cloudCol: { value: new THREE.Color(mood.cloud) },
      clouds: { value: [...(mood.clouds ?? CLOUDS)] },
      // Đang đổi thời tiết (Vượt ải): lớp mây của trời mới, phần của nó, và độ rõ của trăng
      cloudsNext: { value: [...CLOUDS] }, cloudK: { value: 0 }, moonK: { value: 1 },
      moon: { value: new THREE.Vector4(...(mood.moon ?? [0, 1, 0, 0])) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sunDir, top, mid, low, sunCol, cloudCol;
      uniform vec4 moon;
      uniform float time, clouds[5], cloudsNext[5], cloudK, moonK;
      varying vec3 vDir;
      ${NOISE_GLSL}
      // Mức Thấp (vẽ thẳng ra màn hình, xem DN_LITE): mây 3 lượt nhiễu thay vì 5, nhân lại cho mây dày như cũ
      #ifdef TONE_MAPPING
        #define OCTAVES 3
        #define FULL 1.107
      #else
        #define OCTAVES 5
        #define FULL 1.0
      #endif
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < OCTAVES; i++) { s += a * dnNoise(p); p *= 2.03; a *= 0.5; } return s * FULL; }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.12 ? mix(mid, top, clamp((h - 0.12) / 0.6, 0.0, 1.0)) : mix(low, mid, clamp((h + 0.1) / 0.22, 0.0, 1.0));
        float sd = max(dot(d, sunDir), 0.0);
        // Quầng mặt trời: lõi sáng (bloom bắt được) + tán rộng ấm
        col += sunCol * (pow(sd, 900.0) * 2.4 + pow(sd, 60.0) * 0.22 + pow(sd, 6.0) * 0.1);
        if (moon.w > 0.0) {
          // Trăng: đĩa sáng có vệt tối, quầng nhạt quanh
          vec3 md = normalize(moon.xyz); float ma = acos(clamp(dot(d, md), -1.0, 1.0)) / moon.w;
          vec3 mq = (d - md * dot(d, md)) / moon.w;
          float sea = smoothstep(0.42, 0.68, fbm(mq * 1.7 + 9.0)), disc = smoothstep(1.0, 0.96, ma) * moonK;
          col += vec3(0.5, 0.47, 0.62) * 0.35 * exp(-max(ma - 1.0, 0.0) * 1.6) * moonK;
          col = mix(col, vec3(0.96, 0.94, 1.0) * (1.02 - 0.3 * sea - 0.12 * ma * ma), disc);
        }
        // Mây: chiếu lên mặt phẳng cao, mỏng dần về chân trời
        if (h > 0.02) {
          vec2 flat2 = d.xz / (h + 0.18), wind = vec2(time * 0.004, time * 0.0015);
          float c = smoothstep(clouds[0], clouds[1], fbm(vec3(flat2 * clouds[3] + clouds[4] + wind, time * 0.002))) * clouds[2];
          if (cloudK > 0.0) c = mix(c, smoothstep(cloudsNext[0], cloudsNext[1], fbm(vec3(flat2 * cloudsNext[3] + cloudsNext[4] + wind, time * 0.002))) * cloudsNext[2], cloudK);
          c *= smoothstep(0.02, 0.25, h);
          vec3 cloud = mix(vec3(1.0, 0.92, 0.82), vec3(1.15, 1.0, 0.85), pow(sd, 4.0)) * cloudCol;
          col = mix(col, cloud * mix(0.85, 1.05, sd), c);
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
