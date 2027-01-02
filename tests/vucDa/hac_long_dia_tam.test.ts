import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { view, type HacLongView } from '../../src/game/vucDa/bosses/hac_long_dia_tam';
import { HOME, LAVA, M } from '../../src/game/vucDa/bosses/hac_long_dia_tam_bay';
import { LONG_CUE } from '../../src/game/vucDa/bosses/hac_long_phim';
import { film } from '../../src/game/vucDa/films/hac_long_dia_tam';
import type { BossPose } from '../../src/game/vucDa/zodiac';
import { room } from '../../src/world/kheVong/layout';

/** Gốc đặt sao cho toạ độ thế giới là toạ độ sân: x sang phải, −z đi sâu vào mỏ. */
const WIDE = 64, DEEP = 48, STEP = 1 / 60;
const pose = (o: Partial<BossPose> = {}): BossPose => ({
  kind: 'hac_long_dia_tam', x: HOME[0], y: 0, z: -HOME[1], yaw: Math.PI, phase: 0, state: 'intro', at: 0, until: 99, action: '',
  beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1, ...o,
});
/** Vải vẽ giả: lõi ngực và mắt rồng có ảnh vẽ bằng canvas, ở đây chỉ cần dựng được hình. */
const blank: unknown = new Proxy(function () { /* rỗng */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(1 << 22) : k === 'width' || k === 'height' ? 256 : blank), set: () => true, apply: () => blank });
let dragon: HacLongView; const at = new THREE.Vector3(), last = new THREE.Vector3(), m4 = new THREE.Matrix4();
/** Chiếu phim từ `from` tới `to`, mỗi khung gọi `see`. */
function play(from: number, to: number, see: (i: number) => void, o: Partial<BossPose> = {}) {
  for (let i = from; i <= to + 1e-6; i += STEP) { dragon.update(pose({ introT: i, ...o }), i + 10, STEP); dragon.root.updateMatrixWorld(true); see(i); }
}
const head = (out: THREE.Vector3) => dragon.m.head.getWorldPosition(out);
/** Chuỗi khúc vảy của thân bay: lưới nhân bản có nhiều khúc nhất. */
function chain() {
  let big: THREE.InstancedMesh | null = null; const bay = dragon.root.children[dragon.root.children.length - 1];
  bay.traverse((o) => { const v = o as THREE.InstancedMesh; if (v.isInstancedMesh && (!big || v.instanceMatrix.count > big.instanceMatrix.count)) big = v; }); return { mesh: big! as THREE.InstancedMesh, bay };
}

