import { isAce, killTier, killTitle } from './killStreak';
import './killBadge.css';

/**
 * Huy hiệu hạ gục dưới tâm ngắm cho các chế độ bắn người: nét của huy hiệu cũ (lục giác mảnh, mũi tên hai bên, 5 viên thoi),
 * ánh sáng tinh hơn. Hạ thường và trúng đầu là hai kiểu; số trùng với số trên thẻ ({@link KillCard}).
 */
const COLOR = ['', '#e8edf2', '#7fd4ff', '#ffd25a', '#ff9a3c', '#ff4a3a', '#ffd25a'], WHITE = '#ffffff', DARK = '#0a0c10', RED = '#ff4a3a';
const HEX = '100,18 136,39 136,81 100,102 64,81 64,39', INNER = '100,27 128.3,43.5 128.3,76.5 100,93 71.7,76.5 71.7,43.5';
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => { const y = rgb(b); return `#${rgb(a).map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
const stops = (l: [number, string, number?][]) => l.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
/** Mũi tên thứ `i` (0 gần nhất) ở một bên: nét mảnh, sáng nhất ở mũi. */
const arrow = (u: string, i: number, left: boolean) => {
  const x = 56 - i * 11, h = 29 - i * 3, X = (v: number) => (left ? v : 200 - v).toFixed(1);
  return `<path class="ar a${i}" style="--i:${i};--dx:${(left ? 1 : -1) * (14 + i * 8)}px" fill="url(#${u}a)" d="M${X(x)} ${60 - h}L${X(x - 10.4)} 60L${X(x)} ${60 + h}L${X(x + 3.1)} ${59 + h}L${X(x - 5.7)} 60L${X(x + 3.1)} ${61 - h}Z"/>`;
};
const star = (r: number) => Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; return `${(100 + q * Math.sin(a)).toFixed(1)},${(61.5 - q * Math.cos(a)).toFixed(1)}`; }).join(' ');
let uid = 0;

/** HTML của huy hiệu: hình SVG, tên bậc, dòng HEADSHOT nếu trúng đầu. */
export function badgeHtml(n: number, head: boolean, ace = false): string {
  const tier = killTier(n), c = COLOR[tier], k = Math.max(1, Math.min(5, n)), u = `kb${uid++}`, s = String(n), plate = tier === 6 ? RED : c;
  const arrows = Array.from({ length: k }, (_, i) => arrow(u, i, true) + arrow(u, i, false)).join('');
  const pips = Array.from({ length: 5 }, (_, i) => `<rect x="${72.6 + i * 12}" y="112" width="6.8" height="6.8" transform="rotate(45 ${76 + i * 12} 115.4)" fill="${i < k ? `url(#${u}g)` : '#fff'}"${i < k ? '' : ' fill-opacity=".2"'}/>`).join('');
  const fs = s.length > 2 ? 22 : s.length > 1 ? (head ? 27 : 33) : head ? 34 : 42, by = 60 + fs * 0.355, pts = star(head ? 17 : 20);
  const num = ace ? `<polygon points="${pts}" fill="#000" opacity=".45" transform="translate(0 1.6)"/><polygon points="${pts}" fill="url(#${u}n)"/>`
    : `<g text-anchor="middle" style="font-size:${fs}px"><text x="100" y="${by + 1.6}" fill="#000" opacity=".5">${n}</text><text x="100" y="${by}" fill="url(#${u}n)">${n}</text></g>`;
  const scope = head ? `<g class="ch" fill="none" stroke="${RED}"><circle cx="100" cy="60" r="27" stroke-width="2.2" stroke-dasharray="32.4 10" stroke-dashoffset="-5"/><path stroke-width="2.6" d="M100 27.5V38M100 82V92.5M67.5 60H78M122 60H132.5"/></g>` : '';
  const line = `<g class="ars">${arrows}</g><polygon points="${HEX}" fill="none" stroke="url(#${u}f)" stroke-width="3.4"/>`;
  return `<svg viewBox="0 0 200 122"><defs><linearGradient id="${u}f" x1=".35" y1="0" x2=".65" y2="1">${stops([[0, mix(c, WHITE, 0.75)], [0.35, c], [1, mix(c, DARK, 0.22)]])}</linearGradient>`
    + `<linearGradient id="${u}a" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="90">${stops([[0, c, 0.55], [0.28, c], [0.5, mix(c, WHITE, 0.62)], [0.72, c], [1, c, 0.55]])}</linearGradient>`
    + `<linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1">${stops([[0, '#2a303a', 0.62], [0.55, '#13161c', 0.84], [1, '#090b0f', 0.92]])}</linearGradient>`
    + `<radialGradient id="${u}t" cx=".5" cy="-.05" r=".95">${stops([[0, mix(plate, WHITE, 0.2), 0.62], [0.55, plate, 0.16], [1, plate, 0]])}</radialGradient><radialGradient id="${u}d" cx=".5" cy="1.1" r=".6">${stops([[0, plate, 0.38], [1, plate, 0]])}</radialGradient>`
    + `<linearGradient id="${u}n" x1="0" y1="0" x2="0" y2="1">${stops([[0, WHITE], [0.5, WHITE], [1, mix(c, WHITE, 0.62)]])}</linearGradient><linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1">${stops([[0, mix(c, WHITE, 0.7)], [1, c]])}</linearGradient>`
    + `<linearGradient id="${u}h" x1="0" x2="1">${stops([[0, WHITE, 0], [0.5, WHITE, 0.95], [1, WHITE, 0]])}</linearGradient><clipPath id="${u}c"><polygon points="${HEX}"/></clipPath><filter id="${u}w" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="4.2"/></filter></defs>`
    + `<g class="gl" filter="url(#${u}w)">${line}${scope}</g><polygon points="${HEX}" fill="url(#${u}b)"/><polygon points="${HEX}" fill="url(#${u}t)"/><polygon points="${HEX}" fill="url(#${u}d)"/><polygon points="${INNER}" fill="none" stroke="${c}" stroke-opacity=".32"/>`
    + `${line}<path d="M80 29.7L100 18L120 29.7" fill="none" stroke="url(#${u}h)" stroke-width="1.7"/>${scope}<g class="nb">${num}</g><g clip-path="url(#${u}c)"><rect class="sh" x="34" y="0" width="22" height="124" fill="url(#${u}h)"/></g>${pips}</svg>`
    + `<b style="--t:${c}">${killTitle(n, ace)}</b>${head ? '<i>HEADSHOT</i>' : ''}`;
}

