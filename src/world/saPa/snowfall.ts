import * as THREE from 'three';
import { hash } from './kit';
import { HALLS } from './layout';

/** Tuyết rơi thưa quanh người chơi: một lệnh vẽ, vị trí tính trong shader theo giờ. */
export const SNOWFALL = {
  /** Số bông, khối không khí quanh mắt (m), tốc độ rơi (m/s), gió (m/s), cỡ bông (m), độ đậm lớn nhất. */
  count: 460, box: [30, 13, 30] as [number, number, number], fall: 0.72, wind: [0.42, 0.2] as [number, number], size: [0.009, 0.021] as [number, number], alpha: 0.7,
  /** Bông gần hơn quãng này (m) thì tắt dần để không che tâm ngắm. */
  near: [1.4, 3.2] as [number, number],
};

/** Lưới bông tuyết; không rơi trong hai nhà vào được, tắt ở mức đồ họa Thấp. */
export function buildSnowfall(): THREE.Points {
  const S = SNOWFALL, n = S.count, p = new Float32Array(n * 3), a = new Float32Array(n * 2), f = (v: number) => v.toFixed(4);
  for (let i = 0; i < n; i++) { p[i * 3] = hash(i, 1) * S.box[0]; p[i * 3 + 1] = hash(i, 2) * S.box[1]; p[i * 3 + 2] = hash(i, 3) * S.box[2]; a[i * 2] = hash(i, 4); a[i * 2 + 1] = S.size[0] + (S.size[1] - S.size[0]) * hash(i, 5) ** 1.6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aFlake', new THREE.BufferAttribute(a, 2));
  const time = { value: 0 }, scale = { value: 700 }, e = 0.35, roofs = Object.values(HALLS).map((h) => `if (p.x > ${f(h.x0 - e)} && p.x < ${f(h.x1 + e)} && p.z > ${f(h.z0 - e)} && p.z < ${f(h.z1 + e)} && p.y < ${f(h.h + 0.2)}) k = 0.0;`).join('\n  ');
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uScale: scale },
    vertexShader: /* glsl */ `attribute vec2 aFlake; uniform float uTime, uScale; varying float vA;
void main() {
  vec3 B = vec3(${S.box.map(f).join(', ')}), c = cameraPosition; float s = aFlake.x, v = ${f(S.fall)} * (0.7 + 0.6 * s);
  vec3 q = position + vec3(${f(S.wind[0])} * uTime + 0.35 * sin(uTime * (0.6 + s) + s * 40.0), -v * uTime, ${f(S.wind[1])} * uTime + 0.35 * cos(uTime * (0.5 + s * 0.7) + s * 23.0));
  vec3 p = c + mod(q - c + B * 0.5, B) - B * 0.5; float k = step(0.02, p.y);
  ${roofs}
  vec4 w = viewMatrix * vec4(p, 1.0); float d = -w.z; vec3 r = abs(p - c) / (B * 0.5);
  k *= smoothstep(${f(S.near[0])}, ${f(S.near[1])}, d) * smoothstep(1.0, 0.78, max(r.x, max(r.y, r.z)));
  float px = aFlake.y * uScale / max(d, 0.1); vA = k * ${f(S.alpha)} * min(1.0, px / 1.6); gl_PointSize = vA > 0.0 ? max(px, 1.6) : 0.0;
  gl_Position = k > 0.0 ? projectionMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: /* glsl */ `varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(vec3(0.86, 0.91, 0.98), vA * smoothstep(1.0, 0.25, r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  m.name = 'sapa-tuyet-roi';
  const o = new THREE.Points(g, m), size = new THREE.Vector2(); o.name = 'sapa-tuyet-roi'; o.frustumCulled = false; o.renderOrder = 4; o.userData.noBulletHoles = true; o.userData.keepMaterial = true;
  o.onBeforeRender = (r, _s, cam) => {
    g.setDrawRange(0, r.shadowMap.enabled ? Infinity : 0);   // mức Thấp (tắt bóng): không vẽ tuyết rơi
    time.value = (performance.now() / 1000) % 3600; const t = r.getRenderTarget(); scale.value = (t ? t.height : r.getDrawingBufferSize(size).y) * 0.5 * cam.projectionMatrix.elements[5];
  };
  return o;
}
