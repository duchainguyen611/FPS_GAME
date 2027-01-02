import { describe, expect, it } from 'vitest';
import { drawFriendly, minimapBounds, minimapFloor, minimapHoles, SOLO_COLOR, viewDepth, type MinimapFloor } from '../src/ui/minimap';
import { minimapBridges } from '../src/ui/minimapBridge';
import { barriers } from '../src/ui/minimapOpen';
import type { Character } from '../src/game/character';
import { forwardXZ, MAP_CURSOR, MapCursor } from '../src/ui/mapView';
import { prepareMap } from '../src/world/mapAuto';
import { marks, ROOMS } from '../src/world/kheVong/layout';

describe('màu phe trên minimap', () => {
  it.each(['#ff7a1f', '#3f7dff', SOLO_COLOR])('mình và đồng đội có cùng khung chân dung và hướng súng màu %s', (color) => {
    const me = { team: 'blue', alive: true, yaw: 0 } as Character;
    const ally = { ...me, yaw: 1 } as Character;
    const carrier = { ...ally, hasBomb: true } as Character;
    const fills: string[] = [], strokes: string[] = [];
    const face = { complete: true, naturalWidth: 136 } as HTMLImageElement;
    const images: HTMLImageElement[] = [], tips: number[][] = [];
    const g = {
      fillStyle: '', strokeStyle: '',
      fill() { fills.push(this.fillStyle); }, stroke() { strokes.push(this.strokeStyle); },
      save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {}, closePath() {},
      moveTo(x: number, y: number) { tips.push([x, y]); },
      drawImage(image: HTMLImageElement) { images.push(image); },
      lineTo() {}, arc() {}, roundRect() {}, fillRect() {}, clip() {},
    };
    for (const c of [me, ally, carrier]) {
      fills.length = strokes.length = images.length = tips.length = 0;
      drawFriendly(g as unknown as CanvasRenderingContext2D, c, me, 0, 0, 0, color, face);
      expect(fills.at(-1)).toBe(color);
      if (c === carrier) {
        expect(fills).toContain('#32ffd0');
        expect(images).toHaveLength(0);
      } else {
        expect(strokes).toContain(color);
        expect(images).toEqual([face]);
        expect(tips).toEqual([[0, -11]]);
      }
    }
  });
});

describe('con trỏ đánh dấu trên bản đồ lớn', () => {
  const at = { x: 10, z: -4 }, scale = 4, far = (MAP_CURSOR.show + 2) / scale;
  it('mới mở thì nằm ở chỗ mình và không hiện, mình đi thì nó đi theo', () => {
    const c = new MapCursor();
    c.open(at); c.move(0.5, 0, scale, -99, 99); c.follow({ x: 15, z: -4 });
    expect(c.shown).toBe(false);
    expect([c.x, c.z]).toEqual([15.5, -4]);
  });
  it('đẩy chuột ra xa thì hiện và đứng yên tại chỗ, mở lại thì về từ đầu', () => {
    const c = new MapCursor();
    c.open(at); c.move(far, 0, scale, -99, 99); c.follow({ x: 0, z: 0 });
    expect(c.shown).toBe(true);
    expect([c.x, c.z]).toEqual([10 + far, -4]);
    c.move(500, -500, scale, -99, 99);
    expect([c.x, c.z]).toEqual([99, -99]);
    c.open(at);
    expect([c.x, c.z, c.shown]).toEqual([10, -4, false]);
  });
});