/** Khoảng cách dưới tâm ngắm (px): bình thường, và ít nhất khi phải nhích lên vì vướng thẻ hoặc ô cấp súng. */
const BELOW = { usual: 70, least: 34 }, GAP = 8, CARD_H = 58;
/** Hiện bao lâu (ms): thường, từ 5 mạng trở lên, và lúc mờ đi. */
const STAY = 1600, STAY_BIG = 2200, FADE = 230;

/**
 * Vẽ `html` gần như trong suốt, chạy trọn hoạt ảnh thật, rồi gỡ. Lần đầu gặp một kiểu hình mới, trình duyệt phải biên dịch bộ vẽ
 * trên GPU và đứng hình khoảng 0,1 giây (đo 2026-12-30: huy hiệu 50 ms, thẻ 190 ms); làm lúc vào trận thì cú hạ đầu không khựng.
 */
export function drawUnseen(like: HTMLElement, cls: string, html: string) {
  const k = like.cloneNode(false) as HTMLElement;
  k.className = cls; k.innerHTML = html; k.style.opacity = '0.01';
  like.after(k);
  // Tính theo khung đã vẽ: lúc vào trận trang bận dựng cảnh, đếm giờ thì có khi chưa kịp vẽ khung nào
  let first = 0, frames = 0;
  const step = (now: number) => { first ||= now; if (++frames > 30 && now - first > 700) k.remove(); else requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/** Bật, xếp chỗ và tắt huy hiệu. */
export class KillBadge {
  private timer = 0;
  /** Số đang hiện; 0 = đã tắt. */
  private shown = 0;

  constructor(private el: HTMLElement) {}

  /** `n`: số mạng từ lần chết gần nhất; `roundKills`: số mạng trong vòng (tính ACE của Đặt bom). */
  show(n: number, head: boolean, bombMode: boolean, roundKills: number) {
    const el = this.el, prev = Math.min(5, this.shown), live = this.shown > 0 && n > this.shown;
    this.shown = n;
    clearTimeout(this.timer);
    el.innerHTML = badgeHtml(n, head, isAce(bombMode, roundKills));
    el.className = live ? 'show more' : 'show';
    if (live) for (let i = prev; i < Math.min(5, n); i++) for (const a of el.querySelectorAll(`.a${i}`)) a.classList.add('new');
    this.place();
    if (!live) { void el.offsetWidth; el.classList.add('in'); }   // dựng lại rồi mới chạy hoạt ảnh
    this.timer = window.setTimeout(() => { this.shown = 0; el.classList.add('off'); this.timer = window.setTimeout(() => this.clear(), FADE); }, n >= 5 ? STAY_BIG : STAY);
  }

  /** Tắt ngay (trận mới). */
  clear() { clearTimeout(this.timer); this.shown = 0; this.el.className = ''; this.el.replaceChildren(); }

  /** Vẽ trước lúc vào trận, xem {@link drawUnseen}. */
  prewarm() { drawUnseen(this.el, 'show in', badgeHtml(1, false) + badgeHtml(5, true, true)); }

  /** Dưới tâm ngắm 70 px như cũ; vướng thẻ trên ảnh nhân vật thì nhích lên. */
  private place() {
    const H = window.innerHeight, need = this.el.offsetHeight, emblem = document.getElementById('emblem');
    const card = (emblem?.offsetHeight ? emblem.getBoundingClientRect().top : H) - CARD_H;
    this.el.style.top = `${Math.round(Math.max(H / 2 + BELOW.least, Math.min(H / 2 + BELOW.usual, card - GAP - need)))}px`;
  }
}
