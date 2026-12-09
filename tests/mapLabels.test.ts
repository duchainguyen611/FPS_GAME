import { describe, expect, it } from 'vitest';
import { placeLabels, type LabelBox } from '../src/ui/mapView';

const lb = (x: number, y: number, w = 80, h = 16): LabelBox => ({ x, y, w, h });
const hits = (a: LabelBox, b: LabelBox) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

describe('Tên khu trên bản đồ lớn không đè nhau', () => {
  it('tên không đụng ai thì giữ nguyên chỗ', () => {
    expect(placeLabels([lb(100, 100), lb(300, 300)])).toEqual([{ x: 100, y: 100 }, { x: 300, y: 300 }]);
  });

  it('hai tên trùng chỗ: tên sau bị dời ra, không còn chồng', () => {
    const items = [lb(200, 200), lb(205, 202)];
    const out = placeLabels(items);
    expect(hits({ ...items[0], ...out[0] }, { ...items[1], ...out[1] })).toBe(false);
  });

  it('tên nằm trên chữ khu bom bị dời ra khỏi chữ đó', () => {
    const site = lb(150, 150, 20, 30), name = lb(150, 152);
    const [at] = placeLabels([name], [site]);
    expect(hits({ ...name, ...at }, site)).toBe(false);
  });
});
