import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SCRIPTS, sampleScript, type GunGeom } from '../../../src/game/fpReloadPistolSmg';
import { reloadStyleOf } from '../../../src/game/fpReloadApi';
import { WEAPONS } from '../../../src/game/weapons';

const IDS = ['glock18', 'usp_s', 'p2000', 'p250', 'five_seven', 'tec9', 'cz75', 'deagle', 'r8', 'dual_berettas',
  'mac10', 'mp9', 'mp7', 'mp5sd', 'ump45', 'p90', 'bizon'];
const GEO: GunGeom = { min: new THREE.Vector3(-0.015, -0.12, -0.08), max: new THREE.Vector3(0.015, 0.03, 0.12), magRest: new THREE.Vector3(0, -0.05, -0.04) };

describe('nạp đạn súng lục + tiểu liên', () => {
  it('đăng ký đủ 17 khẩu', () => { for (const id of IDS) expect(reloadStyleOf(id), id).toBeDefined(); });

  for (const id of IDS) {
    const dur = WEAPONS[id as keyof typeof WEAPONS].reloadTime;
    it(`${id}: bắt đầu và kết thúc ở tư thế nghỉ, băng hiện, tay trái nhả`, () => {
      for (const t of [0, dur]) {
        const s = sampleScript(SCRIPTS[id], t, dur, GEO);
        expect(s.gunOffset!.length()).toBeLessThan(1e-6);
        expect(Math.abs(s.gunRot!.x) + Math.abs(s.gunRot!.y) + Math.abs(s.gunRot!.z)).toBeLessThan(1e-6);
        if (s.magPos) { expect(s.magVisible).toBe(true); expect(s.magPos.distanceTo(GEO.magRest!)).toBeLessThan(1e-6); }
        if (s.leftTarget) expect(s.leftTarget.w).toBeLessThan(0.5);
      }
    });
    it(`${id}: liên tục (bước 1/60 s không nhảy quá 6 cm / 15°), không NaN`, () => {
      let prev = sampleScript(SCRIPTS[id], 0, dur, GEO);
      for (let t = 1 / 60; t <= dur + 1e-9; t += 1 / 60) {
        const s = sampleScript(SCRIPTS[id], t, dur, GEO);
        expect(Number.isFinite(s.gunOffset!.x + s.gunRot!.z)).toBe(true);
        expect(s.gunOffset!.distanceTo(prev.gunOffset!)).toBeLessThan(0.06);
        expect(Math.abs(s.gunRot!.z - prev.gunRot!.z)).toBeLessThan(THREE.MathUtils.degToRad(15));
        expect(Math.abs(s.gunRot!.x - prev.gunRot!.x)).toBeLessThan(THREE.MathUtils.degToRad(15));
        expect(Math.abs(s.gunRot!.y - prev.gunRot!.y)).toBeLessThan(THREE.MathUtils.degToRad(15));
        if (s.leftTarget && prev.leftTarget) expect(s.leftTarget.pos.distanceTo(prev.leftTarget.pos)).toBeLessThan(0.1);
        prev = s;
      }
    });
  }

  it('P90: hướng tay trái úp nóc giữ suốt lượt (không bật/tắt giữa chừng → không giật hướng)', () => {
    const dur = WEAPONS.p90.reloadTime;
    for (let t = 1 / 60; t < dur; t += 1 / 60) {
      const s = sampleScript(SCRIPTS.p90, t, dur, GEO);
      if (s.leftTarget) expect(s.leftTarget.quat).toBeDefined();
    }
  });

  it('súng lục băng ở báng: băng rời khỏi báng rồi trở lại, có lúc ẩn', () => {
    const dur = WEAPONS.glock18.reloadTime;
    let hidden = false, dropped = false;
    for (let t = 0; t <= dur; t += 1 / 60) {
      const s = sampleScript(SCRIPTS.glock18, t, dur, GEO);
      if (!s.magVisible) hidden = true;
      if (s.magPos!.y < GEO.magRest!.y - 0.2) dropped = true;
    }
    expect(hidden && dropped).toBe(true);
  });

  it('ngón cái phải bấm nút nhả băng ở đầu pha', () => {
    const dur = WEAPONS.usp_s.reloadTime;
    expect(sampleScript(SCRIPTS.usp_s, dur * 0.12, dur, GEO).rightHand).toBe('press');
    expect(sampleScript(SCRIPTS.usp_s, dur * 0.5, dur, GEO).rightHand).toBe('grip');
  });

  it('không có node Magazine thì không điều khiển băng', () => {
    const s = sampleScript(SCRIPTS.glock18, 0.5, 2.2, { ...GEO, magRest: null });
    expect(s.magPos).toBeUndefined();
  });
});

describe('băng mới nằm trong tay trái', () => {
  for (const id of ['glock18', 'mp7', 'p90', 'bizon']) {
    it(`${id}: khi tay cầm băng ('mag'), băng đi theo đích tay; đã cắm thì về đúng chỗ nghỉ`, () => {
      const dur = WEAPONS[id as keyof typeof WEAPONS].reloadTime;
      let held = 0;
      let prevOff: THREE.Vector3 | null = null;
      for (let t = 0; t <= dur; t += 1 / 60) {
        const s = sampleScript(SCRIPTS[id], t, dur, GEO);
        if (s.leftHand === 'mag' && s.leftTarget && s.magVisible) {
          const off = s.leftTarget.pos.clone().sub(s.magPos!);
          if (prevOff && off.distanceTo(prevOff) < 1e-6) held++;
          prevOff = off;
        }
      }
      expect(held).toBeGreaterThan(10);
      const end = sampleScript(SCRIPTS[id], dur * 0.7, dur, GEO);
      expect(end.magVisible).toBe(true);
      expect(end.magPos!.distanceTo(GEO.magRest!)).toBeLessThan(1e-6);
    });
  }
});
