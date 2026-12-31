/**
 * Chuẩn bị trước ở sảnh (người dùng 2026-12-31: "tải ở ngoài sảnh trước hết rồi vào trận nào hay sau vào lại game nhanh hơn").
 * Sảnh hiện xong thì trong lúc người chơi ngơi tay, game lặng lẽ làm trước phần nặng của trận đang chọn: tải file, lưới đường đi,
 * dựng bản đồ, shader, đưa ảnh lên card, súng trên tay. Bấm vào trận thì chỉ còn lượt chạy nháp. Sau đó web tải nốt file
 * của các chế độ khác về bộ nhớ đệm của trình duyệt (người dùng 2026-12-31: "giữ đi"); launcher đã cài đủ file từ đầu. Đang bấm, đang rê chuột thì dừng tay chờ, nên bấm gì ở sảnh cũng mượt.
 */
import type { MapId } from '../world/mapData';

/** Nghỉ giữa hai việc nhỏ. `heavy`: việc kế tiếp chiếm luồng chính lâu (dựng hình, dịch shader), chờ người chơi yên tay lâu hơn. */
export type Rest = (heavy?: boolean) => Promise<void>;
/** Yên tay chừng này (ms) thì làm việc nhỏ (mỗi việc ~10 ms) / việc nặng (tới vài trăm ms). */
export const QUIET = { light: 250, heavy: 1500 } as const;
const POLL = 60;

/** Bị gọi dừng (người chơi chọn trận khác rồi bấm vào): phần đã xong vẫn dùng được. */
export class Stopped extends Error { constructor() { super('dừng chuẩn bị trước'); } }

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Một lượt chuẩn bị trước: tự chờ lúc rảnh, giục được (`hurry`) và dừng được (`stop`). */
export class Ahead {
  /** Người chơi đã bấm vào đúng trận này: làm hết tốc lực, báo tiến độ (0–1) cho màn hình tải. */
  onStep: ((k: number) => void) | null = null;
  private rush = false;
  private halted = false;
  readonly done: Promise<boolean>;

  constructor(readonly map: MapId, idle: () => number, work: (rest: Rest, step: (k: number) => void) => Promise<void>, wait: (ms: number) => Promise<void> = sleep) {
    let last = 0;
    const rest: Rest = async (heavy = false) => {
      if (this.halted) throw new Stopped();
      await wait(0);
      while (!this.rush && !this.halted && idle() < (heavy ? QUIET.heavy : QUIET.light)) await wait(POLL);
      if (this.halted) throw new Stopped();
    };
    const step = (k: number) => { last = Math.max(last, k); this.onStep?.(last); };
    this.done = work(rest, step).then(() => true, (e) => { if (!(e instanceof Stopped)) console.warn('Chưa chuẩn bị trước được trận', e); return false; });
  }
  /** Đang bị giục: lát việc dài như ở màn hình tải, không cần nhường cho sảnh. */
  get rushing() { return this.rush; }
  hurry(onStep: (k: number) => void) { this.rush = true; this.onStep = onStep; }
  stop() { this.halted = true; }
  get stopped() { return this.halted; }
}

interface Net { saveData?: boolean; effectiveType?: string }
/** Mạng tiết kiệm dữ liệu hoặc 2G / 3G: không tự tải thêm gì ngoài trận người chơi bấm. */
export function mayFetchAhead(net: Net | undefined = (navigator as { connection?: Net }).connection): boolean {
  return !net?.saveData && !/2g|3g/.test(net?.effectiveType ?? '');
}

/** Bản game đã tải đủ file trên máy này: mở lại thì khỏi hỏi máy chủ mấy trăm file nữa. */
function remember(build?: string): string | null {
  try { if (build) localStorage.setItem('diem-nong-da-tai', build); return localStorage.getItem('diem-nong-da-tai'); } catch { return null; }
}

/**
 * Tải nốt file game (danh sách ở manifest.json của bản phát hành) vào bộ nhớ đệm của trình duyệt, từng file một, ưu tiên thấp.
 * Launcher đã cài đủ file từ đầu nên không cần. `free()` trả false (đang trong trận, đang tải trận) thì tạm nghỉ.
 * `step(phần đã xong 0–1)` tính theo dung lượng.
 */
export async function fetchRest(root: URL, free: () => boolean, step: (k: number) => void = () => {}, get: typeof fetch = fetch, wait: (ms: number) => Promise<void> = sleep): Promise<number> {
  // Bản chạy thử (máy chủ dev) không có danh sách này, trả về trang HTML: thôi, không tải trước
  const { files = [], build = '' } = await get(new URL('manifest.json', root)).then((r) => r.json() as Promise<{ files?: { path: string; size?: number }[]; build?: string }>).catch(() => ({}) as { files?: undefined; build?: undefined });
  if (build && remember() === build) return 0;   // lần trước đã tải đủ bản này
  const rest = files.filter((x) => x.path.startsWith('assets/')), total = rest.reduce((s, f) => s + (f.size ?? 1), 0);
  let n = 0, bad = 0, at = 0;
  for (const f of rest) {
    while (!free()) await wait(1000);
    try { const r = await get(new URL(f.path, root), { priority: 'low' } as RequestInit); await r.arrayBuffer(); n++; }
    catch { if (++bad > 3) return n; }   // mất mạng: thôi, lúc vào trận sẽ tải
    step((at += f.size ?? 1) / total);
  }
  if (build && !bad) remember(build);
  return n;
}
