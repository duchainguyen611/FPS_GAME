import { GUN_PAINT } from '../game/gunPaint';
import { colorIconUrl } from '../game/weaponIcons';
import { WEAPONS, type WeaponId } from '../game/weapons';
import { iconClass } from './gunTabs';
import './gunShop.css';

/** Một nhóm súng trong bảng. */
export interface ShopList { name: string; items: readonly WeaponId[] }
/** Những gì bảng cần để vẽ; mỗi chế độ tự điền. */
export interface ShopView {
  /** Mỗi loại súng một tab; Vua súng, Đấu đội chỉ có một tab là nhóm súng đang chơi. */
  lists: readonly ShopList[];
  /** Bảng tự đóng sau bao nhiêu giây; bỏ trống: không tự đóng (Tử chiến). Thanh dưới chỉ ghi lời nhắc và số giây này (người dùng 2026-12-29). */
  closesIn?: number;
  /** Nút của riêng chế độ ở thanh dưới (HTML). */
  buttons?: string;
  /** Đang mang món này. */
  own: (id: WeaponId) => boolean;
  /** Chữ nhỏ trên thẻ đang mang (bỏ trống: "Đang mang"). */
  badge?: (id: WeaponId) => string;
}

/** Chữ để so khi tìm: bỏ dấu tiếng Việt, khoảng trắng, gạch nối ("Thần Công" → "thancong", "AK-47" → "ak47"). */
export const searchKey = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Món khớp ô tìm trong mọi nhóm, theo tên tiếng Việt hoặc tên gốc của súng (m249, barrett…). */
export function findItems(lists: readonly ShopList[], text: string): WeaponId[] {
  const q = searchKey(text);
  return q ? lists.flatMap((l) => l.items).filter((id) => searchKey(WEAPONS[id].name).includes(q) || searchKey(id).includes(q)) : [];
}
/** Màu nổi nhất trên lớp sơn của khẩu súng, dùng làm ánh nền thẻ ("luuNo" trong bảng sơn là "luu_no"). */
export function tint(id: WeaponId): string {
  const chroma = (hex: string) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
  return Object.values(GUN_PAINT[id.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] ?? {}).sort((a, b) => chroma(b) - chroma(a))[0] ?? '#6b7484';
}
const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));

/**
 * Bảng chọn súng dùng chung cho 5 chế độ giải trí (người dùng 2026-12-29): hàng trên cùng là các tab loại súng (chỉ có tên) và ô tìm kiếm ở
 * cuối hàng, bên dưới là súng, 4 khẩu một hàng, có thanh cuộn. Chưa chọn tab nào thì hiện tất cả, xếp từ tab đầu tới tab cuối.
 * Chọn hoàn toàn bằng chuột. Chế độ nào mở bảng thì gắn `root` vào khung của mình rồi gọi `draw` mỗi khung hình.
 */
export class GunShop {
  /** Đang gõ ô tìm: game thôi nhận phím, chuột vẫn điều khiển con trỏ của bảng. */
  static onTyping: (on: boolean) => void = () => {};
  readonly root = document.createElement('div');
  onTake: (id: WeaponId) => void = () => {};
  /** Tab đang chọn, -1: chưa chọn (tất cả súng). */
  private tab = -1;
  private view: ShopView | null = null;
  private shown: readonly WeaponId[] = [];
  private cache = new Map<Element, string>();
  /** Thẻ đang hiện và chữ "Đang mang" trên từng thẻ: đổi súng chỉ sửa hai thẻ, không dựng lại cả lưới nên thẻ dưới con trỏ không bị giật. */
  private cards: HTMLElement[] = [];
  private tags: string[] = [];
  /** Chỗ danh sách đang lăn tới, còn hiệu lực tới `goalUntil` (ms): lăn nhanh nhiều nấc vẫn đủ số hàng. */
  private goal = 0;
  private goalUntil = 0;
  private right: HTMLElement; private tabs: HTMLElement; private list: HTMLElement; private grid: HTMLElement; private foot: HTMLElement;
  private input: HTMLInputElement; private clear: HTMLElement;

