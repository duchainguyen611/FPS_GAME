import * as THREE from 'three';

/**
 * Chân tay bóng: vài đoạn chi của một bộ da hiện ra như bóng mờ viền sáng, phần thân còn lại vẫn vẽ như thường
 * (người dùng 2027-01-01: "con khỉ nó nói nó 6 tay thì lúc đang nói cho hiện cái bóng 4 tay còn lại nhé").
 * Dùng chung xương và chung đỉnh với da thật, chỉ tách danh sách tam giác: không tốn thêm bộ nhớ đỉnh.
 */
const SPIRIT_VS = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV; varying float vH;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vN = normalize(normalMatrix * objectNormal); vV = normalize(-mv.xyz); vH = transformed.y;
  gl_Position = projectionMatrix * mv;
}`, SPIRIT_FS = `uniform vec3 deep; uniform vec3 rim; uniform float power; uniform float time; varying vec3 vN; varying vec3 vV; varying float vH;
void main() {
  float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7), wave = 0.86 + 0.14 * sin(vH * 5.0 - time * 7.0);
  gl_FragColor = vec4(mix(deep, rim, edge) * wave, clamp(power * (0.5 + 0.5 * edge), 0.0, 1.0));
}`;

export class SpiritLimbs {
  private parts: { mesh: THREE.SkinnedMesh; whole: THREE.BufferGeometry; rest: THREE.BufferGeometry; skins: THREE.SkinnedMesh[] }[] = [];
  private uniforms = { deep: { value: new THREE.Color() }, rim: { value: new THREE.Color() }, power: { value: 0 }, time: { value: 0 } };
  /** `bones`: tên mọi xương thuộc các chi hiện thành bóng. */
  constructor(root: THREE.Object3D, bones: ReadonlySet<string>, deep: number, rim: number, bright = 2.2) {
    this.uniforms.deep.value.set(deep); this.uniforms.rim.value.set(rim).multiplyScalar(bright);
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SPIRIT_VS, fragmentShader: SPIRIT_FS, transparent: true, depthWrite: false }), first = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SPIRIT_VS, fragmentShader: SPIRIT_FS, colorWrite: false });
    const list: THREE.SkinnedMesh[] = []; root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) list.push(o as THREE.SkinnedMesh); });
    for (const mesh of list) {
      const whole = mesh.geometry, I = whole.index, S = whole.attributes.skinIndex, W = whole.attributes.skinWeight, mine = new Set(mesh.skeleton.bones.flatMap((b, i) => (bones.has(b.name) ? [i] : []))); if (!I || !mine.size) continue;
      const own = (v: number) => { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (W.getComponent(v, k) > w) { w = W.getComponent(v, k); b = S.getComponent(v, k); } return mine.has(b); };
      const held: number[] = [], rest: number[] = []; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); (own(a) || own(b) || own(c) ? held : rest).push(a, b, c); }
      if (!held.length) continue;
      const part = (l: number[]) => { const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(whole.attributes)) g.setAttribute(n, a); g.setIndex(l); g.boundingSphere = whole.boundingSphere; g.boundingBox = whole.boundingBox; return g; }, limb = part(held);
      // Vẽ độ sâu trước rồi mới tô, nên không thấy lớp sau của chính cánh tay bóng
      const skins = [first, mat].map((m, i) => { const s = new THREE.SkinnedMesh(limb, m); s.bind(mesh.skeleton, mesh.bindMatrix); s.frustumCulled = false; s.renderOrder = 3 + i; s.visible = false; s.name = 'bong'; mesh.parent!.add(s); return s; });
      this.parts.push({ mesh, whole, rest: part(rest), skins });
    }
  }
  /** `k`: 0 không có bóng, da thật vẽ trọn; lớn hơn 0 thì các chi này chỉ còn là bóng. */
  show(k: number, t: number) {
    const on = k > 0.001; this.uniforms.power.value = k; this.uniforms.time.value = t;
    for (const p of this.parts) { p.mesh.geometry = on ? p.rest : p.whole; for (const s of p.skins) s.visible = on; }
  }
}