describe('Thìn · Hắc Long Thiên Đồng ra mắt', () => {
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => blank, createElementNS: () => blank }); dragon = view() as HacLongView; });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('bay vào từ ngoài sân, không khung nào nhảy quá xa', () => {
    dragon.reset(); let first = true, far = 0;
    play(-4, M.plunge, (i) => { head(at); if (first) { expect(-at.z).toBeLessThan(-20); expect(at.y).toBeGreaterThan(20); } else far = Math.max(far, at.distanceTo(last)); if (i > -2.4 && i < M.dive) { expect(at.x).toBeGreaterThan(6); expect(at.x).toBeLessThan(WIDE - 6); } last.copy(at); first = false; });
    expect(far).toBeLessThan(1.1);   // 54 m mỗi giây phim là nhanh nhất
    expect(at.y).toBeLessThan(LAVA + 2); expect(at.y).toBeGreaterThan(LAVA - 3);
  });

  it('thân dài liền khúc: khúc sau luôn chạm khúc trước, khúc đầu dính gáy', () => {
    dragon.reset(); const a = new THREE.Vector3(), b = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    for (const i of [-3, -2, -1.2, -0.4, 0.2, 0.7]) {
      play(i, i, () => {}); const { mesh, bay } = chain(); expect(bay.visible).toBe(true); expect(mesh.count).toBeGreaterThan(90); mesh.getMatrixAt(0, m4); m4.premultiply(mesh.matrixWorld).decompose(a, q, s); expect(a.distanceTo(head(at))).toBeLessThan(1.2);
      for (let k = 1; k < mesh.count; k++) { mesh.getMatrixAt(k, m4); m4.premultiply(mesh.matrixWorld).decompose(b, q, s); expect(b.distanceTo(a)).toBeLessThan(s.x * 0.98); a.copy(b); }   // mỗi khúc dài bằng bán kính của nó
    }
  });

  it('bốn chân rồng: khớp liền nhau, cẳng và vuốt không cắm vào thân, hai bên không đụng nhau, và có quạt thật', () => {
    dragon.reset(); const ball = { c: [] as THREE.Vector3[], r: [] as number[] }, s = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), ax = new THREE.Vector3(), swing = [9, -9]; let inside = 9, apart = 9, loose = 0;
    for (let i = -3.3; i < M.dive + 0.7; i += 0.11) {
      play(i, i, () => {}); const { mesh, bay } = chain(), legs = (bay.children[1] as THREE.Group).children as THREE.InstancedMesh[]; ball.c.length = ball.r.length = 0;
      for (let k = 0; k < mesh.count; k++) { mesh.getMatrixAt(k, m4); m4.decompose(v, q, s); ball.c.push(v.clone()); ball.r.push(s.x); }
      const [thigh, fore, shank, left, right] = legs, cloud: THREE.Vector3[][] = [[], [], [], []];
      for (const [o, one] of [[fore, 0], [shank, 1], [left, 2], [right, 3]] as const) for (let n = 0; n < o.count; n++) {
        o.getMatrixAt(n, m4); const g = o.geometry.attributes.position, leg = one < 2 ? one * 2 + n : n * 2 + (one === 2 ? 1 : 0);   // phải rồi trái, trước rồi sau
        for (let k = 0; k < g.count; k += 23) { v.fromBufferAttribute(g, k); if (one < 2 && (v.z < 1.2 || Math.hypot(v.x, v.y) > 1.1)) continue; cloud[leg].push(v.clone().applyMatrix4(m4)); }
      }
      for (const pts of cloud) for (const p of pts) for (let k = 0; k < ball.c.length; k++) { const d = p.distanceTo(ball.c[k]); if (d < ball.r[k] * 1.6) { const n = ball.c[Math.min(k + 1, ball.c.length - 1)], w = ax.copy(n).sub(ball.c[k]).normalize(), u = p.clone().sub(ball.c[k]), z = u.dot(w); inside = Math.min(inside, Math.sqrt(Math.max(0, u.lengthSq() - z * z)) / ball.r[k]); } }
      for (const pair of [0, 2]) for (const p of cloud[pair]) for (const o of cloud[pair + 1]) apart = Math.min(apart, p.distanceTo(o));
      for (let n = 0; n < thigh.count; n++) { thigh.getMatrixAt(n, m4); const knee = new THREE.Vector3(0, 0, 4).applyMatrix4(m4), o = n < 2 ? fore : shank; o.getMatrixAt(n % 2, m4); loose = Math.max(loose, knee.distanceTo(new THREE.Vector3().setFromMatrixPosition(m4))); if (n === 0) { const z = new THREE.Vector3(0, 0, 1).transformDirection(m4).dot(ax.copy(ball.c[10]).sub(ball.c[16]).normalize()); swing[0] = Math.min(swing[0], z); swing[1] = Math.max(swing[1], z); } }
    }
    expect(loose).toBeLessThan(0.01); expect(inside).toBeGreaterThan(1.02); expect(apart).toBeGreaterThan(0.8); expect(swing[1] - swing[0]).toBeGreaterThan(0.25);
  });

  it('cả phim không phần nào của rồng chạm vào đội đang đứng xem', () => {
    dragon.reset(); const P = room(5).marks.filter((m) => m.id === 'P'), v = new THREE.Vector3(), g4 = new THREE.Matrix4(); let near = 99; expect(P.length).toBeGreaterThanOrEqual(5);
    for (let i = -3.9; i < 7.5; i += 0.1) play(i, i, () => dragon.root.traverseVisible((o) => {
      const m = o as THREE.InstancedMesh, pos = (m as THREE.Mesh).geometry?.attributes?.position; if (!pos || !m.isMesh || m.userData.noBulletHoles && !m.isInstancedMesh) return;
      for (let n = 0, N = m.isInstancedMesh ? m.count : 1; n < N; n++) {
        if (m.isInstancedMesh) { m.getMatrixAt(n, g4); g4.premultiply(m.matrixWorld); } else g4.copy(m.matrixWorld);
        for (let k = 0; k < pos.count; k += 97) { v.fromBufferAttribute(pos, k).applyMatrix4(g4); if (v.y > 30) continue; for (const p of P) { const d = Math.hypot(v.x - p.x, -v.z - p.y, v.y - Math.min(2, Math.max(0, v.y))); near = Math.min(near, d); } }
      }
    }));
    expect(near).toBeGreaterThan(3);
  });

  it('lặn hết xuống giếng rồi mới trồi lên đúng chỗ, thân đứng hiện lại đủ', () => {
    dragon.reset(); const on = dragon.m.coil.visible; play(0.5, 0.5, () => {}); expect(dragon.m.coil.visible).toBe(false);
    play(M.gone + 0.2, M.still - 0.1, () => { expect(chain().bay.visible).toBe(false); expect(dragon.m.root.visible).toBe(false); expect(dragon.m.hands.every((h) => !h.visible)).toBe(true); });
    for (const [side, t] of [[1, M.left], [0, M.right]] as const) play(t, t, () => { const h = dragon.m.hands[side]; expect(h.visible).toBe(true); expect(Math.abs(h.position.y)).toBeLessThan(0.05); });
    let low = 99; play(M.stood, M.stood, () => { low = head(at).y; }); expect(dragon.m.coil.visible).toBe(on); expect(dragon.m.root.visible).toBe(true); expect(low).toBeGreaterThan(12);
    expect(dragon.root.position.x).toBe(HOME[0]); expect(dragon.root.position.z).toBe(-HOME[1]);
  });

  it('đứng yên suốt đoạn nói, hết câu thì về lại dáng đứng', () => {
    dragon.reset(); const [a, b] = film.calm, still = new THREE.Vector3(); expect(b - a).toBeGreaterThan(0.3); expect(a).toBeGreaterThanOrEqual(film.stood);
    const see = (introT: number, boast?: number) => { dragon.update(pose({ introT, boast }), 20, STEP); dragon.root.updateMatrixWorld(true); return head(new THREE.Vector3()); };
    still.copy(see(a)); for (const i of [a + 0.1, (a + b) / 2, b]) expect(see(i).distanceTo(still)).toBeLessThan(0.02);
    expect(see(b, 0).distanceTo(still)).toBeLessThan(0.05); expect(see(b, 1).distanceTo(still)).toBeLessThan(0.1);
    expect(see(b, 0.5).y).toBeGreaterThan(still.y + 2);   // vươn hết cỡ khỏi giếng
    expect(-see(b, 0.84).z).toBeLessThan(-still.z - 0.5);   // chồm về phía đội lúc phun lửa
  });

  it('bỏ qua giữa chừng thì vào trận đủ thân, đúng chỗ', () => {
    dragon.reset(); play(-1, -1, () => {}); dragon.update(pose({ state: 'ready' }), 12, STEP);
    expect(chain().bay.visible).toBe(false); expect(dragon.m.coil.visible).toBe(true); expect(dragon.m.root.visible).toBe(true); expect(dragon.m.hands.every((h) => h.visible)).toBe(true); expect(dragon.root.position.toArray()).toEqual([HOME[0], 0, -HOME[1]]);
  });

  it('máy quay ở trong sân, mốc rung máy khớp phim', () => {
    for (const s of film.scene.shots) for (const [x, y] of [s.from, s.to]) { expect(s.yard).toBe(true); expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(WIDE); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(DEEP); }
    expect(LONG_CUE).toMatchObject({ left: M.left, right: M.right, roar: M.plunge, rise: M.rise, title: M.title }); expect(film.scene.title).toBe(M.title);
  });
});
