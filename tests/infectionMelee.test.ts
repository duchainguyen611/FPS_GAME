import { afterEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { Audio3D } from '../src/audio/audio';
import { cueAt, MELEE_CLIPS, MELEE_MIX, type MeleeSound } from '../src/audio/meleeSounds';
import { CLAW, HEROES, HERO_LIST, ZOMBIES, type ZombieId } from '../src/game/infection/config';
import { hitSound, MeleeCues, strokeSound, wallSound, type Striker, type Stroke } from '../src/game/infection/meleeCues';

const FRAME = 1 / 60, who = (id = 1) => ({ id, alive: true });
const beasts = Object.keys(ZOMBIES) as ZombieId[], strikers: Striker[] = [...HERO_LIST.map((hero) => ({ hero })), ...beasts.map((beast) => ({ beast }))];
const strokes = (s: Striker): Stroke[] => ('hero' in s ? ['light', 'heavy', 'e'] : ['light', 'heavy']);
/** Ra một đòn lúc 10 giây, chạy từng khung; trả về lúc tiếng mạnh nhất của từng nhát, tính từ lúc bấm. */
const play = (s: Striker, k: Stroke, each: (cues: MeleeCues<ReturnType<typeof who>>, c: ReturnType<typeof who>, el: number) => void = () => {}) => {
  const c = who(), heard: number[] = [], names = new Set<string>();
  let now = 10;
  const cues = new MeleeCues<typeof c>((_c, name, lead) => { heard.push(now + lead - 10); names.add(name); });
  cues.swing(c, s, k, now);
  for (let i = 0; i < 120; i++) { now += FRAME; each(cues, c, now - 10); cues.tick(now); }
  return { heard, names: [...names] };
};

describe('Đại Dịch: tiếng chém, tiếng cào', () => {
  it('ai đánh đòn nào cũng có tiếng riêng, có sẵn bản thu cho thân, giáp và mọi chất tường', () => {
    const swings = strikers.flatMap((s) => strokes(s).map((k) => strokeSound(s, k).name));
    expect(new Set(swings).size).toBe(3 * 3 + beasts.length * 2);
    const walls = ['wall', 'boundary', 'planter', 'floor', 'wood', 'crate', 'stall', 'car', 'truck', 'moto', 'chưa biết'];
    const all = [...swings, ...strikers.flatMap((s) => [hitSound(s, false), hitSound(s, true), ...walls.map((w) => wallSound(s, w)!)]), 'slam', 'slam_sky', 'spark_big', 'parry', 'gust'] as MeleeSound[];
    expect(all.filter((n) => !MELEE_CLIPS[n]?.length)).toEqual([]);
    for (const list of Object.values(MELEE_CLIPS)) for (const [, dur, peak] of list) expect(peak).toBeLessThan(dur);
  });

  it('tiếng vung mạnh nhất đúng lúc lưỡi, vuốt quét tới, mỗi nhát một tiếng', () => {
    for (const s of strikers) for (const k of strokes(s)) {
      const { heard } = play(s, k), { hits } = strokeSound(s, k);
      expect(heard).toHaveLength(hits.length);
      hits.forEach((h, i) => expect(heard[i]).toBeCloseTo(h, 5));
    }
    for (const [peak, lead, rate] of [[0.1, 0.2, 1], [0.18, 0.12, 1.03], [0.05, 0, 0.97]]) { const { wait, skip } = cueAt(peak, lead, rate); expect(wait + (peak - skip) / rate).toBeCloseTo(lead, 6); }
  });

  it('gục hoặc lướt giữa chuỗi chém thì các nhát chưa ra im', () => {
    const late = HEROES.blade.heavy.hits[1];
    expect(play({ hero: 'blade' }, 'heavy', (_q, c, el) => { if (el > 0.1) c.alive = false; }).heard.every((h) => h < late)).toBe(true);
    expect(play({ hero: 'blade' }, 'heavy', (q, c, el) => { if (el > 0.1) q.drop(c); }).heard.every((h) => h < late)).toBe(true);
  });

  it('một nhát trúng nhiều kẻ chỉ một tiếng; nhát sau kêu lại; lá cây không kêu', () => {
    const cues = new MeleeCues(() => {});
    expect([cues.fresh(1, 5), cues.fresh(1, 5), cues.fresh(2, 5), cues.fresh(1, 5 + 0.2)]).toEqual([true, false, true, true]);
    expect(wallSound({ hero: 'blade' }, 'foliage')).toBeNull();
    expect([hitSound({ beast: 'ape' }, true), hitSound({ beast: 'ape' }, false)]).toEqual(['claw_armour', 'claw_body']);
    expect(CLAW.bossHeavy.hits).toHaveLength(2);
  });
});

describe('Đại Dịch: cả bầy vây lại không thành một mớ ồn', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('nhiều nhất bốn tiếng của người khác, con gần giành chỗ con xa; tiếng của mình luôn kêu', () => {
    const param = () => new Proxy({ value: 0 } as Record<string, unknown>, { get: (o, k) => (k === 'value' ? o.value : () => undefined), set: (o, k, v) => { o[k as string] = v; return true; } });
    let started = 0;
    const node = (): Record<string, unknown> => ({ connect: (n: unknown) => n, disconnect() {}, start() { started++; }, stop() {}, ...Object.fromEntries(['gain', 'frequency', 'Q', 'playbackRate', 'positionX', 'positionY', 'positionZ'].map((k) => [k, param()])) });
    class Ctx { currentTime = 1; sampleRate = 8000; state = 'running'; destination = node(); createGain = node; createBufferSource = node; createBiquadFilter = node; createPanner = () => ({ ...node(), context: this }); createBuffer = (_c: number, n: number) => ({ duration: 1, getChannelData: () => new Float32Array(n) }); async resume() {} }
    vi.stubGlobal('AudioContext', Ctx);
    const a = new Audio3D(); a.ensure();
    (a as unknown as { blades: unknown }).blades = { ape_light: [{ buf: { duration: 0.3 }, peak: 0.08 }] };
    const heard = (pos: Vector3 | null, far: number) => { const n = started; a.melee('ape_light', pos, 0.15, 2.5, far); return started > n; };
    const at = new Vector3(3, 1, 0);
    expect([5, 6, 7, 8].map((d) => heard(at, d))).toEqual([true, true, true, true]);
    expect([heard(at, 9), heard(at, 3), heard(at, 7.5)]).toEqual([false, true, false]);   // chỗ còn lại: 3, 5, 6, 7
    expect([heard(null, 0), heard(null, 0), heard(at, MELEE_MIX.far + 1)]).toEqual([true, true, false]);
    (a.ctx as unknown as Ctx).currentTime = 2;
    expect(heard(at, 20)).toBe(true);
  });
});
