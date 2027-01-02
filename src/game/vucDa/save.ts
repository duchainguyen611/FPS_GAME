import { isTier, RULES } from './config';
import { SNAP_VERSION, type Snapshot } from './mode';
import { FLOORS, YARDS, type Run } from './run';
import { BOSS_IDS } from './zodiac';

/** Máy chủ phòng giữ từng lượt độc lập. Trạng thái và dữ liệu đi chung một lần ghi. */
const PREFIX = 'diem-nong.vuot-ai.23.';
interface Entry { run: Run; snap: Snapshot | null; at: number }
function read(key: string): Entry | null {
  try {
    const e: Entry = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!e?.run || key !== PREFIX + e.run.id || !Number.isInteger(e.run.revision)) return null;
    return e;
  } catch { return null; }
}
function valid(e: Entry): e is Entry & { snap: Snapshot } {
  const { snap: s, run } = e;
  return !!s && s.v === SNAP_VERSION && run.status === 'suspended' && s.run?.status === run.status
    && s.run.id === run.id && s.run.revision === run.revision && isTier(s.tier)
    && Array.isArray(s.team) && s.team.length === RULES.slots && Array.isArray(s.run.order)
    && s.run.order.length === FLOORS && BOSS_IDS.every((k) => s.run.order.includes(k))
    && Number.isInteger(s.floor) && s.floor >= 1 && s.floor <= FLOORS
    && Object.values(YARDS[s.run.order[s.floor - 1]]).includes(s.stage);
}
export function savedRuns() {
  const list: (Entry & { snap: Snapshot })[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const e = read(key);
      if (e && valid(e)) list.push(e);
    }
  } catch { /* Trình duyệt có thể chặn lưu trữ. */ }
  return list.sort((a, b) => b.at - a.at);
}
export function recordRun(run: Run, snap: Snapshot | null): boolean {
  const key = PREFIX + run.id, prev = read(key);
  if (prev && (prev.run.status === 'failed' || prev.run.status === 'cleared' || prev.run.revision >= run.revision)) return false;
  try {
    localStorage.setItem(key, JSON.stringify({ run, snap, at: Date.now() }));
    return true;
  } catch { return false; }
}
export async function claimRun(id: string, revision: number): Promise<Snapshot | null> {
  const key = PREFIX + id;
  const claim = () => {
    const e = read(key);
    if (!e || !valid(e) || e.run.revision !== revision) return null;
    // Nhận bản lưu mà không lấy mất: thoát giữa chừng thì lần sau vẫn vào lại từ đây; cả đội gục mới xoá. Số lần nhận tăng lên nên phiên cũ hết quyền ghi đè
    const run: Run = { ...e.run, revision: revision + 1 };
    try {
      localStorage.setItem(key, JSON.stringify({ run, snap: { ...e.snap, run }, at: e.at }));
      return e.snap;
    } catch { return null; }
  };
  return typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request(key, claim) : claim();
}
