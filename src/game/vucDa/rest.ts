import { toWorld, room } from '../../world/kheVong/layout';

/**
 * Chỗ lưu game sau mỗi boss (người dùng 2027-01-01): trực thăng cứu hộ bay tới, thả thang dây xuống cạnh cổng sang ải kế, không che cổng.
 * Lại gần thang bấm F2 thì lưu rồi về sảnh luôn. Cả đội gục vẫn là thua luôn và mất bản lưu. Luật ở `VucDaMode.saveAt`, đường bay ở chopperPath.ts, hình ở rescue.ts.
 */
export const REST = {
  name: 'thang dây',
  /** Đứng trong bấy nhiêu mét quanh chân thang thì bấm F2 được. */ reach: 2.6,
  /** Sàn khoang máy bay cách đất, chân thang cách đất (m). */ height: 9.6, foot: 0.3,
  /** Thân máy bay lệch khỏi thang về phía tường (m): thang buông từ mép cửa. */ off: 1.5,
  /** Bay tới, thả thang (giây); cộng lại phải ngắn hơn `RULES.hint`. */ come: 3.6, drop: 1.1,
} as const;
/** Lúc thang đã thả xong, tính từ khi boss gục xong (giây). */
export const LADDER_DOWN = REST.come + REST.drop;
/** Chỗ thang của từng sân: [bên của cổng (1 phải), cách giữa cổng, cách tường cổng] (m). Chọn bằng bản đồ độ cao thật: cánh quạt, đuôi không chạm vách, dây cáp; chân thang ở nền trống. */
const SPOTS: Record<number, readonly [1 | -1, number, number]> = { 1: [1, 7.6, 4.8], 2: [-1, 7.6, 5.2], 3: [-1, 7.6, 4.8], 13: [-1, 7.6, 4.8], 6: [-1, 7.6, 4.8], 7: [1, 7.6, 4.8], 8: [1, 7.6, 5.2], 9: [-1, 7.6, 5.2], 10: [-1, 7.6, 4.8], 11: [1, 12, 5.2], 12: [-1, 7.6, 4.8] };
/** Chỗ thang trong sân: điểm trên đất, bên của cổng, cách giữa cổng và cách tường. Chỉ đọc bảng số nên máy chủ phòng và máy khách ra cùng một chỗ. */
export function restSpot(stage: number) { const [side, aside, back] = SPOTS[stage] ?? SPOTS[1], r = room(stage); return { ...toWorld(stage, r.width / 2 + side * aside, r.depth - back), side, aside, back }; }

/**
 * Chơi tiếp thì ai ngồi chỗ nào của đội đã lưu. Trả về, cho từng chỗ đã lưu, vị trí của người nhận trong `now` (−1: chỗ bỏ trống).
 * Người cũ nhận lại đúng chỗ theo tên dù vào phòng khác thứ tự; chủ phòng (đầu danh sách) nhận chỗ chủ phòng cũ; người mới thế chỗ người vắng trước, rồi mới tới chỗ của bot.
 */
export function seatsFor(old: readonly { name: string; human?: boolean }[], now: readonly { name: string; human: boolean }[]): number[] {
  const out = old.map(() => -1), left = new Set(now.keys()), sit = (i: number, who: number | undefined) => { if (i >= 0 && who !== undefined && out[i] < 0 && left.delete(who)) out[i] = who; };
  old.forEach((o, i) => sit(i, [...left].find((k) => now[k].name === o.name && (o.human === undefined || now[k].human === o.human))));
  if (left.has(0)) sit(0, 0);
  for (const k of [...left].sort((a, b) => +now[b].human - +now[a].human || a - b)) { const free = old.map((_, i) => i).filter((i) => out[i] < 0); sit(free.find((i) => !!old[i].human === now[k].human) ?? free[0] ?? -1, k); }
  return out;
}
