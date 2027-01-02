/** Mọi thứ bấm được trong các bảng của trận: mua đồ, Đại Dịch, Vực Đá. */
const HIT = '.bm-item, #bm-rebuy, .bm-quick, .bm-gift, .bm-card:not(.me), .inf-panel button, .vd-panel button, .vd-panel [data-seal], .gshop button, .gs-find';

/**
 * Con trỏ trong trận: chỉ hiện khi một bảng đang mở (người dùng 2026-12-27). Chuột vẫn bị khóa nên vẽ con trỏ riêng và chuyển
 * cú bấm thành click thật lên nút bên dưới; trình duyệt chưa khóa chuột thì dùng luôn con trỏ của máy.
 */
export class PanelCursor {
  private el = document.createElement('div');
  private x = 0;
  private y = 0;
  private open = false;
  private hovered: Element | null = null;
  /** Danh sách súng đang được kéo bằng thanh cuộn. */
  private drag: HTMLElement | null = null;

  constructor() { this.el.id = 'vcursor'; this.el.className = 'hidden'; document.body.appendChild(this.el); }

  /** Gọi mỗi khung: `open` có bảng đang mở, `dx, dy` độ dời chuột, `locked` chuột đang bị khóa, `held` đang giữ chuột trái. */
  update(open: boolean, dx = 0, dy = 0, locked = true, held = false) {
    if (open && !this.open) { this.x = innerWidth / 2; this.y = innerHeight / 2; }
    this.open = open;
    document.body.classList.toggle('panel-open', open);
    this.el.classList.toggle('hidden', !open || !locked);
    if (!open || !locked) { this.hover(null); return; }
    this.x = Math.max(0, Math.min(innerWidth - 2, this.x + dx));
    this.y = Math.max(0, Math.min(innerHeight - 2, this.y + dy));
    this.el.style.transform = `translate(${this.x}px, ${this.y}px)`;
    if (!held) this.drag = null;
    if (this.drag) { const r = this.drag.getBoundingClientRect(); this.drag.scrollTop = ((this.y - r.top) / r.height) * this.drag.scrollHeight - r.height / 2; }
    this.hover(this.under());
  }

  /** Bấm chuột: `right` là chuột phải. Trả false khi không trúng nút nào. */
  click(right = false): boolean {
    const list = this.open && !right ? document.elementFromPoint(this.x, this.y)?.closest<HTMLElement>('.gs-list') : null;
    if (list && list.scrollHeight > list.clientHeight && this.x > list.getBoundingClientRect().left + list.clientWidth) { this.drag = list; return true; }
    const el = this.open ? this.under() : null;
    if (!el) return false;
    if (right) el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); else el.click();
    return true;
  }

  private under() { return document.elementFromPoint(this.x, this.y)?.closest<HTMLElement>(HIT) ?? null; }
  private hover(el: Element | null) {
    if (el === this.hovered) return;
    this.hovered?.classList.remove('hover');
    el?.classList.add('hover');
    el?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    this.hovered = el;
  }
}
