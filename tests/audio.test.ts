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
  createBuffer(_c: number, n: number) { return { duration: 1, getChannelData: () => new Float32Array(n) }; }
  async resume() { this.resumed++; this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}
const start = () => { const a = new Audio3D(); a.ensure(); const ctx = a.ctx as unknown as FakeContext, fixed = new Set(made); return { a, ctx, joined: () => made.filter((n) => !fixed.has(n) && [...n.to].some((x) => fixed.has(x as FakeNode))).length }; };

describe('âm thanh trong trận bắn dày', () => {
  beforeEach(() => { made = []; vi.stubGlobal('AudioContext', FakeContext); });
  afterEach(() => vi.unstubAllGlobals());

  it('mọi tiếng đã phát xong đều rời khỏi đồ thị, kể cả tiếng bị tường che', () => {
    const { a, ctx, joined } = start(), pos = new Vector3(3, 1, 2);
    for (let i = 0; i < 1200; i++) {   // 20 giây, 60 phát mỗi giây
      ctx.currentTime = i / 60;
      a.occluder = () => (i % 2 ? 0.8 : 0);
      a.shot('rifle', i % 5 ? pos : null, 'm249'); a.impact(pos, 'metal'); a.zombieGrowl(pos, i, true); a.painCry(pos, i);
      if (i % 60 === 0) { a.reload(pos); a.monsterRoar(); a.siren(1); }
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
