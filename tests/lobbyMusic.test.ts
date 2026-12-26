import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { foldTail, LobbyMusic, loopSeconds } from '../src/audio/lobbyMusic';

/** Web Audio giả: nhớ mức to nhỏ đang hướng tới và số nguồn phát. */
let made: FakeContext[];
class FakeContext {
  currentTime = 0; state = 'running'; target = 0; sources = 0; destination = {};
  private heard: (() => void)[] = [];
  constructor() { made.push(this); }
  addEventListener(_t: string, f: () => void) { this.heard.push(f); }
  fail() { for (const f of this.heard) f(); }
  createGain() { return { connect: () => {}, gain: { value: 0, cancelScheduledValues: () => {}, setValueAtTime: () => {}, setTargetAtTime: (v: number) => { this.target = v; } } }; }
  createBufferSource() { return { connect: () => {}, start: () => { this.sources++; } }; }
  async resume() { this.state = 'running'; } async suspend() { this.state = 'suspended'; } async close() { this.state = 'closed'; }
}
const flush = () => vi.advanceTimersByTimeAsync(0);

describe('nhạc nền ở sảnh', () => {
  let composed: number, music: LobbyMusic;
  beforeEach(() => {
    vi.useFakeTimers(); vi.stubGlobal('AudioContext', FakeContext);
    made = []; composed = 0;
    music = new LobbyMusic(async () => { composed++; return {} as AudioBuffer; });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('chưa bật thì không tạo bộ tiếng', () => {
    music.set(false, 0.7);
    expect(made).toHaveLength(0);
  });
  it('vào trận thì nhỏ dần rồi ngắt hẳn, về sảnh phát lại mà không soạn lại', async () => {
    music.set(true, 0.7); await flush();
    expect(made[0].target).toBeGreaterThan(0);
    music.set(false, 0.7);
    expect([made[0].target, made[0].state]).toEqual([0, 'running']);
    await vi.advanceTimersByTimeAsync(3000);
    expect(made[0].state).toBe('suspended');
    music.set(true, 0.7); await flush();
    expect([made.length, made[0].state, made[0].sources, composed]).toEqual([1, 'running', 1, 1]);
  });
  it('bật lại ngay khi đang nhỏ dần thì không bị ngắt giữa chừng', async () => {
    music.set(true, 0.7); music.set(false, 0.7); music.set(true, 0.7);
    await vi.advanceTimersByTimeAsync(3000);
    expect(made[0].state).toBe('running');
  });
  it('kéo âm lượng về 0 thì im', () => {
    music.set(true, 0.7); music.set(true, 0);
    expect(made[0].target).toBe(0);
  });
  it('thiết bị ra hỏng thì dựng bộ mới và phát tiếp', async () => {
    music.set(true, 0.7); await flush();
    made[0].fail(); await flush();
    expect([made.length, made[1].sources, made[1].target > 0]).toEqual([2, 1, true]);
  });
  it('phần ngân cuối bài gập về đầu, độ dài vòng lặp theo nhịp', () => {
    expect([...foldTail(new Float32Array([1, 2, 3, 4]), 3)]).toEqual([5, 2, 3]);
    expect(loopSeconds()).toBe(72);
  });
});
