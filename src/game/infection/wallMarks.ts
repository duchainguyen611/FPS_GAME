/**
 * Vết cào và vết chém để lại trên tường, sàn trong Đại Dịch (người dùng 2026-12-29: đổi cách cào, cách chém thì vết trên tường phải đúng theo).
 * Không có bảng góc điền tay: lấy thẳng đường vuốt / mũi lưỡi thấy trước mắt (`beastWave`, `heroWave`) chiếu lên mặt tường, nên đổi thế tay thì vết tự đổi theo.
 */
import type { HeroId, ZombieId } from './config';
import { isHeroForm, type FormId, type SwingPose } from './creature';
import { isDual } from './grip';
import { rakeStroke } from './rake';
import { bladeArms } from './slashFx';
import { beastWave, heroWave } from './vmCreature';

export type StrikeKind = 'light' | 'heavy' | 'e';
/** Một vết so với tâm ngắm: lệch sang phải và lên trên (m), dài `long` (m), `angle` độ nghiêng (rad): 0 nằm ngang, dương là kéo giữa góc trên phải và góc dưới trái. */
export interface WallMark { side: number; up: number; long: number; angle: number }

/** Khoảng cách mắt tới tường khi đo (m); gần hay xa hơn thì chỗ lệch co giãn theo. */
const FAR = 1.15;
/** Độ dài một vết (m): [đòn thường, đòn mạnh và kỹ năng]; rãnh vuốt ngắn hơn rãnh lưỡi. */
const MARK_LONG = { claw: [0.62, 0.82], blade: [0.78, 1.05] } as const;

type Path = (t: number) => { x: number; y: number; z: number };
/** Đường đi trên tường → một vết: nghiêng theo đoạn chạy qua gần tâm ngắm, đặt ở chỗ gần tâm ngắm nhất mà đường đó thật sự đi qua. */
function markOf(path: Path, long: number): WallMark {
  const all: [number, number][] = [];
  for (let i = 0; i <= 60; i++) { const p = path(i / 60); if (p.z < -0.05) all.push([(p.x / -p.z) * FAR, (p.y / -p.z) * FAR]); }
  const within = (w: number, h: number) => { const q = all.filter(([x, y]) => Math.abs(x) < w && Math.abs(y) < h); return q.length > 4 ? q : all; };
  const near = within(0.75, 0.6), n = near.length;
  const mx = near.reduce((a, p) => a + p[0], 0) / n, my = near.reduce((a, p) => a + p[1], 0) / n;
  let xx = 0, yy = 0, xy = 0;
  for (const [x, y] of near) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy), cx = Math.cos(angle), cy = Math.sin(angle);
  // Quãng đường đi qua, đo dọc theo vết; vết nằm gọn trong quãng đó
  const run = within(1.05, 0.9).map(([x, y]) => (x - mx) * cx + (y - my) * cy), lo = Math.min(...run), hi = Math.max(...run), mid = (lo + hi) / 2;
  const at = hi - lo <= long ? mid : Math.min(hi - long / 2, Math.max(lo + long / 2, -mx * cx - my * cy));
  return { side: mx + at * cx, up: my + at * cy, long, angle };
}

const made = new Map<string, readonly WallMark[]>();
/** Mỗi bàn tay (vuốt) hoặc mỗi lưỡi một vết. `step`: nhát thứ mấy của đòn nhiều nhát; `far`: mắt cách tường bao xa (m). */
export function wallMarks(form: FormId, kind: StrikeKind, left: boolean, step = 0, far = FAR): WallMark[] {
  const key = `${form}:${kind}:${left}:${step}`;
  let list = made.get(key);
  if (!list) {
    const heavy = kind === 'heavy', hero = isHeroForm(form), sw: SwingPose = { k: 0, hit: 0.5, heavy, arm: left ? 'L' : 'R', skill: kind === 'e', step: hero && !isDual(form) ? undefined : step };
    const arms = hero ? bladeArms(form as HeroId, kind, step) : rakeStroke(form as ZombieId, heavy, left, step).arms, long = MARK_LONG[hero ? 'blade' : 'claw'][kind === 'light' ? 0 : 1];
    list = arms.map((arm) => { const w = hero ? heroWave(form as HeroId, sw, arm) : beastWave(form as ZombieId, sw, arm); return markOf((t) => { const p = w(t); return Array.isArray(p) ? p[1] : p.c; }, long); });
    made.set(key, list);
  }
  const k = Math.min(1.6, Math.max(0.45, far / FAR));
  return list.map((m) => ({ ...m, side: m.side * k, up: m.up * k }));
}
