import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { Audio3D } from '../src/audio/audio';
import { curveAt, ENV_RATE, mouthCurve, loudest } from '../src/audio/envelope';
import { hordeLine } from '../src/audio/monster';
import { HORDE_LINES } from '../src/game/infection/talk';
import { bossLine, CREATURE_FILES, LAST_WORDS, lineFiles, LINES } from '../src/game/vucDa/lines';
import { BOSS_IDS } from '../src/game/vucDa/zodiac';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
const { existsSync, readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { existsSync: (p: string) => boolean; readFileSync: (p: string) => { toString(e: string): string } };
const DIR = 'public/assets/audio/creatures';
const param = () => new Proxy({ value: 0 } as Record<string, unknown>, { get: (o, k) => (k === 'value' ? o.value : () => undefined), set: (o, k, v) => { o[k as string] = v; return true; } });
/** Tên file đã phát, theo thứ tự; 'tổng hợp' khi phải dùng tiếng thay. */
let played: string[], missing: Set<string>;
class FakeContext {
  currentTime = 0; sampleRate = 8000; state = 'running'; destination = {}; listener = {};
  private node() {
    const n: Record<string, unknown> = { connect: (x: unknown) => x, disconnect() {}, stop() { if (!n.begun) throw new Error('InvalidStateError: stop trước start'); }, start() { n.begun = true; const b = n.buffer as { name?: string } | undefined; if (b?.name) played.push(b.name); } };
    for (const k of ['gain', 'frequency', 'Q', 'playbackRate', 'positionX', 'positionY', 'positionZ']) n[k] = param();
    return n;
  }
  createGain() { return this.node(); } createBufferSource() { return this.node(); } createBiquadFilter() { return this.node(); } createPanner() { return this.node(); } createWaveShaper() { return this.node(); }
  createOscillator() { played.push('tổng hợp'); return this.node(); }
  createBuffer(_c: number, n: number) { return { duration: 1, getChannelData: () => new Float32Array(n) }; }
  async resume() {}
}
const AT = new Vector3(3, 1, 2), CRY_SECS = 2, RATE = 8000;
/** Tiếng thử: nửa giây lặng, một giây to, nửa giây lặng. */
const WAVE = Float32Array.from({ length: CRY_SECS * RATE }, (_, i) => (i >= RATE * 0.5 && i < RATE * 1.5 ? Math.sin(i * 0.7) : 0));

describe('giọng quái vật chung và tiếng quái con', () => {
  beforeEach(() => {
    played = []; missing = new Set();
    vi.stubGlobal('AudioContext', FakeContext);
    vi.stubGlobal('location', { href: 'http://game.test/play/' });
    vi.stubGlobal('fetch', async (u: string) => { const name = u.split('/creatures/').pop()!.replace('.wav', ''); return { ok: !missing.has(name), status: 404, arrayBuffer: async () => name }; });
    vi.stubGlobal('OfflineAudioContext', class { async decodeAudioData(name: string) { return { name, duration: CRY_SECS, sampleRate: RATE, getChannelData: () => WAVE }; } });
  });
  afterEach(() => vi.unstubAllGlobals());
  const ready = async () => { const a = new Audio3D(); await a.preloadCries([...CREATURE_FILES, ...lineFiles('dan'), ...HORDE_LINES.map(hordeLine)]); a.ensure(); return a; };

  it('đủ file: 12 loài quái con, mọi câu đã thu của boss và mọi câu bộ đàm của quái vật; không file nào trùng nhau', () => {
    const names = [...CREATURE_FILES, ...BOSS_IDS.flatMap(lineFiles), ...HORDE_LINES.map(hordeLine)], lost = names.filter((n) => !existsSync(`${DIR}/${n}.wav`));
    expect(lost).toEqual([]);
    expect(new Set(names.map((n) => readFileSync(`${DIR}/${n}.wav`).toString('base64'))).size).toBe(names.length);
  });
  it('mỗi boss bốn câu riêng: ra mắt, pha 2, pha 3, gục; không boss nào nói trùng câu, câu nào cũng có chữ tiếng Việt', () => {
    const all = BOSS_IDS.flatMap((k) => { expect(LINES[k].length, k).toBe(LAST_WORDS + 1); return LINES[k]; });
    for (const at of [0, 1]) expect(new Set(all.map((l) => l[at])).size).toBe(all.length);
    for (const [en, vi] of all) { expect(en).toMatch(/^[A-Za-z' ,.!?]+$/); expect(vi).toMatch(/[à-ỹđ]/i); }
  });
  it('boss nói câu của nó, sang pha nói câu mới; câu chưa tải xong thì báo lại, không phát tiếng khác', async () => {
    const a = await ready(), ctx = a.ctx as unknown as FakeContext;
    expect(a.bossSay('dan', bossLine('dan', 0))).toBe(true);
    ctx.currentTime = CRY_SECS + 1; expect(a.bossSay('dan', bossLine('dan', 1))).toBe(true);
    expect(played).toEqual(['noi/dan_0', 'noi/dan_1']);
    expect(a.bossSay('dau', bossLine('dau', 0))).toBe(false); expect(played.length).toBe(2);
  });
  it('quái vật Đại Dịch: câu có sẵn thì nói giọng quái, đang có con nói thì thôi, câu lạ thì nhường giọng máy', async () => {
    const a = await ready(), ctx = a.ctx as unknown as FakeContext;
    expect([a.hordeSay('Hunt them down!'), a.hordeSay('Got it!'), a.hordeSay('Watch the bridge!')]).toEqual([true, true, false]);
    expect(played).toEqual(['noi/quai_hunt_them_down']);
    ctx.currentTime = CRY_SECS + 1; a.hordeSay('Got it!'); expect(played.at(-1)).toBe('noi/quai_got_it');
  });
  it('quái con kêu đúng loài của boss, con to thì gầm', async () => {
    const a = await ready();
    BOSS_IDS.forEach((k, i) => { (a.ctx as unknown as FakeContext).currentTime = i * 3; a.mobCry(k, AT, 0, i); a.mobCry(k, AT, 2, i); });   // tiếng bị cắt ngắn: phải phát rồi mới hẹn dừng
    expect(played).toEqual(BOSS_IDS.flatMap((k) => [`${k}_gu`, `${k}_gam`]));
  });
});

describe('miệng boss theo tiếng kêu', () => {
  it('đường há miệng: lặng thì khép, to thì há hết, bắt kịp trong 5 phần trăm giây', () => {
    const c = mouthCurve(WAVE, RATE);
    expect(c.length).toBe(CRY_SECS * ENV_RATE);
    expect([curveAt(c, 0.45) < 0.02, curveAt(c, 0.55) > 0.8, curveAt(c, 1) > 0.95, curveAt(c, 1.75) < 0.05, curveAt(c, 9)]).toEqual([true, true, true, true, 0]);
  });
  it('đo độ to ở quãng to nhất, chỉ tính đoạn sẽ phát', () => {
    const d = new Float32Array(1000); d.fill(0.2, 100, 200); d.fill(0.8, 600, 700);
    expect(loudest(d, 1000, 0.5)).toBeCloseTo(0.2, 5); expect(loudest(d, 1000, 1)).toBeCloseTo(0.8, 5); expect(loudest(new Float32Array(0), 1000, 1)).toBe(0);
  });
  it('đọc miệng của đúng con đang kêu, trừ độ trễ của loa, kêu xong thì trả hàm; ngừng tiếng thì thôi', async () => {
    played = []; missing = new Set();
    vi.stubGlobal('AudioContext', FakeContext); vi.stubGlobal('location', { href: 'http://game.test/play/' });
    vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => 'x' }));
    vi.stubGlobal('OfflineAudioContext', class { async decodeAudioData(name: string) { return { name, duration: CRY_SECS, sampleRate: RATE, getChannelData: () => WAVE }; } });
    const a = new Audio3D(); await a.preloadCries([bossLine('dan', 0)]); a.ensure();
    const ctx = a.ctx as unknown as FakeContext & { outputLatency: number }; ctx.outputLatency = 0.2;
    expect(a.bossVoice('dan')).toBeNull();
    a.bossSay('dan', bossLine('dan', 0));
    const open = (t: number) => { ctx.currentTime = t; return a.bossVoice('dan'); };
    expect(open(0.6)!.open).toBeLessThan(0.1);   // loa trễ 0,2 giây: tai chưa nghe tiếng nên miệng chưa há
    expect(open(0.9)!.open).toBeGreaterThan(0.9);
    expect(a.bossVoice('dau')).toBeNull();
    ctx.state = 'suspended'; expect(open(1)).toBeNull(); ctx.state = 'running';
    expect(open(1.9)!.open).toBeLessThan(0.1);
    expect(open(2.7)).toBeNull();
    vi.unstubAllGlobals();
  });
});
