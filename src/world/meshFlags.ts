import * as THREE from 'three';

/** Cờ: cột (thẳng hoặc nghiêng theo chiều cờ bay — tilt), lá cờ gợn sóng như bay trong gió. */
export const FLAG = {
  tilt: 0,           // độ: cột nghiêng về phía cờ bay (0 = cột thẳng đứng)
  aspect: 1.5,       // dài : rộng của lá cờ đỏ sao vàng
  // 0,22 + flutter 0,13 vẫn bị người dùng thấy "không bay theo gió" (2026-12-14) → gợn sâu hơn,
  // và gió thổi từng cơn (gust)
  wave: 0.3,         // biên độ gợn (lồi lõm) ở mép ngoài, theo chiều rộng lá cờ = 1
  waves: 4.5,        // số pha sóng dọc lá cờ
  // mép ngoài phấp phới lên xuống (đổi dáng viền khi nhìn thẳng). 0,05 (4 cm ở lá cờ 0,8 m) nhìn chính diện như cờ
  // đứng im (người dùng 2026-12-13) → 0,13
  flutter: 0.2,
  speed: 4,          // tốc độ gợn (người dùng 2026-12-14: 7 nhanh quá, 5 vẫn muốn chậm hơn)
  gust: 0.35,        // gió từng cơn: biên độ gợn dao động ±35 %
  gustRate: 0.8,     // nhịp cơn gió (rad/s)
  // nếp gấp sáng / tối chạy theo sóng trên mặt vải: sóng dời đỉnh theo pháp tuyến nên nhìn chính diện chỉ viền động,
  // mặt cờ (tự sáng đều) trông đứng im (người dùng 2026-12-14: "nó bay cái viền còn lá cờ đứng im")
  fold: 0.4,
  droop: 0.06,       // mép ngoài rủ xuống chút
};

const flagTex = new Map<string, THREE.Texture>();
/** Ảnh lá cờ đỏ sao vàng (sao 5 cánh giữa, bán kính = 1/5 chiều dài); màu đỏ / vàng đổi được (mỗi cặp màu một ảnh). */
export function flagTexture(red = '#da251d', yellow = '#ffde00'): THREE.Texture {
  const key = red + yellow;
  const hit = flagTex.get(key);
  if (hit) return hit;
  const W = 300, H = 200;
  const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!cv) { const t = new THREE.Texture(); flagTex.set(key, t); return t; }
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = red; c.fillRect(0, 0, W, H);
  c.fillStyle = yellow; c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? (W / 5) * 0.382 : W / 5;
    c.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
  }
  c.closePath(); c.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  flagTex.set(key, t);
  return t;
}

/**
 * Lá cờ đỏ sao vàng của map từ mô hình có sẵn (Đà Nẵng): bộ nhập map (scripts/import-mesh-map.mjs) tách tấm cờ khỏi
 * mô hình, ghi đỉnh mép cán, trục cột, hướng bay. Ở đây dựng lại: cạnh ngắn của lá cờ bám dọc cột (từ đỉnh đi xuống
 * theo trục cột, kể cả cột chéo cắm trên mặt tiền), lá cờ bay theo gió và gợn sóng. Cột vẫn là cột của mô hình.
 */
export interface MeshFlag {
  /** Đỉnh mép cán (chỗ lá cờ chạm đầu cột), toạ độ thế giới. */
  top: number[];
  /** Trục cột: hướng đơn vị từ đỉnh đi xuống dọc cột. */
  axis: number[];
  /** Hướng cờ bay trong mô hình (ngang). */
  fly: number[];
  /** Cạnh ngắn (dọc cột) và cạnh dài (m). */
  h: number;
  w: number;
  /** Chiều dài cột đo được từ đỉnh (m). */
  pole?: number;
  /**
   * Hướng cờ bay (ngang) chọn riêng cho lá này thay cho gió chung: bộ nhập map đặt khi bay theo gió chung thì lá cờ
   * đâm vào ban công / nhà bên cạnh (scripts/lib/dnFix.mjs → flagFixes).
   */
  dir?: number[];
}

