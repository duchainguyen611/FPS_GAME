import { avatarSvg } from '../game/appearance';
import { outfitOf } from '../game/assets';
import type { Character } from '../game/character';
import { portraitUrl } from '../game/portraits';
import { morph } from './morph';

/**
 * Khung bảng Tab dùng chung cho mọi chế độ: tiêu đề → thanh tỉ số → dải tiến trình → các hàng người chơi. Chế độ nào cũng ghép
 * từ những mảnh ở đây nên chữ, màu, cỡ và cách trượt hàng giống nhau. Hình ở hudSkin.css.
 */
export interface BoardView {
  html: string;
  /** Số hàng người của cột dài nhất, và chiều cao (px) mọi thứ còn lại: để hàng tự co cho vừa màn hình. */
  rows: number; rest: number;
  /** Hàng cao tối đa (px). */
  max?: number;
}

/** Vẽ lại nhiều nhất chừng này ms một lần, đủ kịp mắt mà không tốn khung hình. */
const EVERY = 120, SLIDE = 220, POP = 500;

export class TabBoard {
  /** Giảm hiệu ứng: hàng nhảy thẳng tới chỗ mới. */
  calm = false;
  private at = 0; private html = ''; private order = '';

  constructor(private el: HTMLElement) { el.classList.add('tabb'); }

  /** `view` chỉ được gọi khi cần vẽ. */
  draw(on: boolean, view: () => BoardView) {
    const fresh = this.el.classList.contains('hidden');
    if (!on) { if (!fresh) this.el.classList.add('hidden'); return; }
    const now = performance.now();
    if (!fresh && now - this.at < EVERY) return;
    this.at = now;
    const v = view();
    this.el.classList.remove('hidden');
    if (v.html === this.html) return;
    const calm = this.calm || matchMedia('(prefers-reduced-motion: reduce)').matches, live = !fresh && !calm;
    const order = (v.html.match(/data-id="\d+"/g) ?? []).join(), moved = live && order !== this.order;
    const was = live ? new Map(this.rows().map((e) => [e.dataset.id!, { box: moved ? e.getBoundingClientRect() : null, kills: killsOf(e)?.textContent }])) : null;
    this.html = v.html; this.order = order;
    this.el.style.setProperty('--n', String(v.rows)); this.el.style.setProperty('--res', `${v.rest}px`); this.el.style.setProperty('--max', `${v.max ?? 34}px`);
    morph(this.el, v.html);
    if (was) for (const e of this.rows()) {
      const o = was.get(e.dataset.id!), k = killsOf(e);
      if (!o) continue;
      if (o.box) { const b = e.getBoundingClientRect(), dx = o.box.left - b.left, dy = o.box.top - b.top; if (dx || dy) e.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 2 }, { transform: 'none' }], { duration: SLIDE, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
      if (k && k.textContent !== o.kills) k.animate([{ color: '#14110a', background: '#ffb224' }, { background: 'transparent' }], { duration: POP, easing: 'ease-out' });
    }
  }
  private rows() { return [...this.el.querySelectorAll<HTMLElement>('.br[data-id]')]; }
}
const killsOf = (row: HTMLElement) => row.querySelector('.k');

// ───────── Mảnh ghép ─────────

export type Tone = 'atk' | 'def' | 'am' | 'un' | 'hum' | 'zom';
export const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
export const int = (v: number) => Math.round(v).toLocaleString('vi-VN');
export const clock = (secs: number) => { const t = Math.max(0, Math.ceil(secs)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export const title = (mode: string, map: string, right = '') => `<div class="bt"><b>${esc(mode)}</b><span>${esc(map)}</span><span>${right}</span></div>`;
/** Một bên của thanh tỉ số: tên to, dòng phụ, số điểm; `extra` là vạch người còn sống. */
export const side = (tone: Tone, at: 'l' | 'r', name: string, sub: string, score: string | number, extra = '') =>
  `<div class="sd ${tone} ${at}"><div><h3>${esc(name)}</h3><p>${esc(sub)}</p></div>${extra}<span class="pt">${score}</span></div>`;
export const scoreBar = (left: string, right: string, mid: string, under: string) => `<div class="bs">${left}<div class="ck"><b>${mid}</b><span>${under}</span></div>${right}</div>`;
export const aliveBars = (list: readonly Character[]) => `<div class="al">${list.map((c) => `<i class="${c.alive ? 'on' : ''}"></i>`).join('')}</div>`;
/** Dải các nấc: đã qua, đang ở, chưa tới. */
export const steps = (items: readonly string[], now: number, small = false) => `<div class="bp${small ? ' sm' : ''}">${items.map((t, i) => `<div class="st${i < now ? ' did' : i === now ? ' now' : ''}">${t}</div>`).join('')}</div>`;

/** Hàng tiêu đề cột. `cols` là cỡ các cột (grid-template-columns), dùng chung với {@link row} để chữ nằm giữa số. */
export const headRow = (cols: string, cells: string) => `<div class="br th" style="--g:${cols}">${cells}</div>`;
export const row = (cols: string, c: Character, tone: Tone, cells: string) => `<div class="br ${tone}${c.isPlayer ? ' me' : ''}${c.alive ? '' : ' dead'}" data-id="${c.id}" style="--g:${cols}">${cells}</div>`;
export const num = (v: string | number, cls = 'dim') => `<span class="num ${cls}">${v}</span>`;
export const rank = (n: number) => `<span class="rk">${n}</span>`;
export const nameCell = (c: Character, sub = '', mark = '') => `<span class="nm"><b>${c.isPlayer ? 'Bạn' : esc(c.name)}</b>${mark}${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
/** Ảnh mặt; `url` thay ảnh mặc định (Đại Dịch: hình quái vật đang mang). */
export function faceCell(c: Character, url: string | null = portraitUrl(outfitOf(c.side), c.id)) {
  return url ? `<span class="fc" style="background-image:url('${url}')"></span>` : `<span class="fc">${avatarSvg(c.name, c.team)}</span>`;
}
/** Sát thương kèm vạch: người nhiều nhất bảng là 100%. */
export const damageCell = (v: number, max: number) => `<span class="dg num"><u style="transform:scaleX(${(max > 0 ? v / max : 0).toFixed(3)})"></u>${int(v)}</span>`;
export const most = (list: readonly Character[]) => Math.max(0, ...list.map((c) => c.damageDealt));
export const column = (html: string) => `<div class="bl">${html}</div>`;
export const twoColumns = (a: string, b: string) => `<div class="b2">${column(a)}${column(b)}</div>`;
