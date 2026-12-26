import * as THREE from 'three';
import { addSurfaceDetail, LIGHTING, toPBR } from '../../game/graphics';
import { MOUND } from './layout';

/** Mức phong hoá của một vật liệu: mảng màu lớn, vệt nước chảy, rêu, ẩm mốc trong hầm (0..1). */
export type Age = [tone: number, drip: number, moss: number, crypt: number];

const v3 = (...a: number[]) => `vec3(${a.map((n) => n.toFixed(3)).join(', ')})`;
/**
 * Phong hoá theo toạ độ thế giới, tính trong shader nên không lặp theo ảnh: mảng sáng tối lớn, vệt nước dài ngắn chảy từ trên,
 * rêu dày ở chân và mặt ngửa, trong hầm thì ẩm sẫm ở chân tường và sát trần. Đặt sau phần vết bẩn chung của game.
 */
const CODE = /* glsl */ `
  float clWet = 0.0;
  #ifdef DN_LAYER
  {
    vec3 p = vDnPos; float up = vDnNrm.y, side = 1.0 - abs(up), u = p.x + p.z;
    float A = dnNoise(p * vec3(0.15, 0.34, 0.15) + 3.0), B = dnNoise(p * vec3(0.6, 0.85, 0.6) + 11.0), F = dnNoise(p * 4.1 + 5.0);
    float big = smoothstep(0.26, 0.74, A * 0.68 + B * 0.32);
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.60, 0.64, 0.68), vec3(1.2, 1.11, 0.98), big), clAge.x);
    float run = dnNoise(vec3(u * 1.7 + 7.0, p.y * 0.1, (p.x - p.z) * 0.4)), drip = smoothstep(0.54, 0.76, run + (F - 0.5) * 0.12) * smoothstep(0.2, 0.62, B) * side;
    diffuseColor.rgb *= 1.0 - drip * 0.5 * clAge.y;
    float foot = 1.0 - smoothstep(0.0, 1.1, p.y + (B - 0.5) * 1.3);
    float m = smoothstep(0.53, 0.7, A * 0.3 + B * 0.42 + F * 0.28 + foot * 0.13 * side + max(up, 0.0) * 0.05 + drip * 0.07) * clAge.z;
    // Hầm: ẩm bốc từ nền, đọng dưới trần
    vec3 lo = step(${v3(MOUND.x0 - 0.02, -0.5, MOUND.z0 - 0.02)}, p), hi = step(p, ${v3(MOUND.x1 + 0.02, MOUND.ceil + 0.05, MOUND.z1 + 0.02)});
    float inC = lo.x * lo.y * lo.z * hi.x * hi.y * hi.z * clAge.w;
    float damp = inC * max(max((1.0 - smoothstep(0.0, 1.0, p.y + (B - 0.5) * 0.9)) * side, smoothstep(${(MOUND.ceil - 1).toFixed(2)}, ${MOUND.ceil.toFixed(2)}, p.y + (B - 0.5) * 0.7) * (0.45 + 0.55 * side)), smoothstep(0.55, 0.75, run) * side * 0.8);
    diffuseColor.rgb *= 1.0 - damp * 0.52;
    m = max(m, inC * smoothstep(0.46, 0.68, F * 0.34 + B * 0.4 + damp * 0.3) * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.045, 0.062, 0.022), vec3(0.11, 0.12, 0.045), F) * (0.75 + 0.5 * B), m * 0.72);
    clWet = clamp(damp * 0.8 + drip * 0.3 * clAge.y, 0.0, 1.0) * (1.0 - m);
  }
  #endif`;
/** Đổi vật liệu sang PBR, thêm chi tiết chung của game rồi nối phần phong hoá riêng. Không phong hoá được (shader gốc) thì vẫn là vật liệu thường. */
export function aged(src: THREE.MeshLambertMaterial, age: Age): THREE.MeshStandardMaterial {
  const m = toPBR(src); Object.assign(m.userData, src.userData); m.userData.surface = -3;
  addSurfaceDetail(m);
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), u = { value: new THREE.Vector4(...age) };
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r); sh.uniforms.clAge = u;
    sh.fragmentShader = `uniform vec4 clAge;\n${sh.fragmentShader}`.replace('#include <alphamap_fragment>', `#include <alphamap_fragment>${CODE}`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.42, clWet * 0.7);');
  };
  m.customProgramCacheKey = () => `${key()}|colang-age`;
  return m;
}

/** Rừng thông ngoài tường: xa thì chìm vào sương tím, từng dải sương vắt ngang, phía mặt trời lặn ngả cam. */
export function hazed(m: THREE.MeshBasicMaterial, haze: number[]): THREE.MeshBasicMaterial {
  const [sx, , sz] = LIGHTING.sunPosition, l = Math.hypot(sx, sz);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = `varying vec3 vClP;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vClP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vClP;\n${sh.fragmentShader}`.replace('#include <opaque_fragment>', `
  {
    float r = length(vClP.xz), q = max(r - 48.0, 0.0), wave = sin(vClP.x * 0.071 + vClP.z * 0.053) * 1.5 + sin(vClP.x * 0.19 - vClP.z * 0.16) * 0.7;
    float west = smoothstep(-0.2, 1.0, dot(vClP.xz / r, vec2(${(sx / l).toFixed(3)}, ${(sz / l).toFixed(3)})));
    float band = exp(-pow((vClP.y - 6.5 - q * 0.17 - wave) / 3.4, 2.0)) * 0.5 + exp(-pow((vClP.y - 14.0 - q * 0.2 + wave) / 1.8, 2.0)) * 0.22;
    float k = clamp(smoothstep(0.0, 74.0, q) * 0.62 + band * smoothstep(4.0, 34.0, q), 0.0, 0.9);
    outgoingLight = mix(outgoingLight, mix(${v3(...haze)}, ${v3(haze[0] * 1.5, haze[1] * 1.24, haze[2] * 1.0)}, west), k);
  }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'colang-rung';
  return m;
}
