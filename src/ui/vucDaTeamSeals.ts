import { GIFTS, GROUP_NAMES, keyed, SEAL_TIERS } from '../game/vucDa/an';
import type { Slot, VucDaMode } from '../game/vucDa/mode';
import { FLOORS } from '../game/vucDa/run';
import { sealIcon } from './skillIcons';

/**
 * Bảng ấn của cả đội trong Vượt ải (phím ~, người dùng 2026-12-31): năm hàng ấn bên trái, khung chi tiết cố định bên phải chỉ đổi khi bấm chuột vào một ấn.
 * File này chỉ dựng HTML từ dữ liệu; mở, đóng và chuột nằm ở vucDaHud.ts.
 */
export const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));
/** Lời của ấn: số dính với chữ sau nó ("6 m", "3 giây") nên không bị ngắt dòng ở giữa. */
export const words = (t: string) => esc(t).replace(/(\d%?) (?=\S)/g, '$1\u00a0');

/** Một lượt có bấy nhiêu lần chọn ấn: lúc mở màn và sau mỗi ải, trừ ải cuối. */
export const PICKS = FLOORS;
export interface SealCell { id: string; /** Phím của ấn theo thứ tự ô của chính người giữ; rỗng: ấn tự chạy. */ key: string; /** Giây hồi còn lại. */ wait: number; /** Số lần đang dùng được. */ stock: number; /** Số lần trữ tối đa. */ all: number }
export interface SealRow { id: number; me: boolean; name: string; role: string; /** Giá trị CSS của ảnh đại diện; rỗng: chưa có ảnh. */ face: string; seals: SealCell[] }
/** Các ấn của một người (mình, bot hay đồng đội online), đọc từ trạng thái thật của người đó. `keys`: nhãn của bốn phím ấn. */
export function sealCells(s: Slot, gifts: Pick<VucDaMode['gifts'], 'wait' | 'stock' | 'charges'>, keys: readonly string[]): SealCell[] {
  const own = keyed(s);
  return s.took.filter((id) => GIFTS[id]).map((id) => ({ id, key: keys[own.indexOf(id)] ?? '', wait: gifts.wait(s, id), stock: gifts.stock(s, id), all: gifts.charges(s, id) }));
}
/** Mã của một ấn trên bảng: hai người có thể cùng giữ một loại ấn. */
export const sealKey = (row: { id: number }, seal: { id: string }) => `${row.id}:${seal.id}`;

/** Nhãn phím; dấu ~ rất bé so với chữ nên có cỡ riêng. */
export const keyHtml = (key: string) => `<kbd${key === '~' ? ' class="wave"' : ''}>${esc(key)}</kbd>`;

/** Khung của bảng; ba phần bên trong vẽ riêng để đổi mô tả không phải dựng lại cả bảng. */
export const shellHtml = (key: string) => `<div class="ts"><header><b>Ấn của đội</b><span>Bấm vào ấn để xem mô tả${keyHtml(key)}đóng</span></header><div class="ts-rows"></div><aside class="ts-info"></aside><div class="ts-gain"></div></div>`;

export const rowsHtml = (rows: readonly SealRow[]) => rows.map((r) => {
  const cells = r.seals.map((s) => `<span class="ts-seal" data-seal="${sealKey(r, s)}">${sealIcon(s.id, GIFTS[s.id].tier)}${s.key ? `<kbd>${s.key}</kbd>` : ''}</span>`);
  while (cells.length < PICKS) cells.push('<span class="ts-none"></span>');
  return `<div class="ts-row${r.me ? ' me' : ''}"><em${r.face ? ` style="background-image:${r.face}"` : ''}>${r.face ? '' : esc(r.name.slice(0, 1).toUpperCase())}</em><p><b>${esc(r.name)}</b>${r.role && r.role !== r.name ? `<small>${esc(r.role)}</small>` : ''}</p><div>${cells.join('')}</div></div>`;
}).join('');

