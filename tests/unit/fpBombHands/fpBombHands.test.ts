import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildHand, type Side } from '../../../src/game/fpHand';
import { BombArms, BombHands, BOMB_BOXES, type Box } from '../../../src/game/fpBombHands';

/** Cảnh tay giả theo cây xương của tay lựu .glb (FP_*_luu_no): Root → UpperArm → LowerArm → Hand + bàn tay 5 ngón. */
function fakeArms() {
  const scene = new THREE.Group();
  const root = new THREE.Group();
  root.name = 'Root';
  scene.add(root);
  const at: Record<Side, [number, number, number]> = { R: [0.22, -0.32, 0], L: [-0.12, -0.3, -0.15] };
  for (const s of ['R', 'L'] as Side[]) {
    const up = new THREE.Group(); up.name = 'UpperArm_' + s; up.position.set(...at[s]);
    const lo = new THREE.Group(); lo.name = 'LowerArm_' + s; lo.position.set(0, -0.34, 0);
    const ha = new THREE.Group(); ha.name = 'Hand_' + s; ha.position.set(0, -0.32, 0);
    ha.add(buildHand(s, new THREE.MeshBasicMaterial(), new THREE.Color(1, 1, 1), null).root);
    root.add(up); up.add(lo); lo.add(ha);
  }
  return scene;
}

/** Đỉnh các khối của bàn tay `side`, trong hệ thân bom. */
function handPoints(scene: THREE.Object3D, side: Side, body: THREE.Matrix4) {
  scene.updateMatrixWorld(true);
  const inv = body.clone().invert();
  const out = new Map<string, THREE.Vector3[]>();
  scene.getObjectByName('FingerHand_' + side)!.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position');
    const list: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) list.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv));
    out.set(m.name.replace('fp_arms_', ''), list);
  });
  return out;
}
/** Độ lún sâu nhất của điểm vào các hộp (0 nếu ở ngoài). */
function depth(p: THREE.Vector3, boxes: readonly Box[]) {
  let d = 0;
  for (const [a, b] of boxes) d = Math.max(d, Math.min(p.x - a.x, b.x - p.x, p.y - a.y, b.y - p.y, p.z - a.z, b.z - p.z));
  return d;
}
/** Khoảng cách tới hộp gần nhất (0 nếu ở trong). */
function dist(p: THREE.Vector3, boxes: readonly Box[]) {
  let d = Infinity;
  for (const [a, b] of boxes) {
    const dx = Math.max(a.x - p.x, 0, p.x - b.x), dy = Math.max(a.y - p.y, 0, p.y - b.y), dz = Math.max(a.z - p.z, 0, p.z - b.z);
    d = Math.min(d, Math.hypot(dx, dy, dz));
  }
  return d;
}

function carry(down = 0) {
  const scene = fakeArms();
  const arms = BombArms.from(scene)!;
  const hands = new BombHands(arms);
  const body = new THREE.Matrix4().compose(
    new THREE.Vector3(0.06 - 0.06 * down, -0.21 - 0.05 * down, -0.46 - 0.12 * down),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1 * down, 0, 0)),
    new THREE.Vector3(1, 1, 1),
  );
  hands.pose(body, down, 0, new THREE.Vector3(), 0, 0);
  hands.apply(new THREE.Matrix4(), 0);
  return { scene, body };
}

describe('fpBombHands: tay cầm bom', () => {
  for (const down of [0, 1]) {
    for (const side of ['L', 'R'] as Side[]) {
      it(`${down ? 'đặt' : 'cầm'} — tay ${side}: ngón không lún vào bom, ngón cái không lơ lửng`, () => {
        const { scene, body } = carry(down);
        const pts = handPoints(scene, side, body);
        for (const [name, list] of pts) {
          if (name === 'thenar') continue;   // gò cái: đệm mềm, cố ý ép vào mặt bom (ẩn giữa lòng tay và bom)
          expect(Math.max(...list.map((p) => depth(p, BOMB_BOXES))), name).toBeLessThan(0.002);
        }
        for (const n of ['thumb1', 'thumb2']) expect(Math.min(...pts.get(n)!.map((p) => dist(p, BOMB_BOXES))), n).toBeLessThan(0.006);
        expect(pts.size).toBeGreaterThan(10);
      });
    }
  }
});
