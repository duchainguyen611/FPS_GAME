/**
 * Tính lưới đường đi của các bản đồ ở luồng phụ ngay từ lúc mở game, song song với việc tải mô hình, chụp chân dung… ở luồng
 * chính: tới lượt dựng bản đồ thì lưới có sẵn, màn hình chờ lần đầu ngắn hẳn. Máy đã cất lưới (navStore.ts) thì không phải tính.
 * Luồng phụ không chạy được thì thôi: lúc dựng bản đồ sẽ tính ở luồng chính như trước.
 */
import type { NavSave } from './nav';
import { savedNav, takeNav } from './navStore';
import type { MapId } from './mapData';

const jobs = new Map<MapId, Promise<void>>();
/** Chờ luồng phụ tối đa chừng này (ms) kể từ lúc cần tới, quá thì tự tính. */
const PATIENCE = 15_000;

/** Bắt đầu tính, theo đúng thứ tự `ids`. Chừa luồng cho trình duyệt: máy 12 luồng dùng 4, máy 4 luồng dùng 1. */
export function warmNavs(ids: readonly MapId[]): void {
  const left = ids.filter((id) => !savedNav(id)), ok = new Map<MapId, () => void>();
  for (const id of left) jobs.set(id, new Promise((r) => ok.set(id, r)));
  const count = Math.min(left.length, 4, Math.max(1, Math.floor((navigator.hardwareConcurrency || 4) / 3)));
  /** Không có luồng phụ: thả hết nơi đang chờ. */
  const giveUp = () => { left.length = 0; for (const go of ok.values()) go(); };
  for (let i = 0; i < count; i++) {
    let w: Worker, now: MapId | undefined;
    try { w = new Worker(new URL('./navWorker.ts', import.meta.url), { type: 'module' }); } catch { giveUp(); return; }
    const next = () => { now = left.shift(); if (now) w.postMessage(now); else w.terminate(); };
    w.onmessage = (e: MessageEvent<NavSave>) => { takeNav(now!, e.data); ok.get(now!)!(); next(); };
    w.onerror = () => { w.terminate(); giveUp(); };
    next();
  }
}

/** Xong khi lưới của bản đồ này đã về (hoặc không trông vào luồng phụ được nữa). */
export const navReady = (id: MapId): Promise<void> => {
  const job = jobs.get(id);
  return job ? Promise.race([job, new Promise<void>((r) => setTimeout(r, PATIENCE))]) : Promise.resolve();
};