/**
 * Gió và trọng lực cho cờ cả map. Lá cờ treo ở mép cán, trải ra theo hợp lực gió + trọng lực chiếu lên mặt phẳng
 * vuông góc cột (lá cờ không xoắn quanh cán): cột đứng thì trọng lực dọc cột, cờ bay đúng chiều gió; cột chéo chúc
 * ra khỏi tường thì phần trọng lực vuông góc cột kéo lá cờ rủ xuống, ra phía đường.
 */
export const FLAG_WIND = {
  dir: [0.8, 0, 0.6] as const,
  /** Sức gió so với trọng lực (lớn → cờ bay ngang, nhỏ → cờ rủ). */
  strength: 1,
  gravity: 1.5,
  /** Cột coi là đứng khi |trục.y| ≥ ngưỡng này. */
  upright: 0.95,
  /** Số ô lưới theo chiều dài / chiều cao lá cờ (đủ mịn cho sóng). */
  segW: 14,
  segH: 6,
  /** Màu cờ (đậm hơn ảnh cờ chuẩn của landmarks: dưới nắng gắt + hậu kỳ, đỏ chuẩn trông nhạt). */
  /** Tự sáng theo ảnh lá cờ (0: không): màu cờ đặc cả trong bóng râm. */
  glow: 0.3,
  red: '#b5121b',
  yellow: '#ffcc00',
};

/** Khung một lá cờ: mép cán đi từ `top` theo `down` (dài h), lá cờ trải theo `fly` (dài w). */
export interface FlagFrame { top: THREE.Vector3; down: THREE.Vector3; fly: THREE.Vector3; h: number; w: number }

/**
 * Tính khung lá cờ: hướng bay vuông góc trục cột, theo hợp lực gió + trọng lực. Cột chéo cắm trên tường: gió chỉ
 * thổi được dọc tường (gió thổi vào tường thì bị tường chặn) — hướng dọc tường của mô hình, lấy phía xuôi gió.
 */
export function flagFrame(f: MeshFlag, wind: readonly number[] = FLAG_WIND.dir): FlagFrame {
  const down = new THREE.Vector3(...f.axis).normalize();
  const w = new THREE.Vector3(...wind).normalize();
  let push: THREE.Vector3;
  if (f.dir) push = new THREE.Vector3(f.dir[0], 0, f.dir[2]).normalize();
  else if (Math.abs(down.y) >= FLAG_WIND.upright) push = w.clone();
  else {
    const along = new THREE.Vector3(...f.fly);
    along.y = 0;
    along.normalize();
    push = along.multiplyScalar(Math.sign(along.dot(w)) || 1);
  }
  const fly = push.multiplyScalar(FLAG_WIND.strength).add(new THREE.Vector3(0, -FLAG_WIND.gravity, 0));
  fly.addScaledVector(down, -fly.dot(down));
  if (fly.lengthSq() < 1e-6) fly.set(...(f.fly as [number, number, number])).addScaledVector(down, -down.dot(new THREE.Vector3(...f.fly)));
  fly.normalize();
  return { top: new THREE.Vector3(...f.top), down, fly, h: f.h, w: f.w };
}