  constructor() {
    this.root.className = 'gshop';
    this.root.innerHTML = '<header class="gs-head"><nav class="gs-tabs"></nav><label class="gs-find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.500 15.500L21 21"/></svg><input type="text" placeholder="Tìm súng" aria-label="Tìm súng" maxlength="24" autocomplete="off" spellcheck="false"><button class="gs-x" data-clear="1" aria-label="Xóa chữ đang tìm" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18"/></svg></button></label></header><div class="gs-list"><div class="gs-grid"></div></div><footer class="gs-end"><div class="gs-foot"></div><span class="gs-right"></span></footer>';
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
    this.right = q('.gs-right'); this.tabs = q('.gs-tabs'); this.list = q('.gs-list'); this.grid = q('.gs-grid'); this.foot = q('.gs-foot'); this.input = q<HTMLInputElement>('input'); this.clear = q('.gs-x');
    this.root.addEventListener('click', (e) => {
      const el = e.target as HTMLElement, d = el.closest<HTMLElement>('button')?.dataset;
      if (d?.clear) { e.preventDefault(); this.back(); return; }
      if (el.closest('.gs-find')) { this.input.focus(); return; }
      this.input.blur();
      if (d?.tab !== undefined) this.pickTab(Number(d.tab)); else if (d?.gun) this.take(d.gun as WeaponId);
    });
    this.input.addEventListener('focus', () => GunShop.onTyping(true));
    this.input.addEventListener('blur', () => GunShop.onTyping(false));
    this.input.addEventListener('input', () => { this.list.scrollTop = 0; this.redraw(); });
    this.input.addEventListener('keyup', (e) => e.stopPropagation());
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();   // phím gõ chữ không đi tới điều khiển game
      if (e.code === 'Escape') { e.preventDefault(); this.input.value = ''; this.input.blur(); this.redraw(); }
      else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.isComposing) { e.preventDefault(); if (this.finding && this.shown[0]) this.take(this.shown[0]); else this.input.blur(); }
    });
    // Chuột bị khóa thì trình duyệt không tự cuộn
    window.addEventListener('wheel', (e) => { if (!this.root.offsetParent || !e.deltaY) return; e.preventDefault(); this.wheel(e.deltaY, e.deltaMode === 1); }, { passive: false });
  }

  /** Mỗi nấc lăn đi đúng một hàng súng nên không hàng nào bị cắt ngang; bàn di chuột (độ lăn nhỏ) thì cuộn theo tay. */
  private wheel(dy: number, lines: boolean) {
    const now = performance.now(), row = (this.cards[4]?.offsetTop ?? 0) - (this.cards[0]?.offsetTop ?? 0), at = now < this.goalUntil ? this.goal : this.list.scrollTop;
    if (!row) return;
    if (!lines && Math.abs(dy) < 50) { this.goalUntil = 0; this.list.scrollTop += dy; return; }
    const rows = Math.sign(dy) * Math.max(1, Math.round(Math.abs(dy) / (lines ? 3 : 110)));
    this.goal = Math.max(0, Math.min(this.list.scrollHeight - this.list.clientHeight, (Math.round(at / row) + rows) * row));
    this.goalUntil = now + 300;
    this.list.scrollTo({ top: this.goal, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  private get finding() { return !!searchKey(this.input.value); }
  /** Mở bảng từ đầu: chưa chọn tab, ô tìm trống. */
  open() { this.view = null; this.cache.clear(); this.tab = -1; this.input.value = ''; this.input.blur(); this.list.scrollTop = 0; }
  close() { this.input.blur(); }
  /** Bấm lại tab đang chọn thì bỏ chọn. */
  private pickTab(i: number) { this.tab = i === this.tab && !this.finding ? -1 : i; this.input.value = ''; this.list.scrollTop = 0; this.redraw(); }
  private redraw() { if (this.view) this.draw(this.view); }
  /** Chuột phải hoặc dấu × ở ô tìm: bỏ chữ đang tìm. */
  back() { if (this.input.value) { this.input.value = ''; this.input.blur(); this.redraw(); } }
  /** Lấy một món: danh sách vẫn mở để đổi ý hoặc lấy thêm lựu. Lấy từ kết quả tìm thì về lại danh sách, cuộn tới món đó. */
  private take(id: WeaponId) {
    this.onTake(id);
    if (this.finding) { this.input.value = ''; if (!this.view?.lists[this.tab]?.items.includes(id)) this.tab = -1; }
    this.input.blur(); this.redraw();
    const card = this.root.offsetParent ? this.cards[this.shown.indexOf(id)] : null;
    if (!card) return;
    card.scrollIntoView({ block: 'nearest' });
    card.classList.remove('took'); void card.offsetWidth; card.classList.add('took');   // thẻ vừa lấy nháy sáng một cái
  }
  /** Chỉ dựng lại khi `key` đổi: thẻ súng kèm cả ảnh nên chuỗi rất dài, không ghép lại mỗi khung hình. */
  private html(el: HTMLElement, key: string, make = () => key) { if (this.cache.get(el) === key) return false; this.cache.set(el, key); el.innerHTML = make(); return true; }
  draw(v: ShopView) {
    this.view = v;
    const find = this.finding, tab = v.lists.length === 1 ? 0 : this.tab;
    const ids = this.shown = find ? findItems(v.lists, this.input.value) : v.lists[tab]?.items ?? v.lists.flatMap((l) => l.items);
    const text = this.input.value.trim();
    this.clear.hidden = !this.input.value;
    this.html(this.tabs, v.lists.map((l, i) => `<button data-tab="${i}" class="${!find && i === tab ? 'on' : ''}">${l.name}</button>`).join(''));
    const built = this.html(this.grid, ids.map((id) => id + (colorIconUrl(id) ? '' : '?')).join() || text, () => ids.map((id) => {
      const icon = colorIconUrl(id);
      return `<button data-gun="${id}" style="--c:${tint(id)}">${icon ? `<img alt="" class="${iconClass(id)}" src="${icon}">` : ''}<span>${WEAPONS[id].name}</span><small></small></button>`;
    }).join('') || `<p>Không có súng nào tên “${esc(text)}”</p>`);
    if (built) { this.cards = [...this.grid.querySelectorAll('button')]; this.tags = []; }
    this.cards.forEach((card, i) => {
      const own = v.own(ids[i]) ? v.badge?.(ids[i]) ?? 'Đang mang' : '';
      if ((this.tags[i] ?? '') === own) return;
      this.tags[i] = own; card.classList.toggle('on', !!own); card.lastElementChild!.textContent = own;
    });
    this.html(this.foot, `<span class="gs-note">Chọn súng để sử dụng</span>${v.buttons ?? ''}`);
    const left = v.closesIn === undefined ? -1 : Math.max(0, Math.ceil(v.closesIn));
    this.html(this.right, left < 0 ? '' : `Đóng sau <b class="${left <= 3 ? 'hot' : ''}">${left}</b> giây`);
  }
}
