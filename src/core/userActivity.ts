/**
 * Người chơi vừa bấm, vừa rê chuột lúc nào. Việc ngầm ở sảnh (Game.prebuildMaps) xem số này để nhường máy cho người bấm.
 */
const PRESS = ['pointerdown', 'pointerup', 'keydown'] as const, MOVE = ['pointermove', 'wheel', 'touchmove'] as const;

/** Đã bao lâu (ms) từ lần bấm cuối (`press`) và từ thao tác bất kỳ cuối cùng, tính cả rê chuột (`any`). */
export interface Idle { press: number; any: number }

/** Bắt đầu theo dõi; trả hàm đọc số (chưa động gì thì tính từ lúc gọi). `now`: đồng hồ, thay được khi test. */
export function watchActivity(target: EventTarget = window, now: () => number = () => performance.now()): () => Idle {
  let press = now(), any = press;
  const on = (types: readonly string[], f: () => void) => { for (const e of types) target.addEventListener(e, f, { capture: true, passive: true }); };
  on(PRESS, () => { press = any = now(); });
  on(MOVE, () => { any = now(); });
  return () => ({ press: now() - press, any: now() - any });
}
