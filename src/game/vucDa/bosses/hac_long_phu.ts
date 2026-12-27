import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../../../world/saPa/kit';
import { armorCarving, type DragonModel } from '../models';
import { drumArc, glow } from '../sculpt';

/**
 * Phụ kiện của Thìn · Hắc Long Thiên Đồng (KheVong_23.md mục 7 · 05), gắn lên con rồng có sẵn, không đẽo lại hình cũ:
 * vành mười hai mảnh thiên đồng khắc chim bay, nụ đồng che khớp vuốt phải và hầu châu, móc khóa ngực, râu thép, ba chùm tia, xích.
 */
type Carving = InstanceType<ReturnType<typeof armorCarving>>;
const BRONZE = 0x734124, GOLD = 0xb27c44, GILT = 0xffca7e, SLATE = 0x30374a, BASALT = 0x252a39;
export const RING = { inner: 5.83, outer: 8.42, half: 0.243 } as const;
/** Số mảnh: 12 mảnh vành lớn, 12 mảnh vành trong (pha 3), 3 vảy bay của chiêu D. */
export const PIECES = 27;
export const LINKS = 36, WHIP = 26, PETALS = 5;

/**
 * Gộp các lưới cùng khớp để giảm lượt vẽ: vết nứt dung nham nhập vào lưới giáp (đánh dấu bằng màu đỉnh âm, tô bằng màu
 * của `m.lava`), nên hình và độ sáng y như khi tách rời.
 */
function fuse(m: DragonModel): THREE.MeshStandardMaterial {
  const mesh = (o: THREE.Object3D) => o as THREE.Mesh, skin = mesh(m.body.children[0]).material as THREE.MeshStandardMaterial, base = skin.onBeforeCompile;
  skin.onBeforeCompile = function (this: THREE.Material, sh, r) {
    base.call(this, sh, r); sh.uniforms.uLava = { value: m.lava.color };
    sh.fragmentShader = 'uniform vec3 uLava;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'if (vColor.r < 0.0) outgoingLight = uLava;\n#include <opaque_fragment>').replace('#include <fog_fragment>', 'if (vColor.r >= 0.0) {\n#include <fog_fragment>\n}');
  };
  skin.customProgramCacheKey = () => 'hac-long-lava';
  const join = (into: THREE.Mesh, list: THREE.Mesh[]) => {
    const all = [into, ...list].map((o) => { const g = o.geometry; if (o.material === m.lava) { const c = g.attributes.color as THREE.BufferAttribute; for (let i = 0; i < c.count; i++) c.setXYZ(i, -1, 0, 0); } return g; });
    into.geometry = mergeGeometries(all)!; into.geometry.computeBoundingSphere(); for (const g of all) g.dispose(); for (const o of list) o.removeFromParent();
  };
  m.body.getObjectByName('neck')?.removeFromParent();
  for (const h of m.hands) h.getObjectByName('wrist')?.removeFromParent();
  const plain = (p: THREE.Object3D) => p.children.filter((o) => mesh(o).isMesh && (mesh(o).material === skin || mesh(o).material === m.lava)).map(mesh);
  const [hide, ...onBody] = plain(m.body); join(hide, onBody);
  const [skull, ...onHead] = plain(m.head); join(skull, onHead);
  for (const o of [m.coil, ...m.arms.flatMap((a) => [a.up, a.low])]) join(o, plain(o));
  return skin;
}

export interface DragonGear {
  skin: THREE.MeshStandardMaterial;
  /** Vành thiên đồng: mặt khắc và nẹp vàng, mỗi mảnh một khung riêng. */ ring: THREE.Group; face: THREE.InstancedMesh; trim: THREE.InstancedMesh;
  wrist: Bud; throat: Bud;
  /** Vòng sáng của hai móc khóa ngực (k1 bên −X, k2 bên +X). */ hooks: THREE.InstancedMesh; hookGlow: THREE.MeshBasicMaterial;
  chain: THREE.InstancedMesh; whip: THREE.InstancedMesh; beams: THREE.InstancedMesh; beamGlow: THREE.MeshBasicMaterial;
}

