import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';
import type { MobKind } from './config';
import { drumArc, drumFace, glow, joint, matte, Sculpt, type XYZ } from './sculpt';

/**
 * Hình 7 loại quái và 3 boss của Vực Đá Thức Giấc, nặn bằng code theo tranh trong gói đặc tả (Art/01–03).
 * Mặt nhìn về −Z, gốc ở mặt đất; kích thước khớp vùng trúng đạn (mobs.ts MOB_PARTS, boss.ts *_PARTS).
 */
const HIDE = 0x5b463f, SLATE = 0x59626d, SLATE2 = 0x434b55, IRON = 0x6a5648, STEEL = 0x707a82, BONE = 0xd8cdb2, YELLOW = 0xe6ab2c, BLACK = 0x24262a, BRONZE = 0x9a7a42, MUD = 0x6a5540;
type Glow = THREE.MeshBasicMaterial;
const root = (...k: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...k); return g; };
const both = <T>(f: (s: 1 | -1) => T): [T, T] => [f(-1), f(1)];

// ───────────────────────── Quái ─────────────────────────

export interface MobModel { root: THREE.Group; body: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[]; glow: Glow; extra?: THREE.Object3D }

function legPair(hex: number, x: number, y: number, z: number, r: number, foot = hex): THREE.Group[] {
  return both((s) => joint([s * x, y, z], new Sculpt().tube([[0, 0, 0], [s * 0.06, -y * 0.5, -0.08], [0, -y + 0.06, 0]], r, r * 0.62, hex, 6).box(foot, r * 2.1, 0.12, r * 3, [0, -y + 0.06, -r * 0.6]).mesh(matte('skin'))));
}
/** Sâu: thân thấp, càng sau gập, một mắt vàng (Bật Nhảy, mã N). */
function batNhay(): MobModel {
  const g = glow(0xffc23a), s = new Sculpt().lump(MUD, [0, 0.4, 0.05], [0.3, 0.26, 0.42]).lump(SLATE2, [0, 0.42, -0.34], [0.22, 0.19, 0.2]);
  for (let i = 0; i < 5; i++) s.shard(SLATE, 0.34 - i * 0.03, 0.24, 0.05, [0, 0.55 - i * 0.03, -0.18 + i * 0.15], [1.0, 0, 0]);
  for (const k of [-1, 1]) s.tube([[k * 0.1, 0.36, -0.5], [k * 0.16, 0.26, -0.64], [k * 0.05, 0.2, -0.72]], 0.045, 0.01, BONE, 5);
  const eye = new Sculpt().add(new THREE.IcosahedronGeometry(0.075, 1), 0xffffff, [-0.08, 0.5, -0.48]).add(new THREE.IcosahedronGeometry(0.075, 1), 0xffffff, [0.08, 0.5, -0.48]).mesh(g);
  const hind = both((k) => joint([k * 0.26, 0.4, 0.2], new Sculpt().tube([[0, 0, 0], [k * 0.2, 0.3, 0.12], [k * 0.24, -0.05, 0.36]], 0.09, 0.055, HIDE, 6).tube([[k * 0.24, -0.05, 0.36], [k * 0.22, -0.3, 0.1], [k * 0.22, -0.38, -0.12]], 0.055, 0.02, SLATE2, 5).mesh(matte('skin'))));
  const fore = both((k) => joint([k * 0.2, 0.34, -0.22], new Sculpt().tube([[0, 0, 0], [k * 0.16, 0.04, -0.08], [k * 0.18, -0.33, -0.14]], 0.05, 0.018, HIDE, 5).mesh(matte('skin'))));
  const body = root(s.mesh(matte('skin')), eye);
  return { root: root(body, ...hind, ...fore), body, legs: [...hind, ...fore], arms: [], glow: g };
}
/** Thợ Lò (T): dáng người còng bằng than đá, mũ mỏ và đèn, tay cầm xẻng. */
function thoLo(): MobModel {
  const g = glow(0xffe08a), s = new Sculpt().lump(SLATE2, [0, 1.12, 0.02], [0.32, 0.36, 0.24]).lump(HIDE, [0, 0.82, 0.02], [0.24, 0.2, 0.19]).lump(SLATE, [0, 1.56, -0.1], [0.16, 0.18, 0.17]);
  for (let i = 0; i < 4; i++) s.shard(SLATE, 0.3, 0.26, 0.05, [0, 1.34 - i * 0.13, 0.2], [0.35, 0, 0]);
  s.add(new THREE.SphereGeometry(0.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xd9a02a, [0, 1.62, -0.08]).cyl(0xb98420, 0.25, 0.24, 0.03, [0, 1.62, -0.11]).cyl(IRON, 0.07, 0.07, 0.06, [0, 1.72, -0.27], [Math.PI / 2, 0, 0]);
  const eye = new Sculpt().cyl(0xffffff, 0.06, 0.06, 0.03, [0, 1.72, -0.31], [Math.PI / 2, 0, 0]).box(0xffffff, 0.05, 0.02, 0.02, [-0.06, 1.54, -0.26]).box(0xffffff, 0.05, 0.02, 0.02, [0.06, 1.54, -0.26]).mesh(g);
  const arms = both((k) => { const a = new Sculpt().tube([[0, 0, 0], [k * 0.12, -0.28, -0.06], [k * 0.04, -0.5, -0.3]], 0.1, 0.06, HIDE, 6).lump(SLATE2, [k * 0.04, -0.52, -0.33], [0.08, 0.08, 0.09]); if (k > 0) a.cyl(0x7a5a3a, 0.024, 0.024, 1.25, [0, -0.5, -0.5], [1.15, 0, 0], 6).add(new THREE.BoxGeometry(0.26, 0.36, 0.03), STEEL, [0, -0.24, -1.16], [1.15, 0, 0]); return joint([k * 0.34, 1.36, 0], a.mesh(matte('skin'))); });
  const body = root(s.mesh(matte('skin')), eye, ...arms), legs = legPair(HIDE, 0.15, 0.78, 0.02, 0.1, BLACK);
  return { root: root(body, ...legs), body, legs, arms, glow: g };
}
/** Phun Bùn (P): bụng phệ, bướu bùn sáng trên lưng, miệng ống. */
function phunBun(): MobModel {
  const g = glow(0x9ad04a), s = new Sculpt().lump(MUD, [0, 0.72, 0], [0.48, 0.46, 0.46]).lump(HIDE, [0, 0.95, -0.3], [0.27, 0.24, 0.26]).cyl(IRON, 0.13, 0.17, 0.3, [0, 0.95, -0.58], [Math.PI / 2, 0, 0], 9, true).ring(IRON, 0.17, 0.03, [0, 0.95, -0.72]);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; s.shard(SLATE, 0.26, 0.3, 0.05, [Math.sin(a) * 0.4, 0.78, 0.1 + Math.cos(a) * 0.36], [0.5, a, 0]); }
  const hump = new Sculpt().lump(0xffffff, [0, 1.24, 0.42], [0.3, 0.32, 0.27]).lump(0xffffff, [-0.24, 1.08, 0.38], [0.16, 0.17, 0.15]).lump(0xffffff, [0.24, 1.08, 0.4], [0.15, 0.18, 0.14]).add(new THREE.IcosahedronGeometry(0.045, 0), 0xffffff, [-0.12, 1.12, -0.46]).add(new THREE.IcosahedronGeometry(0.045, 0), 0xffffff, [0.12, 1.12, -0.46]).mesh(g);
  const body = root(s.mesh(matte('wet')), hump), legs = [...legPair(MUD, 0.3, 0.5, -0.16, 0.12), ...legPair(MUD, 0.32, 0.5, 0.26, 0.12)];
  return { root: root(body, ...legs), body, legs, arms: [], glow: g };
}
/** Kéo Cáp (K): cao gầy, trống tời ở ngực, tay phải là móc. */
function keoCap(): MobModel {
  const g = glow(0xff7a3a), s = new Sculpt().tube([[0, 0.95, 0.05], [0, 1.4, 0.12], [0, 1.95, -0.08]], 0.2, 0.17, HIDE, 7, 0.27).lump(SLATE2, [0, 2.1, -0.16], [0.17, 0.2, 0.2]).cyl(STEEL, 0.22, 0.22, 0.34, [0, 1.5, -0.24], [0, 0, Math.PI / 2], 14).ring(IRON, 0.26, 0.04, [-0.19, 1.5, -0.24], [0, Math.PI / 2, 0]).ring(IRON, 0.26, 0.04, [0.19, 1.5, -0.24], [0, Math.PI / 2, 0]);
  for (let i = 0; i < 4; i++) s.shard(SLATE, 0.32, 0.34, 0.05, [0, 1.92 - i * 0.2, 0.22], [0.4, 0, 0]);
  const eye = new Sculpt().box(0xffffff, 0.2, 0.035, 0.03, [0, 2.12, -0.35]).cyl(0xffffff, 0.06, 0.06, 0.4, [0, 1.5, -0.24], [0, 0, Math.PI / 2], 8).mesh(g);
  const arms = both((k) => { const a = new Sculpt().tube([[0, 0, 0], [k * 0.16, -0.45, 0], [k * 0.08, -0.85, -0.28]], 0.09, 0.05, HIDE, 6); if (k > 0) a.tube([[0.08, -0.85, -0.28], [0.08, -1.0, -0.42], [0.08, -1.14, -0.3], [0.08, -1.05, -0.16]], 0.045, 0.015, STEEL, 6); else a.lump(SLATE2, [-0.08, -0.88, -0.3], [0.09, 0.1, 0.1]); return joint([k * 0.28, 1.88, 0], a.mesh(matte('skin'))); });
  const body = root(s.mesh(matte('skin')), eye, ...arms), legs = legPair(HIDE, 0.16, 0.98, 0.04, 0.1);
  return { root: root(body, ...legs), body, legs, arms, glow: g };
}
/** Mai Đá (M): mai rùa đá lớn, trước bọc phiến dày, lưng hở mạch cam. */
function maiDa(): MobModel {
  const g = glow(0xff8a2a), s = new Sculpt().lump(SLATE2, [0, 1.7, 0.1], [0.95, 1.25, 0.85], undefined, 0.1).lump(HIDE, [0, 2.45, -0.75], [0.34, 0.3, 0.32]);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; s.shard(r % 2 ? SLATE : 0x6d7681, 0.62, 0.78, 0.12, [Math.sin(a) * 0.92, 0.55 + r * 0.6, -0.1 - Math.cos(a) * 0.78], [-0.24, -a, 0]); }
  for (const k of [-1, 1]) s.shard(SLATE, 0.8, 1.2, 0.14, [k * 0.7, 2.5, 0], [0, 0, k * -0.5]);
  const eye = new Sculpt().box(0xffffff, 0.12, 0.05, 0.03, [-0.13, 2.5, -1.06]).box(0xffffff, 0.12, 0.05, 0.03, [0.13, 2.5, -1.06]).tube([[0, 2.7, 0.82], [0.12, 2.1, 1.0], [-0.1, 1.5, 1.0], [0.05, 0.9, 0.85]], 0.07, 0.03, 0xffffff, 5).tube([[0, 2.1, 0.98], [0.45, 1.9, 0.82]], 0.05, 0.02, 0xffffff, 5).tube([[0, 1.6, 1.0], [-0.45, 1.35, 0.82]], 0.05, 0.02, 0xffffff, 5).mesh(g);
  const arms = both((k) => joint([k * 0.95, 2.1, -0.2], new Sculpt().tube([[0, 0, 0], [k * 0.24, -0.7, -0.1], [k * 0.1, -1.35, -0.4]], 0.24, 0.2, HIDE, 7).lump(SLATE, [k * 0.1, -1.5, -0.45], [0.28, 0.28, 0.3]).mesh(matte('skin'))));
  const body = root(s.mesh(matte('skin')), eye, ...arms), legs = legPair(HIDE, 0.45, 0.75, 0.05, 0.26, SLATE2);
  return { root: root(body, ...legs), body, legs, arms, glow: g };
}
/** Bẻ Trụ (B, tinh anh): khổng lồ 4 m, hai nắm đấm là khúc trụ hãm bê tông sọc vàng đen, khuỷu lộ. */
function beTru(): MobModel {
  const g = glow(0xff5a2a), s = new Sculpt().lump(HIDE, [0, 2.55, 0.05], [0.85, 0.85, 0.62]).lump(HIDE, [0, 1.75, 0.05], [0.58, 0.5, 0.45]).lump(SLATE2, [0, 3.5, -0.25], [0.34, 0.36, 0.36]);
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; s.shard(SLATE, 0.62, 0.8, 0.1, [Math.sin(a) * 0.78, 2.85 + Math.cos(a) * 0.35, 0.3], [0.5, 0, -a]); }
  for (const k of [-1, 1]) s.tube([[k * 0.22, 3.62, -0.4], [k * 0.52, 3.85, -0.5], [k * 0.55, 4.1, -0.3]], 0.1, 0.02, BONE, 6);
  const eye = new Sculpt().box(0xffffff, 0.14, 0.05, 0.03, [-0.14, 3.55, -0.6]).box(0xffffff, 0.14, 0.05, 0.03, [0.14, 3.55, -0.6]).tube([[-0.3, 2.6, -0.58], [0, 2.4, -0.64], [0.28, 2.75, -0.58]], 0.045, 0.02, 0xffffff, 5).mesh(g);
  const arms = both((k) => {
    const a = new Sculpt().tube([[0, 0, 0], [k * 0.34, -0.5, 0], [k * 0.32, -1.0, -0.08]], 0.32, 0.22, HIDE, 7).tube([[k * 0.32, -1.0, -0.08], [k * 0.22, -1.5, -0.35]], 0.24, 0.3, IRON, 7);
    for (let i = 0; i < 4; i++) a.cyl(i % 2 ? BLACK : YELLOW, 0.4, 0.4, 0.22, [k * 0.2, -1.62 - i * 0.2, -0.45 - i * 0.06], [0.3, 0, 0], 8);
    return joint([k * 0.92, 3.05, 0], a.mesh(matte('skin')), new Sculpt().lump(0xffffff, [k * 0.36, -0.98, -0.02], [0.2, 0.2, 0.2]).mesh(g));
  });
  const body = root(s.mesh(matte('skin')), eye, ...arms), legs = legPair(HIDE, 0.42, 1.5, 0.05, 0.3, SLATE2);
  return { root: root(body, ...legs), body, legs, arms, glow: g };
}
/** Gọi Bầy (G, tinh anh): cổ phồng sáng, loa đồng hai bên đầu. */
function goiBay(): MobModel {
  const g = glow(0xe85aff), s = new Sculpt().lump(HIDE, [0, 1.35, 0.08], [0.5, 0.55, 0.42]).lump(SLATE2, [0, 2.32, -0.3], [0.27, 0.24, 0.34]);
  for (const k of [-1, 1]) s.cyl(BRONZE, 0.08, 0.3, 0.6, [k * 0.42, 2.5, -0.1], [0.3, 0, k * -1.0], 10, true).tube([[k * 0.1, 2.12, -0.55], [k * 0.12, 1.98, -0.75], [k * 0.04, 1.9, -0.7]], 0.05, 0.012, BONE, 5);
  for (let i = 0; i < 7; i++) s.shard(SLATE, 0.42, 0.5, 0.07, [0, 2.15 - i * 0.2, 0.28 + Math.sin(i * 0.5) * 0.18], [0.65, 0, (i % 2 ? 1 : -1) * 0.16]);
  const throat = new Sculpt().lump(0xffffff, [0, 2.0, -0.5], [0.26, 0.25, 0.2], undefined, 0.06).box(0xffffff, 0.1, 0.04, 0.03, [-0.12, 2.42, -0.62]).box(0xffffff, 0.1, 0.04, 0.03, [0.12, 2.42, -0.62]).mesh(g), pouch = joint([0, 0, 0], throat);
  const arms = both((k) => joint([k * 0.5, 1.7, -0.05], new Sculpt().tube([[0, 0, 0], [k * 0.26, -0.3, 0.05], [k * 0.12, -0.72, -0.34]], 0.13, 0.06, HIDE, 6).lump(SLATE2, [k * 0.12, -0.75, -0.38], [0.1, 0.1, 0.12]).mesh(matte('skin'))));
  const body = root(s.mesh(matte('skin')), pouch, ...arms), legs = legPair(HIDE, 0.25, 0.95, 0.08, 0.16);
  return { root: root(body, ...legs), body, legs, arms, glow: g, extra: pouch };
}
const MAKE: Record<MobKind, () => MobModel> = { bat_nhay: batNhay, tho_lo: thoLo, phun_bun: phunBun, keo_cap: keoCap, mai_da: maiDa, be_tru: beTru, goi_bay: goiBay };
/** Khuôn mỗi loại nặn một lần; con sau dùng chung lưới, chỉ có vật liệu sáng riêng. */
const protos = new Map<MobKind, MobModel>();
export function mobModel(kind: MobKind): MobModel {
  let p = protos.get(kind);
  if (!p) protos.set(kind, p = MAKE[kind]());
  const map = new Map<THREE.Object3D, THREE.Object3D>(), g = p.glow.clone(); g.userData = { ...p.glow.userData };
  const copy = (o: THREE.Object3D): THREE.Object3D => { const c = o.clone(false); if ((c as THREE.Mesh).isMesh && (c as THREE.Mesh).material === p!.glow) (c as THREE.Mesh).material = g; map.set(o, c); for (const k of o.children) c.add(copy(k)); return c; };
  const r = copy(p.root) as THREE.Group, at = (o: THREE.Object3D) => map.get(o)!;
  return { root: r, body: at(p.body) as THREE.Group, legs: p.legs.map(at), arms: p.arms.map(at), glow: g, extra: p.extra && at(p.extra) };
}

