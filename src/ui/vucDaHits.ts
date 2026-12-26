import { Vector3, type PerspectiveCamera } from 'three';
import type { VucImpact } from '../game/vucDa/mode';
import type { SceneId } from '../game/vucDa/cutscene';
import './vucDaHits.css';

type Rank = VucImpact['rank'];
const TITLES: Record<Rank, string> = { mob: 'Hạ quái', elite: 'Hạ quái lớn', boss: 'Diệt boss' };
const LIFETIME = 0.78, LIMIT = 20;
/** Hạ con tiếp theo trong chừng này giây thì chuỗi ×N cộng tiếp (người dùng chốt 3 giây). */
const CHAIN = 3;
interface NumberMark {
  el: HTMLSpanElement; at: VucImpact; age: number; lane: number; size: number;
}

// Mặt nạ thú bằng thép, vòng răng cưa và cánh huy hiệu. Giữ chung một SVG cho cả ba cấp.
const MEDAL = `
<svg viewBox="0 0 220 108" aria-hidden="true">
  <defs>
    <linearGradient id="vd-steel" x2="0" y2="1">
      <stop stop-color="#fffde5"/><stop offset=".32" stop-color="var(--edge)"/>
      <stop offset=".54" stop-color="var(--alloy)"/><stop offset=".56" stop-color="var(--edge)"/>
      <stop offset="1" stop-color="var(--alloy)"/>
    </linearGradient>
    <linearGradient id="vd-bone" x2=".2" y2="1">
      <stop stop-color="white"/><stop offset=".56" stop-color="#f6eed7"/><stop offset="1" stop-color="#949995"/>
    </linearGradient>
    <g id="vd-wing" fill="url(#vd-steel)" stroke="#161c20" stroke-width="2" stroke-linejoin="round">
      <path d="M76 40 20 29 34 45 76 52ZM74 56 36 49 47 61 78 67ZM77 70 52 65 61 75 88 82Z"/>
      <path class="vd-fin" d="M82 32 4 10 16 25 78 39ZM58 82 84 86 94 96 71 90Z"/>
      <path fill="var(--edge)" stroke="none" d="M26 32 63 40 31 37Z"/>
    </g>
    <g id="vd-horn" stroke="#10171b" stroke-width="2.4" stroke-linejoin="round">
      <path fill="url(#vd-steel)" d="M94 41 72 32 61 11 62 35 72 50 91 57Z"/>
      <path fill="#3c4144" stroke="none" d="M63 23 73 37 89 46 85 52 72 45Z"/>
      <path class="vd-fin" fill="url(#vd-bone)" d="M94 36 81 18 85 3 73 15 76 30Z"/>
    </g>
  </defs>
  <use href="#vd-wing"/><use href="#vd-wing" transform="translate(220 0) scale(-1 1)"/>
  <path fill="#10171d" stroke="#11191d" stroke-width="7" d="M110 7 150 29 150 76 110 103 70 76 70 29Z"/>
  <path fill="#17252b" stroke="url(#vd-steel)" stroke-width="4" d="M110 7 150 29 150 76 110 103 70 76 70 29Z"/>
  <circle cx="110" cy="54" r="36" fill="#0c151c" stroke="var(--alloy)" stroke-width="3" stroke-dasharray="9 3"/>
  <path class="vd-crown" fill="url(#vd-steel)" stroke="#241812" stroke-width="2" d="m90 11 12 6 8-16 8 16 12-6-6 18H96Z"/>
  <use href="#vd-horn"/><use href="#vd-horn" transform="translate(220 0) scale(-1 1)"/>
  <path fill="url(#vd-bone)" stroke="#14191e" stroke-width="2.5" stroke-linejoin="round"
    d="m110 22 19 7 10 16-6 14 2 8-12 6-4 13-5-7-4 8-4-8-5 7-4-13-12-6 2-8-6-14 10-16Z"/>
  <path fill="#7d8587" d="m110 24 13 7-13 16-13-16Zm-25 21 12 8 4 12-12-5Zm50 0-12 8-4 12 12-5Z"/>
  <path fill="#131a1d" d="m85 39 22 11-4 12-14-6Zm50 0-22 11 4 12 14-6ZM110 58l7 11-7-2-7 2Z"/>
  <path fill="var(--eye)" d="m90 46 14 6-4 5-7-4Zm40 0-14 6 4 5 7-4Z"/>
  <path fill="url(#vd-steel)" stroke="#161d20" stroke-width="1.6" d="m110 25 6 7-6 9-6-9ZM78 58l16 11 1 14-9-9Zm64 0-16 11-1 14 9-9Z"/>
</svg><strong></strong><b></b>`;

