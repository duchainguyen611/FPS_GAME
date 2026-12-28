import type { Character } from '../character';
import { BOSSES, dodge } from './config';
import { room } from '../../world/kheVong/layout';
import type { VucDaMode } from './mode';

export function objective(m: VucDaMode, p: Character, f = 'F'): string {
  const left = Math.ceil(m.left), b = m.boss, task = m.task, next = BOSSES[m.run.order[m.floor]];
  if (m.frozen) return `Tiếp tục sau ${Math.ceil(m.thaw)} giây`;
  switch (m.phase) {
    case 'prep': case 'station': return `${m.phase === 'station' ? 'Trước trận boss' : 'Chuẩn bị'} · ${left}s · B chọn súng · ${m.slot(p).ready ? 'Đã sẵn sàng' : 'R sẵn sàng'}`;
    case 'gap': return `${m.wave + 1 === m.waves ? 'Đến trạm nghỉ' : 'Hiệp kế tiếp'} sau ${left} giây`;
    case 'hint': return `Điềm báo · ${next?.hint ?? ''} · ${left}s`;
    case 'gift': return `Ải ${m.floor + 1} · ${next?.name ?? ''} · B chọn kỹ năng · ${left}s`;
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
      const d = BOSSES[b.kind].phases[b.phase];
      if (b.weak) return `Bắn vào ${d.spot}`;
      if (b.attacking && b.action) {
        const hit = dodge(`${b.kind}:${b.action}`);
        if (hit && !b.puzzle.active) return `${hit.name} · ${hit.tip}`;
      }
      return (b.target === p.id && b.attacking ? 'Bạn bị nhắm · ' : '') + d.unlock;
    }
    default: return '';
  }
}

export const TIPS: Record<string, string> = {
  start: 'Giữ F để thao tác và cứu người. E, Q, C, X dùng kỹ năng, G dùng túi cứu thương. Chuột giữa chỉ mục tiêu cho bot. F2 đề nghị lưu và rời.',
  down: 'Bò lại gần đồng đội để được cứu.',
  mate: 'Tới sát đồng đội gục và giữ F trong 3 giây.',
};
