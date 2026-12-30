import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TP_SEAT, seatOffset, type GunRear, type Torso } from '../../../src/game/tpSeat';

const LONG: GunRear = { z: -0.42, halfW: 0.022, top: 0.03 }, SHORT: GunRear = { z: -0.19, halfW: 0.02, top: 0.03 };
/** Súng trong hệ xương Chest như clip gốc: gốc súng trước ngực, nòng lệch `yaw` (rad) sang trái người. */
const gunAt = (yaw: number, x = 0.04, y = 0.12, z = 0.26) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
/** Các điểm trên hai mép báng sau khi dời, trong hệ xương Chest. */
function stockPoints(m: THREE.Matrix4, rear: GunRear, T: Torso) {
  const o = seatOffset(m, rear, new THREE.Vector3(), T), pts: THREE.Vector3[] = [];
  for (let z = 0; z >= rear.z; z += rear.z / 20) for (const s of [-1, 1]) pts.push(new THREE.Vector3(o.x + s * rear.halfW, o.y, o.z + z).applyMatrix4(m));
  return pts;
}
/** Điểm nằm sâu trong thân áo bo góc bao nhiêu (m); âm = ở ngoài. */
function depth(p: THREE.Vector3, T: Torso) {
  const qx = Math.abs(p.x) - (T.x - T.round), qz = Math.abs(p.z) - (T.z - T.round);
  return T.round - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0);
}

describe('seatOffset', () => {
  it.each((['police', 'thief'] as const).flatMap((o) => [0, 0.2, 0.42, 0.6].map((yaw) => [o, yaw] as const)))('%s, súng báng dài, nòng lệch %f rad: báng nằm sát ngoài sườn phải, không xuyên thân', (o, yaw) => {
    const T = TP_SEAT.torso[o], pts = stockPoints(gunAt(yaw), LONG, T), worst = Math.max(...pts.map((p) => depth(p, T)));
    expect(worst).toBeLessThanOrEqual(TP_SEAT.press + 1e-3);
    expect(worst).toBeGreaterThan(-0.03);                       // vẫn áp sát để kẹp được, không bay ra xa
    expect(pts.at(-2)!.x).toBeLessThan(-T.x + 2 * LONG.halfW); // bên phải người (−X)
  });
  it('báng nằm dưới nách', () => {
    const m = gunAt(0.42), o = seatOffset(m, LONG, new THREE.Vector3());
    expect(new THREE.Vector3(0, o.y + LONG.top, 0).applyMatrix4(m).y).toBeLessThanOrEqual(TP_SEAT.armpit + 1e-6);
  });
  it('súng đuôi ngắn: giữ giữa ngực, chỉ đẩy ra trước cho đuôi súng tì mặt áo', () => {
    const m = gunAt(0), o = seatOffset(m, SHORT, new THREE.Vector3());
    expect([o.x, o.y]).toEqual([0, 0]);
    expect(new THREE.Vector3(0, 0, o.z + SHORT.z).applyMatrix4(m).z).toBeCloseTo(TP_SEAT.torso.police.front, 5);
  });
  it('súng đuôi ngắn đã ở trước ngực thì giữ nguyên chỗ', () => {
    expect(seatOffset(gunAt(0, 0.04, 0.12, 0.4), SHORT, new THREE.Vector3()).length()).toBe(0);
  });
});
