import { giuLuoi } from './muot';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../../../world/saPa/kit';
import { armorCarving, type BoarModel } from '../models';
import { glow } from '../sculpt';

/**
 * Phụ kiện của Hợi · Thiết Trư (KheVong_23.md mục 7 · 12) theo ba pha chiến đấu:
 * hàng vây kiếm đá núi lửa, ốp và khóa thép ở nanh trái, khe tản nhiệt sống lưng, bầu xoay của hai van, hơi xả.
 * Cùng cách nặn mảng cạnh và cùng bảng màu với boarModel.
 */
type Carving = InstanceType<ReturnType<typeof armorCarving>>;
const COAL = 0x25252b, ROCK = 0x41424b, STONE = 0x53545e, BLACK = 0x141318, IRON = 0x53535a, WORN = 0xd29654, RUST = 0x805137, STEEL = 0x707a82, OCHRE = 0x996333;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Số vây dọc lưng, chỗ cắm (z) và chiều cao từng vây (m): cao nhất ở bướu vai, thấp dần về mông. */
export const FIN_Z = [-1.86, -1.27, -0.66, -0.03, 0.6, 1.2, 1.78, 2.32], FIN_H = [1.82, 2.54, 3.04, 2.69, 2.38, 2.09, 1.86, 1.56];
/** Độ cao mặt tấm than trên sống lưng tại z, lấy đúng công thức xếp tấm trong boarModel. */
export function spineY(z: number) { const i = (z + 2.43) / 0.58, fall = Math.max(0, i - 3); return 3.12 - fall * 0.08 + 1.67 - fall * 0.068 - Math.max(0, 2 - i) * 0.136; }

/** Một lưỡi vây cao 1 m: hai mặt ±X, sống lưỡi ở −Z, mép vỡ, vát thép như tấm than cũ. */
function blade(c: Carving) {
  const O: [number, number][] = [[0.3, -0.24], [0.35, 0.14], [0.25, 0.24], [0.32, 0.45], [0.22, 0.56], [0.17, 0.8], [-0.07, 1.02], [-0.22, 0.79], [-0.31, 0.6], [-0.25, 0.44], [-0.36, 0.16], [-0.3, -0.24]];
  const T = 0.115, N = O.length;
  for (const s of [-1, 1]) {
    const edge = O.map(([z, y]) => v3(0, y, z)), mid = (y: number) => v3(s * T * (1 - 0.55 * Math.max(0, y)), y, -0.02);
    const inset = O.map(([z, y]) => { const m = mid(y * 0.94 + 0.02); return v3(0, y, z).lerp(m, 0.36).setX(m.x * 0.82); });
    const core = [mid(-0.24), mid(0.3), mid(0.68)];
    const put = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, hex: number) => (s > 0 ? c.triangle(a, d, b, hex) : c.triangle(a, b, d, hex));
    for (let i = 0; i < N - 1; i++) {
      const j = i + 1, y = (O[i][1] + O[j][1]) / 2, k = core[y < 0.12 ? 0 : y < 0.55 ? 1 : 2], bevel = i % 3 === 1 ? 0x8e4424 : 0x503942;
      put(edge[i], edge[j], inset[i], bevel); put(inset[i], edge[j], inset[j], bevel);
      put(inset[i], inset[j], k, [ROCK, COAL, STONE][i % 3]);
    }
    // Khe giữa ba tâm mặt khi hai điểm mép kề nhau thuộc hai tâm khác nhau
    put(core[0], inset[1], core[1], COAL); put(core[1], inset[4], core[2], ROCK); put(core[1], core[2], inset[8], STONE); put(core[0], core[1], inset[10], ROCK);
  }
}
/** Vết nứt dung nham trên hai mặt vây. */
function bladeVeins(c: Carving) {
  // Viền nóng chạy theo từng mấu vỡ của cạnh trước.
  c.sweep(0xffffff, [[0, 0.16, -0.36, 0.014], [0, 0.44, -0.25, 0.019], [0, 0.6, -0.31, 0.014],
    [0, 0.79, -0.22, 0.017], [0, 1.02, -0.07, 0.005], [0, 0.8, 0.17, 0.008], [0, 0.56, 0.22, 0.001]], [1, 0, 0], 5, 1);
  for (const s of [-1, 1]) {
    const x = (y: number) => s * (0.115 * (1 - 0.55 * Math.max(0, y)) + 0.004);
    c.sweep(0xffffff, [[x(-0.2), -0.2, 0.03, 0.03, 0.012], [x(0.12), 0.12, -0.06, 0.036, 0.014], [x(0.33), 0.33, 0.05, 0.027, 0.012], [x(0.55), 0.55, -0.05, 0.022, 0.01], [x(0.74), 0.74, 0.02, 0.013, 0.008], [x(0.92) * 0.8, 0.92, -0.04, 0.002, 0.002]], [0, 0, 1], 4, 1);
    c.sweep(0xffffff, [[x(0.12), 0.12, -0.06, 0.022, 0.01], [x(0.24) * 0.94, 0.24, -0.17, 0.015, 0.009], [x(0.3) * 0.62, 0.35, -0.25, 0.002, 0.002]], [0, 0, 1], 4, 1);
    c.sweep(0xffffff, [[x(0.33), 0.33, 0.05, 0.02, 0.01], [x(0.44) * 0.92, 0.44, 0.14, 0.014, 0.009], [x(0.5) * 0.6, 0.55, 0.2, 0.002, 0.002]], [0, 0, 1], 4, 1);
  }
}

