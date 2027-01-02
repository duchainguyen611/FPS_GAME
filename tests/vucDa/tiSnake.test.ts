import { Box3, Line3, Vector3, type SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/ti_snake';
import { BODY } from '../../src/game/vucDa/bosses/ti_snake.body';
import { day, GOC, KHUC } from '../../src/game/vucDa/bosses/ti_snake_hinh';
import { SCENES, sceneCam, sceneFrame } from '../../src/game/vucDa/cutscene';
import { FILMS } from '../../src/game/vucDa/films';
import type { BossPose } from '../../src/game/vucDa/zodiac';
import { toRoom, toWorld } from '../../src/world/kheVong/layout';

function snake() {
  const boss = view();
  const pose: BossPose = {
    kind: 'ti_snake', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 2,
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, action: '', look: null, locks: {}, weak: null,
    ghosts: [], introT: 0, frac: 1,
  };
  const get = (id: string) => boss.root.getObjectByName(id)!;
  const step = (t: number, opts: Partial<BossPose> = {}) => {
    Object.assign(pose, opts);
    boss.update(pose, t, 1 / 30, (_, z) => z < -3.7 ? 0.6 : 0);
  };
  return { boss, get, step };
}

/** Đỉnh mép trong của mang nhô ra khỏi mặt cổ xa nhất bao nhiêu mét (âm là chìm trong thịt cổ). */
function hoodGap({ boss, get }: ReturnType<typeof snake>) {
  boss.root.updateMatrixWorld(true);
  const neck = Array.from({ length: 14 }, (_, i) => get('c' + i).getWorldPosition(new Vector3())), v = new Vector3(), q = new Vector3(), line = new Line3();
  let far = -Infinity, count = 0;
  boss.root.traverse((o) => {
    const m = o as SkinnedMesh; if (!m.isSkinnedMesh) return;
    const hood = m.skeleton.bones.map((b) => /^b[LR]\d$/.test(b.name)), { position, skinIndex } = m.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (!hood[skinIndex.getX(i)] || Math.abs(position.getX(i)) > GOC + 0.005) continue;
      m.localToWorld(m.getVertexPosition(i, v)); let near = Infinity;
      for (let j = 0; j < neck.length - 1; j++) {
        line.set(neck[j], neck[j + 1]); const k = line.closestPointToPointParameter(v, true);
        near = Math.min(near, line.at(k, q).distanceTo(v) - day((j + k) * KHUC));
      }
      far = Math.max(far, near); count++;
    }
  });
  return { far, count };
}