// ───────────────────────── Thiết Giác ─────────────────────────

export interface BoarModel { root: THREE.Group; body: THREE.Group; head: THREE.Group; legs: THREE.Group[]; plates: THREE.Group[]; fans: THREE.Group[]; eyes: Glow; vents: Glow; ember: Glow }
const tau = 2 * Math.PI, X: XYZ = [1, 0, 0], Y: XYZ = [0, 1, 0];
const vec = (p: XYZ) => new THREE.Vector3(...p);
type Knot = [number, number, number, number, number?]; // tâm, bán trục ngang và dày

/** Dùng chung cách nặn giáp và bắt sáng, mỗi boss chỉ tạo một vật liệu cho các khớp. */
function armorCarving(name: 'hac-long' | 'thiet-giac') {
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.32 });
  metal.name = 'vucda-' + name;
  metal.userData.surface = -1;
  // Ánh lạnh ở mép giáp, ánh hắt ấm từ dưới. Vân bám theo từng khớp.
  metal.customProgramCacheKey = () => name;
  metal.onBeforeCompile = (shader) => {
    if (name === 'thiet-giac') shader.defines = { ...shader.defines, BOAR_ARMOR: 1 };
    shader.vertexShader = 'varying vec3 vStone;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vStone = position;
    `);
    shader.fragmentShader = `
      varying vec3 vStone;
      float grain(vec3 p) {
        p = fract(p * vec3(0.1031,0.1030,0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 viewDir = normalize(vViewPosition);
      float grazing = 1.0 - abs(dot(normal,viewDir));
      float fleck = grain(floor(vStone * 95.0)) - 0.5;
      float patina = grain(floor(vStone * 32.0)) - 0.5;
      float sky = smoothstep(-0.55, 0.86, normal.y);
      vec3 rim = mix(vec3(0.51,0.17,0.06), vec3(0.56,0.76,1.0), sky);
      vec3 halfLight = normalize(viewDir + vec3(-0.5,0.8,0.25));
      float shine = pow(max(dot(halfLight,normal),0.0),32.0);
      outgoingLight += diffuseColor.rgb * (0.21 + sky * 0.38);
      outgoingLight += rim * (0.42 * grazing * grazing * grazing + 0.15 * shine);
      outgoingLight *= 1.0 + fleck * 0.2 + patina * 0.16;
      #ifdef BOAR_ARMOR
        float grit = grain(floor(vStone * 41.0)) * 0.42 + grain(floor(vStone * 13.0)) * 0.58;
        float chips = smoothstep(0.73, 0.96, grit + fleck * 0.18);
        outgoingLight = mix(outgoingLight, vec3(0.12,0.074,0.051) * (0.65 + sky), chips * 0.9);
        outgoingLight *= 0.72 + grit * 0.51;
      #endif
      #include <opaque_fragment>
    `);
  };
  // Một lưới có chỉ mục cho mỗi khớp. Tiết diện thay đổi dọc đường cong để gạc, bờm,
  // nanh, gân giáp có chân rộng và ngọn vuốt nhọn, không ghép các hình nón rời.
  class Carving {
    private pos: number[] = [];
    private rgb: number[] = [];
    private indices: number[] = [];
    private color = new THREE.Color();
    private vertex(p: THREE.Vector3, hex: number, value: number) {
      this.pos.push(p.x, p.y, p.z);
      const c = this.color.setHex(hex);
      this.rgb.push(c.r * value, c.g * value, c.b * value);
    }
    triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, hex: number) {
      const i = this.pos.length / 3;
      this.vertex(a, hex, 1); this.vertex(b, hex, 1); this.vertex(c, hex, 1);
      this.indices.push(i, i + 1, i + 2);
    }
    sweep(hex: number | ((t: number) => number), knots: Knot[], side = X, n = 8, steps = 3, flute = 0) {
      const path = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const last = knots.length - 1, width = vec(side), across = new THREE.Vector3();
      const point = new THREE.Vector3(), tangent = new THREE.Vector3(), p = new THREE.Vector3();
      for (let i = 0; i <= last * steps; i++) {
        const t = i / (last * steps), j = Math.min(last - 1, Math.floor(i / steps)), f = i / steps - j;
        const a = knots[j], b = knots[j + 1], w = a[3] * (1 - f) + b[3] * f;
        const h = (a[4] ?? a[3]) * (1 - f) + (b[4] ?? b[3]) * f;
        path.getPoint(t, point);
        path.getTangent(t, tangent);
        if (Math.abs(tangent.dot(width)) > 0.995) width.set(...(Math.abs(tangent.y) > 0.9 ? X : Y));
        across.crossVectors(tangent, width).normalize();
        width.crossVectors(across, tangent);
        const start = this.pos.length / 3;
        for (let k = 0; k < n; k++) {
          const angle = tau * k / n, groove = k % 2 ? 1 - flute : 1;
          p.copy(point).addScaledVector(width, Math.cos(angle) * w * groove).addScaledVector(across, Math.sin(angle) * h * groove);
          this.vertex(p, typeof hex === 'number' ? hex : hex(t), (0.56 + 0.64 * Math.min(1, t * 3)) * groove ** 3);
          if (i === 0) continue;
          const l = start + k, r = start + (k + 1) % n;
          this.indices.push(l - n, r - n, l, l, r - n, r);
        }
      }
    }
    // Sống nổi giữa phiến vảy, hai cạnh vát sẫm, mũi hơi vểnh.
    scale(hex: number, origin: XYZ, axis: XYZ, out: XYZ, w: number, depth: number) {
      const o = vec(origin), d = vec(axis), normal = vec(out).normalize(), side = d.clone().cross(normal).normalize();
      const start = this.pos.length / 3, p = new THREE.Vector3();
      for (const [t, span, lift, shade] of [[0, 0.63, -0.4, 0.28], [0.34, 1, 0.55, 0.72], [0.69, 0.63, 0.94, 1], [1, 0.018, 1.24, 1.5]]) {
        for (const [x, h, c] of [[-1, -0.7, 0.34], [-0.83, -0.23, 1.08], [0, 0.48, 1.5], [0.83, -0.23, 0.83], [1, -0.7, 0.28]]) {
          p.copy(o).addScaledVector(d, t).addScaledVector(side, span * w * x).addScaledVector(normal, depth * (lift + span * h));
          this.vertex(p, hex, shade * c);
        }
      }
      for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
        const i = start + row * 5 + col;
        this.indices.push(i, i + 1, i + 5, i + 5, i + 1, i + 6);
      }
    }
    add(g: THREE.BufferGeometry, hex: number) {
      const start = this.pos.length / 3, p = new THREE.Vector3(), arr = g.attributes.position;
      for (let i = 0; i < arr.count; i++) this.vertex(p.fromBufferAttribute(arr, i), hex, 1);
      if (g.index) for (const index of g.index.array) this.indices.push(start + index);
      else for (let i = 0; i < arr.count; i++) this.indices.push(start + i);
      g.dispose();
    }
    ring(hex: number, r: number, wire: number, at: XYZ, sides = 32) {
      this.add(new THREE.TorusGeometry(r, wire, 5, sides).translate(...at), hex);
    }
    mesh(mat: THREE.Material = metal) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
      geo.setIndex(this.indices);
      geo.computeVertexNormals();
      const obj = new THREE.Mesh(geo, mat);
      obj.userData.noBulletHoles = true;
      obj.castShadow = obj.receiveShadow = mat === metal;
      return obj;
    }
  }
  return Carving;
}

export function boarModel(): BoarModel {
  const eyes = glow(0xffa11f), vents = glow(0xff8213), ember = glow(0xff460d, 0.5);
  const Carving = armorCarving('thiet-giac');
  type Part = InstanceType<typeof Carving>;
  const hide = 0x493934, sinew = 0x64514a, coal = 0x25252b, rock = 0x41424b;
  const iron = 0x53535a, worn = 0x938575, rust = 0x805137, black = 0x141318, ochre = 0xe79715;
  const shell = new Carving(), heat = new Carving();
  const sphere = (s: Part, c: number, at: XYZ, radii: XYZ, roll = 0) =>
    s.add(new THREE.SphereGeometry(1, 14, 10).scale(...radii).rotateZ(roll).translate(...at), c);
  const disc = (s: Part, c: number, r: number, h: number, at: XYZ, n = 24) =>
    s.add(new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2).translate(...at), c);

  // Từng tấm than có cạnh vỡ, sống giữa và hai lớp vát. Đầu tấm chồng lên hàng sau.
  function slab(s: Part, at: XYZ, along: XYZ, out: XYZ, w: number, thick: number, seed: number) {
    const n = vec(out).normalize(), d = vec(along), u = d.clone().cross(n).normalize();
    const tone = hash(seed, 17), color = tone < 0.35 ? coal : tone < 0.75 ? rock : 0x53545e;
    const outline = [[-0.42, 0], [-0.57, 0.51], [-0.37, 0.84], [-0.13, 0.87], [0.04, 1], [0.44, 0.73], [0.51, 0.27], [0.38, 0]];
    const p = vec(at), center = p.clone().addScaledVector(d, 0.51).addScaledVector(n, 1.35 * thick);
    const corners = outline.map(([x, y], i) => p.clone()
      .addScaledVector(u, w * (x + (hash(i, seed) - 0.5) * 0.16))
      .addScaledVector(d, y + (hash(seed, i, 4) - 0.5) * 0.17)
      .addScaledVector(n, thick * (0.4 + 0.44 * hash(seed, i, 5))));
    const inset = corners.map((a) => a.clone().lerp(center, 0.114).addScaledVector(n, 0.21 * thick));
    const base = corners.map((a) => a.clone().addScaledVector(n, -thick));
    for (let i = 0; i < corners.length; i++) {
      const j = (i + 1) % corners.length, a = corners[i], b = corners[j], bevel = hash(seed, i, 8) > 0.68 ? worn : STEEL;
      s.triangle(center, inset[j], inset[i], color);
      s.triangle(inset[i], inset[j], a, bevel);
      s.triangle(a, inset[j], b, bevel);
      s.triangle(a, b, base[i], coal);
      s.triangle(base[i], b, base[j], coal);
      s.triangle(p, base[i], base[j], black);
    }
  }
  // Vai vồng, thắt lưng thấp và bụng gọn.
  shell.sweep(hide, [[0, 2.65, -2.86, 0.55], [0, 2.95, -2, 1.56, 1.51], [0, 3.11, -1, 1.81, 1.71],
    [0, 2.96, 0.4, 1.63, 1.52], [0, 2.78, 1.6, 1.46, 1.36], [0, 2.64, 2.7, 1.39, 1.25], [0, 2.59, 3.57, 0.94], [0, 2.67, 3.89, 0.02]], X, 18, 3, 0.052);
  shell.sweep(iron, [[0, 3.07, 3.5, 0.24], [0.12, 2.87, 4, 0.18], [-0.09, 2.12, 4.25, 0.13], [-0.19, 1.75, 4.1, 0.033]]);
  for (const k of [-1, 1]) {
    sphere(shell, hide, [k * 1.12, 2.69, -1.19], [0.78, 1.19, 1.11], -0.2 * k);
    for (let i = 0; i < 4; i++) {
      const z = -0.49 + 0.48 * i;
      shell.sweep(sinew, [[k * 1.21, 3.64, z, 0.22], [k * 1.58, 2.94, z + 0.05, 0.23],
        [k * 1.4, 2.28, z - 0.12, 0.17], [k * 0.9, 1.68, z - 0.3, 0.06]], Y, 8, 2, 0.09);
    }
    for (let i = 0; i < 8; i++) {
      const z = -1.95 + i * 0.53;
      shell.sweep(i % 2 ? coal : hide, [[k * 0.91, 2.22, z, 0.29], [k, 1.67, z + 0.22, 0.32],
        [k * 0.83, 1.13 + hash(i, 2) * 0.42, z + 0.57, 0.01]], X, 7, 2);
    }
    // Ống hồi áp chạy từ bầu van xuống sườn, vẫn còn khi bung giáp pha 2.
    for (let i = 0; i < 3; i++) {
      const z = i * 0.28;
      shell.sweep(i === 2 ? rust : coal, [[k * 1.69, 3.5, -1.09 + z, 0.12], [k * 1.94, 3.11, -0.83 + z, 0.12],
        [k * 1.97, 2.64, -0.68 + z, 0.11], [k * 1.82, 2.31, -0.08 + z, 0.106], [k * 1.42, 2.07, 0.61 + z, 0.09]], X, 8);
      for (const y of [2.67, 2.97]) shell.add(new THREE.CylinderGeometry(0.15, 0.15, 0.102, 9).translate(k * 1.96, y, -0.73 + z), i === 0 ? ochre : worn);
    }
    for (let r = 0; r < 5; r++) heat.sweep(0xffffff, [[k * 1.03, 4.17, -0.65 + r * 0.61, 0.023],
      [k * 1.5, 3.5, -0.86 + r * 0.61, 0.042], [k * 1.57, 2.98, -0.77 + r * 0.61, 0.008]], X, 5, 2);
  }

  // Ba mảng tách rời, chừa khẩu độ tròn quanh cả hai van.
  const plates = [0, -1, 1].map((side) => {
    const panel = new Carving();
    for (let i = 0; i < 10; i++) {
      const z = -2.43 + i * 0.58, fall = Math.max(0, i - 3), h = 3.12 - fall * 0.08;
      const size = 1.67 - fall * 0.068 - Math.max(0, 2 - i) * 0.136;
      for (let j = 0; j < 3; j++) {
        const a = (side ? side * (0.72 + 0.39 * j) : (j - 1) * 0.41) + 0.095 * (i % 2 - 0.5);
        const x = Math.sin(a), y = Math.cos(a);
        if (side && z < -0.12 && (j > 0 || i < 3)) continue;
        const outline = side ? 0.24 : 0.17;
        slab(panel, [x * size, h + y * size - 0.05, z], [x * 0.43, outline * y - Math.abs(x) * 0.44 - fall * 0.032, 1.03 + hash(i, j) * 0.43],
          [x, y, 0], 1.07 - fall * 0.044, 0.167, 12 * i + j + 3 * side);
      }
      if (!side && i < 8) slab(panel, [0, h + size + 0.036, z], [0, 0.48 - 0.036 * i, 0.94], [0, 1, -0.2], 0.66, 0.18, i + 123);
    }
    return joint([0, 0, 0], panel.mesh());
  });

  // Tuabin cánh cong. Gốc van trùng vùng 'vent' trong BOAR_PARTS.
  const fans = both((k) => {
    const rim = new Carving(), rotor = new Carving(), fire = new Carving();
    disc(rim, black, 0.925, 0.33, [0, 0, -0.14], 32);
    disc(fire, 0xffffff, 0.742, 0.038, [0, 0, 0.059], 32);
    for (const [r, tube, z, color] of [[0.9, 0.115, 0.01, iron], [0.832, 0.098, 0.124, coal],
      [0.734, 0.032, 0.175, worn], [0.93, 0.03, 0.118, rust]]) rim.ring(color, r, tube, [0, 0, z], 32);
    for (let i = 0; i < 12; i++) {
      const a = tau * i / 12, x = Math.cos(a), y = Math.sin(a);
      disc(rim, worn, 0.061, 0.065, [0.84 * x, 0.84 * y, 0.215], 6);
      disc(rim, coal, 0.029, 0.02, [0.84 * x, 0.84 * y, 0.25], 6);
      const blade = new THREE.Shape();
      blade.moveTo(0.22, -0.073);
      blade.quadraticCurveTo(0.45, -0.03, 0.715, 0.116);
      blade.lineTo(0.676, 0.285);
      blade.quadraticCurveTo(0.49, 0.132, 0.22, 0.041);
      blade.closePath();
      const g = new THREE.ExtrudeGeometry(blade, { depth: 0.039, curveSegments: 3, bevelSegments: 1, bevelSize: 0.009, bevelThickness: 0.009 });
      rotor.add(g.rotateZ(a).translate(0, 0, 0.13), i % 2 ? 0x765345 : 0x534138);
    }
    rotor.ring(rust, 0.257, 0.051, [0, 0, 0.175], 20);
    disc(fire, 0xffffff, 0.219, 0.066, [0, 0, 0.186]);
    // Chốt thép thụt vào bầu van, để lộ tâm nóng khi giáp mở.
    const latch = new Carving();
    disc(latch, coal, 0.209, 0.057, [0, 0, 0], 12);
    disc(latch, worn, 0.142, 0.057, [0, 0, 0.035], 6);
    disc(latch, black, 0.078, 0.026, [0, 0, 0.055], 6);
    const cap = latch.mesh();
    cap.position.z = 0.239;
    const fan = joint([0, 0, 0], rotor.mesh(), cap);
    fan.userData.cap = cap;
    // Mặt trong buồng đốt chuyển từ vàng trắng ở tâm sang đỏ sẫm ở vành.
    const flame = fire.mesh(vents);
    vents.vertexColors = true;
    const { position, color } = flame.geometry.attributes;
    for (let j = 0; j < position.count; j++) {
      const radius = Math.hypot(position.getX(j), position.getY(j));
      color.setXYZ(j, 2.25 - 2.04 * radius, 2.55 * (1 - radius) ** 2, 1 - radius);
    }
    const housing = joint([k * 1.76, 3.81, -1.24], rim.mesh(), fan, flame);
    housing.rotation.set(-0.17, k * (Math.PI / 2 + 0.38), 0, 'YXZ');
    housing.userData.fan = fan;
    return housing;
  });

  // Hộp sọ nêm, gò má gồ, mắt nằm trong hốc dưới chân mày. Mặt nạ ghép vòng thép.
  const mask = new Carving(), iris = new Carving();
  mask.sweep(hide, [[0, 0.17, 0.61, 0.88], [0, 0.075, -0.25, 1.21, 1.25], [0, -0.02, -0.87, 1.12, 1.07],
    [0, -0.17, -1.38, 0.79, 0.77], [0, -0.43, -1.79, 0.62, 0.61]], X, 18, 3, 0.063);
  sphere(mask, coal, [0, -0.81, -1], [0.78, 0.405, 0.82]);
  for (const k of [-1, 1]) {
    sphere(mask, sinew, [k * 0.72, -0.2, -0.79], [0.49, 0.54, 0.59], 0.27 * k);
    sphere(mask, black, [k * 0.61, 0.265, -1.38], [0.31, 0.185, 0.128], k * 0.41);
    sphere(iris, 0xffffff, [k * 0.636, 0.243, -1.474], [0.157, 0.088, 0.077], k * 0.34);
    sphere(mask, black, [k * 0.638, 0.243, -1.546], [0.029, 0.065, 0.018]);
    mask.sweep(hide, [[k * 0.12, 0.26, -1.51, 0.115], [k * 0.46, 0.388, -1.49, 0.164],
      [k * 0.81, 0.56, -1.29, 0.22], [k * 1.19, 0.88, -0.91, 0.17], [k * 1.37, 1.19, -0.54, 0.012]], Y, 10, 3, 0.16);
    mask.scale(rock, [k * 0.21, 0.239, -1.59], [k * 1.08, 0.49, 0.33], [0, 0.17, -1], 0.19, 0.134);
    mask.sweep(worn, [[k * 0.29, 0.22, -1.62, 0.024], [k * 0.67, 0.369, -1.568, 0.034],
      [k * 0.89, 0.487, -1.49, 0.023], [k * 1.24, 0.724, -1.39, 0.005]], Y);
    mask.sweep(hide, [[k * 0.33, 0.17, -1.46, 0.055], [k * 0.65, 0.12, -1.425, 0.087], [k * 0.93, 0.234, -1.17, 0.126], [k * 1.19, 0.53, -0.89, 0.02]], Y);
    for (let i = 0; i < 3; i++) {
      const y = 0.08 - i * 0.136;
      mask.sweep(i === 0 ? sinew : hide, [[k * 0.41, y, -1.44, 0.055], [k * 0.78, y - 0.07, -1.36, 0.077],
        [k * 1.09, y, -1.08, 0.088], [k * 1.32, y + 0.09, -0.51, 0.01]], Y, 7, 3, 0.11);
      slab(mask, [k * (0.53 + i * 0.17), 0.76 - i * 0.23, -1.27 + i * 0.26],
        [k * 0.78, 0.52 - 0.21 * i, 0.83], [k * 0.64, 0.67, -0.41], 0.53, 0.117, 45 + i);
    }
    // Đế nanh có đai và bu lông. Sọc cảnh báo chạy theo đường cong của nanh.
    for (const [x, r, h, c] of [[0.77, 0.47, 0.36, iron], [0.64, 0.49, 0.1, rust], [0.951, 0.432, 0.075, worn]]) {
      mask.add(new THREE.CylinderGeometry(r, r, h, 20).rotateZ(Math.PI / 2).translate(k * x, -0.51, -1.51), c);
    }
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      mask.add(new THREE.CylinderGeometry(0.041, 0.041, 0.085, 6).rotateZ(Math.PI / 2).translate(k * 0.99, -0.51 + Math.cos(a) * 0.376, -1.51 + Math.sin(a) * 0.376), rust);
    }
    mask.sweep((t) => t > 0.62 ? 0xb7ac97 : Math.floor(t * 11) % 2 === 0 ? black : ochre,
      [[k * 0.87, -0.51, -1.51, 0.37], [k * 1.19, -0.46, -1.64, 0.364], [k * 1.56, -0.235, -1.77, 0.31],
        [k * 1.76, 0.19, -1.86, 0.246], [k * 1.72, 0.735, -1.89, 0.14], [k * 1.43, 1.26, -1.81, 0.008]], Y, 14, 7, 0.047);
    mask.sweep(worn, [[k * 0.82, -0.26, -1.81, 0.054], [k * 0.73, -0.57, -1.95, 0.063], [k * 0.51, -0.86, -2.02, 0.047]], X);
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.32 + i * 0.252, z = -1.61 + i * 0.28;
    slab(mask, [0, y, z], [0, 0.495, 0.585], [0, 0.66, -0.77], 0.51 + i * 0.18, 0.135, i + 30);
  }
  for (const [x, y, z, w, len] of [[0, 3.67, -2.78, 0.87, 0.74], [-0.64, 3.65, -2.47, 0.91, 0.82], [0.64, 3.65, -2.47, 0.91, 0.82]]) {
    slab(shell, [x, y, z], [x * 0.48, len, 1.02], [x * 0.42, 0.65, -0.56], w, 0.18, 68 + x);
  }
  // Cầu mũi bọc thép, vạch xước nổi tiếp nối sống trán.
  for (let j = 0; j < 3; j++) {
    const z = -1.96 + 0.16 * j, y = -0.015 + j * 0.057;
    mask.sweep(j === 1 ? iron : coal, [[-0.57, y, z, 0.035], [-0.36, y + 0.183, z, 0.065],
      [0, y + 0.26, z, 0.078], [0.36, y + 0.183, z, 0.065], [0.57, y, z, 0.035]], Y);
  }
  const muzzleY = -0.48;
  disc(mask, iron, 0.675, 0.74, [0, muzzleY, -1.68], 28);
  for (const [z, r, t, c] of [[-1.39, 0.7, 0.069, worn], [-1.57, 0.69, 0.039, coal], [-1.71, 0.68, 0.035, rust],
    [-1.94, 0.675, 0.072, coal], [-2.04, 0.632, 0.069, worn], [-2.07, 0.479, 0.037, rust]]) mask.ring(c, r, t, [0, muzzleY, z]);
  disc(mask, coal, 0.61, 0.065, [0, muzzleY, -2.035]);
  disc(mask, black, 0.465, 0.025, [0, muzzleY, -2.075]);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.124, h = 2 * Math.sqrt(0.455 ** 2 - x * x);
    mask.add(new THREE.BoxGeometry(0.056, h, 0.086).translate(x, muzzleY, -2.128), i % 2 ? 0x98703e : 0xb38543);
  }
  mask.add(new THREE.BoxGeometry(0.9, 0.086, 0.095).translate(0, muzzleY - 0.11, -2.163), iron);
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12, x = 0.558 * Math.cos(a), y = muzzleY + 0.558 * Math.sin(a);
    disc(mask, worn, 0.045, 0.065, [x, y, -2.096], 6);
  }
  const head = joint([0, 2.75, -2.1], mask.mesh(), iris.mesh(eyes));

  // Chân nổi cơ, khớp gối dưới giáp vai, móng chẻ đôi.
  const legs = [[-1.12, -1.36], [1.12, -1.36], [-1.01, 2.28], [1.01, 2.28]].map(([x, z], i) => {
    const k = Math.sign(x), front = i < 2, shin = new Carving(), knee = front ? 0.16 : 0.42;
    shin.sweep(hide, [[0, 0.77, 0, 0.32], [k * 0.07, 0.04, 0, 0.73, 0.78],
      [k * 0.19, -0.64, knee, 0.58, 0.59], [k * 0.23, -1.12, knee, 0.47],
      [k * 0.22, -1.7, -0.04, 0.42], [k * 0.19, -2.17, -0.16, 0.39]], X, 12, 3, 0.082);
    for (let n = -1; n <= 1; n++) {
      const b = n * 0.73, dx = k * Math.cos(b), dz = Math.sin(b);
      shin.sweep(sinew, [[k * 0.41, 0.47, dz * 0.66, 0.23], [dx * 0.59 + k * 0.11, -0.14, dz * 0.67, 0.196],
        [dx * 0.54 + k * 0.19, -0.56, knee + dz * 0.47, 0.123], [k * 0.47, -1.12, knee, 0.02]], X, 8, 3, 0.18);
    }
    for (let j = 0; j < 4; j++) for (const n of [-1, 0, 1]) {
      const y = -0.45 - j * 0.383, a = 1.02 * n, dx = Math.sin(a), dz = -Math.cos(a), r = 0.51 - j * 0.044;
      slab(shin, [k * 0.18 + r * dx, y, knee * (1 - j * 0.38) + r * dz], [dx * 0.135, -0.62, dz * 0.16 - 0.09],
        [dx, 0, dz], 0.62 - j * 0.053, 0.101, 22 * i + j * 4 + n);
    }
    for (const n of [-1, 1]) {
      const hoof = new THREE.CylinderGeometry(0.52, 1, 0.48, 8);
      shin.add(hoof.scale(0.271, 1, 0.522).rotateY(-n * 0.08).translate(k * 0.18 + n * 0.241, -2.21, -0.245), 0x423733);
    }
    return joint([x, 2.45, z], shin.mesh());
  });
  const body = root(shell.mesh(), heat.mesh(ember), ...plates, ...fans, head);
  return { root: root(body, ...legs), body, head, legs, plates, fans, eyes, vents, ember };
}

// ───────────────────────── Liêm Triều ─────────────────────────

export interface ShrimpModel { root: THREE.Group; body: THREE.Group; torso: THREE.Group; arms: THREE.Group[]; sickles: THREE.Group[]; legs: THREE.Group[]; gills: THREE.Group[]; tail: THREE.Group; feelers: THREE.Group[]; gillGlow: Glow; eyes: Glow }
export function shrimpModel(): ShrimpModel {
  const TEAL = 0x2f7f80, PURP = 0x5a3a78, IVORY = 0xe6dcc4, BELLY = 0x7a4a3c, gillGlow = glow(0x2ee6d6), eyes = glow(0xb04aff);
  const irid = (i: number) => [TEAL, 0x2b6a74, PURP, 0x3a8a78][Math.floor(hash(i, 5) * 4)];
  const s = new Sculpt();
  for (let i = 0; i < 9; i++) { const t = i / 8, w = 1.32 - t * 0.55, z = 0.1 + i * 0.86, y = 1.75 - t * 0.55 + Math.sin(t * 3) * 0.12; s.lump(irid(i), [0, y, z], [w, 0.95 - t * 0.3, 0.66], undefined, 0.05, 2); s.add(new THREE.TorusGeometry(w * 0.97, 0.09, 6, 16, Math.PI), irid(i + 20), [0, y + 0.06, z + 0.42], [0.18, 0, 0], [1, 0.95 - t * 0.2, 1]); for (const k of [-1, 1]) s.shard(PURP, 0.42, 0.5, 0.08, [k * w * 0.92, y - 0.35, z + 0.1], [Math.PI, 0, k * 0.5]); }
  const tail = joint([0, 1.1, 7.5], (() => { const t = new Sculpt(); for (let i = -3; i <= 3; i++) t.shard(i % 2 ? TEAL : 0x8a4a8a, 0.8, 1.9 - Math.abs(i) * 0.14, 0.07, [i * 0.16, 0, 0], [1.35, i * 0.3, 0]); return t.mesh(matte('wet')); })());
  // Thân trên dựng đứng, bụng nâu đỏ
  const t = new Sculpt().tube([[0, -0.3, 0.4], [0, 0.9, -0.4], [0, 2.2, -1.1], [0, 3.1, -1.7]], 1.15, 0.55, TEAL, 10, 0.95);
  for (let i = 0; i < 6; i++) { const y = 0.1 + i * 0.52, z = -0.95 - i * 0.24; t.shard(i % 2 ? BELLY : 0x8f5a48, 1.05 - i * 0.07, 0.8, 0.12, [0, y + 0.55, z - 0.06], [Math.PI + 0.35, 0, 0]); for (const k of [-1, 1]) { t.shard(irid(i + 40), 0.95, 1.05, 0.12, [k * (0.98 - i * 0.05), y + 0.1, z + 0.75], [0.4, k * 0.9, k * -0.5]); t.tube([[k * 0.8, y + 0.4, z + 1.2], [k * 1.05, y + 0.8, z + 1.5]], 0.09, 0.015, IVORY, 5); } }
  // Đầu
  t.lump(TEAL, [0, 3.45, -1.75], [0.72, 0.66, 0.78], undefined, 0.08, 2).shard(PURP, 1.2, 1.1, 0.16, [0, 3.5, -1.2], [0.7, 0, 0]);
  for (const k of [-1, 1]) { t.tube([[k * 0.35, 3.75, -2.1], [k * 0.66, 4.0, -2.35]], 0.12, 0.1, PURP, 6); for (let i = 0; i < 3; i++) t.tube([[k * (0.2 + i * 0.16), 3.1, -2.3], [k * (0.26 + i * 0.16), 2.75, -2.55 + i * 0.1], [k * 0.12, 2.5 - i * 0.1, -2.45]], 0.09, 0.015, i ? IVORY : BELLY, 5); }
  const e = new Sculpt(); for (const k of [-1, 1]) e.lump(0xffffff, [k * 0.8, 4.12, -2.45], [0.26, 0.26, 0.26], undefined, 0.02, 2);
  const feelers = both((k) => joint([k * 0.3, 4.0, -2.1], new Sculpt().tube([[0, 0, 0], [k * 1.2, 1.5, 0.1], [k * 3.2, 2.0, 1.2], [k * 5.4, 0.9, 2.6]], 0.1, 0.02, (q) => (Math.floor(q * 22) % 2 ? 0xb8402e : IVORY), 6).mesh(matte('skin'))));
  // Mang: ba lá mỗi bên, viền sẫm, gân sáng
  const gills = both((k) => {
    const g = new Sculpt(), rim = new Sculpt();
    for (let i = 0; i < 3; i++) { const y = 0.55 - i * 0.6, p: XYZ[] = [[0, y, 0], [k * 0.75, y + 0.42, 0.45], [k * 1.35, y + 0.26, 1.35]]; g.tube(p, 0.12, 0.02, 0xffffff, 8, 0.36, 0.12); rim.tube(p.map(([a, b, c]) => [a, b + 0.27, c + 0.02] as XYZ), 0.05, 0.02, 0x3a5a5a, 5, 0.07); }
    return joint([k * 1.05, 1.95, -0.9], g.mesh(gillGlow), rim.mesh(matte('wet')));
  });
  const arms: THREE.Group[] = [], sickles: THREE.Group[] = [];
  for (const k of [-1, 1]) {
    const S = new Sculpt().lump(TEAL, [0, 0, 0], [0.34, 0.4, 0.34]);
    S.tube([[0, 0, 0], [k * 0.12, -0.3, -0.9], [k * 0.1, -1.6, -1.65], [0, -3.4, -1.75]], 0.34, 0.03, (q) => (q < 0.3 ? TEAL : q < 0.42 ? 0x7a5a8a : IVORY), 8, 0.3, 0.5);
    for (let i = 0; i < 7; i++) { const q = 0.18 + i * 0.1; S.tube([[k * 0.1, -0.5 - q * 2.6, -1.0 - Math.min(0.55, q * 1.1)], [k * 0.06, -0.62 - q * 2.6, -0.62 - Math.min(0.5, q)]], 0.09, 0.012, 0xb8a07c, 5); }
    const sick = joint([k * 1.35, 1.15, -1.5], S.mesh(matte('wet')));
    const arm = joint([k * 0.95, 1.8, -1.1], new Sculpt().lump(PURP, [0, 0, 0], [0.42, 0.42, 0.42]).tube([[0, 0, 0], [k * 0.7, 0.5, -0.7], [k * 1.35, 1.15, -1.5]], 0.36, 0.3, TEAL, 8, 0.42).shard(irid(k + 9), 0.6, 1.3, 0.1, [k * 0.5, 0.5, -0.5], [-1.0, k * -0.8, 0]).mesh(matte('wet')), sick);
    arms.push(arm); sickles.push(sick);
  }
  const torso = joint([0, 1.7, 0], t.mesh(matte('wet')), e.mesh(eyes), ...feelers, ...gills, ...arms);
  const legs: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const f = (i - 1) * 0.8, l = new Sculpt().tube([[0, 0, 0], [k * 1.1, 0.75, f * 0.5], [k * 1.75, -0.2, f], [k * 2.0, -1.75, f * 1.25]], 0.3, 0.04, (q) => (q > 0.8 ? 0x5a3a30 : irid(i + 60)), 7, 0.22); for (let q = 0; q < 4; q++) l.tube([[k * (1.35 + q * 0.16), 0.45 - q * 0.42, f * 0.7], [k * (1.62 + q * 0.16), 0.52 - q * 0.42, f * 0.7]], 0.06, 0.01, 0xb8a07c, 4); legs.push(joint([k * 0.95, 1.75, 0.3 + i * 1.0], l.mesh(matte('wet')))); }
  const body = root(s.mesh(matte('wet')), torso, tail);
  return { root: root(body, ...legs), body, torso, arms, sickles, legs, gills, tail, feelers, gillGlow, eyes };
}

// ───────────────────────── Hắc Long Địa Tâm ─────────────────────────

export interface DragonModel {
  root: THREE.Group; body: THREE.Group; head: THREE.Group; jaw: THREE.Group; halves: THREE.Group[]; core: THREE.Group; drum: THREE.Group; mane: THREE.Group;
  /** Cung nhật luân gãy khi sang pha 2, và đĩa đen của Nhật thực. */ shard: THREE.Group; eclipse: THREE.Group;
  hands: THREE.Group[]; arms: { up: THREE.Mesh; low: THREE.Mesh; elbow: THREE.Mesh }[]; neckPlate: THREE.Mesh; coil: THREE.Mesh; lava: Glow; eyes: Glow; sun: THREE.MeshBasicMaterial;
}
/** Vai trong hệ của thân: tay nối từ đây tới bàn tay trên miệng giếng. */
export const SHOULDER: XYZ = [3.1, 9.6, -0.6];
export function dragonModel(): DragonModel {
  const ink = 0x111421, basalt = 0x252a39, slate = 0x30374a, edge = 0x545a71;
  const bronze = 0x734124, gold = 0xb27c44, gilt = 0xffca7e, horn = 0xf2d7ab;
  const lava = glow(0xff330b), eyes = glow(0xfff4df);
  const Carving = armorCarving('hac-long');
  // Tâm thân uốn chữ S. Vảy và vết rạn cùng lấy mẫu trên mặt thân để không lơ lửng.
  const hide = new Carving(), cracks = new Carving(), throat = new Carving(), underPlate = new Carving();
  const weakLight = glow(0xffac42, 2.6);
  const spine: Knot[] = [
    [-3, -7, 2, 2.9], [-1.55, -2, 0.9, 2.85], [-0.6, 1.6, 0.6, 2.65],
    [0, 4.5, 0.32, 2.45], [0, 7, 0.18, 3.07, 2.68], [0, 9.3, 0.25, 3.38, 2.33],
    [0.36, 11.1, 0.62, 2.13, 1.92], [0.6, 12.9, -0.14, 1.64],
    [0.16, 14.45, -1.48, 1.52], [0, 15.3, -2.92, 1.22],
  ];
  hide.sweep(ink, spine, X, 22, 4);
  function surface(y: number, a: number, extra = 0): XYZ {
    let j = 1;
    while (j < spine.length - 1 && spine[j][1] < y) j++;
    const p = spine[j - 1], q = spine[j], t = (y - p[1]) / (q[1] - p[1]);
    const mix = (i: number) => (p[i] ?? p[3]) * (1 - t) + (q[i] ?? q[3]) * t;
    return [mix(0) + Math.sin(a) * (mix(3) + extra), y, mix(2) - Math.cos(a) * (mix(4) + extra)];
  }
  for (let row = 0; row < 19; row++) {
    const y = 14.65 - row * 0.94, n = y > 11 ? 11 : 16;
    for (let i = 0; i < n; i++) {
      const a = tau * (i + (row % 2) * 0.5) / n, ca = Math.cos(a), sa = Math.sin(a);
      if (ca > 0.84 && y > 0) continue;
      const height = 1.42 + 0.45 * hash(row, i), p = surface(y, a), q = surface(y - height, a + 0.08 * sa, 0.26);
      hide.scale(hash(i, row, 5) < 0.45 ? basalt : slate, p, [q[0] - p[0], -height, q[2] - p[2]], [sa, 0, -ca], y > 11 ? 0.71 : 0.91, 0.25);
    }
  }
  for (let i = 0; i < 15; i++) {
    const y = 14.3 - i * 0.94;
    if (y > 5 && y < 9) continue;
    const [x, , z] = surface(y, 0), [bx, , bz] = surface(y - 1.15, 0), w = y > 11 ? 1.17 : 1.6;
    hide.scale(0x99776a, [x, y, z + 0.12], [bx - x, -1.56, bz - z - 0.14], [0, 0, -1], w, 0.19);
    if (y > 11) {
      throat.scale(gold, [x, y, z - 0.1], [bx - x, -1.44, bz - z - 0.29], [0, 0, -1], 1.05, 0.17);
      underPlate.scale(0xffffff, [x, y, z - 0.1], [bx - x, -1.38, bz - z - 0.27], [0, 0, -1], 0.72, 0.17);
    }
  }
  for (const k of [-1, 1]) {
    for (const [top, a, rows] of [[13.4, 1.1, 13], [10.1, 0.73, 17], [6.3, 1.52, 15], [4.7, 0.5, 12]]) {
      const path: Knot[] = [];
      for (let i = 0; i < rows; i++) {
        const y = top - 0.45 * i, angle = (a + Math.sin(i * 0.72) * 0.17 + hash(i, top) * 0.16) * k;
        const p = surface(y, angle, 0.38);
        path.push([...p, i === 0 || i === rows - 1 ? 0.005 : 0.024 + hash(i, 3) * 0.047]);
        if (i % 5 === 2) cracks.sweep(0xffffff, [[...p, 0.034], [...surface(y - 0.15, angle + k * 0.21, 0.39), 0.024], [...surface(y - 0.52, angle + k * 0.3, 0.46), 0.002]], X, 4, 1);
      }
      cracks.sweep(0xffffff, path, X, 5, 1);
    }
    for (let i = 0; i < 7; i++) {
      const x = 1.48 + i * 0.35, z = -1.2 + (i % 3) * 0.62;
      hide.sweep(i % 2 ? slate : basalt, [[k * x, 8.9, z, 0.81], [k * (x + 0.4), 10.13, z, 0.66], [k * (x + 0.95), 10.88 + hash(i, 2), z + 0.64, 0.02]], X, 8, 3, 0.14);
    }
  }

  // Mặt rồng nhìn về −Z. Trục mõm thoải xuống, gò má và cung mày hất ngược về gốc gạc.
  const skull = new Carving(), lower = new Carving(), hair = new Carving(), pupils = new Carving(), veins = new Carving();
  skull.sweep(basalt, [[0, 0.3, 0.94, 0.12], [0, 0.35, 0, 1.51, 1.48], [0, 0.46, -1.2, 1.45, 1.24],
    [0, 0.43, -2.06, 0.93, 0.7], [0, 0.19, -2.84, 0.84, 0.5], [0, 0.17, -3.44, 0.94, 0.51],
    [0, 0.18, -3.85, 0.51, 0.35], [0, 0.18, -3.94, 0.01]], X, 18, 4);
  skull.sweep(0x441c23, [[0, -0.46, -0.45, 0.72], [0, -0.17, -1.52, 0.92, 0.36],
    [0, -0.29, -3.16, 0.82, 0.14], [0, -0.24, -3.72, 0.06]], X, 12);
  for (let i = 0; i < 5; i++) {
    const z = -3.49 + i * 0.51, y = [0.54, 0.57, 0.72, 1.1, 1.45][i];
    skull.sweep(i === 4 ? bronze : slate, [[0, y - 0.12, z - 0.28, 0.04], [0, y + 0.04, z, 0.32 + i * 0.07, 0.22],
      [0, y + 0.19 + 0.04 * i, z + 0.35, 0.22, 0.21], [0, y + 0.27 + i * 0.14, z + 0.68, 0.01]], X, 8, 2, 0.17);
  }
  lower.sweep(basalt, [[0, 0, 0.35, 0.5], [0, -0.07, -0.33, 1.04, 0.54], [0, -0.27, -1.37, 0.85, 0.31],
    [0, -0.27, -2.36, 0.77, 0.35], [0, -0.16, -2.73, 0.57, 0.27], [0, -0.1, -2.85, 0.02]], X, 14);
  lower.sweep(0x97383a, [[0, 0.13, 0, 0.52], [0, 0.12, -1.16, 0.68, 0.19], [0, 0.07, -2.27, 0.47, 0.12], [0, -0.06, -2.57, 0.01]]);
  for (const k of [-1, 1]) {
    // Hốc mắt xếch, viền vàng chạy từ khóe mắt lên tận gò mày.
    const face = (c: number, points: Knot[], side: XYZ = Y, n = 8, flute = 0) =>
      skull.sweep(c, points.map(([x, y, z, w, h]) => [x * k, y, z, w, h]), side, n, 3, flute);
    face(0x090912, [[0.33, 0.5, -2.49, 0.02], [0.86, 0.68, -2.02, 0.36, 0.205], [1.32, 1.02, -1.53, 0.19], [1.62, 1.27, -1.03, 0.02]]);
    pupils.sweep(0xffffff, [[k * 0.43, 0.51, -2.5, 0.01], [k * 0.88, 0.665, -2.24, 0.137, 0.145],
      [k * 1.18, 0.83, -1.975, 0.121, 0.119], [k * 1.43, 1.03, -1.61, 0.006]], Y, 10);
    face(gold, [[0.34, 0.55, -2.54, 0.02], [0.85, 0.89, -2.2, 0.16, 0.23], [1.35, 1.21, -1.76, 0.25, 0.22],
      [1.78, 1.45, -1.09, 0.15], [2.12, 1.94, -0.52, 0.005]], Y, 10, 0.2);
    face(gilt, [[0.45, 0.54, -2.57, 0.01], [0.95, 0.86, -2.31, 0.043], [1.46, 1.15, -1.77, 0.054], [2, 1.77, -0.7, 0.01]]);
    face(slate, [[0.42, 0.85, -2.22, 0.07], [0.71, 1.37, -1.72, 0.39, 0.32], [1.16, 1.72, -1.1, 0.32], [1.52, 2.43, -0.73, 0.01]], X, 8, 0.2);
    face(edge, [[0.49, 0.49, -2.42, 0.02], [1.02, 0.44, -2.04, 0.15, 0.23], [1.56, 0.65, -1.58, 0.25], [2.18, 1.14, -0.96, 0.01]], Y, 8, 0.19);
    for (let i = 0; i < 4; i++) {
      const y = 0.38 - i * 0.31;
      face(i % 2 ? slate : basalt, [[0.69, y, -2.37 + 0.24 * i, 0.12], [1.24, y - 0.06, -1.72 + 0.21 * i, 0.33],
        [1.66, y + 0.12, -1.18 + 0.21 * i, 0.34], [2.31 - 0.11 * i, y + 0.64 - i * 0.18, -0.45 + i * 0.25, 0.01]], Y, 8, 0.22);
    }
    veins.sweep(0xffffff, [[k * 0.89, 0.15, -2.32, 0.008], [k * 1.26, 0.05, -2.01, 0.022], [k * 1.35, -0.14, -1.84, 0.028], [k * 1.81, 0, -1.26, 0.006]], Y, 5, 1);
    // Lỗ mũi lõm hướng về trước, đường môi kéo đến chân râu.
    face(gold, [[0.22, 0.22, -3.9, 0.014], [0.34, 0.51, -3.82, 0.052], [0.63, 0.49, -3.65, 0.06], [0.78, 0.15, -3.53, 0.03]]);
    skull.add(new THREE.SphereGeometry(1, 12, 8).scale(0.215, 0.151, 0.062).rotateY(-k * 0.53).translate(k * 0.48, 0.32, -3.776), 0x060611);
    face(gold, [[0, -0.1, -3.85, 0.024], [0.75, -0.16, -3.54, 0.081], [0.89, -0.06, -2.88, 0.088], [1.12, -0.17, -1.81, 0.11], [1.69, 0.14, -0.97, 0.01]]);
    for (let i = 0; i < 9; i++) {
      const z = -1.57 - i * 0.263, x = (0.87 - 0.025 * i - Math.max(0, i - 6) * 0.13) * k;
      const len = i === 6 ? 0.92 : i === 2 ? 0.63 : 0.34 + hash(i, 2) * 0.17;
      skull.sweep(horn, [[x, -0.13, z, len * 0.23], [x * 1.04, -0.28 - len * 0.3, z - 0.04, len * 0.16], [x * 0.96, -0.25 - len, z + 0.13, 0.006]], X, 7, 2);
      const lx = x * 0.87, lz = z + 0.9, tip = i === 7 ? 0.65 : 0.27 + hash(i, 0) * 0.12;
      lower.sweep(horn, [[lx, -0.09, lz, 0.109], [lx * 1.09, 0.13, lz - 0.04, 0.082], [lx, tip, lz + 0.055, 0.005]], X, 7, 2);
    }
    for (let i = 0; i < 2; i++) {
      const d = i * 0.4;
      face(i ? gold : gilt, [[0.67, 0.035 - d * 0.35, -3.49, 0.064], [1.48, 0.18 - d * 0.89, -4.01, 0.046],
        [2.69, 0.06 - d, -4.12 + d, 0.042], [3.92, -0.72 - d * 1.7, -3.85 + d, 0.034],
        [5.28 + d, -1.5 - d * 2.14, -3.64, 0.031], [6.41, -1.42 - d * 3, -3.32, 0.023], [7.14, -1.88 - d * 4, -3.12, 0.002]], Y, 6);
    }
    // Nẹp mắt rồng và các phiến vảy nhỏ ôm sống mũi.
    face(bronze, [[0.54, 0.83, -2.38, 0.055], [0.96, 1.05, -2.04, 0.13], [1.47, 1.47, -1.41, 0.135], [1.57, 1.86, -1.12, 0.008]]);
    face(gilt, [[0.51, 0.78, -2.42, 0.018], [0.86, 1.02, -2.2, 0.04], [1.42, 1.49, -1.57, 0.025], [1.57, 1.86, -1.12, 0.004]]);
    for (let i = 0; i < 3; i++) {
      const z = -3.37 + i * 0.31;
      skull.scale(i === 2 ? basalt : slate, [k * 0.39, 0.56, z], [0.53 * k, -0.31, 0.53], [k * 0.7, 0.72, -0.15], 0.23, 0.105);
    }
    // Gạc đồng có sống xoắn, tách nhánh dần về sau.
    face(bronze, [[0.75, 1.03, -0.97, 0.54], [1.24, 1.97, -0.54, 0.45], [2.29, 2.76, 0.27, 0.35],
      [3.24, 3.1, 1, 0.25], [3.69, 3.87, 1.58, 0.18], [4.46, 4.4, 2.17, 0.11], [4.69, 5.01, 2.6, 0.009]], Y, 14, 0.28);
    face(gold, [[0.61, 1.22, -1.31, 0.012], [1.05, 2.07, -0.86, 0.092], [1.97, 2.77, -0.27, 0.06], [2.89, 3.12, 0.53, 0.049], [3.44, 3.5, 1.08, 0.01]]);
    face(gilt, [[0.95, 1.34, -1.23, 0.03], [1.58, 2.02, -0.64, 0.079], [2.35, 2.59, 0.02, 0.055], [3.28, 3.01, 0.78, 0.036], [3.69, 3.86, 1.39, 0.008]]);
    face(bronze, [[1.73, 2.42, -0.13, 0.29], [1.69, 3.17, -0.16, 0.18], [1.31, 3.72, -0.23, 0.1], [1.36, 4.36, -0.48, 0.006]], X, 10, 0.16);
    face(gold, [[1.68, 3.01, -0.15, 0.16], [2.01, 3.56, -0.09, 0.1], [2.09, 3.97, -0.29, 0.007]]);
    face(gold, [[2.64, 2.91, 0.6, 0.27], [3.56, 2.68, 0.86, 0.19], [4.46, 2.83, 0.81, 0.13], [5.18, 3.37, 1.36, 0.009]], Y, 10, 0.18);
    face(gold, [[4.05, 2.78, 0.85, 0.14], [4.31, 3.13, 0.72, 0.095], [4.33, 3.64, 0.68, 0.006]]);
    face(bronze, [[3.69, 3.84, 1.61, 0.16], [3.3, 4.39, 1.49, 0.12], [3.36, 5.18, 1.24, 0.006]]);
    // Bờm bạc: từng lớp lọn dẹt có rãnh dọc, đổi độ cong từ đỉnh đầu tới mép hàm.
    for (let i = 0; i < 24; i++) {
      const a = (i % 12) * 0.22, x = Math.sin(a) * k, y = Math.cos(a), layer = i < 12 ? 1 : 0.74;
      const length = 3 + 2.66 * hash(i, 7), w = 0.35 + hash(i, 8) * 0.23, curl = hash(i, 12) - 0.5;
      const c = [0xaebad0, 0x687a95, 0xe6eaf4, 0xc8ccdc][i % 4];
      hair.sweep(c, [[x * 1.02, 0.54 + y * 1.05, -1.07 + hash(i, 3), 0.17],
        [x * 1.94 * layer, 0.48 + y * 1.87 * layer, 0.05, w, 0.37],
        [x * 2.58 * layer, 0.42 + y * 2.45 * layer + curl, length * 0.24, w, 0.29],
        [x * 3.34 * layer, y * 2.69 * layer + curl - 0.2, length * 0.57, w * 0.74, 0.22],
        [x * 3.83 * layer, y * 2.83 * layer - 0.66 + curl * 2, length * 0.82, w * 0.38, 0.14],
        [x * (4.98 + curl) * layer, y * 3.16 * layer - 0.23 + curl * 2.3, length, 0.005]], [k * y, -Math.sin(a), 0], 10, 2, 0.26);
      if (i < 12) hair.sweep(0xe4ecff, [[x, 0.51 + y, -0.9, 0.042], [x * 2.13, 0.57 + 2.18 * y, -0.13, 0.086],
        [x * 2.99, 0.54 + y * 2.73 + curl, length * 0.22, 0.076], [x * 3.51, y * 2.87 + curl - 0.18, length * 0.49, 0.053],
        [x * 4.16, y * 3.08 - 0.7 + curl * 2, length * 0.75, 0.025], [x * (5.12 + curl), y * 3.24 + 2.1 * curl, length, 0.002]], Y, 4, 2);
    }
    for (let i = 0; i < 6; i++) {
      const x = k * (0.09 + 0.117 * i), h = 2.22 - i * 0.19;
      lower.sweep(i % 2 ? 0xd2d5df : 0x9ba9bd, [[x, -0.33, -2.46 + 0.1 * i, 0.16], [x * 1.25, -0.78, -2.61 + i * 0.12, 0.21],
        [x * 1.49, -h * 0.79, -2.33 + 0.11 * i, 0.14], [x * 1.8, -h, -2.56 + 0.08 * i, 0.003]], X, 8, 3, 0.19);
    }
  }
  const jaw = joint([0, -0.38, -0.92], lower.mesh()), mane = joint([0, 0, 0], hair.mesh());
  const head = joint([0, 15.28, -2.36], skull.mesh(), pupils.mesh(eyes), veins.mesh(lava), jaw, mane);

  // Đĩa mặt trời nằm sau chốt. Phóng phần tâm của mặt trống để sao 14 cánh đọc được từ xa.
  const socket = new Carving();
  socket.add(new THREE.CylinderGeometry(1.84, 1.92, 0.93, 40).rotateX(Math.PI / 2).translate(0, 7, -2.62), bronze);
  for (const [r, w, c] of [[1.33, 0.085, gilt], [1.59, 0.12, bronze], [1.75, 0.055, gold]]) socket.ring(c, r, w, [0, 7, -3.18], 48);
  for (let i = 0; i < 18; i++) {
    const a = tau * i / 18, x = Math.cos(a), y = Math.sin(a);
    socket.add(new THREE.BoxGeometry(0.46, 0.25, 0.36).rotateZ(a).translate(x * 1.85, 7 + y * 1.85, -3.07), gold);
    socket.scale(gold, [x * 1.75, 7 + y * 1.75, -3.16], [x * 0.77, y * 0.77, 0.12], [0, 0, -1], 0.21, 0.13);
  }
  const sun = new THREE.MeshBasicMaterial({ map: drumFace(), fog: false });
  sun.name = 'light';
  // Giữ nét khắc tối quanh ngôi sao khi có hiệu ứng quầng sáng.
  sun.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 relief = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= relief * mix(vec3(0.22), relief, 0.78);
    `);
  };
  const discGeo = new THREE.CircleGeometry(1.27, 56), uv = discGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.22 + uv.getX(i) * 0.56, 0.22 + uv.getY(i) * 0.56);
  const disc = new THREE.Mesh(discGeo, sun);
  disc.rotation.y = Math.PI;
  disc.userData.noBulletHoles = true;
  const core = joint([0, 7, -3.2], disc);

  // Hai lá chắn ngọc ôm cong lồng ngực. Gân đồng lồng nhau, mây cuộn và khuyên tời.
  const halves = both((k) => {
    const plate = new Carving();
    const contour = new THREE.Shape();
    contour.moveTo(0.12, 0);
    contour.bezierCurveTo(0.08, 1.49, 1.55, 1.93, 0.87, 3.62);
    contour.bezierCurveTo(2.23, 2.91, 3.59, 1.74, 3.8, 0.37);
    contour.lineTo(3.45, 0.51);
    contour.bezierCurveTo(3.51, -1.13, 2.28, -1.77, 1.12, -3.54);
    contour.bezierCurveTo(1.35, -1.83, 0.08, -1.38, 0.12, 0);
    const jade = new THREE.ExtrudeGeometry(contour, { depth: 0.26, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 2, curveSegments: 10 });
    const bend = (x: number) => x * x * 0.086;
    const pos = jade.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + bend(pos.getX(i)));
    plate.add(jade, 0x214442);
    const border = contour.getPoints(9);
    for (const [s, r, c, z] of [[1, 0.133, bronze, -0.08], [1, 0.046, gilt, -0.207], [0.9, 0.05, gold, -0.118]]) {
      plate.sweep(c, border.map((p) => {
        const x = 1.72 + (p.x - 1.72) * s;
        return [x, p.y * s, bend(x) + z, r];
      }), X, 6, 1);
    }
    for (const [x, y, r, sign] of [[2.22, 1.02, 0.48, 1], [2.88, 0.6, 0.32, 1], [2.21, -0.99, 0.45, -1], [1.69, -1.69, 0.29, -1]]) {
      const spiral: Knot[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = 8.4 * i / 16, radius = r * (0.08 + i / 16), u = x + Math.cos(a) * radius;
        spiral.push([u, y + Math.sin(a) * sign * radius, bend(u) - 0.1, 0.016 + 0.048 * i / 16]);
      }
      plate.sweep(0xc89a60, spiral, X, 6, 1);
    }
    const at: XYZ = [1.56, -0.07, 0];
    plate.add(new THREE.CylinderGeometry(0.77, 0.72, 0.54, 24).rotateX(Math.PI / 2).translate(...at), bronze);
    for (const [r, w, c, z] of [[0.73, 0.085, gold, -0.23], [0.55, 0.055, gilt, -0.28], [0.39, 0.105, bronze, -0.35]]) {
      plate.ring(c, r, w, [at[0], at[1], z], 24);
    }
    plate.add(new THREE.TorusGeometry(0.3, 0.094, 8, 20).rotateY(Math.PI / 2).translate(1.56, -0.07, -0.48), gold);
    for (let i = 0; i < 14; i++) {
      const a = i * tau / 14;
      plate.add(new THREE.OctahedronGeometry(0.075).translate(at[0] + Math.cos(a) * 0.64, at[1] + Math.sin(a) * 0.64, -0.29), gilt);
    }
    const leaf = plate.mesh();
    leaf.scale.x = k;
    return joint([0, 7, -3.85], leaf);
  });

  // Vành trống vỡ có hai nẹp sáng ở mỗi mép. Lật mặt trước của cung về phía người chơi.
  const dm = new THREE.MeshStandardMaterial({ map: drumFace(), color: 0xb4a596, roughness: 0.52, metalness: 0.5, emissive: 0xffc280, emissiveMap: drumFace(), emissiveIntensity: 0.27 });
  dm.name = 'vucda-drum';
  const drum = new THREE.Group(), whole = new Carving(), shard = new THREE.Group(), shardRim = new Carving(), BREAK = 2;
  drum.position.set(0, 14.25, 2.4);
  const arcs = [[0.05, 0.79], [0.88, 1.26], [1.34, 2.33], [2.45, 3.07], [3.16, 3.81], [4.16, 4.55], [4.88, 5.66], [5.78, 6.22]];
  const inner = 5.83, outer = 8.42;
  arcs.forEach(([a, b], i) => {
    const geo = drumArc(a, b, inner, outer, 0.17);
    const faces: number[] = [];
    for (let j = 0; j < geo.attributes.position.count; j += 3) faces.push(j, j + 2, j + 1);
    geo.setIndex(faces);
    geo.computeVertexNormals();
    const depth = (i % 3) * 0.39, rims = i === BREAK ? shardRim : whole;
    const arc = new THREE.Mesh(geo, dm);
    arc.position.z = depth;
    arc.userData.noBulletHoles = true;
    arc.castShadow = true;
    (i === BREAK ? shard : drum).add(arc);
    for (const [r, w] of [[inner, 0.078], [inner + 0.19, 0.031], [outer - 0.19, 0.068]]) {
      rims.sweep(gold, Array.from({ length: 16 }, (_, j) => {
        const u = a + (b - a) * j / 15;
        return [Math.cos(u) * r, Math.sin(u) * r, depth - 0.2, w];
      }), X, 6, 1);
    }
    for (const u of [a, b]) rims.sweep(bronze, [inner, outer - 0.19].map((r) => [Math.cos(u) * r, Math.sin(u) * r, depth - 0.17, 0.085]), Y, 6, 1);
  });
  shard.add(shardRim.mesh());
  // Nhật thực: đĩa đen khép kín lòng vành, viền cháy mảnh
  const eclipse = new THREE.Group(), black = new THREE.Mesh(new THREE.CircleGeometry(5.7, 56), new THREE.MeshBasicMaterial({ color: 0x030206, side: THREE.DoubleSide, fog: false }));
  const corona = new THREE.Mesh(new THREE.RingGeometry(5.6, 5.95, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a2a).multiplyScalar(2.6), side: THREE.DoubleSide, fog: false }));
  for (const o of [black, corona]) o.userData.noBulletHoles = true;
  corona.position.z = -0.05; eclipse.add(black, corona); eclipse.position.z = -0.35; eclipse.visible = false;
  drum.add(whole.mesh(), shard, eclipse);

  // Hai đoạn tay giãn dọc +Z theo khớp khuỷu của DragonView.
  const arms = both((k) => {
    function limb(upper: boolean) {
      const shell = new Carving(), fissures = new Carving();
      const radii = upper ? [1.42, 1.51, 1.29, 1.02, 1.15] : [1.14, 1.26, 1.04, 0.8, 0.73];
      // Nặn ở kích thước khi chống tay để độ dày, độ nghiêng của vảy đúng theo mét.
      const len = upper ? 7 : 9;
      shell.sweep(ink, radii.map((r, i) => [0, 0, i * len / 4, r]), X, 12, 2);
      const radius = (u: number) => {
        const v = Math.min(3.999, Math.max(0, u * 4)), j = Math.floor(v);
        return radii[j] + (radii[j + 1] - radii[j]) * (v - j);
      };
      for (let row = 0; row < 6; row++) for (let i = 0; i < 8; i++) {
        const z = (row + hash(row, i) * 0.19) / 6, a = tau * (i + row * 0.5) / 8, x = Math.cos(a), y = Math.sin(a), r = radius(z);
        const dr = radius(z + 0.23) - r;
        shell.scale(hash(row, i) < 0.5 ? slate : basalt, [x * r, y * r, z * len], [dr * x - 0.33 * y, dr * y + 0.33 * x, len * 0.222], [x, y, 0], r * 0.62, 0.24);
      }
      for (let f = 0; f < 5; f++) {
        const points: Knot[] = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16, a = tau * f / 5 + k * (hash(i, f) * 0.32 + 0.27 * Math.sin(i * 0.71)), r = radius(t) + 0.205;
          points.push([Math.cos(a) * r, Math.sin(a) * r, t * len, 0.028 + hash(f, i) * 0.039]);
        }
        fissures.sweep(0xffffff, points, X, 4, 1);
      }
      const arm = shell.mesh(), fire = fissures.mesh(lava);
      arm.geometry.scale(1, 1, 1 / len);
      fire.geometry.scale(1, 1, 1 / len);
      arm.add(fire);
      return arm;
    }
    const jointShell = new Carving();
    jointShell.add(new THREE.IcosahedronGeometry(1.26, 1), basalt);
    for (let i = 0; i < 7; i++) {
      const a = tau * i / 7, x = Math.cos(a), z = Math.sin(a);
      jointShell.sweep(slate, [[x * 0.72, -0.7, z * 0.72, 0.54], [x, 0.42, z, 0.58], [x * 1.1 + k * 0.55, 1.14 + hash(i, 2), z * 1.1 - 0.5, 0.008]], X, 8, 2, 0.2);
    }
    return { up: limb(true), low: limb(false), elbow: jointShell.mesh() };
  });
  const hands = both((k) => {
    const palm = new Carving();
    palm.sweep(basalt, [[0, 1.97, 0.61, 0.62], [0, 1.4, 0.23, 0.85], [0, 0.92, -0.1, 1.3, 1.05], [0, 0.4, -0.15, 1.13, 0.84], [0, 0.26, -0.17, 0.1]]);
    palm.add(new THREE.CylinderGeometry(0.94, 0.99, 0.59, 20).rotateX(0.41).translate(0, 1.71, 0.48), bronze);
    for (const t of [-0.28, 0, 0.28]) palm.add(new THREE.TorusGeometry(0.98, t ? 0.072 : 0.034, 6, 24).rotateX(Math.PI / 2 + 0.41).translate(0, 1.71 + t, 0.48 + 0.41 * t), gold);
    // Bàn tay cách gờ 2 m. Bốn ngón bắc qua nẹp đồng (cao 0,73 m, rộng 0,35 m)
    // rồi móc xuống phía sân. Giữ cổ tay ở đúng gốc va chạm, không nâng cả bàn tay.
    for (let i = 0; i < 4; i++) {
      const x = i - 1.5, reach = 2.82 - Math.abs(x) * 0.085;
      palm.sweep(slate, [[x * 0.44, 0.96, -0.39, 0.46], [x * 0.76, 1.4, -1.12, 0.44],
        [x * 0.98, 1.24, -1.85, 0.33], [x, 1.16, -2.07, 0.23]], Y, 8, 3, 0.12);
      palm.sweep(horn, [[x * 0.97, 1.175, -1.88, 0.264], [x, 0.97, -2.37, 0.19],
        [x * 1.05, 0.68, -reach, 0.105], [x * 1.06, 0.04, -reach - 0.08, 0.006]], Y, 8, 3, 0.1);
      palm.scale(edge, [x * 0.56, 1.46, -0.43], [x * 0.38, -0.08, -1.25], [0, 1, 0], 0.4, 0.24);
    }
    palm.sweep(basalt, [[k * 0.61, 1.05, 0, 0.54], [k * 1.44, 1.02, -0.28, 0.45],
      [k * 2.1, 1.3, -0.91, 0.35], [k * 2.32, 1.19, -1.79, 0.265]], Y);
    palm.sweep(horn, [[k * 2.29, 1.21, -1.69, 0.252], [k * 2.41, 1.02, -2.34, 0.187],
      [k * 2.34, 0.72, -2.59, 0.112], [k * 2.17, 0.23, -2.75, 0.006]], Y);
    const band = new Carving();
    band.add(new THREE.TorusGeometry(1.01, 0.108, 6, 20).rotateX(Math.PI / 2 + 0.41).translate(0, 1.71, 0.48), gilt);
    const cuff = band.mesh(weakLight);
    cuff.name = 'wrist';
    return joint([0, 0, 0], palm.mesh(), cuff);
  });

  const tail = new Carving(), tailFire = new Carving(), seam: Knot[] = [];
  const spiral: Knot[] = [[-3, -6.5, 2, 2.77], [-7.5, -4.8, -1.2, 2.64]];
  for (let i = 0; i <= 32; i++) {
    const a = -2.32 + i * 0.213, r = 9.4 - i * 0.054;
    const x = Math.sin(a) * r, z = Math.cos(a) * r * 0.74, y = -2.77 + Math.sin(i * 0.59) * 1.58 + 1.38 * Math.max(0, -Math.cos(a)), w = 2.45 - i * 0.062;
    spiral.push([x, y, z, w]);
    for (let j = -2; j <= 2; j++) {
      const h = Math.cos(j * 0.62), b = Math.sin(j * 0.62), nx = Math.sin(a) * b, nz = Math.cos(a) * b;
      if (j === 0) seam.push([x + (hash(i, 1) - 0.5) * w, y + w + 0.3, z + (hash(i, 9) - 0.5) * w, 0.045]);
      tail.scale(j % 2 ? slate : basalt, [x + nx * w, y + h * w, z + nz * w], [Math.cos(a) * 2.3, 0.27, -Math.sin(a) * 1.94], [nx, h, nz], w * 0.54, 0.31);
    }
  }
  tail.sweep(ink, spiral, Y, 12, 2);
  const coil = tail.mesh(), np = throat.mesh();
  tailFire.sweep(0xffffff, seam, X, 5, 2);
  coil.add(tailFire.mesh(lava));
  const wound = underPlate.mesh(weakLight);
  wound.name = 'neck';
  const body = root(hide.mesh(), cracks.mesh(lava), socket.mesh(), core, ...halves, np, wound, head, drum);
  return { root: root(body, coil), body, head, jaw, halves, core, drum, shard, eclipse, mane, hands, arms, neckPlate: np, coil, lava, eyes, sun };
}
void STEEL;