export interface BoarGear {
  /** Hàng vây trên lưng (đá, dung nham) và ba lưỡi bay ra sân của chiêu F. */ fins: THREE.InstancedMesh; finFire: THREE.InstancedMesh; thrown: THREE.InstancedMesh; thrownFire: THREE.InstancedMesh;
  /** Ốp hai nửa quanh gốc nanh trái, phần nanh nung bên trong. */ clamp: THREE.InstancedMesh; root: THREE.Mesh; rootGlow: THREE.MeshBasicMaterial;
  /** Khóa thép k1 treo ở nanh trái. */ lock: THREE.Group; lockGlow: THREE.MeshBasicMaterial;
  /** Khe tản nhiệt dọc sống lưng. */ crest: THREE.Group; crestGlow: THREE.MeshBasicMaterial;
  /** Lửa riêng của từng van (trái, phải). */ vents: THREE.MeshBasicMaterial[];
  steam: THREE.InstancedMesh;
}
/** Lõi nóng có mảng cạnh: mỗi mặt một sắc từ cam sẫm tới vàng sáng, để chỗ sáng vẫn đọc được khối. */
export function facets(o: THREE.Mesh) {
  const old = o.geometry, geo = old.index ? old.toNonIndexed() : old, c = geo.attributes.color, a = new THREE.Color();
  for (let i = 0; i < c.count; i++) { const k = hash(Math.floor(i / 3), 7, 2); a.setHex(k < 0.3 ? 0xff4d08 : k < 0.7 ? 0xff8a14 : 0xffc24a).multiplyScalar(0.7 + 0.5 * k); c.setXYZ(i, a.r, a.g, a.b); }
  o.geometry = geo; if (geo !== old) old.dispose(); (o.material as THREE.MeshBasicMaterial).vertexColors = true; return o;
}
export const PUFFS = 34;