describe('Xà Hậu Tam Ảnh', () => {
  it('dựng thân, mở mang rồi mới đội mão và dựng hai xác lột', () => {
    const { get, step } = snake();
    step(0);
    const height = get('head').position.y, width = get('bL2').scale.x;
    expect(get('linh').visible || get('g3').visible).toBe(false);
    for (let i = 0; i <= 60; i++) step(i / 30, { phase: 1, state: 'shift', frac: 0.69 });
    expect(get('head').position.y).toBeGreaterThan(height + 1.2);
    expect(get('bL2').scale.x).toBeGreaterThan(width);
    expect(get('linh').visible || get('g3').visible).toBe(false);
    step(2.9, { phase: 2, state: 'shift', at: 2, frac: 0.35 });
    const half = get('lH').position.y;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(5);
    step(4);
    expect(get('linh').visible && get('g3').visible).toBe(true);
    expect(get('lH').position.y).toBeGreaterThan(6);
    expect(get('rH').position.y).toBeGreaterThan(6);
  });

  it('Tam xà phán độc dùng đúng miệng cho từng nhịp', () => {
    const { boss, step } = snake();
    for (const beat of [0, 1, 2]) {
      boss.reset();
      step(0.1, { phase: 2, state: 'active', action: 'F', beat });
      const mouth = boss.mouth!(new Vector3());
      expect(mouth.z).toBeLessThan(-1.8);
      if (beat === 1) expect(Math.abs(mouth.x)).toBeLessThan(0.5);
      else expect(mouth.x * (beat - 1)).toBeGreaterThan(1);
    }
  });

  it('tắt bóng, đặt mão và đầu trên bệ rồi trở về pha đầu khi chơi lại', () => {
    const { get, step, boss } = snake();
    for (let i = 0; i <= 120; i++) step(i / 30, { phase: 2, state: 'dead', frac: 0 });
    expect(get('linh').visible).toBe(false);
    for (const id of ['mu', 'head']) {
      const p = get(id).position;
      expect(p.z).toBeLessThan(-3);
      expect(p.y).toBeGreaterThan(1.1);
      expect(p.y).toBeLessThan(1.5);
    }
    boss.reset();
    step(0, { state: 'intro', phase: 0, frac: 1, introT: -2.5 });
    expect(get('g3').visible || get('linh').visible).toBe(false);
    expect(boss.root.position.y).toBeGreaterThan(12);   // phim chiếu lại từ đầu: còn ở trên mép vách, ngoài sân
  });

  it('khi máy né vật cản, tiêu điểm vẫn theo hướng mặt boss', () => {
    const frame = sceneFrame('ti_snake', { x: 0, z: 16, yaw: Math.PI }, () => true);
    const t = SCENES.ti_snake.shots.filter((v) => !v.yard).at(-1)!.at + 0.2;   // cảnh bám theo boss; các cảnh trước đặt sẵn theo sân
    const a = sceneCam('ti_snake', t, frame);
    const b = sceneCam('ti_snake', t, { ...frame, yaw: frame.yaw + 0.5 });
    expect(a.x).not.toBeCloseTo(b.x);
    expect([a.lx, a.ly, a.lz]).toEqual([b.lx, b.ly, b.lz]);
  });

  it.each([0, 1, 2])('đầu gục lúc lộ điểm yếu nằm gọn trong vùng trúng đạn (pha %i)', (phase) => {
    const { boss, step } = snake(), body = BODY.phases[phase], [, ...h] = body.slump!.find(([id]) => id === 'head')!;
    for (let i = 0; i <= 90; i++) step(i / 30, { phase, state: 'exposed', until: 9 });
    boss.root.updateMatrixWorld(true);
    const box = new Box3(), v = new Vector3();
    boss.root.traverse((o) => {
      const m = o as SkinnedMesh; if (!m.isSkinnedMesh) return;
      const ids = ['head', 'jaw'].map((n) => m.skeleton.bones.findIndex((b) => b.name === n)), { position, skinIndex, skinWeight } = m.geometry.attributes;
      for (let i = 0; i < position.count; i++) if (ids.includes(skinIndex.getX(i)) && skinWeight.getX(i) > 0.9) box.expandByPoint(m.localToWorld(m.getVertexPosition(i, v)));
    });
    expect(box.isEmpty()).toBe(false);
    const hit = new Box3(new Vector3(h[0], h[1], h[2]), new Vector3(h[3], h[4], h[5]));
    expect(hit.clone().expandByScalar(0.08).containsBox(box)).toBe(true);
    // Hộp không rộng hơn hình quá nhiều, và vẫn đủ các vùng như lúc đứng
    expect(hit.getSize(v).x).toBeLessThan(box.getSize(new Vector3()).x + 0.3);
    expect(body.slump!.map(([id]) => id)).toEqual(body.parts.map(([id]) => id));
  });

  it.each([0, 1, 2])('mang bành luôn mọc liền từ cổ ở mọi tư thế (pha %i)', (phase) => {
    const poses: [string, Partial<BossPose>][] = [
      ['đứng', { state: 'ready' }], ['lộ điểm yếu', { state: 'exposed' }], ['giải trận', { state: 'solve' }], ['phim ra mắt', { state: 'intro' }], ['đổi pha', { state: 'shift' }], ['gục', { state: 'dead' }],
      ...(['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y'] as const).flatMap((action): [string, Partial<BossPose>][] => [['báo ' + action, { state: 'warn', action, beatAt: 1, beatFire: 2, beatEnd: 3.4 }], ['đánh ' + action, { state: 'active', action, beat: 1, beatAt: 1, beatFire: 2, beatEnd: 3.4 }]]),
    ];
    for (const [name, opts] of poses) {
      const s = snake();
      for (let i = 0; i < 30; i++) s.step(i / 30, { phase, until: 9 });
      for (let i = 0; i <= 105; i++) {
        s.step(1 + i / 30, { phase, at: 1, until: 9, introT: i / 15, ...opts });
        if (i % 7) continue;
        const { far, count } = hoodGap(s);
        expect(count, name).toBeGreaterThan(100);
        expect(far, `${name} lúc ${(i / 30).toFixed(2)} giây`).toBeLessThanOrEqual(0);
      }
    }
  });
});

