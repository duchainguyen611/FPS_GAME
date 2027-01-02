/**
 * Gộp lưới đổ bóng (2026-12-31, người dùng: "chơi game này FPS thấp"): ảnh bóng nhiều tầng vẽ lại mọi khung hình khi có người
 * chạy, mỗi tầng một lệnh vẽ cho TỪNG mảnh bản đồ, từng mảnh quần áo, từng mảnh súng (~630 lệnh mỗi khung, nửa thời gian CPU).
 * Ảnh bóng chỉ cần hình khối nên các mảnh đứng yên với nhau được gộp thành một lưới chỉ camera đổ bóng thấy; bóng ra y như cũ.
 */
import * as THREE from 'three';
import { evenScale, lookGroups, lookKey, lookMaterial, lookReady, lookShape } from './lookMerge';

/** Lớp chỉ camera đổ bóng thấy (SELF_LAYER trong game.ts). */
export const SHADE_LAYER = 1;
/** Lớp chỉ camera chính của trận thấy: lưới gộp vẽ trước độ sâu (xem DEPTH_FIRST). */
export const DEPTH_LAYER = 2;
/**
 * Lưới gộp của bản đồ còn được camera chính vẽ đầu tiên, chỉ ghi độ sâu: nhà, tường nào bị nhà khác che thì card khỏi tính
 * ánh sáng, bóng, chi tiết bề mặt cho nó nữa (lượt vẽ chính nhẹ đi ~25 %).
 * x, y, w tính y hệt shader của three (cùng ma trận, cùng phép nhân) để mép vật trùng từng mẫu khử răng cưa; chỉ z bị đẩy
 * lùi 0,06 % khoảng cách cho hình thật luôn nằm trước.
 */
const DEPTH_FIRST = new THREE.ShaderMaterial({
  name: 'do-sau-truoc', side: THREE.FrontSide, shadowSide: THREE.BackSide, colorWrite: false,
  vertexShader: `void main() {
    vec4 mvPosition = vec4(position, 1.0); mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;
    gl_Position.z += projectionMatrix[3][2] * (1.0 / 1.0006 - 1.0);
  }`,
  fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
});
/** Vật này có mặt đục, ghi độ sâu bình thường, không đung đưa bằng shader: vẽ trước độ sâu được. */
function solid(o: THREE.Mesh): boolean {
  const m = o.material as THREE.Material, a = o.geometry.attributes;
  return !m.transparent && m.depthWrite && m.depthTest && m.colorWrite && m.shadowSide === null && !(m.polygonOffset && m.polygonOffsetFactor > 0) && !a.aSway && !a.aFly;
}
/** Mặt sau của lưới này đổ bóng, giống vật liệu một mặt thường (three: FrontSide → vẽ BackSide). */
const SHADE_MAT = new THREE.MeshBasicMaterial({ name: 'bong-gop', side: THREE.FrontSide, shadowSide: THREE.BackSide });

/** Vật liệu độ sâu riêng cho lưới có xương: dùng chung với lưới đứng yên thì mỗi lần đổi qua đổi lại three phải tra lại chương trình shader. */
const SKIN_DEPTH = new THREE.MeshDepthMaterial();

const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _v = new THREE.Vector3();

type Turn = 'keep' | 'flip' | 'both';
/** Mặt nào của vật liệu đổ bóng, quy về lưới chỉ vẽ mặt sau: giữ chiều, lật chiều, hay chép cả hai chiều. */
function turnOf(m: THREE.Material): Turn {
  const s = m.shadowSide ?? (m.side === THREE.FrontSide ? THREE.BackSide : m.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide);
  return s === THREE.BackSide ? 'keep' : s === THREE.FrontSide ? 'flip' : 'both';
}