/** Nụ đồng: năm cánh vảy ôm lấy lõi sáng; mở thì năm cánh bật ngửa ra và lõi phồng lên. */
export class Bud {
  root = new THREE.Group();
  private petals: THREE.InstancedMesh;
  private core: THREE.Mesh;
  private glow = glow(0xffffff, 1);
  private r: number;
  constructor(petal: THREE.BufferGeometry, skin: THREE.Material, at: THREE.Vector3, out: THREE.Vector3, size: number) {
    this.r = size; this.root.position.copy(at); this.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), out.clone().normalize());
    this.petals = many(petal, skin, PETALS, true);
    const g = new THREE.IcosahedronGeometry(1, 1), c = new Float32Array(g.attributes.position.count * 3), a = new THREE.Color();
    for (let i = 0; i < c.length / 3; i++) { const k = hash(Math.floor(i / 3), 5, 1); a.setHex(k < 0.25 ? 0xff5a0c : k < 0.65 ? 0xff9a1c : 0xffcf58).multiplyScalar(0.75 + 0.45 * k); a.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.glow.vertexColors = true;
    this.core = new THREE.Mesh(g, this.glow); this.core.userData.noBulletHoles = true; this.root.add(this.petals, this.core);
    this.pose(0, 0);
  }
  /** `open` 0…1; `power`: độ sáng lõi. */
  pose(open: number, power: number) {
    const R = this.r * (0.78 + 0.16 * open), L = this.r * 1.12, b = 0.8 - open * 2.15;
    for (let i = 0; i < PETALS; i++) {
      const f = (i / PETALS) * Math.PI * 2 + 0.31, c = Math.cos(f), s = Math.sin(f), cb = Math.cos(b), sb = Math.sin(b);
      // Trục cánh ngả từ mép vào tâm (khép) sang ngửa ra ngoài (mở); mặt ngoài luôn quay ra
      _y.set(-c * sb, -s * sb, -cb); _z.set(c * cb, s * cb, -sb); _x.crossVectors(_y, _z);
      _m.makeBasis(_x, _y, _z).scale(_s.setScalar(L)).setPosition(c * R, s * R, 0.12 * this.r); this.petals.setMatrixAt(i, _m);
    }
    this.petals.instanceMatrix.needsUpdate = true;
    this.core.visible = open > 0.03; this.core.scale.setScalar(this.r * (0.6 + 0.28 * open)); this.core.position.z = -this.r * (0.05 + 0.3 * open); this.core.rotation.z = open * 2; this.glow.color.setScalar(power);
  }
}
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();
const many = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, shade: boolean) => { const o = new THREE.InstancedMesh(g, mat, n); o.castShadow = o.receiveShadow = shade; o.userData.noBulletHoles = true; o.frustumCulled = false; return o; };