describe('rắn nằm trên mép thềm', () => {
  /** Trong các đốt nằm trên thềm, đốt chìm sâu nhất (mét, tính cả bề dày thân); dưới sàn phẳng thì không tính vì vòng thân cố ý ngập 17 cm trong lớp nước; thềm cao 0,6 m từ `edge` trở vào, phía nào tùy `front`. */
  const sunk = (state: BossPose['state'], phase: number, edge: number, front: boolean) => {
    const boss = view(), floor = (_: number, z: number) => ((front ? z < edge : z > edge) ? 0.6 : 0), p = new Vector3(); let deep = 0;
    const pose: BossPose = { kind: 'ti_snake', phase, state, x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 9, beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, action: '', look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1 };
    for (let i = 0; i <= 105; i++) boss.update(pose, i / 30, 1 / 30, floor);
    boss.root.updateMatrixWorld(true);
    for (let i = 1; i < 36; i++) { boss.root.getObjectByName('c' + i)!.getWorldPosition(p); const y = floor(p.x, p.z); if (y) deep = Math.max(deep, y + day(i * KHUC) - p.y); }
    return deep;
  };
  it.each(['recover', 'exposed', 'dead'] as const)('%s: không đốt nào chìm vào thềm', (state) => {
    for (const phase of [0, 1, 2]) for (const front of [true, false]) for (const edge of front ? [-1.7, -1.2, -0.6] : [1.2, 1.8, 2.4])
      expect(sunk(state, phase, edge, front), `pha ${phase + 1}, mép ${edge}`).toBeLessThan(0.03);
  });
});