/** Lưới này đổ bóng chỉ bằng hình khối (không cần ảnh lá, không biến hình riêng) nên gộp được. */
export function mergeable(o: THREE.Mesh): boolean {
  const m = o.material, g = o.geometry;
  if (Array.isArray(m) || !m.visible || m.alphaTest > 0 || m.alphaToCoverage || (m as THREE.MeshBasicMaterial).wireframe) return false;
  if (o.customDepthMaterial || (o as unknown as THREE.BatchedMesh).isBatchedMesh || (m as THREE.MeshStandardMaterial).displacementMap) return false;
  const d = g.drawRange, n = g.index?.count ?? g.attributes.position?.count ?? 0;
  return n >= 3 && d.start === 0 && d.count >= n && !g.morphAttributes.position;
}

/** Số đỉnh tam giác của lưới, và đỉnh thứ `k`. */
const cornersOf = (g: THREE.BufferGeometry) => { const n = g.index?.count ?? g.attributes.position.count; return n - (n % 3); };
function pushTurned(out: number[], a: number, b: number, c: number, turn: Turn) {
  if (turn !== 'flip') out.push(a, b, c);
  if (turn !== 'keep') out.push(a, c, b);
}

function quiet(o: THREE.Mesh, name: string) {
  o.name = name; o.castShadow = true; o.receiveShadow = false; o.layers.mask = 1 << SHADE_LAYER; o.raycast = () => { /* không cản đạn */ };
  o.userData.noBulletHoles = true; o.userData.shadeProxy = true;
  if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.customDepthMaterial = SKIN_DEPTH;
  return o;
}

// ───────────────────────── Bản đồ ─────────────────────────

interface Still { mesh: THREE.Mesh; chain: THREE.Object3D[]; at: number[]; version: number; count: number; spans: [cell: number, start: number, count: number][]; loose: boolean }

/** Bản đồ: cạnh ô gộp (m). Mỗi ô một lệnh vẽ, tầng bóng nào không chạm ô đó thì bỏ qua. */
const CELL = 48;
/** Ô ít hơn chừng này đỉnh tam giác (đồi núi, vật lẻ ngoài xa) thì dồn chung với các ô nhỏ khác trong ô lớn cạnh `CELL * WIDE`. */
const CELL_MIN = 6000, WIDE = 5;
/** Vật biết động (cá, đèn lồng…) tối đa chừng này đỉnh thì gộp vào lưới đi theo vật. */
const MOVER_MAX = 3000;

/** Bóng của cả bản đồ. Vật nào động đậy hay ẩn đi thì tự rời khỏi lưới gộp và lại tự đổ bóng như cũ. */
export class StillShade {
  readonly group = new THREE.Group();
  private stills: Still[] = [];
  private cells: THREE.Mesh[] = [];
  private movers: THREE.Mesh[] = [];
  private moving: CarriedShade | null = null;

  /** `root` phải đã tính xong matrixWorld và chưa bị dời đi; trả null khi không có gì để gộp. */
  static of(root: THREE.Object3D): StillShade | null {
    root.updateWorldMatrix(true, true);
    const found: { mesh: THREE.Mesh; chain: THREE.Object3D[] }[] = [];
    const walk = (o: THREE.Object3D, chain: THREE.Object3D[]) => {
      if (!o.visible || o.userData.hq || o.userData.lq) return;   // thứ đổi theo mức đồ họa: để riêng
      const m = o as THREE.Mesh, own = [...chain, o];
      if (m.isMesh && m.castShadow && !(o as THREE.SkinnedMesh).isSkinnedMesh && o.layers.mask === 1 && mergeable(m)) found.push({ mesh: m, chain: own });
      if (m.isMesh && m.geometry.attributes.position?.count === 0) m.visible = false;   // lưới rỗng trong file bản đồ: khỏi tốn lệnh vẽ
      for (const c of o.children) walk(c, own);
    };
    walk(root, []);
    return found.length > 1 ? new StillShade(root, found) : null;
  }

