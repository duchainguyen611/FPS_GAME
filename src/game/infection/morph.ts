/**
 * Hiệu ứng biến hình của Đại Dịch (người dùng 2026-12-25): người → quái vật, quái vật → chủng khác, người → Hero.
 * Quái vật: khói đen cuộn trùm kín thân đúng lúc đổi hình, gai xương bung ra. Hero: mảnh giáp bay ráp vào người trong cột sáng.
 * Chỉ là hình, không đổi luật. Người đang nhìn bằng chính mắt mình thì dùng lớp phủ màn hình ở infectionHud.ts.
 */
import * as THREE from 'three';
import type { Character } from '../character';
import { MORPH } from './config';

export type MorphKind = 'infect' | 'form' | 'hero';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const glowMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
/** Số lẻ cố định 0..1 theo thứ tự, để mỗi mảnh một hướng mà không cần nhớ. */
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Cột sáng: chân sáng, ngọn tắt dần. */
function column() {
  const g = new THREE.CylinderGeometry(0.62, 0.78, 2.7, 28, 6, true), p = g.getAttribute('position'), c = new Float32Array(p.count * 3);
  g.translate(0, 1.35, 0);
  for (let i = 0; i < p.count; i++) c.fill(Math.max(0, 1 - p.getY(i) / 2.7) ** 1.7 * 0.62, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
/** Ba dải xoắn quanh thân, nhọn hai đầu. */
function helix() {
  const v: number[] = [], c: number[] = [], n = 40;
  for (let b = 0; b < 3; b++) for (let i = 0; i < n; i++) {
    const at = (j: number, up: number) => { const k = j / n, a = b * 2.094 + k * 5.2, w = 0.11 * Math.sin(k * Math.PI), r = 0.72 - 0.2 * k; return [Math.sin(a) * r, k * 2.1 + up * w, Math.cos(a) * r]; };
    const k0 = Math.sin((i / n) * Math.PI), k1 = Math.sin(((i + 1) / n) * Math.PI);
    for (const [x, k] of [[at(i, -1), k0], [at(i + 1, -1), k1], [at(i + 1, 1), k1], [at(i, -1), k0], [at(i + 1, 1), k1], [at(i, 1), k0]] as [number[], number][]) { v.push(...x); c.push(k, k, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
function halo() {
  const g = new THREE.RingGeometry(0.55, 1, 48, 3).rotateX(-Math.PI / 2), p = g.getAttribute('position'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(((Math.hypot(p.getX(i), p.getZ(i)) - 0.55) / 0.45) ** 2, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

interface Fx {
  root: THREE.Group;
  column: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  helix: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  halo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  smoke: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  shards: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  c: Character | null; kind: MorphKind; hex: THREE.Color; at: number;
}

/** Kho hiệu ứng dùng lại: hết chỗ thì lấy cái cũ nhất. */
export class Morphs {
  private list: Fx[] = [];

  constructor(private parent: THREE.Object3D) {
    const col = column(), hel = helix(), ring = halo(), puff = new THREE.IcosahedronGeometry(0.34, 1), shard = new THREE.ConeGeometry(0.07, 0.34, 4);
    for (let i = 0; i < MORPH.pool; i++) {
      const root = new THREE.Group(), fx: Fx = {
        root, column: new THREE.Mesh(col, glowMat()), helix: new THREE.Mesh(hel, glowMat()), halo: new THREE.Mesh(ring, glowMat()),
        smoke: new THREE.InstancedMesh(puff, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), MORPH.puffs),
        shards: new THREE.InstancedMesh(shard, new THREE.MeshBasicMaterial({ fog: false }), MORPH.shards),
        c: null, kind: 'infect', hex: new THREE.Color(), at: -9,
      };
      for (const o of [fx.smoke, fx.shards, fx.column, fx.helix, fx.halo]) { o.frustumCulled = false; o.userData.noBulletHoles = true; root.add(o); }
      fx.smoke.renderOrder = 4; fx.column.renderOrder = fx.helix.renderOrder = fx.halo.renderOrder = 5;
      root.visible = false;
      this.list.push(fx);
      parent.add(root);
    }
  }

  /** Bật hiệu ứng quanh `c`; đang có của chính người đó thì chạy lại từ đầu. */
  play(c: Character, kind: MorphKind, hex: number, time: number) {
    const f = this.list.find((x) => x.c === c) ?? this.list.reduce((a, b) => (a.at < b.at ? a : b));
    f.c = c; f.kind = kind; f.at = time;
    f.hex.setHex(hex);
  }
  /** Vòng mới: bỏ hết. */
  clear() { for (const f of this.list) { f.c = null; f.at = -9; f.root.visible = false; } }

  /** `eye`: người đang được nhìn bằng mắt họ, không vẽ hiệu ứng trùm lên ống kính. */
  update(time: number, eye: Character | null) {
    for (const f of this.list) {
      const c = f.c, k = (time - f.at) / MORPH.seconds[f.kind], on = !!c && k >= 0 && k < 1;
      if (!on) f.c = null;
      f.root.visible = on && c !== eye;
      if (!f.root.visible) continue;
      const hero = f.kind === 'hero', fade = (1 - k) ** 1.4, rise = Math.min(1, k * 5), out = 1 - (1 - k) ** 3;
      f.root.position.set(c!.pos.x, c!.pos.y + 0.02, c!.pos.z);
      f.column.scale.set(1.25 - 0.65 * k, hero ? 0.6 + 0.8 * out : 0.35 + 0.5 * out, 1.25 - 0.65 * k);
      f.column.material.color.copy(f.hex).multiplyScalar((hero ? 1.5 : 0.7) * fade * rise);
      f.helix.rotation.y = k * (hero ? 9 : -11);
      f.helix.scale.set(1.15 - 0.3 * k, 1, 1.15 - 0.3 * k);
      f.helix.material.color.copy(f.hex).multiplyScalar(2.1 * fade * rise);
      f.halo.scale.setScalar(0.4 + out * (hero ? 1.9 : 1.4));
      f.halo.material.color.copy(f.hex).multiplyScalar(1.6 * (1 - k) ** 2);
      // Khói: trùm kín thân lúc giữa chừng rồi tan (Hero chỉ có ánh sáng)
      f.smoke.visible = !hero;
      if (!hero) {
        f.smoke.material.color.copy(f.hex).multiplyScalar(0.07);
        f.smoke.material.opacity = 0.6 * Math.min(1, k * 6) * Math.min(1, (1 - k) * 2);
        for (let i = 0; i < MORPH.puffs; i++) {
          const a = rnd(i, 1) * 6.28 + k * (4 + 3 * rnd(i, 2)), r = 0.16 + 0.34 * rnd(i, 3) + 0.4 * k * k, s = (0.75 + 0.75 * rnd(i, 4)) * (0.55 + 0.7 * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5));
          f.smoke.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * r, 0.12 + (i / MORPH.puffs) * 1.72 + 0.35 * k, Math.cos(a) * r), _q.setFromEuler(_e.set(a, a * 1.7, 0)), _s.setScalar(s)));
        }
        f.smoke.instanceMatrix.needsUpdate = true;
      }
      // Mảnh: Hero thì ráp vào người, quái vật thì bung ra
      f.shards.material.color.copy(f.hex).multiplyScalar(hero ? 1.8 : 0.9);
      for (let i = 0; i < MORPH.shards; i++) {
        const a = rnd(i, 5) * 6.28 + (hero ? (1 - out) * 2.4 : 0), y = 0.25 + rnd(i, 6) * 1.5, r = hero ? 0.28 + 1.5 * (1 - Math.min(1, k * (1.5 + 0.7 * rnd(i, 7)))) ** 2 : 0.25 + out * (0.7 + 0.9 * rnd(i, 7));
        const s = (0.6 + 0.8 * rnd(i, 8)) * (hero ? Math.min(1, k * 8) * Math.min(1, (1 - k) * 3) : fade), tilt = hero ? k * 9 + i : -Math.PI / 2;
        f.shards.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * r, y + (hero ? 0 : out * 0.35), Math.cos(a) * r), _q.setFromEuler(_e.set(hero ? tilt : Math.PI / 2, a, 0, 'YXZ')), _s.setScalar(s)));
      }
      f.shards.instanceMatrix.needsUpdate = true;
    }
  }
  /** Đang có hiệu ứng nào chạy (cho kiểm thử). */
  get active() { return this.list.filter((f) => f.c).length; }
  dispose() { for (const f of this.list) { f.smoke.dispose(); f.shards.dispose(); this.parent.remove(f.root); } }
}