describe('thân rắn trườn theo vệt gốc cổ', () => {
  const FPS = 60, DOT = 36;
  /** Chạy boss theo lối `way` (giây → chỗ đứng, hướng); trả về vị trí các đốt từng khung. */
  const slither = (secs: number, way: (t: number) => Partial<BossPose>, from = 0, boss = view()) => {
    const pose: BossPose = { kind: 'ti_snake', phase: 0, state: 'recover', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 99, beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, action: '', look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1 }, bones = Array.from({ length: DOT }, (_, i) => boss.root.getObjectByName('c' + i)!), run: Vector3[][] = [];
    for (let n = 0; n <= secs * FPS; n++) { const t = from + n / FPS; boss.update(Object.assign(pose, way(t)), t, 1 / FPS, () => 0); boss.root.updateMatrixWorld(true); run.push(bones.map((b) => b.getWorldPosition(new Vector3()))); }
    return { run, boss };
  };
  /** Đi vòng cung bán kính 14 m rồi dừng hẳn ở giây thứ `stop`. */
  const arc = (stop: number, v = 4.2) => (t: number) => { const a = (Math.min(t, stop) * v) / 14; return { x: 14 * Math.cos(a) - 14, z: -14 * Math.sin(a), yaw: a }; };
  const flat = (p: Vector3) => new Vector3(p.x, 0, p.z);
  const spread = (body: Vector3[]) => { const mid = body.reduce((s, p) => s.add(p), new Vector3()).divideScalar(body.length); return Math.max(...body.map((p) => p.distanceTo(mid))); };

  it('đang bò: mỗi đốt đi đúng chỗ đốt trước đã đi, cách đều, không giật', () => {
    const { run } = slither(6, arc(99)), line = new Line3(), q = new Vector3(), lead = run.map((f) => flat(f[12]));
    for (let n = 5 * FPS; n < run.length; n++) {
      for (const i of [16, 20, 24, 27]) { const p = flat(run[n][i]); let near = Infinity; for (let k = 1; k <= n; k++) near = Math.min(near, line.set(lead[k - 1], lead[k]).closestPointToPoint(p, true, q).distanceTo(p)); expect(near, `đốt ${i} trượt ngang`).toBeLessThan(0.05); }
      for (let i = 1; i < DOT; i++) { const gap = run[n][i].distanceTo(run[n][i - 1]); expect(gap, `khe trước đốt ${i}`).toBeGreaterThan(0.52); expect(gap, `khe trước đốt ${i}`).toBeLessThan(0.68); }
      for (let i = 8; i < DOT; i++) expect(run[n][i].distanceTo(run[n - 1][i]), `đốt ${i} giật`).toBeLessThan((4.2 * 2) / FPS);
    }
  });

  it('dừng lại: nằm yên thành chữ S lỏng, không cuộn, không thẳng đơ', () => {
    const { run } = slither(9, arc(5)), last = run[run.length - 1], prev = run[run.length - 2], body = last.slice(10).map(flat);
    for (let i = 10; i < 28; i++) expect(last[i].distanceTo(prev[i])).toBeLessThan(0.003);
    expect(spread(body)).toBeGreaterThan(5);
    const line = new Line3(body[0], body[body.length - 1]), q = new Vector3(), side = body.map((p) => { line.closestPointToPoint(p, false, q); return (p.x - q.x) * (line.end.z - line.start.z) - (p.z - q.z) * (line.end.x - line.start.x); });
    expect(Math.max(...side.map(Math.abs)) / line.distance()).toBeGreaterThan(0.5);
  });

  it('quay tại chỗ: khúc trước uốn theo, khúc sau nằm im', () => {
    const { run, boss } = slither(2, () => ({ x: 0, z: 0, yaw: 0 })), before = run[run.length - 1], { run: after } = slither(3, (t) => ({ x: 0, z: 0, yaw: Math.min(1.6, (t - 2) * 2) }), 2, boss), end = after[after.length - 1];
    expect(end[9].distanceTo(before[9])).toBeGreaterThan(0.3);
    for (let k = 1; k < after.length; k++) for (let i = 8; i < DOT; i++) expect(after[k][i].distanceTo(after[k - 1][i])).toBeLessThan(0.12);
    const line = new Line3(), q = new Vector3();
    for (let i = 22; i < 28; i++) { const p = flat(end[i]); let near = Infinity; for (let k = 15; k < DOT; k++) near = Math.min(near, line.set(flat(before[k - 1]), flat(before[k])).closestPointToPoint(p, true, q).distanceTo(p)); expect(near).toBeLessThan(0.06); }
  });

  it('mới hiện hoặc bị dời xa: nằm sẵn chữ S gọn trong sân, không đâm qua vách', () => {
    for (const [x, y] of [[25, 38.3], [25, 30], [8, 39], [44, 38], [30, 6]]) for (const yaw of [Math.PI, 0, 1.5, -1.5]) {
      const w = toWorld(3, x, y), far = toWorld(3, 25, 20), { boss } = slither(0.2, () => ({ x: far.x, z: far.z, yaw: 2 })), { run } = slither(0.1, () => ({ x: w.x, z: w.z, yaw }), 0.2, boss), body = run[1].slice(9).map(flat);
      for (const p of body) { const r = toRoom(3, p.x, p.z); expect(Math.min(r.x, r.y, 50 - r.x, 44 - r.y), `${x},${y} quay ${yaw}`).toBeGreaterThan(0.6); }
      expect(spread(body)).toBeGreaterThan(2.8);
    }
  });

  it('lao thẳng rồi dừng: thân đang duỗi tự thu lại thành chữ S, xong thì nằm yên', () => {
    const duoi = (f: Vector3[]) => { const l = f.slice(13, 33).map(flat); let s = 0; for (let i = 1; i < l.length; i++) s += l[i].distanceTo(l[i - 1]); return l[0].distanceTo(l[l.length - 1]) / s; };
    const { run } = slither(11, (t) => ({ x: 0, z: -7 * Math.min(t, 3), yaw: 0 })), last = run[run.length - 1];
    expect(duoi(run[3 * FPS])).toBeGreaterThan(0.9); expect(duoi(last)).toBeLessThan(0.87);
    for (let i = 10; i < 28; i++) expect(last[i].distanceTo(run[run.length - 2][i])).toBeLessThan(0.003);
    for (let n = 1; n < run.length; n++) for (let i = 8; i < DOT; i++) expect(run[n][i].distanceTo(run[n - 1][i])).toBeLessThan((7 * 2) / FPS);
  });

  it('chỉ chiêu B mới thu thân vào vòng cuộn, đánh xong thì duỗi ra', () => {
    const at = { x: 0, z: 0, yaw: 0 }, { run, boss } = slither(2.4, () => ({ ...at, state: 'warn', action: 'B', beatAt: 0, beatFire: 2.4, beatEnd: 5 })), far = (f: Vector3[]) => Math.max(...f.slice(9).map((p) => Math.hypot(p.x, p.z)));
    expect(far(run[0])).toBeGreaterThan(8); expect(far(run[run.length - 1])).toBeLessThan(3.3);
    const { run: cho } = slither(4, () => ({ ...at, state: 'track', action: 'B' })); expect(far(cho[cho.length - 1]), 'còn rình thì chưa cuộn').toBeGreaterThan(8);
    const { run: out } = slither(3, () => ({ ...at, state: 'recover', action: '' }), 2.4, boss); expect(far(out[out.length - 1])).toBeGreaterThan(8);
    for (const all of [run, out]) for (const f of all) for (let i = 11; i < DOT; i++) expect(f[i].distanceTo(f[i - 1])).toBeLessThan(0.75);
    for (const action of ['A', 'C', 'D', 'E', 'F'] as const) { const { run: r } = slither(2, () => ({ ...at, state: 'warn', action, beatAt: 0, beatFire: 2, beatEnd: 4 })); expect(far(r[r.length - 1]), action).toBeGreaterThan(5); }
  });
});