  private constructor(root: THREE.Object3D, found: { mesh: THREE.Mesh; chain: THREE.Object3D[] }[]) {
    this.group.name = 'bong-ban-do';
    let verts = 0;
    for (const { mesh } of found) verts += mesh.geometry.attributes.position.count * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
    const pos = new Float32Array(verts * 3), index = new Map<number, number[]>(), order: number[] = [];
    // Khung toạ độ của lưới gộp: ma trận mà phần lớn bản đồ dùng. Vật dùng đúng ma trận này được chép nguyên số nên khớp tuyệt đối
    const weight = new Map<string, [number, THREE.Matrix4]>();
    for (const { mesh } of found) if (solid(mesh)) { const k = mesh.matrixWorld.elements.join(), w = weight.get(k) ?? [0, mesh.matrixWorld]; w[0] += mesh.geometry.attributes.position.count; weight.set(k, w); }
    const base = ([...weight.values()].sort((a, b) => b[0] - a[0])[0]?.[1] ?? root.matrixWorld).clone(), be = base.elements, mirroredBase = base.determinant() < 0;
    const inv = _i.copy(base).invert().clone();
    let at = 0;
    for (const { mesh, chain } of found) {
      const g = mesh.geometry, p = g.attributes.position, ix = g.index, n = cornersOf(g), inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? mesh as THREE.InstancedMesh : null;
      const turn = turnOf(mesh.material as THREE.Material);
      const s: Still = { mesh, chain, at: [...mesh.matrixWorld.elements], version: inst?.instanceMatrix.version ?? 0, count: inst?.count ?? 1, spans: [], loose: false };
      const open = new Map<number, number>(), exact = !inst && mesh.matrixWorld.equals(base), side = exact && solid(mesh) ? 1 : 0;   // ô của vật đục và ô của vật khác để riêng
      // Ma trận lật gương: three tự đổi mặt trước theo ma trận của vật (không xét ma trận từng bản sao) → đổi chiều tam giác cho khớp
      const flat = (mesh.matrixWorld.determinant() < 0) !== mirroredBase, final: Turn = turn === 'both' || !flat ? turn : turn === 'keep' ? 'flip' : 'keep';
      for (let k = 0; k < (inst ? inst.count : 1); k++) {
        if (inst) { inst.getMatrixAt(k, _m); _m.premultiply(mesh.matrixWorld); } else _m.copy(mesh.matrixWorld);
        _m.premultiply(inv);
        for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); if (!exact) _v.applyMatrix4(_m); pos[(at + i) * 3] = _v.x; pos[(at + i) * 3 + 1] = _v.y; pos[(at + i) * 3 + 2] = _v.z; }
        for (let i = 0; i < n; i += 3) {
          const a = at + (ix ? ix.getX(i) : i), b = at + (ix ? ix.getX(i + 1) : i + 1), c = at + (ix ? ix.getX(i + 2) : i + 2);
          const x = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, y = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3, z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
          const cx = Math.floor((be[0] * x + be[4] * y + be[8] * z + be[12]) / CELL) + 500, cz = Math.floor((be[2] * x + be[6] * y + be[10] * z + be[14]) / CELL) + 500;
          const key = (cx * 1000 + cz) * 2 + side;
          let list = index.get(key); if (!list) { index.set(key, list = []); order.push(key); }
          if (!open.has(key)) open.set(key, list.length);
          pushTurned(list, a, b, c, final);
        }
        at += p.count;
      }
      for (const [key, start] of open) s.spans.push([key, start, index.get(key)!.length - start]);
      mesh.castShadow = false;
      this.stills.push(s);
    }
    // Ô nhỏ dồn vào ô lớn: [ô đích, chỗ bắt đầu trong ô đích] của từng ô
    const wide = new Map<number, number[]>(), moved = new Map<number, [number[], number]>();
    for (const key of order) {
      const list = index.get(key)!;
      if (list.length >= CELL_MIN) { moved.set(key, [list, 0]); continue; }
      const side = key & 1, at = key >> 1, big = (Math.floor(Math.floor(at / 1000) / WIDE) * 1000 + Math.floor((at % 1000) / WIDE)) * 2 + side;
      let to = wide.get(big); if (!to) wide.set(big, to = []);
      moved.set(key, [to, to.length]);
      for (const i of list) to.push(i);
    }
    const opaque = new Set([...moved].filter(([key]) => key & 1).map(([, [l]]) => l));
    const lists = [...new Set([...moved.values()].map(([l]) => l))], shared = new THREE.BufferAttribute(pos, 3);
    for (const s of this.stills) for (const span of s.spans) { const [l, from] = moved.get(span[0])!; span[0] = lists.indexOf(l); span[1] += from; }
    for (const list of lists) {
      const g = new THREE.BufferGeometry(), box = new THREE.Box3();
      g.setAttribute('position', shared);
      g.setIndex(new THREE.BufferAttribute(verts > 65535 ? new Uint32Array(list) : new Uint16Array(list), 1));
      for (const i of list) box.expandByPoint(_v.fromBufferAttribute(shared, i));
      g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = quiet(new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(g, SHADE_MAT), 'bong-ban-do'); m.matrixAutoUpdate = false;
      if (opaque.has(list)) { m.material = DEPTH_FIRST; m.layers.enable(DEPTH_LAYER); m.renderOrder = -1000; }
      this.cells.push(m); this.group.add(m);
    }
    this.group.matrixAutoUpdate = false;
    this.group.matrix.copy(root.matrixWorld).invert().multiply(base);
    root.add(this.group);
    this.group.updateMatrixWorld(true);
  }

  /** Số lưới gộp và số vật đã tự tách ra (để đo và kiểm thử). */
  get stats() { return { solid: this.cells.filter((c) => c.material === DEPTH_FIRST).length, cells: this.cells.length, stills: this.stills.length, loose: this.stills.filter((s) => s.loose).length, movers: this.movers.length }; }

  /** Gọi mỗi khung sẽ vẽ bóng, sau khi matrixWorld của cảnh đã mới: tách vật vừa động hoặc vừa ẩn, dời bóng vật nhỏ biết động. */
  sync() {
    for (const s of this.stills) {
      if (s.loose) continue;
      const e = s.mesh.matrixWorld.elements, a = s.at;
      let same = true;
      for (let i = 0; same && i < 16; i++) same = a[i] === e[i];
      for (let i = 0; same && i < s.chain.length; i++) same = s.chain[i].visible;
      const inst = s.mesh as THREE.InstancedMesh;
      if (same && inst.isInstancedMesh) same = inst.instanceMatrix.version === s.version && inst.count === s.count;
      if (!same) this.loosen(s);
    }
    this.moving?.show((m) => { for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible) return false; return true; });
  }

  private loosen(s: Still) {
    s.loose = true;
    for (const [cell, start, count] of s.spans) {
      const ix = this.cells[cell].geometry.index!;
      (ix.array as Uint32Array).fill(0, start, start + count);
      ix.addUpdateRange(start, count); ix.needsUpdate = true;
    }
    if ((s.mesh as THREE.InstancedMesh).isInstancedMesh || s.mesh.geometry.attributes.position.count > MOVER_MAX) { s.mesh.castShadow = true; return; }
    this.movers.push(s.mesh);
    this.moving?.dispose();
    this.moving = new CarriedShade(this.movers, 'bong-ban-do-dong', false);
    this.moving.mesh.frustumCulled = false;
    this.group.add(this.moving.mesh); this.moving.mesh.updateWorldMatrix(false, false);
  }
}