export function dragonGear(m: DragonModel): DragonGear {
  const skin = fuse(m), Carve = armorCarving('hac-long'), solid = (c: Carving) => c.mesh(skin).geometry;

  // Vành: dùng lại vật liệu trống đồng của vành cũ; mỗi mảnh 28°, giữa mảnh là một chim bay trọn vẹn
  const old = [...m.drum.children, ...m.shard.children].filter((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh[], drum = old.find((o) => (o.material as THREE.Material).name === 'vucda-drum')!.material as THREE.Material;
  m.drum.clear(); for (const o of old) o.geometry.dispose();
  const { inner, outer, half } = RING, geo = drumArc(-half, half, inner, outer, 0.17), flip: number[] = [], P = geo.attributes.position, U = geo.attributes.uv;
  for (let j = 0; j < P.count; j += 3) flip.push(j, j + 2, j + 1);
  geo.setIndex(flip); geo.computeVertexNormals();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), r = Math.hypot(x, y), k = 0.246 + (0.25 * (r - inner)) / (outer - inner); U.setXY(i, 0.5 + (x / r) * k, 0.5 + (y / r) * k); }
  const rim = new Carve();
  for (const [r, w] of [[inner, 0.085], [inner + 0.2, 0.034], [outer - 0.14, 0.075]]) rim.sweep(GOLD, Array.from({ length: 8 }, (_, j) => { const u = -half + (2 * half * j) / 7; return [Math.cos(u) * r, Math.sin(u) * r, -0.2, w] as [number, number, number, number]; }), [1, 0, 0], 6, 1);
  for (const u of [-half, half]) rim.sweep(BRONZE, [inner, outer - 0.14].map((r) => [Math.cos(u) * r, Math.sin(u) * r, -0.17, 0.095] as [number, number, number, number]), [0, 1, 0], 6, 1);
  const ring = new THREE.Group(), face = many(geo, drum, PIECES, true), trim = many(solid(rim), skin, PIECES, true); ring.add(face, trim, m.eclipse);

  // Cánh nụ: phiến vảy đồng có sống nổi, viền vàng, mặt trong sẫm
  const leaf = new Carve();
  leaf.scale(GOLD, [0, -0.06, 0], [0, 1.12, 0], [0, 0, 1], 0.62, 0.16); leaf.scale(BRONZE, [0, -0.06, -0.02], [0, 1.1, 0], [0, 0, -1], 0.6, 0.1);
  leaf.sweep(GILT, [[0, 0, 0.16, 0.05], [0, 0.4, 0.27, 0.055], [0, 0.8, 0.25, 0.04], [0, 1.08, 0.2, 0.006]], [1, 0, 0], 5, 1);
  for (const k of [-1, 1]) leaf.sweep(GILT, [[k * 0.36, 0, 0, 0.035], [k * 0.6, 0.36, 0.03, 0.04], [k * 0.4, 0.74, 0.09, 0.034], [0, 1.08, 0.17, 0.006]], [0, 0, 1], 5, 1);
  const petal = solid(leaf), out = new THREE.Vector3(0, 0.4, -0.917);
  const wrist = new Bud(petal, skin, new THREE.Vector3(0, 1.71, 0.48).addScaledVector(out, 0.92), out, 0.86); m.hands[0].add(wrist.root);
  const chin = new THREE.Vector3(0, -0.5, -0.87).normalize(), throat = new Bud(petal, skin, new THREE.Vector3(0.36, 13.25, -2.42), chin, 0.86); m.body.add(throat.root);

  // Vòng sáng quanh khuyên móc xích trên hai nửa giáp ngọc
  const loop = new Carve(); loop.add(new THREE.TorusGeometry(0.64, 0.1, 5, 14), 0xffffff); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; loop.add(new THREE.OctahedronGeometry(0.15).translate(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0), 0xffffff); }
  const hookGlow = glow(0xffb52e, 2), hooks = many(loop.mesh(hookGlow).geometry, hookGlow, 2, false); m.body.add(hooks);

  const steel = new THREE.MeshStandardMaterial({ color: 0x97816b, roughness: 0.38, metalness: 0.56 }); steel.name = 'vucda-chain'; steel.userData.surface = -1;
  const chain = many(new THREE.TorusGeometry(0.24, 0.082, 5, 10).scale(1, 1.5, 1), steel, LINKS * 2, true);
  // Râu thép quất quanh giếng: đốt xương có gai, thon dần về ngọn
  const bone = new Carve(); bone.sweep(GOLD, [[0, 0, -0.56, 0.5], [0, 0, -0.2, 1, 0.8], [0, 0, 0.3, 0.72, 0.6], [0, 0, 0.58, 0.42]], [1, 0, 0], 6, 1); for (const k of [-1, 1]) bone.sweep(k > 0 ? SLATE : BASALT, [[k * 0.4, 0, -0.1, 0.42], [k * 1.3, 0.1, 0.2, 0.26], [k * 1.9, 0.1, 0.62, 0.02]], [0, 1, 0], 5, 1);
  const whip = many(solid(bone), skin, WHIP * 2, true); whip.count = 0;
  const beamGlow = glow(0xffc258, 2.2); beamGlow.transparent = true; beamGlow.opacity = 0.82; beamGlow.depthWrite = false; beamGlow.side = THREE.DoubleSide;
  const beams = many(new THREE.CylinderGeometry(1, 0.32, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), beamGlow, 3, false); beams.count = 0;
  return { skin, ring, face, trim, wrist, throat, hooks, hookGlow, chain, whip, beams, beamGlow };
}
