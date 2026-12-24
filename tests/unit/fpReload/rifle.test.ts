import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { sampleRifle, RIFLES } from '../../../src/game/fpReloadRifle';
import { reloadStyleOf } from '../../../src/game/fpReloadApi';
import { WEAPONS } from '../../../src/game/weapons';

/** Súng giả có node LeftHandGrip + Magazine như GLB thật. */
function fakeGun(bullpup: boolean) {
  const g = new THREE.Group();
  const lg = new THREE.Object3D(); lg.name = 'LeftHandGrip'; lg.position.set(0, 0, bullpup ? 0.2 : 0.33);
  const m = new THREE.Object3D(); m.name = 'Magazine'; m.position.set(0, 0.006, bullpup ? -0.18 : 0.11);
  g.add(lg, m);
  return g;
}
const durOf = (id: string) => (WEAPONS as unknown as Record<string, { reloadTime: number }>)[id].reloadTime;

describe('nạp đạn súng trường thủ tục', () => {
  it('đăng ký đủ 7 khẩu', () => {
    for (const w of ['ak47', 'galil', 'm4a4', 'm4a1s', 'famas', 'aug', 'sg553']) expect(reloadStyleOf(w)).toBeDefined();
    expect(RIFLES.length).toBe(7);
  });
  for (const id of RIFLES) {
    it(`${id}: mượt ở 60 Hz, về đúng chỗ cầm`, () => {
      const gun = fakeGun(id === 'famas' || id === 'aug');
      const dur = durOf(id), dt = 1 / 60;
      // sampleRifle trả đối tượng dùng chung → chép ra trước khi lấy mẫu kế
      const snap = (x: ReturnType<typeof sampleRifle>) => ({ gunOffset: x.gunOffset!.clone(), gunRot: x.gunRot!.clone(), leftTarget: x.leftTarget ? { pos: x.leftTarget.pos.clone() } : null });
      let prev = snap(sampleRifle(id, 0, dur, gun));
      let maxGun = 0, maxRot = 0, maxHand = 0;
      for (let t = dt; t <= dur + 1e-9; t += dt) {
        const s = snap(sampleRifle(id, t, dur, gun));
        maxGun = Math.max(maxGun, s.gunOffset!.distanceTo(prev.gunOffset!));
        maxRot = Math.max(maxRot, Math.abs(s.gunRot!.x - prev.gunRot!.x), Math.abs(s.gunRot!.y - prev.gunRot!.y), Math.abs(s.gunRot!.z - prev.gunRot!.z));
        if (s.leftTarget && prev.leftTarget) maxHand = Math.max(maxHand, s.leftTarget.pos.distanceTo(prev.leftTarget.pos));
        prev = s;
      }
      expect(maxGun).toBeLessThan(0.012);   // < 1.2 cm / khung
      expect(maxRot).toBeLessThan(0.12);    // < ~7° / khung
      expect(maxHand).toBeLessThan(0.08);   // tay < 8 cm / khung (≈ 4.8 m/s)
      const end = sampleRifle(id, dur, dur, gun);
      expect(end.gunOffset!.length()).toBeLessThan(1e-6);
      expect(end.leftTarget).toBeNull();
      expect(end.leftHand).toBe('grip');
      expect(end.magVisible).toBe(true);
      expect(end.magPos!.distanceTo(gun.getObjectByName('Magazine')!.position)).toBeLessThan(1e-6);
      // tay nắm băng ở pha thay băng, băng không bị ẩn
      const ts = Array.from({ length: 200 }, (_, i) => { const x = sampleRifle(id, (i / 199) * dur, dur, gun); return { magVisible: x.magVisible, leftHand: x.leftHand }; });
      expect(ts.every((s) => s.magVisible)).toBe(true); // băng luôn hiện khi ở trong tay (đổi ngoài khung hình)
      expect(ts.some((s) => s.leftHand === 'mag')).toBe(true);
    });
  }
});
