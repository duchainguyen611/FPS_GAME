import { describe, expect, it, vi } from 'vitest';
import { Ahead, fetchRest, mayFetchAhead, QUIET, type Rest } from '../../../src/game/prepareAhead';

const MAP = 'hue' as const;
/** Đồng hồ giả: mỗi lần chờ cộng dồn, `idle` tính từ lần người chơi chạm tay cuối cùng. */
function clock(touchedAt = 0) {
  const c = { now: 0, touched: touchedAt, wait: async (ms: number) => { c.now += Math.max(1, ms); await Promise.resolve(); }, idle: () => c.now - c.touched };
  return c;
}

describe('chuẩn bị trước ở sảnh', () => {
  it('test_ahead_restHeavy_waitsUntilPlayerIsQuiet', async () => {
    const c = clock(), at: number[] = [];
    await new Ahead(MAP, c.idle, async (rest) => { await rest(); at.push(c.now); await rest(true); at.push(c.now); }, c.wait).done;
    expect(at[0]).toBeGreaterThanOrEqual(QUIET.light);
    expect(at[0]).toBeLessThan(QUIET.heavy);
    expect(at[1]).toBeGreaterThanOrEqual(QUIET.heavy);
  });

  it('test_ahead_hurry_skipsWaitingAndReportsProgress', async () => {
    const c = clock(Infinity), seen: number[] = [];   // người chơi không lúc nào ngơi tay
    const a = new Ahead(MAP, () => 0, async (rest: Rest, step) => { step(0.2); await rest(true); step(1); }, c.wait);
    a.hurry((k) => seen.push(k));
    expect(await a.done).toBe(true);
    expect(a.rushing).toBe(true);
    expect(seen).toEqual([1]);
  });

  it('test_ahead_progress_neverGoesBack', async () => {
    const c = clock(), seen: number[] = [];
    const a = new Ahead(MAP, () => 1e9, async (rest, step) => { await rest(); step(0.6); step(0.3); step(0.9); }, c.wait);
    a.onStep = (k) => seen.push(k);
    await a.done;
    expect(seen).toEqual([0.6, 0.6, 0.9]);
  });

  it('test_ahead_stop_endsQuietlyWithoutFinishing', async () => {
    const c = clock(), warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let finished = false;
    const a = new Ahead(MAP, () => 0, async (rest) => { await rest(true); finished = true; }, c.wait);
    a.stop();
    expect(await a.done).toBe(false);
    expect(finished).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('test_ahead_failure_isReportedNotThrown', async () => {
    const c = clock(), warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await new Ahead(MAP, () => 1e9, async () => { throw new Error('mất mạng'); }, c.wait).done).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('tải nốt file các chế độ khác', () => {
  const ROOT = new URL('http://game.test/');
  const FILES = [{ path: 'assets/a.glb' }, { path: 'play/index.html' }, { path: 'assets/b.glb' }];
  const server = (bad: RegExp = /^$/) => vi.fn(async (u: URL) => {
    if (bad.test(u.pathname)) throw new Error('mất mạng');
    return new Response(u.pathname.endsWith('manifest.json') ? JSON.stringify({ files: FILES }) : 'x');
  });

  it('test_fetchRest_manifest_downloadsOnlyAssets', async () => {
    const get = server();
    expect(await fetchRest(ROOT, () => true, undefined, get as unknown as typeof fetch)).toBe(2);
    expect(get.mock.calls.map(([u]) => u.pathname)).toEqual(['/manifest.json', '/assets/a.glb', '/assets/b.glb']);
  });

  it('test_fetchRest_progress_followsFileSize', async () => {
    const seen: number[] = [], files = [{ path: 'assets/a.glb', size: 30 }, { path: 'assets/b.glb', size: 10 }];
    const get = async (u: URL) => new Response(u.pathname.endsWith('manifest.json') ? JSON.stringify({ files }) : 'x');
    await fetchRest(ROOT, () => true, (k) => seen.push(k), get as unknown as typeof fetch);
    expect(seen).toEqual([0.75, 1]);
  });

  it('test_fetchRest_busy_pausesUntilFree', async () => {
    let waits = 0;
    const n = await fetchRest(ROOT, () => waits >= 3, undefined, server() as unknown as typeof fetch, async () => { waits++; });
    expect([waits, n]).toEqual([3, 2]);
  });

  it('test_fetchRest_htmlInsteadOfManifest_downloadsNothing', async () => {
    const get = vi.fn(async () => new Response('<!DOCTYPE html>'));
    expect(await fetchRest(ROOT, () => true, undefined, get as unknown as typeof fetch)).toBe(0);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('test_fetchRest_oneFileFails_keepsGoing', async () => {
    expect(await fetchRest(ROOT, () => true, undefined, server(/a\.glb/) as unknown as typeof fetch)).toBe(1);
  });

  it('test_mayFetchAhead_slowOrMeteredNetwork_refuses', () => {
    expect(mayFetchAhead(undefined)).toBe(true);
    expect(mayFetchAhead({ effectiveType: '4g' })).toBe(true);
    expect(mayFetchAhead({ effectiveType: '3g' })).toBe(false);
    expect(mayFetchAhead({ effectiveType: '4g', saveData: true })).toBe(false);
  });
});
