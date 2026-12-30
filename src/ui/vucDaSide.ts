import type { Character } from '../game/character';
import { SIDE } from '../game/vucDa/config';
import type { VucDaMode } from '../game/vucDa/mode';
import { SIDE_TEXT, type Side, type SideAct, type SideKind, type SideLook, type SideNode } from '../game/vucDa/sideTypes';
import './vucDaSide.css';

/**
 * Phần HUD của việc riêng từng ải (design/gdd/vuot-ai-viec-rieng.md): một dòng nhỏ ngay dưới việc của hiệp và dấu chỉ món đang cần.
 * Chỉ đọc `VucDaMode.side`. Màu ngọc riêng để không lẫn với việc bắt buộc của hiệp (vàng) và báo đòn (đỏ, cam).
 */
export interface SideMark { x: number; y: number; z: number; act: SideAct; text: string; edge: boolean; /** Chữ nằm hẳn trên điểm này, không đè lên món. */ over: true }

/** Dòng cách làm và mũi chỉ ở mép màn hiện chừng này giây khi vừa tới sân; sau đó dấu chỉ hiện khi món ở gần. */
const INTRO = 14, NEAR = 20, USE_NEAR = 2.2;
/** Tên món ghi trên dấu và chiều cao đặt dấu so với gốc món (m). */
const NODE: Record<SideLook, [string, number]> = {
  sot: ['Sọt than', 1.7], ban: ['Bàn cân', 2.6], canLat: ['Cần lật', 1.8], toaLat: ['', 0], van: ['Bắn van', 2.1], da: ['Bắn đá chặn', 1.7], bia: ['Bia hồn', 2.5], be: ['Bễ lò', 1.8],
  day: ['Bắn dây bẫy', 2.2], guong: ['Bệ gương', 2.1], moc: ['Mốc', 3.85], nhu: ['Bắn nhũ băng', 0.2], cuon: ['Bắn cuộn dây', 2.4], trong: ['Trống hiệu', 2.1],
};
const far = (o: { x: number; z: number }, p: Character) => Math.hypot(o.x - p.pos.x, o.z - p.pos.z);
const carried = (s: Side, p: Character) => s.nodes.find((n) => n.look === 'sot' && n.by === p.id);

const pct = (v: number) => `+${Math.round(v * 100)}%`;
/** Thưởng cả đội của một việc, ghi rõ số. */
function gains(kind: SideKind): string {
  const S = SIDE[kind], R = SIDE.reward, run = 'haste' in S ? `, ${pct(S.haste - 1)} tốc chạy, ${pct(S.reload - 1)} tốc nạp đạn (${S.keep} giây)` : '';
  return `${pct('ammo' in S ? S.ammo : R.ammo)} đạn, +${R.heal} máu, ${pct(R.power - 1)} sát thương súng (${R.keep} giây)${run}`;
}
/** Dòng báo khi vừa xong việc. */
export const sidePrize = (kind: SideKind) => `Cả đội: ${gains(kind)}`;
/** Dòng cho biết trước: làm xong thì được gì. */
export const sideOffer = (kind: SideKind) => `Hoàn thành: ${SIDE_TEXT[kind].hit ? `${SIDE_TEXT[kind].hit}, ` : ''}${gains(kind)}`;

