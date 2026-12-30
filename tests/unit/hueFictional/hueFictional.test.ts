import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { paintAtlas } from '../../../src/world/hue';
import { CALLOUTS } from '../../../src/world/hue/layout';
import { GATE_TOWER, gateOrnamentGeometry, gateTowerGeometry } from '../../../src/world/hue/fictional';
import { TEMPLE, templeBoxes, templeGeometry } from '../../../src/world/hue/temple';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (p: string, e: string) => string };

/** Tên có thật từng nằm trên biển hoặc trong ảnh gốc của map (người dùng 2026-12-30: "biến nó thành hư cấu"). */
const REAL = /ngọ môn|đồng ba|huế|huda|kim long|kim phúc|phước tích|nam phổ|thuận an|sông hương|cồn hến|mụ rơi|mệ tư|chè hẻm|cà phê muối|cung đình|đại nội|mè xửng|kiến thiết|lê lợi|đinh tiên hoàng|phan đình phùng|trần hưng đạo|kiệt /i;
/** Ô biển để nguyên chữ của ảnh gốc: chỉ là nghề, không có tên riêng. */
const GENERIC_CELLS = [6, 7, 10, 11, 18, 20, 21, 22, 29, 36, 37, 40, 41];

/** Khung vẽ giả: ghi lại chữ và ô đã vẽ đè. */
function recorder() {
  const texts: string[] = [], cells = new Set<number>();
  const g = {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 0, textAlign: '', textBaseline: '',
    fillText: (s: string) => { texts.push(s); }, strokeRect: () => {},
    fillRect: (x: number, y: number, w: number, h: number) => { if (w === 494 && h === 110) cells.add(Math.floor(y / 128) * 4 + Math.floor(x / 512)); },
    getImageData: () => ({ data: [120, 40, 40, 255] }),
  };
  return { g: g as unknown as CanvasRenderingContext2D, texts, cells };
}

const box3 = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; };

describe('Cung Đình không còn tên và công trình có thật', () => {
  it('chữ vẽ lên biển hiệu và tên vị trí không trùng tên thật', () => {
    const r = recorder();
    paintAtlas(r.g);
    expect(r.texts.length).toBeGreaterThan(60);
    expect([...r.texts, ...CALLOUTS.map((c) => c.name)].filter((s) => REAL.test(s))).toEqual([]);
  });

  it('mọi ô biển có tên riêng trong ảnh gốc đều bị vẽ đè, chỉ chừa ô ghi tên nghề', () => {
    const r = recorder();
    paintAtlas(r.g);
    const left = Array.from({ length: 42 }, (_, i) => i).filter((i) => !r.cells.has(i));
    expect(left).toEqual(GENERIC_CELLS);
  });

  it('biển của dãy nhà phố không ghi tên thật', () => {
    const src = readFileSync('src/world/hue/decor.ts', 'utf8'), at = src.indexOf('const SIGNS');
    const strings = [...src.slice(at, src.indexOf('];', at)).matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(strings.length).toBeGreaterThan(16);
    expect(strings.filter((s) => REAL.test(s))).toEqual([]);
  });

  it('biển Chợ Mái (vật liệu hue-shop) nằm trong danh sách được vẽ đè', () => {
    expect(readFileSync('src/world/hue.ts', 'utf8')).toMatch(/\[[^\]]*'hue-shop'[^\]]*\]\.includes\(sm\.name\)/);
  });
});

describe('hình mới khớp hộp va chạm cũ', () => {
  it('gác cổng bắc lấp hộp va chạm x −15…−3, z −41,4…−36,6, từ mặt tường tới nóc', () => {
    const b = box3(gateTowerGeometry());
    expect(b.min.x).toBeLessThanOrEqual(-15); expect(b.max.x).toBeGreaterThanOrEqual(-3);
    expect(b.min.y).toBeLessThanOrEqual(GATE_TOWER.y); expect(b.max.y).toBeGreaterThanOrEqual(12.6);
  });

  it('trang trí trong tầm người với tới (dưới 4 m) nhô khỏi mặt tường hai cổng không quá 16 cm', () => {
    const p = gateOrnamentGeometry().getAttribute('position');
    let north = 0, south = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 4) continue;
      if (p.getZ(i) < 0) north = Math.max(north, Math.abs(p.getZ(i) + 39) - 4.04); else south = Math.max(south, Math.abs(p.getZ(i) - 33) - 1.1);
    }
    expect(north).toBeGreaterThan(0); expect(north).toBeLessThan(0.16);
    expect(south).toBeGreaterThan(0); expect(south).toBeLessThan(0.16);
  });

  it('Chính điện: thân và mái nằm trong hộp va chạm (đầu đao, bông sen trên nóc được chìa ra)', () => {
    const [body, , top] = templeBoxes(0, 0, 0), b = box3(templeGeometry());
    expect(b.min.y).toBeCloseTo(0, 5);
    expect(b.max.y).toBeLessThan(top.y1 + 1.6);
    expect(b.max.x).toBeLessThan(TEMPLE.roof1.hx + 1.2);
    expect(b.max.z).toBeLessThan(TEMPLE.roof1.hz + 1.2);
    expect(body.x1).toBeGreaterThan(TEMPLE.hall.x1);
  });
});