describe('phim Xà Hậu vào sân', () => {
  const film = FILMS.ti_snake, home = toWorld(3, 25, 38.3), DOT = 36, pose = (introT: number, more: Partial<BossPose> = {}): BossPose => ({ kind: 'ti_snake', phase: 0, state: 'intro', x: home.x, y: 0, z: home.z, yaw: Math.PI, at: 0, until: 99, beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, action: '', look: null, locks: {}, weak: null, ghosts: [], introT, frac: 1, ...more });
  /** Vị trí 36 đốt trong toạ độ sân ở giờ phim `i`. */
  const body = (boss: ReturnType<typeof view>, b: BossPose, t: number) => { boss.update(b, t, 1 / 60, () => 0); boss.root.updateMatrixWorld(true); return Array.from({ length: DOT }, (_, i) => { const p = boss.root.getObjectByName('c' + i)!.getWorldPosition(new Vector3()), r = toRoom(3, p.x, p.z); return new Vector3(r.x, r.y, p.y); }); };

  it('từ ngoài sân, trên mép vách, bò liền một mạch tới chỗ đứng; không khúc nào nhảy cóc hay đứt khúc', () => {
    const boss = view(); let was = body(boss, pose(-3), 0); expect(Math.max(...was.map((p) => p.x))).toBeLessThan(-2); expect(Math.min(...was.map((p) => p.z))).toBeGreaterThan(14);
    for (let n = 1; n <= 10.5 * 60; n++) {
      const now = body(boss, pose(-3 + n / 60), n / 60);
      for (let i = 0; i < DOT; i++) { expect(now[i].distanceTo(was[i]), `đốt ${i} giờ ${(-3 + n / 60).toFixed(2)}`).toBeLessThan(1.1); if (i) { const gap = now[i].distanceTo(now[i - 1]); expect(gap, `khe đốt ${i} giờ ${(-3 + n / 60).toFixed(2)}`).toBeGreaterThan(0.45); expect(gap, `khe đốt ${i} giờ ${(-3 + n / 60).toFixed(2)}`).toBeLessThan(0.8); } }   // quấn quanh giàn thì sống lưng giãn hơn mặt tựa
      was = now;
    }
    expect(Math.hypot(was[0].x - 25, was[0].y - 36.5)).toBeLessThan(1); expect(boss.root.position.distanceTo(new Vector3(home.x, 0, home.z))).toBeLessThan(0.01);
  });

  it('chiếu lại hay vào xem giữa chừng vẫn ra đúng hình ấy: dáng chỉ tuỳ giờ phim', () => {
    for (const i of [-2, 0, 1.4, 3, 3.9]) { const a = view(), b = view(); for (let n = 0; n < 40; n++) body(a, pose(i - (40 - n) / 60), n / 60); const p = body(a, pose(i), 9), q = body(b, pose(i), 9); p.forEach((v, k) => expect(v.distanceTo(q[k])).toBeLessThan(0.01)); }
  });

  it('đứng nói: đã vào chỗ, thân sau là chữ S lỏng nằm im trong sân; bỏ qua phim cũng đứng đúng chỗ', () => {
    const boss = view(); for (let n = 0; n <= 120; n++) body(boss, pose(film.stood - 2 + n / 60), n / 60);
    for (let n = 0; n < 90; n++) body(boss, pose(film.calm[0]), 2 + n / 60); const a = body(boss, pose(film.calm[0]), 3.5), b = body(boss, pose(film.calm[1]), 3.5 + 1 / 60), rear = a.slice(12); for (let i = 12; i < DOT; i++) expect(a[i].distanceTo(b[i])).toBeLessThan(0.02);
    let s = 0; for (let i = 1; i < rear.length; i++) s += rear[i].distanceTo(rear[i - 1]); expect(rear[0].distanceTo(rear[rear.length - 1]) / s).toBeLessThan(0.86); for (const p of rear) { expect(p.y).toBeLessThan(43.2); expect(p.y).toBeGreaterThan(35.5); }
    const cut = view(); body(cut, pose(-1), 0); const c = body(cut, pose(7.5, { state: 'ready' }), 1 / 60); expect(cut.root.position.distanceTo(new Vector3(home.x, 0, home.z))).toBeLessThan(0.01); expect(c.every((p) => p.x > 0 && p.x < 50 && p.y > 0 && p.y < 44)).toBe(true);
  });

  it('nói mà diễn: đầu hạ xuống mời gọi, vươn cao phun nọc, rồi mổ xuống đúng lúc ra đòn', () => {
    const boss = view(), high: Record<number, number> = {}, hit = film.hits![0]; for (let n = 0; n <= 240; n++) { const s = n / 240, p = body(boss, pose(film.calm[0], { boast: s }), n / 60)[0]; for (const k of [0.18, 0.55, hit + 0.02]) if (Math.abs(s - k) < 0.0021) high[k] = p.z; }
    expect(high[0.18]).toBeLessThan(high[0.55] - 1.5); expect(high[hit + 0.02]).toBeLessThan(high[0.55] - 1.5);
  });

  it('máy quay của các cảnh đặt theo sân luôn đứng trong sân', () => {
    for (const v of film.scene.shots) if (v.yard) for (const [x, y, h] of [v.from, v.to]) { expect(x).toBeGreaterThan(0.5); expect(x).toBeLessThan(49.5); expect(y).toBeGreaterThan(0.5); expect(y).toBeLessThan(43.5); expect(h).toBeGreaterThan(0.3); }
  });
});
