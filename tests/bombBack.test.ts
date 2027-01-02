import { describe, expect, it } from 'vitest';
import { Box3, Raycaster, Vector3 } from 'three';
import { appearanceOf } from '../src/game/appearance';
import { Character, newWeapon } from '../src/game/character';
import { CharacterModel } from '../src/game/characterModel';

describe('Bom đeo trên mô hình dự phòng', () => {
  it('áp vào áo hoặc giáp và ẩn khi rút bom hay thả bom', () => {
    const c = new Character('Tấn công', 'orange', false);
    c.prepareRound('attack', false);
    c.slots.bomb = newWeapon('bom');
    const model = new CharacterModel(c.team, appearanceOf(c.name)), pack = model['backpack'];
    for (const armor of [0, 100, 0]) {
      c.armor = armor;
      model.update(c, 1, 1 / 60);
      model.root.updateMatrixWorld(true);
      // Đo đúng mặt áo ngang giữa bom, tránh tính cả mũ và phụ kiện nhô ra phía sau.
      const origin = pack.getWorldPosition(new Vector3());
      origin.z += 0.3;
      const ray = new Raycaster(origin, new Vector3(0, 0, -1));
      const [back] = ray.intersectObjects(model['upper'].children.filter(o => o !== pack && o.visible));
      const gap = new Box3().setFromObject(pack, true).min.z - back.point.z;
      expect(pack.visible).toBe(true);
      expect(gap).toBeLessThanOrEqual(0);
      expect(gap).toBeGreaterThan(-0.005);
    }
    c.current = 'bomb';
    model.update(c, 1, 1 / 60);
    expect(pack.visible).toBe(false);
    c.current = 'knife';
    delete c.slots.bomb;
    model.update(c, 1, 1 / 60);
    expect(pack.visible).toBe(false);
  });
});
