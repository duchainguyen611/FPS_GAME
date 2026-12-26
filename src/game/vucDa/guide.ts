import { room } from '../../world/kheVong/layout';
import type { Character } from '../character';
import { Boar, Dragon, Shrimp } from './boss';
import { RULES } from './config';
import type { VucDaMode } from './mode';

/** Lời nhắc việc cần làm (mục 11 HUD): hàm thuần đọc trạng thái, HUD chỉ in ra. */
const s = (v: number) => Math.max(0, Math.ceil(v));

/** Việc đội cần làm lúc này. */
export function objective(m: VucDaMode, me: Character, useKey = 'F'): string {
  switch (m.phase) {
    case 'prep': return `Chuẩn bị ${s(m.left)} giây`;
    case 'rest': return `Nghỉ giữa ải ${s(m.left)} giây`;
    case 'gap': return m.wave + 1 < 9 && m.left > 0 ? `Đợt tiếp theo sau ${s(m.left)} giây` : 'Đợt tiếp theo sắp tới';
    case 'gather': return `Đi qua cửa sang ${room(Math.min(5, m.stage + 1)).name}, còn ${s(m.left)} giây`;
    case 'retry': return `Cả đội gục. Trở lại mốc lưu sau ${s(m.left)} giây`;
    case 'victory': return 'Hắc Long đã ngã';
    case 'defeat': return 'Hết vé đội';
    case 'over': return '';
  }
  const b = m.boss;
  if (b instanceof Boar) {
    if (b.weak) return 'Giáp hông mở: bắn hai lỗ thoát khí đang sáng';
    if (b.state === 'track' && b.action === 'rush') return b.target === me.id ? 'Nó nhắm bạn: đứng để trụ đèn vàng nằm giữa bạn và nó' : 'Nó sắp lao: dụ nó húc vào trụ đang sáng';
    return b.phase > 0 ? `Bắn hông ${b.bare < 0 ? 'trái' : 'phải'} đã mất giáp, dụ nó húc trụ` : 'Dụ Thiết Giác húc trụ hãm để mở giáp';
  }
  if (b instanceof Shrimp) {
    if (b.weak) return 'Mang đã mở: bắn hai bên mang sáng';
    if (b.hidden) return 'Liêm Triều đang lặn, không nhận đạn. Rời vòng tròn cuối vệt bọt';
    if (b.state === 'warn' && b.action === 'discharge') return `Triều điện: giữ ${useKey} ở tủ đang sáng hoặc lên đảo khô, còn ${s(b.until - m.time)} giây`;
    return 'Né càng, ngắt tủ điện lúc nó phóng điện để mở mang';
  }
  if (b instanceof Dragon) {
    const on = b.winches.find((w) => w.state === 'latched');
    if (b.weak) return 'Lõi đã lộ: bắn mặt trời đồng giữa ngực';
    if (b.state === 'warn' && b.action === 'eclipse') return `Nhật thực: nấp sau bệ đá hoặc kéo đủ hai tời, còn ${s(b.until - m.time)} giây`;
    if (on) return `Một tời đã chốt. Kéo tời còn lại trong ${s(on.until - m.time)} giây`;
    if (b.winches.every((w) => w.state === 'cool')) return `Hai tời đang hồi, còn ${s(Math.min(...b.winches.map((w) => w.until)) - m.time)} giây`;
    return `Kéo hai tời hai bên (giữ ${useKey}) để mở giáp ngực`;
  }
  if (m.hold >= 0 && m.hold < RULES.circle.seconds) return `Giữ vòng xanh: ${Math.floor(m.hold)}/${RULES.circle.seconds} giây`;
  if (m.cart) {
    if (m.machines.some((o) => m.machineOpen(o))) return `Giữ ${useKey} để mở chốt chặn đường ray`;
    if (m.cart.went < RULES.cart.steps[m.wave]) return m.cart.moving ? `Hộ tống toa quặng: ${Math.floor(m.cart.went)}/${RULES.cart.steps[RULES.cart.steps.length - 1]} m` : 'Đứng cạnh toa quặng để nó chạy, hạ quái lớn chặn đường';
  }
  const open = m.machines.filter((o) => m.machineOpen(o));
  if (open.length) return `Giữ ${useKey}: ${open.map((o) => o.label.toLowerCase()).join(', ')}`;
  return 'Hạ hết quái còn lại';
}

/** Gợi ý một lần, lần đầu gặp cơ chế. */
export const TIPS: Record<string, string> = {
  start: 'Giữ F để thao tác máy và cứu người. Phím 4 dùng túi cứu thương. Phím G ném lựu. Chuột giữa chỉ mục tiêu cho bot.',
  down: 'Bạn đã gục: bò lại gần đồng đội. Có người đứng cạnh giữ F là bạn dậy.',
  mate: 'Đồng đội gục: tới sát và giữ F trong 3 giây.',
  mai_da: 'Mai Đá chắn đạn phía trước. Vòng ra sau lưng để bắn.',
  keo_cap: 'Kéo Cáp quăng dây. Bắn đứt dây để cứu người bị kéo.',
  goi_bay: 'Gọi Bầy hú gọi quái. Bắn vào họng lúc nó hú để ngắt.',
  be_tru: 'Bẻ Trụ đập đất rất đau. Ra khỏi vòng đỏ trước khi nó đập.',
  phun_bun: 'Phun Bùn bắn từ xa. Rời vòng vàng, trúng bùn sẽ chạy chậm.',
  cocoon: 'Có người bị trói kén. Bắn vỡ kén để cứu.',
};
