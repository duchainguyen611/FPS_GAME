import { giuLuoi } from './muot';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../../../world/saPa/kit';
import { armorCarving, type DragonModel } from '../models';
import { glow } from '../sculpt';
import { irisFace } from './hac_long_giap';
import { dragonSkins, WRAP, type DragonSkins } from './hac_long_lot';

/**
 * Phụ kiện của Thìn · Hắc Long Thiên Đồng (KheVong_23.md mục 7 · 05):
 * vành mười hai lưỡi nanh rồng (người dùng 2026-12-29 bỏ vành trống đồng khắc chim), nụ đồng che khớp vuốt phải và hầu châu, móc khóa ngực, râu thép, ba chùm tia, xích.
 */
type Carving = InstanceType<ReturnType<typeof armorCarving>>;
const BRONZE = 0x734124, GOLD = 0xb27c44, GILT = 0xffca7e, SLATE = 0x30374a, BASALT = 0x252a39;
export const RING = { inner: 5.83, half: 0.243 } as const;
type Knot = [number, number, number, number, number?];
/** Số mảnh: 12 mảnh vành lớn, 12 mảnh vành trong (pha 3), 3 vảy bay của chiêu D. */
export const PIECES = 27;
export const LINKS = 46, WHIP = 26, PETALS = 5;

/**
 * Gộp các lưới cùng khớp để giảm lượt vẽ: vết nứt dung nham nhập vào lưới giáp (đánh dấu bằng màu đỉnh âm, tô bằng màu
 * của `m.lava`), nên hình và độ sáng y như khi tách rời.
 */
