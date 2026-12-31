import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import { buildHand, mixPose, POSES, setPose, clonePose } from '../src/game/fpHand';
import { handOnTube, LIFT, MUFFLE_GUN, MUFFLE_T, muffleAt, muffleBeats, sampleMuffle, TUBE_HOLD, TUBE_OPEN, type MuffleGun } from '../src/game/muffleSwap';
import { SUPPRESSORS } from '../src/game/weapons';

// Tháo / lắp ống giảm thanh (người dùng 2026-12-31): có hoạt ảnh cả hai góc nhìn, úp tay lên ống mà vặn ra, tay với súng không xiên qua nhau.
const GUNS = Object.keys(SUPPRESSORS) as MuffleGun[];
const holder = (id: MuffleGun) => {
  const c = new Character('thu', 'blue', false, 1), w = newWeapon(id);
  c.slots[w.def.slot] = w; c.current = w.def.slot; c.drawEnd = c.nextFire = 0;
  return { c, w, swap: SUPPRESSORS[id]!.swap };
};

describe('luật tháo lắp ống', () => {
  it.each(GUNS)('%s: xong đúng giờ mới đổi trạng thái, trong lúc làm không bắn, không nạp', (id) => {
    const { c, w, swap } = holder(id), off = !!w.suppressorOff;
    expect(c.startMuffle(10)).toBe(true);
    expect(c.startMuffle(10.1)).toBe(false);
    expect(c.canFire(10 + swap / 2)).toBe(false);
    expect(c.startReload(10 + swap / 2)).toBe(false);
    expect(c.tickMuffle(10 + swap - 0.01)).toBe(false);
    expect(!!w.suppressorOff).toBe(off);
    expect(c.tickMuffle(10 + swap)).toBe(true);
    expect(!!w.suppressorOff).toBe(!off);
    expect(c.muffle).toBeNull();
    expect(c.canFire(10 + swap + 0.01)).toBe(true);
  });
  it('bỏ dở thì ống giữ nguyên và bắn lại được ngay', () => {
    const { c, w } = holder('usp_s'), off = !!w.suppressorOff;
    c.startMuffle(10); c.dropMuffle(10.5);
    expect([c.muffle, !!w.suppressorOff, c.canFire(10.51)]).toEqual([null, off, true]);
  });
  it('đổi súng giữa chừng thì bỏ dở', () => {
    const { c, w } = holder('usp_s'), off = !!w.suppressorOff;
    c.slots.knife = newWeapon('dao'); c.startMuffle(10); c.switchTo('knife', 10.5); c.tickMuffle(10.6);
    expect([c.muffle, !!w.suppressorOff]).toEqual([null, off]);
  });
  it('súng không có ống tháo rời thì không làm gì', () => {
    const c = new Character('thu', 'blue', false, 1), w = newWeapon('ak47'); c.slots.primary = w; c.current = 'primary'; c.drawEnd = c.nextFire = 0;
    expect(c.startMuffle(10)).toBe(false);
  });
});

describe('nhịp hoạt ảnh', () => {
  it('lắp là tháo chạy ngược', () => {
    const { c, w, swap } = holder('m4a1s'); w.suppressorOff = false; c.startMuffle(0); const a = c.muffleU(swap * 0.3)!;
    c.dropMuffle(0); w.suppressorOff = true; c.nextFire = c.drawEnd = 0; c.startMuffle(0);
    expect(c.muffleU(swap * 0.7)!).toBeCloseTo(a, 6);
  });
  it('đủ ba tiếng vặn và một tiếng rời nòng, không phụ thuộc số khung hình', () => {
    for (const on of [false, true]) for (const n of [13, 60, 240]) {
      const all: number[] = []; for (let i = 0; i < n; i++) all.push(...muffleBeats(i / n, (i + 1) / n, on));
      expect(all.length).toBe(MUFFLE_T.twists.length + 1);
    }
  });
  it.each(GUNS)('%s: tay và ống đi liền mạch, không nhảy', (id) => {
    const N = Math.round(SUPPRESSORS[id]!.swap * 60); let hand: THREE.Vector3 | null = null, tube: THREE.Vector3 | null = null;
    for (let i = 0; i <= N; i++) {
      const s = sampleMuffle(id, i / N), f = muffleAt(i / N), p = s.parts![0], t = new THREE.Vector3().setFromMatrixPosition(p.m);
      if (tube && p.visible) expect(t.distanceTo(tube)).toBeLessThan(0.07);
      tube = t;
      if (f.handW >= 1 && s.leftTarget) { if (hand) expect(s.leftTarget.pos.distanceTo(hand)).toBeLessThan(0.07); hand = s.leftTarget.pos.clone(); } else hand = null;
    }
  });
});

describe('bàn tay úp lên ống, không cắm vào ống', () => {
  const hand = buildHand('L', new THREE.MeshBasicMaterial(), new THREE.Color(1, 1, 1), null), v = new THREE.Vector3(), N = 5;
  /** Khoảng hở nhỏ nhất (mm, âm = lún) giữa mặt các khối bàn tay và mặt ống. */
  const gap = (id: MuffleGun, closed: number, angle: number) => {
    setPose(hand, mixPose(TUBE_OPEN, TUBE_HOLD, closed, clonePose(POSES.open))); hand.root.updateMatrixWorld(true);
    const on = handOnTube(id, angle, LIFT * (1 - closed)); let min = Infinity;
    hand.root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!, M = on.clone().multiply(m.matrixWorld);
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
        const k = [i / N, j / N, s], q = [k[a], k[(a + 1) % 3], k[(a + 2) % 3]];
        v.set(b.min.x + (b.max.x - b.min.x) * q[0], b.min.y + (b.max.y - b.min.y) * q[1], b.min.z + (b.max.z - b.min.z) * q[2]).applyMatrix4(M);
        min = Math.min(min, Math.hypot(v.x, v.y) - MUFFLE_GUN[id].r);
      }
    });
    return min * 1000;
  };
  it.each(GUNS)('%s: mọi mức khép đều hở, khép hẳn thì áp sát', (id) => {
    for (const k of [0, 0.25, 0.5, 0.75, 1]) expect(gap(id, k, 1.1)).toBeGreaterThan(-0.2);
    expect(gap(id, 1, 1.1)).toBeLessThan(2.5);
  });
  it('lòng tay ở phía trái / trên ống, hướng vào ống', () => {
    for (const p of MUFFLE_T.twists) {
      const a = muffleAt((p[0] + p[1]) / 2).hand, palm = new THREE.Vector3(0, 0, -1).transformDirection(handOnTube('usp_s', a));
      expect(palm.y).toBeLessThan(-0.5);   // úp xuống
    }
  });
});