describe('minimap không cần giữ M', () => {
  it('lấy phần sân nối với điểm xuất phát, bỏ dải đất ngoài tường Bản Mây', () => {
    const { map, nav } = prepareMap('sa_pa');
    const floor = minimapFloor(map, nav);
    expect(nav.isFree(-44, -44)).toBe(true);
    expect(floor.cells[nav.cellOf(-44, -44)]).toBe(0);
    for (const p of [...map.spawns.attack, ...map.spawns.defend]) {
      expect(floor.cells[nav.cellOf(p.x, p.z)]).toBeGreaterThan(0);
    }
  }, 30000);

  it('giữ cả các sân sau cửa đóng trong Vực Đá', () => {
    const { map, nav } = prepareMap('khe_vong');
    const { cells } = minimapFloor(map, nav);
    for (const r of ROOMS) for (const p of marks(r.id, 'P')) {
      expect(cells[nav.nearestFree(p.x, p.z, p.y)]).toBeGreaterThan(0);
    }
  }, 30000);

  it('giữ lối lội nước và cả hai cây cầu của Đà Nẵng', () => {
    const { map, nav } = prepareMap('da_nang');
    const { cells } = minimapFloor(map, nav);
    for (const [x, z] of [[-55.1, -3.1], [0.1, 2.1], [63, 0]]) {
      expect(cells[nav.cellOf(x, z)], `(${x}, ${z})`).toBeGreaterThan(0);
    }
  }, 30000);

  // Người dùng 2027-01-02: nhìn minimap Phố Biển không thấy cây cầu nào
  it('Phố Biển hiện đủ các cây cầu bắc qua kênh, map không có kênh thì không vẽ nhầm', () => {
    const { map, nav } = prepareMap('da_nang'), floor = minimapFloor(map, nav), { deck, bridges } = minimapBridges(floor);
    for (const name of ['Cầu Đá', 'Cầu Kỳ Lân', 'Cầu Gỗ']) {
      const c = map.callouts.find((k) => k.name === name)!, x = c.x - floor.origin, z = c.z - floor.origin;
      const b = bridges.find((k) => x >= k.minX && x <= k.maxX && z >= k.minZ && z <= k.maxZ);
      expect(b?.alongZ, name).toBe(true);
      expect(b!.maxZ - b!.minZ, `${name} nối hai bờ`).toBeGreaterThanOrEqual(10);
    }
    expect([...deck].filter((v, i) => v && !floor.cells[i])).toHaveLength(0);
    const sapa = prepareMap('sa_pa');
    expect(minimapBridges(minimapFloor(sapa.map, sapa.nav)).bridges).toHaveLength(0);
  }, 30000);

  // Người dùng 2027-01-02: khe từ phố giữa sang Hẻm B vẽ bé quá, nhìn như không có lối
  it('khe hẹp người chơi lách qua được thì hai bên phải liền nhau trên bản đồ', () => {
    const { map, nav } = prepareMap('da_nang'), floor = minimapFloor(map, nav), { cells, size, origin } = floor;
    const at = (x: number, z: number) => Math.floor(z - origin) * size + Math.floor(x - origin), walls = new Set(barriers(floor, map.boxes).map((b) => `${b.c},${b.down}`));
    const cut = (a: number, b: number) => walls.has(`${Math.min(a, b)},${Math.abs(a - b) > 1}`);
    const from = at(-27, -30), to = at(-12, -25), seen = new Set([from]), queue = [from];
    for (const c of queue) for (const d of [c + 1, c - 1, c + size, c - size]) {
      const x = origin + d % size, z = origin + Math.floor(d / size);
      if (x < -32 || x > -8 || z < -34 || z > -20 || seen.has(d) || !cells[d] || cut(c, d)) continue;
      seen.add(d); queue.push(d);
    }
    expect(seen.has(to)).toBe(true);
  }, 30000);

  it('vách mỏng giữa hai ô đi được thì vẽ, bậc thang đi lên được thì không', () => {
    const size = 4, cells = new Uint8Array(16).fill(1), level = new Float32Array(16), box = { minX: 1.9, maxX: 2.1, minZ: 0, maxZ: 4, minY: 0, maxY: 3 };
    const floor = { origin: 0, size, cells, level, linked: new Uint8Array(16) };
    expect(barriers(floor, [box as never])).toEqual([1, 5, 9, 13].map((c) => ({ c, down: false, tall: true })));
    expect(barriers({ ...floor, linked: new Uint8Array(16).fill(3) }, [box as never])).toEqual([]);
  });

  it('tính khung theo sàn thật và chừa đủ cả bốn góc ô khi xoay', () => {
    const cells = new Uint8Array(100);
    cells[21] = cells[67] = 1;
    const frame = minimapBounds({ size: 10, origin: -5, cells });
    expect(frame.x).toBeCloseTo(-.5);
    expect(frame.z).toBeCloseTo(-.5);
    expect(frame.radius).toBeCloseTo(Math.hypot(3.5, 2.5));
  });

  // Người dùng 2027-01-02: bản đồ phải nằm giữa vòng tròn ở mọi góc xoay, không chỉ lúc nhìn hướng bắc
  it.each(['hue', 'ha_noi', 'sai_gon', 'da_nang', 'sa_pa', 'co_lang'] as const)('%s nằm giữa vòng tròn dù xoay góc nào', (id) => {
    const { map, nav } = prepareMap(id), floor = minimapFloor(map, nav), f = minimapBounds(floor), { cells, size, origin } = floor;
    const at = [...cells].flatMap((v, i) => (v ? [[origin + i % size + .5 - f.x, origin + Math.floor(i / size) + .5 - f.z]] : []));
    const reach = (a: number) => at.reduce((m, [x, z]) => Math.max(m, x * Math.cos(a) + z * Math.sin(a)), -Infinity);
    for (let deg = 0; deg < 180; deg += 15) { const a = deg * Math.PI / 180; expect(Math.abs(reach(a) - reach(a + Math.PI)) / 2 / f.radius, `xoay ${deg} độ`).toBeLessThan(.09); }
  }, 30000);

  it('chỉ làm mờ khoảng trống bị lối đi vây kín, ngoài rìa vẫn trong suốt', () => {
    const plan = ['.......', '.#####.', '.#..#..', '.#..#..', '.####..', '.#.....', '.#.#...'], size = plan.length, holes = minimapHoles(size, (i) => plan[Math.floor(i / size)][i % size] === '#');
    expect([...holes].flatMap((v, i) => (v ? [i] : []))).toEqual([16, 17, 23, 24]);
  });
});

describe('tia nhìn trắng', () => {
  const floor: MinimapFloor = { origin: -5, size: 10, cells: new Uint8Array(100).fill(1) };
  floor.cells.fill(0, 20, 30);

  it('dừng ở bức tường đầu tiên, kể cả khi phía sau có sàn', () => {
    for (const dx of [-.75, 0, .75]) expect(viewDepth(floor, .5, .5, dx, -1, 8)).toBeCloseTo(2.5);
  });

  it('xoay cùng hướng đầu súng và không lấy nhầm ô của hàng kế tiếp ở mép bản đồ', () => {
    const left = forwardXZ(Math.PI / 2), right = forwardXZ(-Math.PI / 2);
    expect(viewDepth(floor, .5, .5, left.x, left.z, 10)).toBeCloseTo(5.5);
    expect(viewDepth(floor, .5, .5, right.x, right.z, 10)).toBeCloseTo(4.5);
  });

  it('cạnh xa của tam giác phẳng khi không có tường', () => {
    for (const dx of [-.75, 0, .75]) expect(viewDepth(floor, .5, .5, dx, 1, 3)).toBe(3);
  });
});