function fuse(m: DragonModel, mood: DragonMood): THREE.MeshStandardMaterial {
  const mesh = (o: THREE.Object3D) => o as THREE.Mesh, skin = mesh(m.body.children[0]).material as THREE.MeshStandardMaterial, base = skin.onBeforeCompile;
  skin.onBeforeCompile = function (this: THREE.Material, sh, r) {
    base.call(this, sh, r); sh.uniforms.uLava = { value: m.lava.color }; sh.uniforms.uDa = { value: this.userData.da ? 1 : 0 }; sh.uniforms.uGild = mood.gild; sh.uniforms.uHeat = mood.heat; sh.uniforms.uTips = this.userData.mane ? mood.tips : { value: 0 }; sh.uniforms.uSkin = this.userData.plain ? { value: new THREE.Vector3() } : mood.skin;
    sh.fragmentShader = 'uniform vec3 uLava, uSkin;\nuniform float uGild, uHeat, uTips, uDa;\n' + sh.fragmentShader.replace('float h = 0.0;', 'float h = 0.0; if (uDa > 0.0) h = .045 * smoothstep(.3, .65, may(vVan * 3.2)) + .02 * cang(may(vVan * 11.));').replace('#include <color_fragment>', `#include <color_fragment>
      // Vảy theo pha (uSkin: đá rêu, than đỏ, vàng chảy); gap là khe tối giữa hai vảy
      float tone = max(vColor.r, max(vColor.g, vColor.b)), rel = min(1.3, tone / .052), gap = smoothstep(.016, .004, tone) * step(0., vColor.r);
      float scaly = (1. - smoothstep(.04, .16, vColor.r - vColor.b)) * (1. - smoothstep(.09, .19, tone)) * step(0., vColor.r);
      float speck = cang(may(vVan * 21.)), lichen = smoothstep(.57, .62, may(vVan * 1.7) * .46 + may(vVan * 6.) * .3 + may(vVan * 23.) * .24);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2, .215, .21), vec3(.085, .125, .04), lichen) * (.22 + .78 * rel) * (.72 + .5 * speck), scaly * uSkin.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .013, .01) * (.12 + rel), scaly * uSkin.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.3, .115, .012), vec3(.74, .36, .05), rel * (.55 + .45 * speck)) * (.06 + .74 * rel * rel), scaly * uSkin.z);
    `).replace('#include <opaque_fragment>', `
      float grainLong = cang(may(vVan * 9.)) * .43 + (patina + .5) * .57;
      float gilded = smoothstep(.04, .29, vColor.r - vColor.b);
      float aged = smoothstep(.62, .9, grainLong + fleck * .22);
      outgoingLight *= .81 + grainLong * .29 - aged * .29;
      vec3 fireLight = vec3(1., .45, .12) * min(1.5, uLava.r);
      outgoingLight += fireLight * (grazing * grazing * (.16 + .31 * gilded) + .42 * shine * gilded);
      // Pha 1: sừng và đồng xỉn xanh. Pha 3: đồng tự sáng, da quanh lõi ngực cháy rực. Pha 2 và 3: ngọn bờm bắt lửa.
      float dull = gilded * (1. - min(1., uGild)), light = dot(outgoingLight, vec3(.3, .5, .2));
      outgoingLight = mix(outgoingLight, light * mix(vec3(.42, .33, .24), vec3(.2, .36, .31), smoothstep(.35, .75, grainLong)), dull);
      outgoingLight += vec3(1., .56, .16) * gilded * max(0., uGild - 1.) * (.25 + .5 * grainLong);
      float core = uHeat * smoothstep(4.6, 1.4, distance(vStone, vec3(0., 7., -3.)));
      outgoingLight += vec3(1., .5, .13) * core * (.35 + 1.1 * grainLong);
      outgoingLight += scaly * (vec3(1., .16, .012) * uSkin.y * (.5 * gap * (.35 + .65 * may(vVan * 5.)) + .8 * grazing * grazing * grazing) + vec3(1., .42, .06) * uSkin.z * (.42 * gap + .3 * grazing * grazing));
      outgoingLight = mix(outgoingLight, outgoingLight * mix(vec3(1.15, .36, .1), vec3(1.15, .86, .46), uSkin.z), min(1., uTips) * smoothstep(-1.7, .9, vStone.z));
      outgoingLight += mix(vec3(1., .33, .05), vec3(1., .72, .32), uSkin.z) * uTips * smoothstep(.6, 5.2, vStone.z) * (.45 + .9 * grainLong);
      if (vColor.r < 0.0) outgoingLight = uLava;
      #include <opaque_fragment>
    `).replace('#include <fog_fragment>', 'if (vColor.r >= 0.0) {\n#include <fog_fragment>\n}');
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
  // Bờm: cùng chương trình tô với giáp, chỉ khác số đo lửa ở ngọn
  const hair = skin.clone(); hair.userData.mane = true; hair.onBeforeCompile = skin.onBeforeCompile; hair.customProgramCacheKey = skin.customProgramCacheKey;
  for (const o of m.mane.children) if (mesh(o).material === skin) mesh(o).material = hair;
  // Giáp ngực giữ màu đồng đen, không đổi màu theo vảy
  const steel = skin.clone(); steel.userData.plain = true; steel.onBeforeCompile = skin.onBeforeCompile; steel.customProgramCacheKey = skin.customProgramCacheKey; m.halves.forEach((h) => { mesh(h.children[0]).material = steel; });
  return skin;
}

/** Sắc da theo pha: `gild` đồng xỉn 0 … sáng 1 … tự phát sáng hơn 1; `heat` da quanh lõi ngực; `tips` lửa ở ngọn bờm. */
export interface DragonMood { gild: { value: number }; heat: { value: number }; tips: { value: number }; /** Màu vảy: x đá rêu, y than đỏ, z vàng chảy. */ skin: { value: THREE.Vector3 } }

/** Nắm vuốt: uốn bốn ngón và ngón cái quanh trục ngang bàn tay, chỉ tính lại khi độ nắm đổi. */
export class Fist {
  private at: Float32Array; private out: Float32Array; private now = 0;
  constructor(private geo: THREE.BufferGeometry) { giuLuoi(geo); this.at = Float32Array.from(geo.attributes.position.array); this.out = Float32Array.from(geo.attributes.normal.array); }
  /** `k` 0: xoè như lúc chống bệ, 1: nắm chặt. */
  pose(k: number) {
    if (Math.abs(k - this.now) < 0.004) return;
    this.now = k; const p = this.geo.attributes.position, n = this.geo.attributes.normal, bend = Math.max(0.001, 0.8 * k), Z0 = -0.9, Y0 = 1.2;
    for (let i = 0; i < p.count; i++) {
      const y = this.at[i * 3 + 1], z = this.at[i * 3 + 2], u = Z0 - z; if (u <= 0) { p.setXYZ(i, this.at[i * 3], y, z); n.setXYZ(i, this.out[i * 3], this.out[i * 3 + 1], this.out[i * 3 + 2]); continue; }
      const a = u * bend, r = 1 / bend + y - Y0, c = Math.cos(a), s = Math.sin(a), ny = this.out[i * 3 + 1], nz = this.out[i * 3 + 2];
      p.setXYZ(i, this.at[i * 3], Y0 - 1 / bend + r * c, Z0 - r * s); n.setXYZ(i, this.out[i * 3], ny * c + nz * s, nz * c - ny * s);
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}

export interface DragonGear {
  skin: THREE.MeshStandardMaterial; mood: DragonMood; /** Ba lớp xác mọc trên thân. */ shapes: DragonSkins; fists: Fist[];
  /** Mắt rồng cháy giữa vành nanh (pha 2). */ dish: THREE.Mesh; eye: THREE.MeshBasicMaterial; heat: THREE.MeshBasicMaterial;
  /** Vành nanh rồng: khe lửa (`face`) và đá nẹp đồng (`trim`), mỗi mảnh một khung riêng. */ ring: THREE.Group; face: THREE.InstancedMesh; trim: THREE.InstancedMesh;
  wrist: Bud; throat: Bud;
  /** Vòng sáng của hai móc khóa ngực (k1 bên −X, k2 bên +X). */ hooks: THREE.InstancedMesh; hookGlow: THREE.MeshBasicMaterial;
  chain: THREE.InstancedMesh; whip: THREE.InstancedMesh; beams: THREE.InstancedMesh; beamGlow: THREE.ShaderMaterial;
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
    this.petals = many(petal, skin, PETALS, true, false);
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
/** `cast`: có đổ bóng không; mảnh nhỏ sát thân thì thôi, mỗi lưới đổ bóng phải vẽ lại ở từng tầng bóng. */
const many = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, shade: boolean, cast = shade) => { const o = new THREE.InstancedMesh(g, mat, n); o.castShadow = cast; o.receiveShadow = shade; o.userData.noBulletHoles = true; o.frustumCulled = false; return o; };

export function dragonGear(m: DragonModel): DragonGear {
  const mood: DragonMood = { gild: { value: 1 }, heat: { value: 0 }, tips: { value: 0 }, skin: { value: new THREE.Vector3(1, 0, 0) } }, skin = fuse(m, mood), fists = m.hands.map((h) => new Fist((h.children[0] as THREE.Mesh).geometry)), Carve = armorCarving('hac-long'), solid = (c: Carving) => c.mesh(skin).geometry;

  // Vành nanh: mỗi mảnh là một nêm vảy đá nẹp đồng, mọc một lưỡi nanh lớn cong cùng chiều và hai nanh con; khe giữa rực lửa.
  // Mười hai mảnh khít nhau thành vầng hắc nhật, tách ra thì thành mười hai lưỡi bay.
  const { inner, half } = RING, on = (r: number, u: number, z = 0): [number, number, number] => [Math.cos(u) * r, Math.sin(u) * r, z], fang = new Carve(), seam = new Carve();
  const bow = (c: Carving, hex: number, r: number, z: number, w: number, h: number, e: number = half) => c.sweep(hex, Array.from({ length: 6 }, (_, j) => [...on(r, -e + (2 * e * j) / 5, z), w, h] as Knot), [1, 0, 0], 6, 1);
  bow(fang, BASALT, 6.32, 0, 0.5, 0.2); bow(fang, SLATE, 6.62, -0.1, 0.24, 0.17, half * 0.86); bow(fang, GOLD, inner + 0.05, -0.12, 0.1, 0.12); bow(fang, GILT, inner + 0.24, -0.2, 0.034, 0.04); bow(fang, BRONZE, 6.84, -0.12, 0.085, 0.1);
  for (const u of [-half, half]) fang.sweep(BRONZE, [[...on(inner, u, -0.08), 0.1], [...on(6.9, u, -0.08), 0.12]], [0, 1, 0], 5, 1);
  const horn = (t: number) => (t < 0.5 ? 0x171b26 : t < 0.72 ? 0x33303a : t < 0.86 ? 0x8d5a2c : GILT), edge = [[6.5, -0.1, 0.55], [7.5, -0.12, 0.66], [8.7, -0.05, 0.5], [9.9, 0.07, 0.28], [10.9, 0.2, 0.012]] as const;
  fang.sweep(horn, edge.map(([r, u, w], i) => [...on(r, u, -0.06), w, [0.2, 0.26, 0.21, 0.13, 0.006][i]] as Knot), [0, 1, 0], 4, 3);
  for (const s of [-1, 1]) fang.sweep(s < 0 ? GILT : BRONZE, edge.map(([r, u, w], i) => [...on(r, u + (s * w * 0.97) / r, -0.07), i === 4 ? 0.004 : s < 0 ? 0.055 : 0.04] as Knot), [0, 1, 0], 4, 2);
  fang.sweep(horn, [[...on(6.75, 0.15, -0.08), 0.26, 0.15], [...on(7.5, 0.17, -0.08), 0.24, 0.14], [...on(8.3, 0.25, -0.05), 0.13, 0.08], [...on(8.95, 0.35, 0), 0.006]], [0, 1, 0], 4, 2);
  fang.sweep(horn, [[...on(6.75, -0.22, -0.08), 0.15, 0.12], [...on(7.35, -0.235, -0.06), 0.12, 0.09], [...on(7.95, -0.21, 0), 0.005]], [0, 1, 0], 4, 2);
  // Khe lửa: sống lưỡi nanh rạn dích dắc, và một cuộn lửa trên nêm vảy
  seam.sweep(0xffffff, [[...on(6.2, -0.1, -0.24), 0.03], [...on(6.9, -0.075, -0.3), 0.1], [...on(7.4, -0.15, -0.34), 0.085], [...on(8.1, -0.06, -0.31), 0.075], [...on(8.7, -0.075, -0.27), 0.05], [...on(9.5, 0.03, -0.21), 0.03], [...on(10.2, 0.105, -0.12), 0.004]], [0, 1, 0], 5, 2);
  seam.sweep(0xffffff, [[...on(6.12, -0.02, -0.24), 0.02], [...on(6.1, 0.1, -0.26), 0.05], [...on(6.36, 0.17, -0.29), 0.055], [...on(6.56, 0.1, -0.29), 0.045], [...on(6.42, 0.055, -0.28), 0.01]], [0, 1, 0], 5, 2);
  bow(seam, 0xffffff, inner - 0.03, 0.02, 0.035, 0.09);
  const heat = glow(0xff7a1e, 1), face = many(seam.mesh(heat).geometry, heat, PIECES, false), trim = many(solid(fang), skin, PIECES, true), ring = new THREE.Group();
  // Mắt rồng cháy khít lòng vành (pha 2)
  const eye = new THREE.MeshBasicMaterial({ map: irisFace(), fog: false }); eye.name = 'light';
  const dish = new THREE.Mesh(new THREE.CircleGeometry(inner - 0.02, 56).rotateY(Math.PI), eye); dish.position.z = 0.12; dish.userData.noBulletHoles = true; dish.visible = false; ring.add(face, trim, dish, m.eclipse);

  // Cánh nụ: phiến vảy đồng có sống nổi, viền vàng, mặt trong sẫm
  const leaf = new Carve();
  leaf.scale(GOLD, [0, -0.06, 0], [0, 1.12, 0], [0, 0, 1], 0.62, 0.16); leaf.scale(BRONZE, [0, -0.06, -0.02], [0, 1.1, 0], [0, 0, -1], 0.6, 0.1);
  leaf.sweep(GILT, [[0, 0, 0.16, 0.05], [0, 0.4, 0.27, 0.055], [0, 0.8, 0.25, 0.04], [0, 1.08, 0.2, 0.006]], [1, 0, 0], 5, 1);
  for (const k of [-1, 1]) leaf.sweep(GILT, [[k * 0.36, 0, 0, 0.035], [k * 0.6, 0.36, 0.03, 0.04], [k * 0.4, 0.74, 0.09, 0.034], [0, 1.08, 0.17, 0.006]], [0, 0, 1], 5, 1);
  const petal = solid(leaf), out = new THREE.Vector3(0, 0.4, -0.917);
  const wrist = new Bud(petal, skin, new THREE.Vector3(0, 1.71, 0.48).addScaledVector(out, 0.92), out, 0.86); m.hands[0].add(wrist.root);
  const chin = new THREE.Vector3(0, -0.5, -0.87).normalize(), throat = new Bud(petal, skin, new THREE.Vector3(0.36, 13.25, -2.42), chin, 0.86); m.body.add(throat.root);

  const shapes = dragonSkins(m, Carve, skin, (m.halves[0].children[0] as THREE.Mesh).material as THREE.Material);

  // Vòng sáng quanh khuyên móc xích trên hai nửa giáp ngọc
  const loop = new Carve(); loop.add(new THREE.TorusGeometry(0.64, 0.1, 5, 14), 0xffffff); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; loop.add(new THREE.OctahedronGeometry(0.15).translate(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0), 0xffffff); }
  const hookGlow = glow(0xffb52e, 2), hooks = many(loop.mesh(hookGlow).geometry, hookGlow, 2, false); m.body.add(hooks);

  const steel = new THREE.MeshStandardMaterial({ color: 0x97816b, roughness: 0.38, metalness: 0.56 }); steel.name = 'vucda-chain'; steel.userData.surface = -1;
  const chain = many(new THREE.TorusGeometry(0.24, 0.082, 5, 10).scale(1, 1.5, 1), steel, LINKS * 2 + WRAP * 2, true, false);
  // Râu thép quất quanh giếng: đốt xương có gai, thon dần về ngọn
  const bone = new Carve(); bone.sweep(GOLD, [[0, 0, -0.56, 0.5], [0, 0, -0.2, 1, 0.8], [0, 0, 0.3, 0.72, 0.6], [0, 0, 0.58, 0.42]], [1, 0, 0], 6, 1); for (const k of [-1, 1]) bone.sweep(k > 0 ? SLATE : BASALT, [[k * 0.4, 0, -0.1, 0.42], [k * 1.3, 0.1, 0.2, 0.26], [k * 1.9, 0.1, 0.62, 0.02]], [0, 1, 0], 5, 1);
  const whip = many(solid(bone), skin, WHIP * 2, true, false); whip.count = 0;
  // Chùm tia: lõi trắng nóng, rìa hổ phách tan dần, sóng lửa chạy dọc
  const beamGlow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 1 }, uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vN, vV; varying float vAt;
      void main() {
        mat3 turn = mat3(instanceMatrix); vec3 k = vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2]));
        vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vN = normalMatrix * (turn * (normal / k)); vV = -view.xyz; vAt = position.z * sqrt(k.z);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float uPower, uTime; varying vec3 vN, vV; varying float vAt;
      void main() {
        float face = abs(dot(normalize(vN), normalize(vV))), core = pow(face, 5.), wave = .8 + .2 * sin(vAt * 2.6 - uTime * 34.) * sin(vAt * .9 + uTime * 11.);
        gl_FragColor = vec4(mix(vec3(1., .3, .03) * .5, vec3(1., .62, .2) * .48, core) * (.12 + face * face) * wave * uPower, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const beams = many(new THREE.CylinderGeometry(1, 0.32, 1, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), beamGlow, 3, false); beams.count = 0;
  return { skin, mood, shapes, fists, dish, eye, heat, ring, face, trim, wrist, throat, hooks, hookGlow, chain, whip, beams, beamGlow };
}