/** Lưới gộp mọi lá cờ (một lệnh vẽ): vị trí nghỉ + thuộc tính để shader gợn sóng tại chỗ. */
export function flagGeometry(flags: MeshFlag[], wind: readonly number[] = FLAG_WIND.dir): THREE.BufferGeometry {
  const { segW: sw, segH: sh } = FLAG_WIND;
  const per = (sw + 1) * (sh + 1);
  const n = flags.length * per;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const flyA = new Float32Array(n * 3), downA = new Float32Array(n * 3), seed = new Float32Array(n), aUv = new Float32Array(n * 2);
  const idx: number[] = [];
  const p = new THREE.Vector3(), nm = new THREE.Vector3();
  flags.forEach((f, k) => {
    const fr = flagFrame(f, wind);
    // pháp tuyến cùng chiều mặt tam giác (a, c, a+1): down × fly — ngược chiều thì mặt nào cũng bị tính là mặt khuất nắng (cờ đen)
    nm.crossVectors(fr.down, fr.fly).normalize();
    const s = fr.top.x * 0.13 + fr.top.z * 0.07;
    const b = k * per;
    for (let j = 0; j <= sh; j++) for (let i = 0; i <= sw; i++) {
      const u = i / sw, v = j / sh, o = b + j * (sw + 1) + i;
      p.copy(fr.top).addScaledVector(fr.fly, u * fr.w).addScaledVector(fr.down, v * fr.h);
      p.toArray(pos, o * 3); nm.toArray(nor, o * 3);
      // ảnh lá cờ: u = 0 ở cán; v ảnh = 1 ở mép trên
      uv[o * 2] = u; uv[o * 2 + 1] = 1 - v;
      fr.fly.clone().multiplyScalar(fr.w).toArray(flyA, o * 3);
      fr.down.clone().multiplyScalar(fr.h).toArray(downA, o * 3);
      seed[o] = s;
      aUv[o * 2] = u; aUv[o * 2 + 1] = v;
    }
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
      const a = b + j * (sw + 1) + i, c = a + sw + 1;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aFly', new THREE.BufferAttribute(flyA, 3));
  g.setAttribute('aDown', new THREE.BufferAttribute(downA, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aUv', new THREE.BufferAttribute(aUv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const time = { value: 0 };

/** Cập nhật trước khi vẽ bóng; mọi lượt vẽ lá cờ dùng cùng một pha sóng. */
export function setFlagWaveTime(seconds: number) {
  time.value = seconds;
}
const F = FLAG, fx = (v: number) => v.toFixed(3);
const ATTRS = 'uniform float uFlagTime;\nattribute vec3 aFly;\nattribute vec3 aDown;\nattribute float aSeed;\nattribute vec2 aUv;\n';
/** Pha sóng và khung lá cờ (từ thuộc tính riêng: vật liệu bóng / độ sâu không có sẵn uv, normal). */
const WAVE_VARS = `
  float fFx = aUv.x, fFy = aUv.y;
  float fH = length(aDown), fW = length(aFly);
  vec3 fFlyU = aFly / fW, fDownU = aDown / fH, fN = normalize(cross(fDownU, fFlyU));
  float fPh = fFx * ${fx(F.waves)} - uFlagTime * ${fx(F.speed)} + fFy * 1.5 + aSeed;
  float fA = ${fx(F.wave)} * ${fx(F.aspect)} * (1.0 + ${fx(F.gust)} * sin(uFlagTime * ${fx(F.gustRate)} + aSeed * 2.3));`;
const WAVE_MOVE_BODY = `
  transformed += fN * sin(fPh) * fA * fFx * fH;
  transformed -= fDownU * (sin(fPh * 0.7 + 1.3) * ${fx(F.flutter)} * fFx - fFx * fFx * ${fx(F.droop)}) * fH;
  transformed -= fFlyU * (1.0 - cos(fPh)) * fA * 0.25 * fFx * fH;`;
const WAVE_MOVE = '\n  vec3 transformed = vec3(position);' + WAVE_MOVE_BODY;
/** Pháp tuyến theo sóng (gán vào objectNormal đã khai báo). */
const WAVE_NORMAL = `
  float fDzDx = (cos(fPh) * ${fx(F.waves)} * fA * fFx + sin(fPh) * fA) * fH / fW;
  float fDzDy = cos(fPh) * 1.5 * fA * fFx;
  objectNormal = normalize(fN - fFlyU * fDzDx - fDownU * fDzDy);`;

/** Gắn sóng vào shader của vật liệu (vải: thêm pháp tuyến theo sóng; bóng / độ sâu: chỉ dời đỉnh). */
function addWave(m: THREE.Material, lit: boolean) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFlagTime = time;
    let vs = ATTRS + sh.vertexShader;
    if (lit) {
      vs = 'varying float vFlagFold;\n' + vs.replace('#include <beginnormal_vertex>', WAVE_VARS + `
        vFlagFold = cos(fPh) * min(1.0, fFx * 2.5);
        vec3 objectNormal;` + WAVE_NORMAL + `
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(tangent.xyz);
        #endif`).replace('#include <begin_vertex>', WAVE_MOVE);
    } else vs = vs.replace('#include <begin_vertex>', WAVE_VARS + WAVE_MOVE);
    sh.vertexShader = vs;
    if (lit) {
      const shade = `(1.0 + ${fx(F.fold)} * vFlagFold)`;
      sh.fragmentShader = 'varying float vFlagFold;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>\n  diffuseColor.rgb *= ${shade};`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance *= ${shade};`);
    }
  };
  // mỗi kiểu shader một bản biên dịch riêng (không dùng chung bản của vật liệu cùng loại không có sóng)
  m.customProgramCacheKey = () => `flag-wave-${lit}`;
}

/**
 * Sóng cho vật liệu vẽ đè cả cảnh (ảnh pháp tuyến / độ sâu của che sáng môi trường GTAO, graphics.ts): bước đó vẽ mọi
 * vật bằng một vật liệu chung nên lá cờ nằm phẳng ở vị trí nghỉ, chỗ lá cờ đang bay lệch khỏi đó GTAO lấy góc tối của
 * tường / lan can phía sau phủ lên mặt cờ (trông như nhìn xuyên lá cờ). Chỉ dời đỉnh có thuộc tính lá cờ (aFly ≠ 0);
 * vật khác không có thuộc tính này (đọc ra 0) giữ nguyên.
 */
export function addFlagWaveToOverride(m: THREE.Material) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFlagTime = time;
    sh.vertexShader = (ATTRS + sh.vertexShader)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  if (length(aFly) > 1e-4) {' + WAVE_VARS + WAVE_NORMAL + '\n  }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (length(aFly) > 1e-4) {' + WAVE_VARS + WAVE_MOVE_BODY + '\n  }');
  };
  m.customProgramCacheKey = () => 'flag-wave-override';
  // Lá cờ chỉ là một tấm: vẽ một mặt thì nhìn từ phía sau, cờ vắng khỏi ảnh pháp tuyến / độ sâu → GTAO lấy góc tối của
  // tường, khung cửa phía sau phủ lên mặt cờ. Vật kín khác vẽ hai mặt vẫn đúng (mặt trước che mặt sau theo độ sâu).
  m.side = THREE.DoubleSide;
}

/**
 * Vải cờ: vải dày, đục hẳn (không trong suốt, ghi độ sâu), PBR như phần còn lại của map — trong bóng râm vẫn nhận ánh
 * sáng môi trường; tự sáng nhẹ theo chính ảnh lá cờ để đỏ / vàng luôn đặc, không sẫm như tấm kính màu khi nằm trong râm.
 */
function clothMaterial(): THREE.Material {
  const tex = flagTexture(FLAG_WIND.red, FLAG_WIND.yellow);
  // Vải không bóng: tắt hẳn phản chiếu (specularIntensity 0) — PBR thường phản chiếu bầu trời ở góc nhìn xiên
  // (Fresnel), lá cờ nhìn chéo từ dưới lên bạc thành hồng nhạt như tấm kính màu
  const m = new THREE.MeshPhysicalMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: FLAG_WIND.glow,
    side: THREE.DoubleSide, roughness: 1, metalness: 0, specularIntensity: 0, transparent: false, opacity: 1, depthWrite: true,
  });
  m.name = 'flag-cloth';
  addWave(m, true);
  return m;
}

/** Dựng mọi lá cờ thành một mesh: đổ bóng gợn theo lá cờ, màu đặc (không nhận bóng, không bóng loáng). */
export function buildMeshFlags(flags: MeshFlag[]): THREE.Mesh {
  const mesh = new THREE.Mesh(flagGeometry(flags), clothMaterial());
  mesh.name = 'mesh-flags';
  // Đổ bóng lên tường; không nhận bóng: bóng lan can / dây điện / cột phía sau in lên mặt cờ thành vệt trông như nhìn
  // xuyên lá cờ
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  addWave(depth, false);
  mesh.customDepthMaterial = depth;
  mesh.userData.keepMaterial = true;   // giữ shader gợn sóng (không đổi sang PBR / chi tiết bề mặt)
  mesh.userData.noBulletHoles = true;
  mesh.userData.noMarkSpheres = flags.map((f) => [...f.top, (f.pole ?? 0) + f.w + 0.5]);   // đạn bay xuyên lá cờ, không để lại vết (lá cờ không có hộp va chạm)
  return mesh;
}