/** Ấn hiện ở khung chi tiết: ấn đang xem nếu còn; không thì ấn mới nhất của mình, rồi của đồng đội. null: chưa ai có ấn. */
export function shown(rows: readonly SealRow[], look: string): { row: SealRow; seal: SealCell } | null {
  for (const row of rows) for (const seal of row.seals) if (sealKey(row, seal) === look) return { row, seal };
  const row = [...rows].sort((a, b) => Number(b.me) - Number(a.me)).find((r) => r.seals.length);
  return row ? { row, seal: row.seals[row.seals.length - 1] } : null;
}

/** Cách dùng một ấn; `gun`: phím súng chính. */
function how(row: SealRow, s: SealCell, gun: string): string {
  const g = GIFTS[s.id];
  if (g.set === 'forge') return row.me ? `Khẩu súng cộng thêm, bấm <kbd>${esc(gun)}</kbd> để đổi` : 'Khẩu súng cộng thêm';
  return !g.manual ? 'Tự chạy' : s.key ? `Bấm phím <kbd>${s.key}</kbd>` : 'Kỹ năng bấm phím';
}
/** Dòng dưới cùng: giây hồi còn lại; ấn bấm phím đã hồi thì ghi sẵn sàng và số lần đang trữ. */
function state(s: SealCell): string {
  const cd = Math.ceil(s.wait);
  if (cd > 0) return `<small class="cd">Còn hồi ${cd}\u00a0giây</small>`;
  return `<small class="cd ok">${!s.key ? '' : s.all > 1 ? `Sẵn sàng, còn ${s.stock}/${s.all} lần` : 'Sẵn sàng'}</small>`;
}
/** Khung chi tiết. `none`: câu hiện khi chưa ai có ấn. */
export function infoHtml(at: ReturnType<typeof shown>, gun: string, none: string): string {
  if (!at) return `<p class="ts-empty"><b>Chưa ai có ấn</b>${esc(none)}</p>`;
  const { row, seal } = at, g = GIFTS[seal.id];
  return `<div class="ts-card an-card ${g.tier}">${sealIcon(g.id, g.tier)}<small class="tier">${SEAL_TIERS[g.tier].name}</small><h3>${esc(g.name)}</h3><small>${row.me ? 'Của bạn' : `Của ${esc(row.name)}`} · ${GROUP_NAMES[g.group]}</small><p>${words(g.effect)}</p><span class="how${seal.key ? ' key' : ''}">${how(row, seal, gun)}</span>${state(seal)}</div>`;
}
/** Bảng ấn của riêng mình (phím H, người dùng 2027-01-01): ấn nào cũng có sẵn mô tả, không phải bấm từng ấn. `none`: câu hiện khi chưa có ấn. */
export const mineShell = (key: string) => `<div class="ts ts-mine"><header><b>Ấn của bạn</b><span>${keyHtml(key)}đóng</span></header><div class="ts-list"></div><div class="ts-gain"></div></div>`;
export const mineHtml = (row: SealRow, gun: string, none: string) => (row.seals.length ? row.seals.map((s) => {
  const g = GIFTS[s.id], cd = Math.ceil(s.wait);
  return `<div class="ts-own ${g.tier}">${sealIcon(g.id, g.tier)}<h3>${esc(g.name)}</h3><p>${words(g.effect)}</p><small>${how(row, s, gun)}${cd > 0 ? `<b>Còn hồi ${cd}\u00a0giây</b>` : ''}</small></div>`;
}).join('') : `<p class="ts-empty"><b>Bạn chưa có ấn</b>${esc(none)}</p>`);
/** Dải chỉ số cộng thêm nhờ qua ải. */
export const gainHtml = (seals: number, stats: readonly (readonly [value: string, name: string])[]) => `<span>Qua ${seals} ải, mỗi người được</span>${stats.map(([v, t]) => `<div><b>${v}</b>${t}</div>`).join('')}`;
