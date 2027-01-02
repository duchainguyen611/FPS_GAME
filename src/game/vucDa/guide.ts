import type { Character } from '../character';
import { GIFTS } from './an';
import { BOSS_RULES as BR, BOSSES, dodge } from './config';
import { room } from '../../world/kheVong/layout';
import { LOOKS } from './devices';
import type { VucDaMode } from './mode';
import { SIDE_TEXT } from './sideTypes';
import { dist, inside } from './strikes';

export function objective(m: VucDaMode, p: Character, f = 'F'): string {
  const left = Math.ceil(m.left), b = m.boss, task = m.task, no = m.pickNo, next = BOSSES[m.run.order[no]];
  if (m.frozen) return `Tiếp tục sau ${Math.ceil(m.thaw)} giây`;
  switch (m.phase) {
    case 'prep': case 'station': return `${m.phase === 'station' ? 'Trước trận boss' : 'Chuẩn bị'} · ${left}s · B chọn súng · ${m.slot(p).ready ? 'Đã sẵn sàng' : 'R sẵn sàng'}`;
    case 'gap': return `${m.wave + 1 === m.waves ? 'Đến trạm nghỉ' : 'Hiệp kế tiếp'} sau ${left} giây`;
    case 'hint': return `Điềm báo · ${next?.hint ?? ''} · ${left}s`;
    case 'gift': { const s = m.slot(p), g = GIFTS[s.offer[s.pick]]; return g ? `Đã chọn ${g.name} · chờ đồng đội · ${left}s` : `Ải ${no + 1} · ${next?.name ?? ''} · B chọn ấn · ${left}s`; }
    case 'march': { const g = m.march; if (!g) return ''; const n = m.walked(); return g.step === 1 ? 'Giữ nguyên vị trí · cổng trước đang mở' : `Đi qua cổng tới ${room(g.to).name} · ${n.in}/${n.all} người${left <= 30 ? ` · ${left}s` : ''}`; }
    case 'defeat': return 'Cả đội đã gục';
    case 'wave':
      if (!task || task.got >= task.need) return 'Hạ hết quái còn lại';
      if (task.kind === 'cart') return `Đi sát toa · ${Math.floor(task.got)}/${task.need} m`;
      if (task.kind === 'circle' || task.kind === 'guard') return `${task.foe ? 'Đẩy quái khỏi vòng' : task.name} · ${Math.floor(task.got)}/${task.need}s`;
      if (task.kind === 'clear' && m.enemies) return 'Dọn sạch sân trước khi mở chốt';
      return `${task.name} · Giữ ${f}`;
    case 'boss': {
      if (!b) return '';
      const d = BOSSES[b.kind].phases[b.phase], hit = b.attacking && b.action ? dodge(`${b.kind}:${b.action}`) : null;
      if (b.fin === 2) return 'Trúng đòn kết liễu';
      if (b.fin) return hit ? `${hit.name} · ${hit.tip}` : `Đạn không giết được nữa · làm ${m.side ? SIDE_TEXT[m.side.kind].name : 'nhiệm vụ'} để kết liễu`;
      if (b.weak) return `Bắn vào ${d.spot}`;
      if (b.puzzle.active) return stepHint(m, p, f);
      if (b.state === 'shift' || b.state === 'intro') return '';
      return hit ? `${hit.name} · ${hit.tip}` : `Giáp đang kín, bắn thường chỉ ăn ${Math.round(BR.dull * 100)}% · chờ đòn ${d.attack} để phá`;
    }
    default: return '';
  }
}