// ───────────────────────── Nhân vật ─────────────────────────

/** Lưới gộp theo bộ hình khối: người mặc giống nhau, súng giống nhau dùng chung một lưới. */
const kept = new Map<string, THREE.BufferGeometry>();
const turnIn = (m: THREE.Mesh): Turn => { const t = turnOf(m.material as THREE.Material); return t === 'both' || (m as THREE.SkinnedMesh).isSkinnedMesh || m.matrixWorld.determinant() >= 0 ? t : t === 'keep' ? 'flip' : 'keep'; };
const keyOf = (l: THREE.Mesh[]) => l.map((m) => `${m.geometry.uuid}${turnIn(m)[0]}`).join();

/**
 * Gộp hình khối của `l`. Mảnh có da (skinned) giữ xương của nó; mảnh cứng thứ i bám trọn vào xương số i
 * (CarriedShade lấy chính các mảnh đó làm xương nên mảnh nào nhúc nhích thì bóng đi theo).
 */
function mergedShape(l: THREE.Mesh[], keep: boolean): THREE.BufferGeometry {
  const key = keyOf(l), old = keep ? kept.get(key) : undefined;
  if (old) return old;
  const verts = l.reduce((t, m) => t + m.geometry.attributes.position.count, 0), pos = new Float32Array(verts * 3), index: number[] = [];
  const si = new Uint16Array(verts * 4), sw = new Float32Array(verts * 4);
  let at = 0;
  for (const [part, m] of l.entries()) {
    const g = m.geometry, p = g.attributes.position, ix = g.index, n = cornersOf(g), turn = turnIn(m);
    const a = (m as THREE.SkinnedMesh).isSkinnedMesh ? g.attributes.skinIndex : null, b = g.attributes.skinWeight;
    const raw = p instanceof THREE.BufferAttribute && p.array instanceof Float32Array && p.itemSize === 3;
    if (raw) pos.set(p.array.subarray(0, p.count * 3), at * 3);
    for (let i = 0; i < p.count; i++) {
      const o = (at + i) * 3, q = (at + i) * 4; if (!raw) { pos[o] = p.getX(i); pos[o + 1] = p.getY(i); pos[o + 2] = p.getZ(i); }
      if (!a) { si[q] = part; sw[q] = 1; continue; }
      si[q] = a.getX(i); si[q + 1] = a.getY(i); si[q + 2] = a.getZ(i); si[q + 3] = a.getW(i);
      sw[q] = b.getX(i); sw[q + 1] = b.getY(i); sw[q + 2] = b.getZ(i); sw[q + 3] = b.getW(i);
    }
    for (let i = 0; i < n; i += 3) pushTurned(index, at + (ix ? ix.getX(i) : i), at + (ix ? ix.getX(i + 1) : i + 1), at + (ix ? ix.getX(i + 2) : i + 2), turn);
    at += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(verts > 65535 ? new THREE.BufferAttribute(new Uint32Array(index), 1) : new THREE.BufferAttribute(new Uint16Array(index), 1));
  g.computeBoundingSphere();
  if (keep) kept.set(key, g);
  return g;
}

/** Mảnh đang ẩn: mọi đỉnh dồn về một điểm nên không đổ bóng. */
const HIDDEN = new THREE.Bone(); HIDDEN.matrixAutoUpdate = false; HIDDEN.matrixWorld.scale(new THREE.Vector3(0, 0, 0));

/** Nhiều mảnh cứng, mỗi mảnh đi một kiểu (cá bơi, thân súng, băng đạn), đổ bóng bằng một lệnh vẽ: mỗi mảnh là một "xương". */
class CarriedShade {
  readonly mesh: THREE.SkinnedMesh;
  constructor(private parts: readonly THREE.Mesh[], name: string, private keep: boolean) {
    this.parts = [...parts];
    this.mesh = quiet(new THREE.SkinnedMesh(mergedShape(this.parts as THREE.Mesh[], keep), SHADE_MAT), name) as THREE.SkinnedMesh;
    this.mesh.bind(new THREE.Skeleton([...this.parts] as unknown as THREE.Bone[], this.parts.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  }
  show(seen: (m: THREE.Mesh) => boolean) {
    const b = this.mesh.skeleton.bones;
    for (let i = 0; i < b.length; i++) b[i] = seen(this.parts[i]) ? this.parts[i] as unknown as THREE.Bone : HIDDEN;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.skeleton.dispose(); if (!this.keep) this.mesh.geometry.dispose(); }
}

/** Mỗi khung chỉ gộp mới tối đa chừng này bộ; bộ chưa tới lượt thì tạm đổ bóng từng mảnh như cũ. */
export interface ShadeBudget { left: number }

/** Việc cần gộp ở khung này: lưới đổ bóng, lưới nhìn thấy. */
export interface MergeWant { shade: boolean; look: boolean }

/**
 * Lưới gộp của một nhân vật. Bóng: quần áo cùng khung xương một lưới, súng và đồ đeo một lưới. Nhìn thấy (lookMerge.ts): các mảnh
 * cùng kiểu bề mặt một lưới. Mảnh gốc vẫn ở nguyên chỗ cho hoạt ảnh và luật chơi, chỉ thôi được vẽ.
 */
export class BodyShade {
  private parts: { mesh: THREE.Mesh; shape: THREE.BufferGeometry; look: THREE.Material | THREE.Material[] }[] = [];
  private held: THREE.Mesh[] = [];
  /** Mảnh đã có lưới nhìn thấy vẽ thay: nằm ở lớp chỉ camera đổ bóng thấy. */
  private muted: THREE.Mesh[] = [];
  private proxies: { mesh: THREE.SkinnedMesh; dispose(): void }[] = [];
  private looks: THREE.SkinnedMesh[] = [];
  private now: THREE.Mesh[] = [];
  private flat: THREE.Object3D[] = [];
  private nested = false;
  private tree: THREE.Object3D[] | null = null;
  constructor(private root: THREE.Object3D) {}

  /** Đi một lượt qua cây nhân vật: `now` là các mảnh có thể gộp, `flat` là mọi vật cần vẽ. */
  private collect(o: THREE.Object3D, drawn: boolean, look: boolean) {
    if (!o.visible) return;
    const m = o as THREE.Mesh, k = o as unknown as { isLOD?: boolean; isLight?: boolean; isSprite?: boolean; isLine?: boolean; isPoints?: boolean; isGroup?: boolean };
    if (k.isGroup && o.renderOrder) this.nested = true;
    if (m.isMesh) {
      if (!m.userData.shadeProxy && (m.castShadow || m.userData.shaded === this || (look && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial))) this.now.push(m);
      if (!drawn && (m.castShadow || m.layers.mask !== 1 << SHADE_LAYER)) { this.flat.push(o); drawn = true; }
    } else if (!drawn && (k.isLOD || k.isLight || k.isSprite || k.isLine || k.isPoints)) { this.flat.push(o); drawn = true; }
    for (const c of o.children) this.collect(c, drawn, look);
  }
  private walk(look: boolean) { this.now.length = this.flat.length = 0; this.nested = false; this.collect(this.root, false, look); }

  /** Gọi mỗi khung trước khi vẽ, sau khi nhân vật đã vào tư thế của khung này. */
  sync(budget: ShadeBudget, want: MergeWant = { shade: true, look: false }) {
    if (!this.root.visible) return;
    this.walk(want.look);
    const same = this.now.length === this.parts.length && this.now.every((m, i) => { const p = this.parts[i]; return p.mesh === m && p.shape === m.geometry && p.look === m.material; });
    // Mô hình của chính mình chỉ camera đổ bóng thấy (setModelLayer trong game.ts): lưới nhìn thấy cũng phải ẩn
    const seen = this.root.layers.mask === 1;
    if (!same) { this.release(); this.build(budget, want); }
    const shown = this.looks.length > 0 && this.looks[0].visible === seen && (!seen || this.muted[0].layers.mask === 1 << SHADE_LAYER);
    if (this.looks.length && !shown) {
      for (const l of this.looks) l.visible = seen;
      if (seen) for (const m of this.muted) m.layers.mask = 1 << SHADE_LAYER;
    }
    if (!same || (this.looks.length && !shown)) this.walk(want.look);
  }

  /** Từ đây tới `unflatten`, bộ vẽ chỉ đi qua các vật cần vẽ của nhân vật, không đi lại cả cây ~110 nút ở từng lượt. */
  flatten() {
    if (this.tree || this.nested || !this.root.visible || !this.flat.length) return;
    this.tree = this.root.children; this.root.children = this.flat;
  }
  unflatten() { if (this.tree) { this.root.children = this.tree; this.tree = null; } }

  /** Trả hình và bóng về từng mảnh như lúc chưa gộp. */
  release() {
    for (const m of this.held) { m.castShadow = true; delete m.userData.shaded; }
    for (const m of this.muted) m.layers.mask = this.root.layers.mask;
    for (const p of this.proxies) p.dispose();
    this.held = []; this.muted = []; this.proxies = []; this.looks = []; this.parts = [];
  }

  /** Quả cầu quanh chân nhân vật chứa được mọi tư thế (đứng, ngồi, nằm chết): tầng bóng nào không có người thì bỏ qua. */
  private reach(p: THREE.SkinnedMesh): THREE.Sphere {
    const foot = _v.setFromMatrixPosition(this.root.matrixWorld), at = new THREE.Vector3();
    let far = 0;
    for (const b of p.skeleton.bones) far = Math.max(far, at.setFromMatrixPosition(b.matrixWorld).distanceTo(foot));
    return new THREE.Sphere(foot.clone(), (far + 1) * 1.35).applyMatrix4(_m.copy(p.matrixWorld).invert());
  }

  private build(budget: ShadeBudget, want: MergeWant) {
    const worn: THREE.SkinnedMesh[][] = [], hard: THREE.Mesh[] = [];
    for (const m of this.now) {
      if ((m as unknown as THREE.InstancedMesh).isInstancedMesh || !mergeable(m)) continue;
      const s = m as THREE.SkinnedMesh;
      if (!s.isSkinnedMesh) { hard.push(m); continue; }
      if (s.bindMode !== THREE.AttachedBindMode) continue;
      const set = worn.find(([f]) => f.skeleton === s.skeleton && f.bindMatrix.equals(s.bindMatrix));
      if (set) set.push(s); else worn.push([s]);
    }
    let done = true;
    const may = (ready: boolean) => { if (ready) return true; if (budget.left <= 0) return done = false; budget.left--; return true; };
    // Mảnh cứng: mỗi mảnh là một "xương" của một khung xương chung; mảnh đổ bóng đứng trước để lưới bóng dùng số thứ tự của nó
    hard.sort((a, b) => Number(b.castShadow) - Number(a.castShadow));
    const cast = hard.filter((m) => m.castShadow);
    let frame: THREE.Skeleton | null = null;
    const bones = () => frame ??= new THREE.Skeleton([...hard] as unknown as THREE.Bone[], hard.map(() => new THREE.Matrix4()));
    const add = (mesh: THREE.SkinnedMesh, like: THREE.SkinnedMesh | null) => {
      if (like) { mesh.position.copy(like.position); mesh.quaternion.copy(like.quaternion); mesh.scale.copy(like.scale); mesh.bind(like.skeleton, like.bindMatrix); }
      else mesh.bind(bones(), new THREE.Matrix4());
      (like?.parent ?? this.root).add(mesh);
      mesh.updateWorldMatrix(false, false);
      mesh.boundingSphere = this.reach(mesh);
      this.proxies.push({ mesh, dispose: () => mesh.removeFromParent() });
    };
    for (const all of [...worn, hard]) {
      const like = all === hard ? null : all[0] as THREE.SkinnedMesh, list = like ? all.filter((m) => m.castShadow) : cast;
      if (want.shade && list.length > 1 && may(kept.has(keyOf(list)))) {
        add(quiet(new THREE.SkinnedMesh(mergedShape(list, true), SHADE_MAT), like ? 'bong-nguoi' : 'bong-do-deo') as THREE.SkinnedMesh, like);
        for (const m of list) { m.castShadow = false; m.userData.shaded = this; this.held.push(m); }
      }
      if (!want.look) continue;
      const bone = (m: THREE.Mesh) => hard.indexOf(m);
      for (const g of lookGroups(like ? all : all.filter((m) => evenScale(m.matrixWorld)))) {
        if (!may(lookReady(lookKey(g, bone)))) continue;
        const mesh = quiet(new THREE.SkinnedMesh(lookShape(g, bone), lookMaterial(g)), 'hinh-gop') as THREE.SkinnedMesh;
        mesh.castShadow = false; mesh.receiveShadow = g[0].receiveShadow; mesh.renderOrder = g[0].renderOrder; mesh.layers.mask = 1; mesh.visible = false;
        // Bàn tay báo "vừa được nhìn thấy" qua hàm này (tpHands.ts)
        const told = g.filter((m) => m.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender);
        if (told.length) mesh.onBeforeRender = (...a) => { for (const m of told) m.onBeforeRender(...a); };
        add(mesh, like);
        this.looks.push(mesh); this.muted.push(...g);
      }
    }
    if (frame) this.proxies.push({ mesh: this.proxies[this.proxies.length - 1].mesh, dispose: () => frame!.dispose() });
    // Còn bộ chưa tới lượt: để trống danh sách nhớ thì khung sau dựng tiếp
    this.parts = done ? this.now.map((mesh) => ({ mesh, shape: mesh.geometry, look: mesh.material })) : [];
  }
}

// ───────────────────────── Khung xương ─────────────────────────

/**
 * Nhân bản cảnh (SkeletonUtils.clone) tạo cho MỖI mảnh quần áo một khung xương riêng dù chung xương: 10 người thành 81 khung,
 * tính lại từng cái ở từng lượt vẽ. Mảnh nào cùng xương thì cho dùng chung một khung.
 */
export function shareSkeletons(root: THREE.Object3D) {
  const seen: THREE.Skeleton[] = [];
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const s = m.skeleton, same = seen.find((k) => k.bones.length === s.bones.length && k.bones.every((b, i) => b === s.bones[i]) && k.boneInverses.every((b, i) => b.equals(s.boneInverses[i])));
    if (same) m.skeleton = same; else seen.push(s);
  });
}

/** Lượt vẽ hiện tại của trận: 0 = không gộp lượt (ảnh chân dung, xem trước…), khác 0 = mọi lượt vẽ trong khung này cùng một tư thế. */
let poseStamp = 0, poseCount = 0;
const posed = new WeakMap<THREE.Skeleton, number>();
const update = THREE.Skeleton.prototype.update;
THREE.Skeleton.prototype.update = function (this: THREE.Skeleton) {
  if (poseStamp) { if (posed.get(this) === poseStamp && this.boneTexture) return; posed.set(this, poseStamp); }
  update.call(this);
};
/** Từ đây tới `posesEnd`, mỗi khung xương chỉ tính một lần dù được vẽ ở nhiều lượt (bóng, mặt nước, AO, cảnh chính). */
export function posesBegin() { poseStamp = ++poseCount; }
export function posesEnd() { poseStamp = 0; }

// ───────────────────────── Vị trí mọi vật ─────────────────────────

let sweeping = false;
/** Lượt tính vị trí cả cảnh mỗi khung bỏ qua nhánh này khi `idle()`: ba lô bom, súng đang cất, vỏ viền đều ẩn mà chiếm nửa số nút của mỗi người. */
export function restWhile(o: THREE.Object3D, idle: () => boolean) {
  const go = o.updateMatrixWorld;
  o.updateMatrixWorld = function (force) { if (!sweeping || !idle()) go.call(o, force); };
}
/** Tính vị trí mọi vật trong cảnh, một lần cho cả khung. */
export function sweep(scene: THREE.Object3D) { sweeping = true; try { scene.updateMatrixWorld(); } finally { sweeping = false; } }
