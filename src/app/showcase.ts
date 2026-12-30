/** Các thẻ ở launcher: 4 bản đồ của Đặt lõi và các chế độ giải trí. Bấm thẻ chỉ đổi ảnh nền và chữ giới thiệu, không chọn trận. */
import { FUN_MODES, MAP_BLURB } from '../ui/hubData';

export interface Show { /** Cũng là tên ảnh: assets/lobby/<id>.webp, app/art/<id>.webp. */ id: string; group: 'map' | 'fun'; name: string; kicker: string; blurb: string; accent: string }

/** Tên và số khu đặt lõi. Không lấy thẳng từ world/mapData.ts vì file đó kéo theo cả dữ liệu bản đồ; tests/unit/launcher giữ cho hai nơi khớp nhau. */
export const LAUNCHER_MAPS = [['hue', 'Cung Đình', 2], ['ha_noi', 'Ngõ Nhỏ', 2], ['sai_gon', 'Thành Phố', 3], ['da_nang', 'Phố Biển', 2]] as const;

export const SHOWS: Show[] = [
  ...LAUNCHER_MAPS.map(([id, name, sites]): Show => ({ id, group: 'map', name, kicker: 'Đặt lõi, 5 đấu 5', blurb: `${MAP_BLURB[id]}. Có ${sites} khu đặt lõi.`, accent: '#ffb224' })),
  ...FUN_MODES.map((m): Show => ({ id: m.id, group: 'fun', name: m.name, kicker: 'Đấu giải trí', blurb: `${m.tagline}.`, accent: m.accent })),
];

/** Ghi chú bản mới lấy từ lịch sử sửa mã: chỉ giữ việc người chơi thấy được, bỏ nhãn "feat:", "fix:" ở đầu. */
export function playerNotes(notes: readonly string[] | undefined, max = 5): string[] {
  return (notes ?? []).flatMap((n) => {
    const m = /^(?:feat|fix|perf)(?:\([^)]*\))?!?:\s*(.+)$/.exec(n.trim());
    return m ? [m[1][0].toUpperCase() + m[1].slice(1)] : [];
  }).slice(0, max);
}

/** Tốc độ tải (byte/giây) tính trên vài giây gần nhất, để số không nhảy loạn; null khi chưa đủ dữ liệu. */
export class Speed {
  private seen: [at: number, bytes: number][] = [];
  add(at: number, bytes: number, span = 5): number | null {
    this.seen.push([at, bytes]);
    while (this.seen.length > 2 && at - this.seen[1][0] >= span) this.seen.shift();
    const [t0, b0] = this.seen[0];
    return at - t0 >= 1 && bytes > b0 ? (bytes - b0) / (at - t0) : null;
  }
}
/** "còn 40 giây", "còn 3 phút". */
export const timeLeft = (s: number) => (s < 60 ? `còn ${Math.max(1, Math.ceil(s))} giây` : `còn ${Math.ceil(s / 60)} phút`);

/** Thẻ hiện lúc mở launcher: thẻ xem lần trước; nếu là bản đồ thì theo bản đồ đang chọn trong sảnh. Chưa có gì thì thẻ đầu. */
export function firstShow(last: string | null, map?: string): number {
  const seen = SHOWS.find((s) => s.id === last);
  const id = seen?.group === 'fun' ? seen.id : SHOWS.some((s) => s.group === 'map' && s.id === map) ? map : seen?.id;
  return Math.max(0, SHOWS.findIndex((s) => s.id === id));
}