/** Một dòng trong danh sách bước phá giáp. */
export interface PlanRow { text: string; st: 'done' | 'now' | 'next'; /** Đã xong mấy món trên mấy món (bước một món thì trống). */ n: string }
/** Các bước phá giáp của pha này để hiện dưới thanh máu; null: chưa tới lúc phá hoặc giáp đang mở. */
export function plan(m: VucDaMode): { rows: PlanRow[]; left: number } | null {
  const b = m.boss, pz = b?.puzzle;
  if (!b || !pz || m.phase !== 'boss' || !pz.active || b.weak || !b.vulnerable) return null;
  return { left: pz.s.deadline ? Math.max(0, pz.s.deadline - m.time) : 0, rows: pz.def.steps.map((q, i) => { const need = pz.need(q); return { text: q.text, st: i < pz.s.step ? 'done' : i === pz.s.step ? 'now' : 'next', n: i === pz.s.step && need > 1 ? `${Math.min(need, pz.s.got.length)}/${need}` : '' }; }) };
}
/** Cả pha phá giáp ra sao, gói trong một câu để đọc lúc boss đổi pha. */
export const planText = (m: VucDaMode) => { const l = m.boss?.puzzle.def.steps ?? []; return l.map((q, i) => (l.length > 1 ? `${i + 1}. ` : '') + q.text).join('   '); };
/** Điểm yếu đang mở, hoặc các chốt trên thân đang phải bắn: tâm vùng trúng đạn trong thế giới, để đặt dấu ngắm. */
export function bossSpots(m: VucDaMode): { x: number; y: number; z: number; weak: boolean }[] {
  const b = m.boss, seen = new Set<string>();
  if (!b || !b.vulnerable || m.phase !== 'boss') return [];
  return b.units().flatMap((u) => (u.over ?? []).filter((q) => (b.weak ? q.id === 'weak' : q.id !== 'weak') && !seen.has(q.id) && seen.add(q.id)).map((q) => {
    const lx = (q.box.minX + q.box.maxX) / 2, lz = (q.box.minZ + q.box.maxZ) / 2, c = Math.cos(u.yaw), s = Math.sin(u.yaw);
    return { x: u.x + lx * c + lz * s, y: u.y + (q.box.minY + q.box.maxY) / 2, z: u.z - lx * s + lz * c, weak: !!b.weak };
  }));
}
/** Chỗ người này nên đứng để dụ đòn; null: không phải việc của người này, hoặc vùng đánh đã khoá nên phải né. */
export function lureSpot(m: VucDaMode, p: Character): { x: number; y: number; z: number } | null {
  const b = m.boss, pz = b?.puzzle;
  if (!b || !pz || !pz.bait || !b.baiting || !m.standing(p)) return null;
  const ids = pz.bait.ids;
  const g = pz.def.pair ? [0, 1].filter((i) => m.devices.some((d) => d.tag === ids[i] && d.state === 'ready')).map((i) => pz.lure(i)).sort((q, w) => (q ? dist(q, p.pos) : 99) - (w ? dist(w, p.pos) : 99))[0]
    : b.target === p.id ? pz.spotNow() : null;
  if (!g) return null;
  const top = m.devices.find((d) => LOOKS[d.look].y1 < 0.3 && dist(d, g) < LOOKS[d.look].r), y = m.floorAt(g.x, g.z) + (top ? LOOKS[top.look].y1 : 0), stay = pz.def.stay !== undefined && b.beat < pz.def.stay;
  return !stay && m.strikes.some((s) => s.owner === -1 && !s.mark && inside(s.shape, g.x, g.z, y, 0)) ? null : { ...g, y };
}
/** Việc phải làm ngay ở bước đang chờ. */
function stepHint(m: VucDaMode, p: Character, f: string): string {
  const b = m.boss!, pz = b.puzzle, st = pz.current!, mine = b.target === p.id;
  const help = m.up().some((c) => !c.human) ? ' · bạn không làm thì bot làm' : '';
  if (pz.s.wait) return `${mine ? 'Nó nhắm bạn, né đòn này' : 'Né đòn này'} rồi ${low(st.text)}`;
  switch (st.t) {
    case 'bait':
      if (b.kind === 'ngo' && b.phase === 0) return 'Ghi đã đổi, tránh khỏi đường ray';
      if (lureSpot(m, p)) return pz.def.pair && !mine ? 'Đứng vào vòng xanh để dụ, thấy vùng đỏ thì né' : 'Nó đang nhắm bạn: đứng vào vòng xanh, thấy vùng đỏ thì né';
      return mine || b.threatens(p) ? 'Vùng đánh đã khoá, né ra' : `Nó đang nhắm ${m.char(b.target)?.name ?? 'đồng đội'}, sẵn sàng làm bước sau`;
    case 'use': return `Tới chỗ có dấu, giữ ${f}${help}`;
    case 'shoot': if (lureSpot(m, p)) return 'Đứng vào vòng xanh rồi bắn vào chỗ có dấu ngắm, nó sẽ lao về phía bạn';
      return `Bắn vào chỗ có dấu ngắm tới khi vỡ${help}`;
    case 'stand': return `Đứng lên tấm đang sáng gần bạn${help}`;
  }
}
const low = (s: string) => s[0].toLowerCase() + s.slice(1);

/** Ô gợi ý đen giữa màn hình chỉ hiện ở ải đầu và chỉ lúc nghỉ, vào đánh là tắt (người dùng 2026-12-30). */
export const tipTime = (floor: number, phase: string) => floor === 1 && (phase === 'prep' || phase === 'gap' || phase === 'station');
export const TIPS: Record<string, string> = {
  start: 'Giữ F để thao tác và cứu người. E, Q, C, X dùng ấn bấm phím, H xem các ấn đang có, G tự băng bó hồi máu cho mình. Chuột giữa chỉ mục tiêu cho bot. Hạ xong boss có trực thăng thả thang dây cạnh cổng, lại gần bấm F2 để lưu game và về sảnh.',
  armour: 'Boss mặc giáp kín, giáp không tự mở. Cả đội làm lần lượt các bước hiện dưới thanh máu thì mới lộ điểm yếu. Bạn hay bot làm đều được.',
};
