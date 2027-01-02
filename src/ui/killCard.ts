import { drawUnseen } from './killBadge';
import { killTier } from './killStreak';

/** Thẻ trên ảnh nhân vật, đếm theo vòng Đặt lõi hoặc theo mạng sống. Hình ở hudSkin.css `.kc`. */
const SHAPE = 'M8 1H36L43 8V52L36 59H8L1 52V8Z';
const SVG = `<svg class="kc" viewBox="0 0 44 60"><defs><linearGradient id="kc-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb, var(--t) 45%, #fff)"/><stop offset=".45" style="stop-color:var(--t)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--t) 55%, #000)"/></linearGradient>`
  + `<linearGradient id="kc-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--b1)"/><stop offset="1" style="stop-color:var(--b2)"/></linearGradient><clipPath id="kc-c"><path d="${SHAPE}"/></clipPath></defs>`
  + `<path d="${SHAPE}" fill="url(#kc-b)"/><g clip-path="url(#kc-c)"><path class="ray" d="M20.6 27.1L22.0 17.0L23.4 27.1ZM24.2 27.3L29.8 18.8L26.6 28.5ZM27.3 29.0L36.1 23.8L29.0 31.1ZM29.4 31.9L39.5 31.0L30.0 34.6ZM30.0 35.4L39.5 39.0L29.4 38.1ZM29.0 38.9L36.1 46.2L27.3 41.0ZM26.6 41.5L29.8 51.2L24.2 42.7ZM23.4 42.9L22.0 53.0L20.6 42.9ZM19.8 42.7L14.2 51.2L17.4 41.5ZM16.7 41.0L7.9 46.2L15.0 38.9ZM14.6 38.1L4.5 39.0L14.0 35.4ZM14.0 34.6L4.5 31.0L14.6 31.9ZM15.0 31.1L7.9 23.8L16.7 29.0ZM17.4 28.5L14.2 18.8L19.8 27.3Z"/><rect class="shine" x="-30" y="-10" width="16" height="80"/></g>`
  + '<path d="M8 1.2H36L42.8 8V52L36 58.8H8L1.2 52V8Z" fill="none" stroke="url(#kc-e)" stroke-width="2.4"/><path class="ear" d="M5 13V9.5L9.5 5H13M31 5H34.5L39 9.5V13"/>'
  + '<g class="sk" transform="translate(15.4 5.5) scale(.55)"><path fill-rule="evenodd" d="M12 2C6.6 2 3 5.7 3 10.3c0 2.8 1.3 4.8 3.3 6V21h2.9v-2.2h1.5V21h2.6v-2.2h1.5V21h2.9v-4.7c2-1.2 3.3-3.2 3.3-6C21 5.7 17.4 2 12 2zM8.4 9a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zm7.2 0a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z"/></g>'
  + '<text x="22" y="45.5" text-anchor="middle"></text></svg>';
/** Thời gian thẻ rơi xuống khi chết (ms), khớp `kcOut` ở hudSkin.css. */
const OUT = 260;

export class KillCard {
  private shown = -1;
  /** Đang xem ai: đổi người thì thay số ngay, không chạy hoạt ảnh. */
  private who = -1;

  constructor(private box: HTMLElement) {}

  /** Vào vòng mới, bỏ ngay cả thẻ còn đang chạy hoạt ảnh. */
  clear() { this.shown = this.who = -1; this.box.replaceChildren(); }

  /** Vẽ trước lúc vào trận, xem {@link drawUnseen}. */
  prewarm() { drawUnseen(this.box, '', SVG.replace('class="kc"', 'class="kc hit" data-lv="5"').replace('></text>', '>5</text>')); }

  /** Gọi mỗi khung: `n` mạng của người `id` đang nhìn; 0 thì cất thẻ. */
  update(id: number, n: number) {
    const quiet = id !== this.who;
    if (n === this.shown && !quiet) return;
    this.who = id; this.shown = n;
    let card = this.box.querySelector<SVGElement>('.kc:not(.out)');
    if (!n) {
      if (quiet) this.box.replaceChildren();
      else if (card) { const c = card; c.classList.add('out'); setTimeout(() => c.remove(), OUT); }
      return;
    }
    if (!card) { this.box.innerHTML = SVG; card = this.box.firstElementChild as SVGElement; }
    card.dataset.lv = String(killTier(n));
    const t = card.querySelector('text')!;
    t.textContent = String(n);
    t.setAttribute('class', n > 99 ? 'n3' : n > 9 ? 'n2' : '');
    card.classList.remove('hit');
    if (!quiet) { void card.getBoundingClientRect(); card.classList.add('hit'); }
  }
}
