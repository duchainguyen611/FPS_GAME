import { describe, expect, it } from 'vitest';
import { bigMapView, drawBombIcon, forwardXZ, rotXZ, showBombCarrier, siteLetterSpot, unrotXZ } from '../src/ui/mapView';
import type { Character } from '../src/game/character';

const box = [{ x: -40, z: -30 }, { x: 40, z: 30 }];
const W = 800;

describe('bản đồ lớn xoay theo hướng nhìn', () => {
  it('đặt hướng nhìn của người chơi lên phía trên ở mọi góc', () => {
    for (const yaw of [0, 0.7, Math.PI / 2, 2.5, -1.2]) {
      const f = forwardXZ(yaw), d = rotXZ(f.x, f.z, yaw);
      expect(d.x).toBeCloseTo(0, 6);
      expect(d.y).toBeCloseTo(-1, 6);
    }
  });

  it('điểm phía trước người chơi hiện phía trên điểm người chơi', () => {
    const yaw = 1.1, v = bigMapView(box, yaw, W), me = { x: 5, z: -3 }, f = forwardXZ(yaw);
    const a = v.P(me.x, me.z), b = v.P(me.x + f.x * 10, me.z + f.z * 10);
    expect(b.x).toBeCloseTo(a.x, 4);
    expect(b.y).toBeLessThan(a.y);
  });

  it('kéo chuột lên thì con trỏ đi theo hướng nhìn trong thế giới', () => {
    const yaw = -2.3, v = bigMapView(box, yaw, W), f = forwardXZ(yaw);
    const w = v.unmove(0, -100);
    const len = Math.hypot(w.x, w.z);
    expect(w.x / len).toBeCloseTo(f.x, 6);
    expect(w.z / len).toBeCloseTo(f.z, 6);
  });

  it('unrotXZ là ngược của rotXZ', () => {
    const q = rotXZ(3, -7, 0.9), back = unrotXZ(q.x, q.y, 0.9);
    expect(back.x).toBeCloseTo(3, 6);
    expect(back.z).toBeCloseTo(-7, 6);
  });

  it('cả vùng có nội dung nằm trong khung ở mọi góc xoay', () => {
    for (const yaw of [0, 0.4, Math.PI / 4, 1.3, 3]) {
      const v = bigMapView(box, yaw, W);
      for (const [x, z] of [[-40, -30], [40, -30], [40, 30], [-40, 30]]) {
        const p = v.P(x, z);
        expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(W);
        expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(W);
      }
    }
  });
});

describe('biểu tượng người cầm bom', () => {
  const ch = (team: string, alive: boolean, hasBomb: boolean) => ({ team, alive, hasBomb }) as unknown as Character;
  const me = ch('orange', true, false);

  it('hiện cho đồng đội còn sống đang cầm bom', () => {
    expect(showBombCarrier(ch('orange', true, true), me)).toBe(true);
  });
  it('bom đang mang đổi màu cả thân, bom đã đặt chỉ nháy đèn', () => {
    const colors = (state: 'carried' | 'lit' | 'dim') => {
      const fills: string[] = [];
      const g = {
        fillStyle: '', fill() { fills.push(this.fillStyle); },
        save() {}, translate() {}, rotate() {}, beginPath() {}, roundRect() {}, stroke() {}, fillRect() {}, arc() {}, restore() {},
      };
      drawBombIcon(g as unknown as CanvasRenderingContext2D, 0, 0, 5, state);
      return fills;
    };
    const [body, led] = colors('lit'), [darkBody, darkLed] = colors('dim');
    expect(colors('carried')[0]).not.toBe(body);
    expect(darkBody).toBe(body);
    expect(darkLed).not.toBe(led);
  });
  it('không hiện cho địch cầm bom, người đã chết hay người không cầm bom', () => {
    expect(showBombCarrier(ch('blue', true, true), me)).toBe(false);
    expect(showBombCarrier(ch('orange', false, true), me)).toBe(false);
    expect(showBombCarrier(ch('orange', true, false), me)).toBe(false);
  });
});

describe('siteLetterSpot: chữ khu bom không che vật cao', () => {
  it('giữ ở tâm khu khi không đè lên vật nào', () => {
    expect(siteLetterSpot({ x: 0, z: 0 }, [{ minX: 20, minZ: 20, maxX: 22, maxZ: 22 }], 3, 4)).toEqual({ x: 0, z: 0 });
  });

  it('dời đi khi chữ đè lên cột (cột giữa khu C Sài Gòn: tâm khu (−2, 30), cột (−2, 32) rộng 2,8 m)', () => {
    const pillar = { minX: -3.4, minZ: 30.6, maxX: -0.6, maxZ: 33.4 };
    const p = siteLetterSpot({ x: -2, z: 30 }, [pillar], 3, 4);
    // khung chữ ở chỗ mới không còn chạm cột
    expect(p.x + 3 <= pillar.minX || p.x - 3 >= pillar.maxX || p.z + 4 <= pillar.minZ || p.z - 4 >= pillar.maxZ).toBe(true);
  });
});