/** Dấu sát thương thuộc riêng HUD bắn ải, vị trí lấy từ tia đã được máy chủ xác nhận. */
export class VucDaHits {
  readonly layer = document.createElement('section');
  private badge = document.createElement('div');
  private marks: NumberMark[] = [];
  private pool: HTMLSpanElement[] = [];
  private point = new Vector3();
  private count = 0;
  private serial = 0;
  private remaining = 0;
  private chain = 0;
  private rank: Rank = 'mob';
  private motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    this.layer.className = 'vd-hits';
    this.layer.setAttribute('aria-hidden', 'true');
    this.badge.innerHTML = MEDAL;
    this.badge.hidden = true;
    this.layer.append(this.badge);
  }

  clear() {
    this.count = this.remaining = this.chain = this.serial = 0;
    this.badge.hidden = true;
    while (this.marks.length) this.recycle(0);
  }

  private recycle(index: number) {
    const [mark] = this.marks.splice(index, 1);
    mark.el.remove();
    this.pool.push(mark.el);
  }

  add(at: VucImpact, damage: number, weak: boolean, killed: boolean) {
    if (!(damage > 0)) return;
    if (this.marks.length >= LIMIT) this.recycle(0);
    const el = this.pool.pop() ?? document.createElement('span');
    el.className = 'vd-amount' + (at.head ? ' head' : weak ? ' weak' : at.dull ? ' dull' : '');
    el.textContent = el.dataset.value = String(Math.max(1, Math.round(damage)));
    el.style.visibility = 'hidden';
    this.layer.append(el);
    this.marks.push({ el, at, age: 0, lane: this.serial++ % 4, size: at.head ? 1.48 : weak ? 1.23 : at.dull ? 0.82 : 1 });
    if (!killed) return;

    // Nhiều quái gục cùng nhịp: giữ huy hiệu cao nhất và cộng số lần hạ.
    this.count = this.chain > 0 ? this.count + 1 : 1;
    this.chain = CHAIN;
    if (this.remaining <= 0 || at.rank === 'boss' || (at.rank === 'elite' && this.rank === 'mob')) this.rank = at.rank;
    this.remaining = this.rank === 'boss' ? 2.1 : 1.26;
    this.badge.className = 'vd-medal ' + this.rank + (at.head ? ' head' : '');
    this.badge.querySelector('strong')!.textContent = TITLES[this.rank];
    this.badge.querySelector('b')!.textContent = this.count > 1 ? '×' + this.count : '';
    this.badge.hidden = false;
    for (const animation of this.badge.getAnimations()) animation.cancel();
    if (!this.layer.classList.contains('still')) this.badge.animate([
      { scale: '0.62', opacity: 0.4 }, { scale: '1.12', opacity: 1, offset: 0.56 }, { scale: '1', opacity: 1 },
    ], { duration: 220, easing: 'ease-out' });
  }

  update(camera: PerspectiveCamera, dt: number, reduced: boolean, blocked: boolean, scene?: SceneId) {
    this.chain = Math.max(0, this.chain - dt);
    if (!this.marks.length && this.remaining <= 0) return;
    const still = reduced || this.motion.matches;
    const finale = scene === 'ket' || scene === 'chet_thiet_giac' || scene === 'chet_liem_trieu';
    this.layer.classList.toggle('still', still);
    this.layer.hidden = blocked || (!!scene && !(finale && this.rank === 'boss'));
    if (this.remaining > 0) {
      this.remaining -= dt;
      this.badge.hidden = this.remaining <= 0;
      this.badge.style.opacity = String(Math.min(1, Math.max(0, this.remaining * 4)));
    }
    const w = innerWidth, h = innerHeight, unit = Math.max(17, Math.min(29, h * 0.027));
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const mark = this.marks[i], { at, el, lane, size } = mark;
      mark.age += dt;
      const t = mark.age / LIFETIME;
      if (t >= 1 || (scene && !finale)) { this.recycle(i); continue; }
      const p = this.point.set(at.x, at.y, at.z).project(camera);
      const hide = !!scene || p.z < -1 || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      el.style.visibility = hide ? 'hidden' : 'visible';
      if (hide) continue;
      const sign = lane % 2 ? -1 : 1;
      const drift = still ? 0 : Math.sqrt(t);
      const dx = sign * unit * (1.7 + (lane >> 1) * 1.85 + drift * 0.8);
      const dy = unit * (1.08 + (lane >> 1) * 0.67 + (still ? 0 : 3.9 * t));
      const pop = still ? 1 : 1 + Math.max(0, 1 - t * 4.2) * 0.27;
      const x = Math.max(38, Math.min(w - 38, (p.x + 1) * w * 0.5 + dx));
      const y = Math.max(20, (1 - p.y) * h * 0.5 - dy);
      el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${pop * size})`;
      el.style.opacity = String(Math.min(1, (1 - t) * 3.4));
    }
  }
}