/** Dòng việc riêng dưới việc của hiệp; `since`: số giây từ lúc tới sân. */
export function sideHtml(m: VucDaMode, p: Character, since: number): string {
  const s = m.side; if (!s) return '';
  const S = SIDE[s.kind], text = SIDE_TEXT[s.kind], rest = s.cool - m.time, left = s.until - m.time, boost = s.boost - m.time, idle = m.phase !== 'wave';
  let cls = '', count = '', fill = s.got / s.need, how = '';
  if (rest > 0) {
    const won = s.got >= s.need;
    if (won && boost > 0) { cls = 'run'; count = `${pct(SIDE.reward.power - 1)} sát thương súng · còn ${Math.ceil(boost)} giây`; fill = boost / SIDE.reward.keep; }
    else { cls = won ? 'cool' : 'miss'; count = won ? `Xong, làm lại sau ${Math.ceil(rest)} giây` : `Hỏng lượt, thử lại sau ${Math.ceil(rest)} giây`; fill = 1 - rest / (won ? S.rest : SIDE.fail); }
  } else {
    // Gương trăng đếm nhịp rọi, số to và nhảy nhanh nên hiện phần trăm
    if (s.need > 8) count = `${Math.round(fill * 100)}%`; else if (s.need > 1) count = `${s.got}/${s.need}`;
    if (left > 0) { cls = 'run'; count += ` · còn ${Math.ceil(left)} giây`; fill = 'secs' in S ? left / S.secs : fill; }
    else if (idle) cls = 'cool';
    if (carried(s, p)) how = 'Đang vác sọt than, đem đặt lên bàn cân';
    else if (s.kind === 'trong' && !s.got && !idle) how = s.nodes.some((n) => n.state === 'ready') ? 'Tới lượt bạn: bắn lại đúng thứ tự vừa nháy' : 'Trống đang nháy, nhớ thứ tự';
    else if (!idle && !s.done && since < INTRO) how = text.how;
  }
  const bar = s.need > 1 || rest > 0 ? `<u><i style="width:${Math.round(Math.max(0, Math.min(1, fill)) * 100)}%"></i></u>` : '';
  return `<div class="vd-side ${cls}"><p><b>${text.name}</b>${count ? `<span>${count}</span>` : ''}${bar}</p>${how ? `<small>${how}</small>` : ''}${rest <= 0 && left <= 0 && !idle ? `<small class="prize">${sideOffer(s.kind)}</small>` : ''}</div>`;
}

/** Món đang cần: một dấu cho món gần nhất, riêng nối sét đang đếm giờ thì chỉ mọi cuộn còn thiếu. Trống đang đánh thì không chỉ, kẻo lộ thứ tự. */
export function sideMarks(m: VucDaMode, p: Character, since: number): SideMark[] {
  const s = m.side; if (!s || m.phase !== 'wave' || s.cool > m.time || m.slot(p).state !== 'up') return [];
  const near = (l: SideNode[]) => l.reduce<SideNode | null>((a, n) => (!a || far(n, p) < far(a, p) ? n : a), null), open = s.nodes.filter((n) => n.state === 'ready' && n.act !== 'none');
  const hold = carried(s, p), live = s.got > 0 || s.until > 0 || since < INTRO, mob = (n: SideNode, r: number) => m.mobs.list.some((o) => Math.hypot(o.x - n.x, o.z - n.z) < r);
  let list: SideNode[], edge = live;
  switch (s.kind) {
    case 'can': list = [hold ? s.nodes.find((n) => n.look === 'ban')! : near(open.filter((n) => n.look === 'sot'))].filter((n) => !!n); edge = !!hold; break;
    case 'hon': list = s.nodes.filter((n) => n.state === 'ready'); break;
    case 'ray': list = open.slice(0, 1); break;
    case 'set': list = s.until ? open : [near(open)].filter((n) => !!n); break;
    case 'trong': list = s.got ? [] : [near(open)].filter((n) => !!n); break;
    // Bẫy và nhũ băng: ưu tiên món đang có quái đứng trong tầm
    case 'bay': case 'bang': { const hot = near(open.filter((n) => mob(n, SIDE[s.kind as 'bay' | 'bang'].r))); list = [hot ?? near(open)].filter((n) => !!n); edge = since < INTRO; break; }
    case 'guong': list = s.nodes.some((n) => n.by === p.id) ? [] : [near(open)].filter((n) => !!n); edge = since < INTRO; break;
    default: list = [near(open)].filter((n) => !!n);
  }
  const out: SideMark[] = [];
  for (const n of list) {
    const d = far(n, p); if ((!edge && d > NEAR) || (n.act === 'use' && d < USE_NEAR)) continue;
    const [name, up] = NODE[n.look], hot = (n.look === 'day' || n.look === 'nhu') && mob(n, SIDE[n.look === 'day' ? 'bay' : 'bang'].r);
    out.push({ x: n.x, y: n.y + up, z: n.z, act: n.act, edge, over: true, text: hot ? `${name}: quái trong tầm` : `${name}${n.look === 'moc' ? ` ${n.n}` : ''} · ${Math.round(d)} m` });
  }
  return out;
}
