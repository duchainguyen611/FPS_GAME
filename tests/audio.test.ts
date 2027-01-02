import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { Audio3D } from '../src/audio/audio';

/** Web Audio giả: chỉ nhớ node nào đang nối vào node nào. */
class FakeNode {
  to = new Set<unknown>();
  [k: string]: unknown;
  connect(n: unknown) { this.to.add(n); return n; }
  disconnect() { this.to.clear(); }
  start() {} stop() {}
}
const param = () => new Proxy({ value: 0 } as Record<string, unknown>, { get: (o, k) => (k === 'value' ? o.value : () => undefined), set: (o, k, v) => { o[k as string] = v; return true; } });
let made: FakeNode[];
class FakeContext {
  currentTime = 0; sampleRate = 8000; state = 'running'; resumed = 0;
  onstatechange: (() => void) | null = null;
  private heard: (() => void)[] = [];
  addEventListener(_t: string, f: () => void) { this.heard.push(f); }
  /** Như Chrome khi thiết bị ra hỏng: báo lỗi, từ đó bật lại không được. */
  fail() { this.state = 'suspended'; this.resume = async () => { throw new Error('hỏng'); }; for (const f of this.heard) f(); }
  async close() { this.state = 'closed'; }
  destination = new FakeNode(); listener = {} as Record<string, unknown>;
  constructor() { for (const k of ['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ']) this.listener[k] = param(); }
  private node() { const n = new FakeNode(); for (const k of ['gain', 'frequency', 'Q', 'playbackRate', 'positionX', 'positionY', 'positionZ']) n[k] = param(); made.push(n); return n; }
  createGain() { return this.node(); } createOscillator() { return this.node(); } createBufferSource() { return this.node(); } createBiquadFilter() { return this.node(); } createPanner() { return this.node(); } createWaveShaper() { return this.node(); }
  createDynamicsCompressor() { const n = this.node(); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = param(); return n; }
  createBuffer(_c: number, n: number) { return { duration: 1, getChannelData: () => new Float32Array(n) }; }
  async resume() { this.resumed++; this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}
const start = () => { const a = new Audio3D(); a.ensure(); const ctx = a.ctx as unknown as FakeContext, fixed = new Set(made); return { a, ctx, joined: () => made.filter((n) => !fixed.has(n) && [...n.to].some((x) => fixed.has(x as FakeNode))).length }; };

describe('âm thanh trong trận bắn dày', () => {
  beforeEach(() => { made = []; vi.stubGlobal('AudioContext', FakeContext); });
  afterEach(() => vi.unstubAllGlobals());

  it('Đại Dịch: tiếng nhận điểm tắt sau khi phát và tuân theo chế độ tắt âm', () => {
    const { a, ctx, joined } = start(), pos = new Vector3(3, 1, 2);
    a.muted = true;
    a.infectionScore();
    expect(joined()).toBe(0);
    a.muted = false;
    a.infectionScore();
    expect(joined()).toBe(1);
    ctx.currentTime = 3;
    a.setListener(pos, 0, 0, -1);
    expect([a.voices, joined()]).toEqual([0, 0]);
  });

  it('mọi tiếng đã phát xong đều rời khỏi đồ thị, kể cả tiếng bị tường che', () => {
    const { a, ctx, joined } = start(), pos = new Vector3(3, 1, 2);
    for (let i = 0; i < 1200; i++) {   // 20 giây, 60 phát mỗi giây
      ctx.currentTime = i / 60;
      a.occluder = () => (i % 2 ? 0.8 : 0);
      a.shot('rifle', i % 5 ? pos : null, 'm249'); a.impact(pos, 'metal'); a.mobGrowl(pos, i, true); a.painCry(pos, i);
      if (i % 60 === 0) { a.reload(pos); a.siren(1); }
      a.setListener(pos, 0, 0, -1);
    }
    expect(joined()).toBeLessThan(1000);   // chỉ còn những tiếng đang kêu
    ctx.currentTime += 10;
    a.setListener(pos, 0, 0, -1);
    expect([joined(), a.voices]).toEqual([0, 0]);
  });
  it('tiếng nạp đạn dài sau tường không bị gỡ trước khi kêu xong', () => {
    const { a, ctx, joined } = start(), pos = new Vector3(3, 1, 2);
    a.occluder = () => 1;
    a.reload(pos, { style: 'rifle', duration: 4 });
    ctx.currentTime = 3; a.setListener(pos, 0, 0, -1);
    expect(joined()).toBeGreaterThan(0);
    ctx.currentTime = 6; a.setListener(pos, 0, 0, -1);
    expect(joined()).toBe(0);
  });
  it('Hỏa tức qua tường: ba làn chồng đuôi lửa, tự tắt và không giữ nguồn khi phá giáp', () => {
    const { a, ctx, joined } = start(), pos = new Vector3(4, 1, -8);
    a.occluder = () => 0.6;
    for (let i = 0; i < 3; i++) {
      ctx.currentTime = 1.1 * i;
      a.setListener(pos, 0, 0, -1);
      a.bossSkill('breath', pos, 0.8);
      a.bossSkill('embers', pos, 0.8);
    }
    ctx.currentTime = 3.7; a.setListener(pos, 0, 0, -1);
    expect(joined()).toBe(1);
    ctx.currentTime = 4.7; a.setListener(pos, 0, 0, -1);
    expect([joined(), a.voices]).toEqual([0, 0]);
    a.occluder = () => 0;
    a.bossSkill('breath', pos, 3, true);
    expect(joined()).toBe(1);
    a.stopBossSkills();
    ctx.currentTime += 0.5; a.setListener(pos, 0, 0, -1);
    expect([joined(), a.voices]).toEqual([0, 0]);
  });
  it('bộ trộn êm tai: đồng đội bắn dồn thì thưa bớt, súng mình đủ phát; tắt đi thì mọi tiếng lại đủ', () => {
    const { a, ctx } = start(), pos = new Vector3(3, 1, 2), volley = (p: Vector3 | null) => { const n = a.voices; for (let i = 0; i < 4; i++) a.shot('rifle', p, 'm249'); return a.voices - n; };
    const all = volley(pos);
    ctx.currentTime = 5; a.setCalm(true);
    expect(volley(pos)).toBe(all / 4);
    expect(volley(null)).toBe(all);
    a.setCalm(false);
    expect(volley(pos)).toBe(all);
  });
  it('Vượt ải ở hang núi: không có tiếng xe, còi của phố; rời ra trận khác thì có lại, về sảnh thì im', () => {
    const { a } = start(), street = () => !!(a as unknown as { amb: unknown }).amb;
    vi.stubGlobal('window', { setTimeout: () => 0 });
    a.startAmbient(); expect(street()).toBe(true);
    a.setCalm(true); expect(street()).toBe(false);
    a.startAmbient(); expect(street()).toBe(false);   // mở lại cài đặt giữa trận
    a.setCalm(false); expect(street()).toBe(true);
    a.setCalm(true); a.stopAmbient(); a.setCalm(false); expect(street()).toBe(false);
  });
  it('quái con ra chiêu: nhiều nhất hai tiếng, con gần giành chỗ con xa, con xa hơn thì im', () => {
    const { a, ctx } = start(), pos = new Vector3(4, 1, -8), cast = (far: number) => { const n = a.voices; a.mobSkill('slash', pos, far); return a.voices - n; };
    expect([cast(10), cast(12), cast(15), cast(5), cast(11)]).toEqual([1, 1, 0, 1, 0]);
    ctx.currentTime = 2; a.setListener(pos, 0, 0, -1);
    expect([a.voices, cast(30)]).toEqual([0, 1]);
  });
  it('bộ trộn êm tai: tiếng đánh vang lên thì tiếng báo tắt, không chồng nhau', () => {
    const { a, ctx, joined } = start(), pos = new Vector3(4, 1, -8);
    a.setCalm(true); const idle = joined();
    a.bossSkill('breath', pos, 3, true);
    ctx.currentTime = 1; a.bossSkill('claw', pos, 0.3);
    expect(joined() - idle).toBe(2);
    ctx.currentTime = 1.5; a.setListener(pos, 0, 0, -1);
    expect(joined() - idle).toBe(1);
  });
  it('bộ tiếng báo lỗi giữa trận: dựng bộ mới và phát tiếp được; đang tạm dừng thì chờ tới lúc chơi tiếp', async () => {
    const { a, ctx } = start(), pos = new Vector3(3, 1, 2);
    ctx.currentTime = 90; a.hurt();
    ctx.fail();
    const next = a.ctx as unknown as FakeContext;
    expect([next === ctx, next.state, ctx.state]).toEqual([false, 'running', 'closed']);
    a.shot('rifle', pos, 'm249'); a.hurt();
    expect(a.voices).toBeGreaterThan(3);
    ctx.fail();   // bộ cũ báo thêm lần nữa: bỏ qua
    expect(a.ctx as unknown).toBe(next);
    a.pause(); next.fail();
    expect(a.ctx as unknown).toBe(next);
    await a.resume();
    expect(a.ctx as unknown).not.toBe(next);
    expect(a.ctx!.state).toBe('running');
  });
  it('trình duyệt tự ngắt giữa trận thì bật lại; game tự tạm dừng thì để yên', () => {
    const { a, ctx } = start();
    ctx.state = 'interrupted';
    ctx.onstatechange!();
    expect([ctx.state, ctx.resumed]).toEqual(['running', 1]);
    a.pause();
    ctx.onstatechange!();
    a.setListener(new Vector3(), 0, 0, -1);
    expect([ctx.state, ctx.resumed]).toEqual(['suspended', 1]);
  });
});