export function boarGear(m: BoarModel): BoarGear {
  const Carve = armorCarving('thiet-giac'), skin = (m.head.children[0] as THREE.Mesh).material as THREE.Material;
  const solid = (c: Carving) => { const o = c.mesh(skin); o.castShadow = o.receiveShadow = true; return o; };
  const many = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, shade: boolean) => { const o = new THREE.InstancedMesh(g, mat, n); o.castShadow = o.receiveShadow = shade; o.userData.noBulletHoles = true; o.frustumCulled = false; return o; };
  const rock = new Carve(), vein = new Carve(); blade(rock); bladeVeins(vein);
  const rockGeo = giuLuoi(solid(rock).geometry), veinGeo = vein.mesh().geometry, fire = () => { const f = glow(0xffffff, 1); f.name = 'light'; return f; };
  const fins = many(rockGeo, skin, FIN_Z.length, true), finFire = many(veinGeo, fire(), FIN_Z.length, false), thrown = many(rockGeo, skin, 3, true), thrownFire = many(veinGeo, finFire.material as THREE.Material, 3, false);
  fins.name = 'kiemHoi';
  m.body.add(fins, finFire); m.root.add(thrown, thrownFire);

  // Ốp thép nửa vành ôm gốc nanh (trục X), nửa kia là chính nó xoay nửa vòng
  const half = new Carve(), R = 0.448, seg = 10, at = (i: number, r: number, x: number) => { const a = (i / seg) * Math.PI; return v3(x, Math.sin(a) * r, -Math.cos(a) * r); };
  for (let i = 0; i < seg; i++) {
    const c = i % 2 ? OCHRE : BLACK;
    for (const [x0, x1, r0, r1, hex] of [[-0.3, -0.2, R, R + 0.07, WORN], [-0.2, 0.13, R + 0.07, R + 0.07, c], [0.13, 0.24, R + 0.07, R, IRON]] as const) {
      const a = at(i, r0, x0), b = at(i + 1, r0, x0), d = at(i, r1, x1), e = at(i + 1, r1, x1);
      half.triangle(a, b, d, hex); half.triangle(d, b, e, hex);
      const n = (p: THREE.Vector3) => p.clone().setY(p.y * 0.86).setZ(p.z * 0.86);
      half.triangle(n(a), n(d), n(b), COAL); half.triangle(n(d), n(e), n(b), COAL);
    }
    for (const [x, f] of [[-0.3, 1], [0.24, -1]] as const) { const a = at(i, R, x), b = at(i + 1, R, x), p = at(i, R * 0.86, x), q = at(i + 1, R * 0.86, x); if (f > 0) { half.triangle(a, p, b, WORN); half.triangle(b, p, q, WORN); } else { half.triangle(a, b, p, WORN); half.triangle(b, q, p, WORN); } }
    if (i % 2 === 0) half.add(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 6).translate(0, R + 0.09, 0).rotateX(-Math.PI / 2 + ((i + 0.5) / seg) * Math.PI).translate(-0.03, 0, 0), RUST);
  }
  const clamp = many(solid(half).geometry, skin, 2, true); m.head.add(clamp);
  // Gốc nanh nung đỏ: bọc sát đoạn nanh trong ốp và vành cổ nanh
  const hot = new Carve(), rootGlow = glow(0xffffff, 1);
  hot.sweep(0xffffff, [[-0.74, -0.51, -1.49, 0.43], [-0.87, -0.51, -1.51, 0.45], [-1.19, -0.46, -1.64, 0.41], [-1.45, -0.3, -1.73, 0.34], [-1.56, -0.235, -1.77, 0.3]], [0, 1, 0], 12, 3);
  hot.add(new THREE.CylinderGeometry(0.54, 0.54, 0.36, 14).rotateZ(Math.PI / 2).translate(-0.8, -0.51, -1.51), 0xffffff);
  const root = facets(hot.mesh(rootGlow)); m.head.add(root);

  // Khóa thép: thân lục giác vát, càng móc qua nanh, lỗ khóa phát sáng
  const pad = new Carve(), hole = new Carve(), lockGlow = glow(0xffb52e, 1);
  pad.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 6).rotateX(Math.PI / 2), IRON); pad.add(new THREE.CylinderGeometry(0.34, 0.4, 0.07, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.155), WORN);
  pad.add(new THREE.CylinderGeometry(0.4, 0.34, 0.07, 6).rotateX(-Math.PI / 2).translate(0, 0, 0.155), RUST);
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2; pad.add(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 6).rotateX(Math.PI / 2).translate(Math.sin(a) * 0.26, Math.cos(a) * 0.26, -0.2), COAL); }
  pad.sweep(STEEL, [[-0.25, 0.24, 0, 0.075], [-0.3, 0.52, 0.04, 0.08], [-0.2, 0.8, 0.1, 0.08], [0.06, 0.88, 0.12, 0.08], [0.29, 0.62, 0.07, 0.08], [0.25, 0.24, 0, 0.075]], [0, 0, 1], 8, 3);
  hole.add(new THREE.TorusGeometry(0.2, 0.045, 4, 12).translate(0, 0, -0.2), 0xffffff); hole.add(new THREE.BoxGeometry(0.075, 0.2, 0.05).translate(0, -0.02, -0.2), 0xffffff); hole.add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8).rotateX(Math.PI / 2).translate(0, 0.06, -0.2), 0xffffff);
  const lock = new THREE.Group(); lock.name = 'khoaHoi'; lock.add(solid(pad), hole.mesh(lockGlow)); m.head.add(lock);

  // Khe tản nhiệt: dãy lăng trụ nóng giữa hai thành thép răng cưa, chìm dưới sống lưng khi chưa mở
  const frame = new Carve(), rods = new Carve(), crestGlow = glow(0xffffff, 1);
  for (let i = 0; i < 9; i++) {
    const z = -2.14 + i * 0.4, y = spineY(z), w = 0.46 - Math.abs(i - 3.5) * 0.02;
    rods.add(new THREE.CylinderGeometry(w * 0.55, w, 0.62, 6).rotateY(Math.PI / 6).scale(1, 1, 0.42).translate(0, y + 0.02, z), 0xffffff);
    for (const s of [-1, 1]) frame.sweep(i % 2 ? IRON : COAL, [[s * (w + 0.2), y - 0.62, z, 0.15, 0.13], [s * (w + 0.13), y - 0.08, z + 0.02, 0.13, 0.12], [s * (w - 0.02), y + 0.24, z + 0.06, 0.07, 0.08], [s * (w - 0.12), y + 0.36, z + 0.1, 0.01]], [0, 0, 1], 6, 2, 0.1);
    if (i < 8) frame.add(new THREE.BoxGeometry(w * 1.7, 0.1, 0.09).translate(0, y + 0.18, z + 0.2), WORN);
  }
  const crest = new THREE.Group(); crest.name = 'songHoi'; crest.add(solid(frame), facets(rods.mesh(crestGlow))); m.body.add(crest);

  // Bầu xoay sau mỗi van để van quay ra trước, ra sau vẫn dính vào vai; lửa trái, phải tách riêng
  const ball = new Carve(); ball.add(new THREE.IcosahedronGeometry(0.68, 1).translate(0, 0, -0.42), IRON);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ball.sweep(i % 2 ? RUST : COAL, [[Math.cos(a) * 0.72, Math.sin(a) * 0.72, -0.2, 0.09], [Math.cos(a) * 0.68, Math.sin(a) * 0.68, -0.5, 0.1], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, -1.02, 0.05]], [0, 0, 1], 6, 2); }
  const ballGeo = solid(ball).geometry;
  const vents = m.fans.map((f, i) => {
    f.name = i ? 'vanHoiR' : 'vanHoiL';
    const rim = f.children[0] as THREE.Mesh, flame = f.children[2] as THREE.Mesh, g = rim.geometry; rim.geometry = mergeGeometries([g, ballGeo])!; g.dispose();
    const mat = i ? m.vents.clone() : m.vents; mat.userData = { hex: m.vents.userData.hex }; flame.material = mat; return mat;
  });
  ballGeo.dispose();

  // Mép hơi mờ dần về tiếp tuyến, nhiều lớp hơi nhẹ chồng lên nhau ở miệng van.
  const steamMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x5a5048, transparent: true, opacity: 0.39, depthWrite: false });
  steamMat.name = 'vucda-hoi'; steamMat.userData.surface = -1;
  steamMat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      diffuseColor.a *= smoothstep(0.18, 1.0, abs(dot(normal, normalize(vViewPosition))));
      #include <opaque_fragment>
    `);
  };
  const steam = many(new THREE.SphereGeometry(1, 8, 6), steamMat, PUFFS * 2, false); steam.count = 0; m.root.add(steam);
  for (const o of [finFire, thrownFire, steam]) o.setColorAt(0, new THREE.Color(1, 1, 1));   // có màu từng mảnh ngay từ đầu: gắn sau thì shader đổi loại, dịch lại giữa trận
  return { fins, finFire, thrown, thrownFire, clamp, root, rootGlow, lock, lockGlow, crest, crestGlow, vents, steam };
}
