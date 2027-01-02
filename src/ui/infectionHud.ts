/**
 * Giao diện chế độ Đại Dịch (Diem_Nong_Dai_Dich_V4_1_1_Update.md mục 7): thanh trạng thái, thông báo,
 * cửa hàng 20 giây đầu vòng, bảng chọn chủng zombie, bảng biến hình Hero, bảng điểm 16 người.
 * Chỉ vẽ và gửi yêu cầu qua {@link InfectionHud.onAct}; luật nằm ở game/infection.
 */
import { Vector3, type PerspectiveCamera } from 'three';
import { keybinds } from '../core/keybinds';
import type { Character } from '../game/character';
import {
  evolution, HERO_LIST, HERO_LOOK, HEROES, heroSpeed, V42, IMPULSE, INFECTION, MORPH, PARASITE, PICKABLE, REGEN, SCORE, SUPPLY, ZOMBIES, type HeroId, type SkillKind, type ZombieId,
} from '../game/infection/config';
import { type InfAction, type InfectionMode } from '../game/infection/mode';
import { zombieMaxHp, type InfEvent, type InfSlot, type RoundWinner } from '../game/infection/rules';
import { WEAPONS, type GrenadeId, type WeaponId } from '../game/weapons';
import { GunShop } from './gunShop';
import { GUN_TABS, itemsOf, listsOf, type ShopTab } from './gunTabs';
import { creatureFigureUrl, creatureHandUrl, creaturePortraitUrl, heroWeaponUrl } from '../game/portraits';
import { ARMOR, BOSS, CELLS, CLAW, heroCut, MORPH_VIEW, RAYS, SCRATCH } from './infectionArt';
import { InfectionBadges, type Strike } from './infectionBadges';
import { clock, faceCell, headRow, nameCell, num as cell, rank, row, scoreBar, side, TabBoard, title, twoColumns, type BoardView } from './tabBoard';
import { VucDaHits } from './vucDaHits';
import './infectionFeedback.css';

export { CLAW, heroIcon, KNIFE } from './infectionArt';

/** Ảnh toàn thân zombie / Hero trên thẻ chọn. */
const figure = (id: ZombieId | HeroId) => { const u = creatureFigureUrl(id); return u ? `<img class="inf-fig" src="${u}" alt="">` : ''; };
export type InfPanel = 'shop' | 'class' | 'hero';

/** 7 nhóm của cửa hàng (người dùng 2026-12-25): đủ mọi súng và lựu đạn trong bảng vũ khí; dao lúc nào cũng mang sẵn. */
const TABS: ShopTab[] = [
  ...GUN_TABS,
  { name: 'Lựu đạn', has: (d) => d.kind === 'grenade' && !INFECTION.bannedGrenades.includes(d.id as GrenadeId) },
];
/** Món của từng nhóm. */
export const SHOP_ITEMS = itemsOf(TABS);
const SHOP = listsOf(TABS);
const WINNER: Record<RoundWinner, string> = { human: 'CHIẾN BINH THẮNG', zombie: 'QUÁI VẬT THẮNG', draw: 'HÒA' };
/** Hai trạng thái của lọ huyết thanh đi cạnh nhãn, chỉ dùng trên HUD Chiến Binh. */
const flask = (full: boolean) => `<svg aria-hidden="true" viewBox="0 0 24 24" style="flex:none;width:24px;height:24px;margin-block:-2px">
  <path d="M9 4h6v5l5.8 9.4A2.4 2.4 0 0 1 18.7 22H5.3a2.4 2.4 0 0 1-2.1-3.6L9 9Z" fill="#112a31" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
  <rect x="7" y="1" width="10" height="3.5" rx="1" fill="#c0d5df" stroke="#0a151b" stroke-width=".8"/><path d="M8 2h8" stroke="white" stroke-width="1.2"/>
  ${full
    ? '<path fill="#13c98a" d="M5 19.2 8.7 13l2.9.4 3.6-.9 3.8 6.7q.4.8-.6.8H5.6q-1 0-.6-.8Z"/><path fill="#86ffce" d="M5.1 19.1 7.7 15l3.8 1.7 5.4-1 2.1 3.5q.4.8-.6.8H5.6q-1 0-.5-.9Z"/><circle cx="10.3" cy="16.5" r="1.1" fill="#f1fff7"/><path d="M11 6v3.5L9.5 12" stroke="#efffff" stroke-width="1.45" stroke-linecap="round"/>'
    : '<path d="m13 9-2 4 3 2-3 5" fill="none" stroke="#ffad90" stroke-width="1.6"/><path d="M4 4 20 21" stroke="#291014" stroke-width="4.8" stroke-linecap="round"/><path d="M4 4 20 21" stroke="#ff674c" stroke-width="2.6" stroke-linecap="round"/>'}
</svg>`;
const SERUM = flask(true), SERUM_LOST = flask(false);
/** Icon nhỏ trên đầu từng người khi nhìn bằng mắt Quái Trùm: đầu và vai người, mũi nhọn chỉ xuống. */
const PREY = '<svg viewBox="0 0 20 24" aria-label="Chiến Binh"><path class="rim" d="M10 1a4.6 4.6 0 0 1 3 8.1c3 1 5 3.5 5 6.9H12.6L10 22l-2.6-6H2c0-3.4 2-5.9 5-6.9A4.6 4.6 0 0 1 10 1z"/></svg>';
/** Cỡ icon theo khoảng cách: tới `near` mét giữ nguyên cỡ, xa hơn nhỏ dần, không nhỏ hơn `min` lần để còn thấy. */
const PREY_SIZE = { near: 10, min: 0.55 };
export const preySize = (dist: number) => Math.max(PREY_SIZE.min, Math.min(1, PREY_SIZE.near / Math.max(dist, 0.01)));
/** Đặt dấu nổi ở (x, y) px rồi mới thu nhỏ tại chỗ. Không dùng thuộc tính CSS `scale` riêng: nó nhân cả quãng dịch, icon càng nhỏ càng trôi về góc màn hình. */
export const markTransform = (x: number, y: number, k = 1) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${k === 1 ? '' : ` scale(${k.toFixed(2)})`}`;
const _v = new Vector3();
const esc = (t: string) => t.replace(/[&<>"]/g, '');
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const secs = (x: number) => Math.max(0, Math.ceil(x));
const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');

/** Chỉ gộp điểm sát thương trong vòng. Các mốc 10.000 lặp lại nằm chung một dòng. */
export function damagePointGroups(total: number, compact = false) {
  const groups: number[] = [];
  if (total >= 10) groups.push(total - total % 10);
  if (total % 10 >= 5) groups.push(5);
  const singles = total % 5;
  if (compact && singles) groups.push(singles);
  else for (let i = 0; i < singles; i++) groups.push(1);
  return groups;
}
/** Tên phím thật người chơi đang gán. */
const key = (id: 'use' | 'lastWeapon' | 'buy') => `<kbd>${esc(keybinds.label(id))}</kbd>`;
/** Cỡ biển tên Quái Trùm / Chiến Giáp trên màn hình (khớp `.inf-boss` ở style.css). */
const PLATE = { w: 184, h: 78 };
/** Chân biển tên ở (x, y): nhấc lên khi trùng biển khác đứng cạnh, rồi né dòng thông báo về phía gần hơn. Trùng ít thì nhấc ít, để biển trượt chứ không nhảy. */
export function clearOf(x: number, y: number, note: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'> | null, plates: readonly (readonly [number, number])[]) {
  for (const [ox, oy] of plates) if (Math.abs(oy - y) < PLATE.h) y -= (PLATE.h - (oy - y)) * Math.min(1, Math.max(0, (PLATE.w - Math.abs(ox - x)) / 40));
  if (!note || x + PLATE.w / 2 < note.left || x - PLATE.w / 2 > note.right || y < note.top || y - PLATE.h > note.bottom) return y;
  const up = note.top - 2, down = note.bottom + PLATE.h + 2;
  return y - up < down - y ? up : down;
}
/** Phần hồi chiêu còn lại, 1 (vừa dùng) → 0 (dùng được): bề rộng mảng đen phủ trên ô kỹ năng. */
export const coolLeft = (wait: number, total: number) => total > 0 ? Math.min(1, Math.max(0, wait / total)) : 0;
/** Vừa hồi xong trong chừng này giây thì ô kỹ năng loé sáng một lần. */
const READY_FLASH = 0.6;
/** Kỹ năng có thời gian tác dụng: lớp phủ mép màn hình giữ tới lúc hết. */
const HOLD: readonly SkillKind[] = ['shield', 'dash', 'rush', 'veil', 'jump'];
/** Một ô kỹ năng ở góc phải dưới. `ready`, `active`: mốc giây dùng được / hết tác dụng; `now`: chữ thay cho trạng thái (đang cầm bom). */
interface SkillCard { id: 'use' | 'lastWeapon'; name: string; tip: string; color: number; ready: number; active: number; total: number; now?: string }
/** Một dấu nổi trên màn hình; `pin`: ra ngoài khung nhìn thì ẩn thay vì kẹp vào mép. */
interface Mark { x: number; y: number; z: number; html: string; cls: string; pin: boolean; /** Tỉ lệ phóng (bỏ trống = 1). */ k?: number }

/** Huy hiệu cấp quái vật (ảnh Đột Kích người dùng gửi 2026-12-25): lục giác viền thép, dấu độc bên trong. */
const HEX = `<svg viewBox="-20 -18 40 36" aria-hidden="true"><path class="rim" d="M-19 0L-9.5-16.5H9.5L19 0L9.5 16.5H-9.5Z"/><path class="well" d="M-14.6 0L-7.3-12.6H7.3L14.6 0L7.3 12.6H-7.3Z"/><g class="bio">${[0, 120, 240].map((a) => `<path transform="rotate(${a})" d="M-2.5-9.4A4.5 4.5 0 1 0 2.5-9.4"/>`).join('')}<circle r="1.7"/></g></svg>`;

export class InfectionHud {
  panel: InfPanel | null = null;
  /** Bớt rung, chớp, sương màn hình (tuỳ chọn trong Cài đặt › Hình ảnh). */
  reduced = false;
  onAct: (a: InfAction, v: unknown) => void = () => {};
  onPoints: () => void = () => {};
  private root = document.createElement('div');
  private q = <T extends HTMLElement = HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
  /** Nhóm đang mở trong cửa hàng; -1: đang ở bảng 7 nhóm. */
  private shop = new GunShop();
  private cache = new Map<string, string>();
  private noteLeft = 0;
  /** Khung dòng thông báo đang hiện, để biển tên trên đầu né ra. */
  private noteBox: DOMRect | null = null;
  /** Lớp phủ lúc tự biến hình: nằm dưới mọi thông tin HUD, chỉ phủ lên cảnh. */
  private veil = document.createElement('div');
  /** Lớp phủ mép màn hình lúc chính mình (hoặc người đang xem) dùng kỹ năng quái vật. */
  private castEl = document.createElement('div');
  /** Đã vẽ sẵn các lớp phủ màn hình chưa ({@link warm}). */
  private warmed = false;
  private casting: { id: number; hold: boolean; left: number } | null = null;
  /** Huy hiệu hạ gục / lây nhiễm của chính người chơi. */
  private badges = new InfectionBadges();
  /** Số sát thương bay lên chỗ trúng, chung kiểu với Vượt ải (chỉ dùng phần số, huy hiệu đã có riêng). */
  readonly hits = new VucDaHits();
  private feedback = document.createElement('div');
  private pendingPoints = 0;
  private roundDamagePoints = 0;
  /** Hồi máu của zombie đang xem: mốc nhịp trước, còn hiện chữ ngắt hồi tới lúc nào. */
  private mend = { id: -1, at: 0, brokenUntil: 0 };
  /** Ô kỹ năng đang hiện, để mảng đen hồi chiêu chạy mượt từng khung mà không dựng lại chữ. */
  private cards: SkillCard[] = [];
  private openedDead = false;
  private openedTurning = false;
  private m: InfectionMode | null = null;
  private p: Character | null = null;

  private board: TabBoard;

  constructor(parent: HTMLElement) {
    this.root.id = 'inf-hud';
    this.root.className = 'hidden';
    this.root.innerHTML = '<div class="inf-scratch"></div><div class="inf-cut"></div><div class="inf-top"></div><div class="inf-count"></div><div class="inf-note"></div><div class="inf-rage"></div><div class="inf-line"></div><div class="inf-lv"></div><div class="inf-me"></div><div class="inf-paw"></div><div class="inf-marks"></div><div class="inf-alert"></div>'
      + '<div class="inf-hint"></div><div class="inf-board hidden"></div><div class="inf-panel hidden"></div>';
    parent.append(this.root);
    this.board = new TabBoard(this.q('.inf-board'));
    this.q('.inf-panel').addEventListener('click', (e) => this.press((e.target as HTMLElement).closest('button')));
    this.q('.inf-marks').after(this.badges.el);
    this.feedback.className = 'inf-feedback';
    this.feedback.addEventListener('animationend', (e) => {
      const el = e.target as HTMLElement;
      if (el.parentNode === this.feedback) el.remove();
    });
    this.q('.inf-board').before(this.feedback);
    this.root.prepend(this.hits.layer);
    this.veil.className = 'inf-morph';
    this.castEl.className = 'inf-cast';
    parent.prepend(this.veil, this.castEl);
    this.shop.onTake = (id) => this.onAct('equip', id);
  }

  show(on: boolean) {
    this.root.classList.toggle('hidden', !on);
    if (on) this.badges.ready(); else this.badges.clear();
    this.hits.clear();
    this.clearFeedback();
    this.veil.innerHTML = this.q('.inf-scratch').innerHTML = this.q('.inf-cut').innerHTML = '';
    this.endCast();
    this.close();
    this.cache.clear();
    this.q('.inf-note').classList.remove('on');
    this.q('.inf-board').classList.add('hidden');
    document.body.classList.remove('inf-melee');
  }

  /** Chỉ chạm DOM khi nội dung đổi. */
  private html(sel: string, html: string) {
    if (this.cache.get(sel) === html) return;
    this.cache.set(sel, html);
    this.q(sel).innerHTML = html;
  }

  // ───────── Bảng (cửa hàng / chủng / Hero) ─────────

  private allowed(panel: InfPanel, m: InfectionMode, p: Character) {
    const s = m.slot(p), r = m.rules;
    return panel === 'shop' ? r.phase === 'prep' && s.role === 'human'
      : panel === 'hero' ? r.phase === 'active' && s.offer
        : r.phase === 'active' && !s.boss && (s.role === 'zombie' || s.role === 'respawning');   // đang là người thì không mở bảng này (người dùng 2026-12-25)
  }
  /** Phím B: cửa hàng lúc chuẩn bị, bảng chọn chủng khi đã là quái vật. */
  toggle(m: InfectionMode, p: Character) {
    if (this.panel) { this.close(); return; }
    this.open(m.rules.phase === 'prep' ? 'shop' : 'class', m, p);
  }
  back() { if (this.panel === 'shop') this.shop.back(); }
  open(panel: InfPanel, m: InfectionMode, p: Character) {
    if (!this.allowed(panel, m, p) || this.panel === panel) return;
    this.panel = panel;
    this.m = m;
    this.p = p;
    this.openedDead = m.role(p) === 'respawning';
    this.openedTurning = m.turning(p);
    this.cache.delete('.inf-panel');
    if (panel === 'shop') { this.q('.inf-panel').replaceChildren(this.shop.root); this.shop.open(); }
    this.q('.inf-panel').classList.remove('hidden');
    this.q('.inf-hint').textContent = '';
    this.draw();
  }
  /** unlocked: đóng bằng Esc nên trình duyệt đã nhả chuột → nhắc bấm phím để chơi tiếp. */
  close(unlocked = false) {
    this.panel = null;
    this.shop.close();
    this.q('.inf-panel').classList.add('hidden');
    this.q('.inf-hint').textContent = unlocked ? 'Bấm phím bất kỳ hoặc click để điều khiển' : '';
  }
  relocked() { this.q('.inf-hint').textContent = ''; }
  /** Tự đóng khi hết giờ, đổi vai, hồi sinh. */
  sync(m: InfectionMode, p: Character) {
    if (!this.panel) return;
    if (!this.allowed(this.panel, m, p) || (this.panel === 'class' && (this.openedDead && m.role(p) !== 'respawning' || this.openedTurning && !m.turning(p)))) this.close();
    else this.draw();
  }

  private draw() {
    const m = this.m!, p = this.p!;
    if (this.panel === 'shop') { this.drawShop(m, p); return; }
    this.html('.inf-panel', this.panel === 'class' ? this.classHtml(m, p) : this.heroHtml(m));
    const t = this.root.querySelector('.inf-left');
    if (t) t.textContent = String(secs((m.turning(p) ? m.slot(p).turnUntil : m.slot(p).respawnAt) - m.rules.time));
  }

  private owned(p: Character, id: WeaponId) { return id === 'dao' || p.slots.primary?.def.id === id || p.slots.secondary?.def.id === id || p.grenades.some((g) => g === id); }

  private drawShop(m: InfectionMode, p: Character) {
    const count = (id: WeaponId) => p.grenades.filter((x) => x === id).length;
    this.shop.draw({
      lists: SHOP, closesIn: m.rules.timeLeft, own: (id) => this.owned(p, id),
      badge: (id) => (WEAPONS[id].kind === 'grenade' ? `Mang ${count(id)}/${INFECTION.grenadePerType}` : 'Đang mang'),
    });
  }

  private classHtml(m: InfectionMode, p: Character) {
    const s = m.slot(p), dead = s.role === 'respawning', turn = m.turning(p);
    return `<header><b>${turn ? 'BẠN ĐÃ BỊ NHIỄM · CHỌN QUÁI VẬT' : 'CHỌN QUÁI VẬT'}</b><span>${turn ? 'Bấm số để đổi, còn <b class="inf-left"></b> giây' : dead ? 'Hồi sinh sau <b class="inf-left"></b> giây' : s.role === 'human' ? 'Dùng khi bạn bị nhiễm' : 'Dùng từ lần hồi sinh tới'}</span></header>`
      + `<div class="inf-cards">${PICKABLE.map((id, i) => { const z = ZOMBIES[id], max = m.rules.seatLimit(id), used = m.rules.seats(id), full = s.role !== 'human' && m.rules.seats(id, p.id) >= max; return `<button data-cls="${id}"${full ? ' disabled' : ''} class="${id === s.nextCls ? 'on' : ''}${full ? ' full' : ''}" style="--z:${hex(z.look.glow)}" title="${z.tip}">${figure(id)}<kbd>${i + 1}</kbd><h3>${z.name}</h3><small>${z.role}${max < 99 ? ` · ${used}/${max}` : ''}</small>`
        + `<dl><dt>Máu</dt><dd>${num(z.hp)}</dd><dt>Tốc độ</dt><dd>${z.speed.toFixed(1)}</dd><dt>Hồi chiêu</dt><dd>${z.cooldown} giây</dd></dl><p><b>${z.skill}</b> ${z.tip}</p></button>`; }).join('')}</div>`
      + '<footer><kbd>1</kbd>–<kbd>7</kbd> chọn nhanh. <kbd>B</kbd> đóng</footer>';
  }

  private heroHtml(m: InfectionMode) {
    const solo = !!this.p && m.slot(this.p).solo, n = HERO_LIST.length, speed = (v: number) => `${v >= 1 ? '+' : '−'}${Math.abs(Math.round((v - 1) * 100))}%`;
    return `<header><b>BIẾN HÌNH THÀNH CHIẾN GIÁP</b><span>Không giới hạn thời gian, biến lúc nào cũng được</span></header><div class="inf-cards heroes" style="--n:${n}">${HERO_LIST.map((id, i) => {
      const h = HEROES[id];
      return `<button data-hero="${id}" class="inf-hero ${id}">${figure(id)}<kbd>${i + 1}</kbd><h3>${h.name}</h3><small>${h.weapon} · ${h.role}</small><dl><dt>Máu</dt><dd>${num(h.hp * (solo ? V42.M8.hp : 1))}</dd><dt>Tốc độ</dt><dd>${speed(heroSpeed(id))}</dd></dl>`
        + `<p>${key('use')}<b>${h.e.name}</b> ${h.e.tip}</p><p>${key('lastWeapon')}<b>${h.q.name}</b> ${h.q.tip}</p></button>`;
    }).join('')}</div><footer><button data-keep="1">Để sau</button><span>${key('use')}đóng bảng</span><span>Chiến Giáp bỏ súng, lựu và huyết thanh. Hết máu thì bị loại tới hết vòng.</span></footer>`;
  }

  // ───────── Chuột / phím trong bảng ─────────

  /** Phím số: chủng / Hero (bảng súng chỉ dùng chuột). */
  digit(n: number) {
    if (this.panel === 'class') { if (PICKABLE[n - 1]) this.chooseClass(PICKABLE[n - 1]); }
    else if (this.panel === 'hero') this.chooseHero(n);
  }
  private chooseClass(id: ZombieId) { const m = this.m!, p = this.p!; if (m.role(p) !== 'human' && m.rules.seats(id, p.id) >= m.rules.seatLimit(id)) { this.note(`${ZOMBIES[id].name} đã đủ người`, 'Chọn quái vật khác', 1.8, 'warn'); return; } const now = this.openedTurning; this.onAct('class', id); if (!now) this.note(`Quái vật kế tiếp: ${ZOMBIES[id].name}`, '', 1.8); this.close(); }
  private chooseHero(n: number) {
    const id = HERO_LIST[n - 1];
    if (!id) return;
    this.onAct('hero', id);
    this.close();
  }
  private press(el: HTMLButtonElement | null) {
    if (!el || !this.panel || el.disabled) return;
    const d = el.dataset;
    if (d.cls) this.chooseClass(d.cls as ZombieId);
    else if (d.hero) this.chooseHero(HERO_LIST.indexOf(d.hero as HeroId) + 1);
    else if (d.keep) { this.close(); this.note('GIỮ SÚNG', `Bấm ${esc(keybinds.label('use'))} khi nào muốn biến thành Chiến Giáp`, 2); }
  }
  /** Số đếm lùi trước lúc bùng dịch (giọng đọc ở game.ts); 0: ẩn. */
  count(n: number) { this.html('.inf-count', n > 0 ? `<span>Quái vật xuất hiện sau</span><b class="${n <= 5 ? 'hot' : ''}">${n}</b>` : ''); }

  // ───────── Thông báo ─────────

  private note(title: string, sub = '', seconds = 3, cls = '') {
    const el = this.q('.inf-note');
    el.className = `inf-note on ${cls}`;
    el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    this.noteLeft = seconds;
    this.noteBox = el.getBoundingClientRect();
  }

  event(e: InfEvent, m: InfectionMode, p: Character) {
    const s = m.slot(p), name = (id: number | null) => { const c = m.char(id); return c ? (c === p ? 'Bạn' : esc(c.name)) : ''; };
    switch (e.t) {
      case 'prep': this.clearFeedback(); this.note(`VÒNG ${e.round} / ${m.rules.rounds}`, `Chuẩn bị ${INFECTION.prepSeconds} giây. Bấm B để chọn vũ khí`, 5); break;
      case 'selected':
        if (e.zombies.includes(p.id) && e.boss !== p.id) { this.morph(MORPH.infect, false); this.close(); this.open('class', m, p); }
        else if (e.boss === p.id) { this.morph(ZOMBIES.boss.look.glow, false); this.note('BẠN LÀ QUÁI TRÙM', `Cào hai lần để lây Chiến Binh còn huyết thanh. ${esc(keybinds.label('use'))}: ${ZOMBIES.boss.skill}`, 5, 'bad'); }
        else this.note('DỊCH BÙNG PHÁT', `${name(e.boss)} là Quái Trùm. Quái vật nhấp nháy đỏ: dùng dao kết liễu để nó không hồi sinh`, 5, 'bad');
        break;
      case 'serum':
        if (e.id === p.id) { if (e.how !== 'parasite') this.scratch(); this.note('MẤT HUYẾT THANH', e.how === 'parasite' ? 'Đã chặn bom ký sinh. Trúng thêm một đòn là bị nhiễm' : 'Trúng thêm một đòn là bị nhiễm', 2.5, 'warn'); }
        else if (e.by === p.id && e.how === 'claw') this.badge({ by: 'zombie', target: 'human', means: 'claw', absorbed: true, lethal: false }, e.id);
        else if (e.by === p.id) this.note('Đã phá huyết thanh', name(e.id), 1.5);
        break;
      case 'infected':
        if (e.id === p.id) { this.scratch(); this.morph(MORPH.infect, false); this.close(); this.q('.inf-note').classList.remove('on'); this.open('class', m, p); }
        else if (e.by === p.id) this.note(`Đã lây ${name(e.id)}`, this.nextLevel(s), 1.8);
        break;
      case 'mark':
        if (e.id === p.id) this.note('DÍNH KÝ SINH', 'Không tự gỡ được! Chạy lại gần đồng đội để họ bắn vào bọng sáng trên người', 3, 'bad');
        else if (e.by === p.id) this.note('Đã gắn ký sinh', `${name(e.id)} hoá quái vật sau ${PARASITE.seconds} giây nếu không được cứu`, 2.2);
        else if (s.role === 'human') this.note(`${name(e.id)} DÍNH KÝ SINH`, `Bắn vào bọng sáng ${PARASITE.hits} phát để cứu`, 2.6, 'warn');
        break;
      case 'cleansed': if (e.id === p.id) this.note('ĐÃ GỠ KÝ SINH', e.by === p.id ? '' : `Nhờ ${name(e.by)}`, 2, 'good'); else if (e.by === p.id) this.note(`Đã cứu ${name(e.id)}`, '', 1.8, 'good'); break;
      case 'heroDown':
        if (e.id === p.id) { this.close(); this.note('BẠN ĐÃ BỊ LOẠI', 'Xem đồng đội tới hết vòng. Vòng sau bạn lại là Chiến Binh', 4.5, 'bad'); }
        else if (e.by === p.id) this.note('ĐÃ HẠ CHIẾN GIÁP', `${name(e.id)} bị loại tới hết vòng`, 2.4, 'good');
        else this.note(`${name(e.id)} ĐÃ NGÃ`, 'Chiến Giáp bị loại tới hết vòng', 2.6, 'warn');
        break;
      case 'turned': if (e.id === p.id) { this.close(); this.morph(ZOMBIES[s.cls].look.glow, false); this.note(`BẠN LÀ ${ZOMBIES[s.cls].name.toUpperCase()}`, `${esc(keybinds.label('use'))}: ${ZOMBIES[s.cls].skill}. Cào hai lần để lây Chiến Binh còn huyết thanh`, 3.5, 'bad'); } break;
      case 'respawn': if (e.id === p.id) this.morph(ZOMBIES[s.cls].look.glow, false); break;   // sống lại, có thể là chủng mới
      case 'evolved': if (e.id === p.id) this.note(`TIẾN HOÁ CẤP ${e.level}`, `Máu tối đa ${zombieMaxHp(s.cls, e.level)}`, 2.6, 'good'); break;
      case 'down':
        if (e.id !== p.id) { if (e.by === p.id && e.permanent) this.note('KẾT LIỄU', `${name(e.id)} không hồi sinh trong vòng này`, 2, 'good'); break; }
        if (e.permanent) this.note(e.cause === 'knife' ? 'BỊ DAO KẾT LIỄU' : 'BỊ CHIẾN GIÁP KẾT LIỄU', 'Bạn không hồi sinh trong vòng này', 4, 'bad');
        else if (!s.boss) this.open('class', m, p);
        break;
      case 'offer':
        if (e.ids.includes(p.id)) this.note('ĐẦY NĂNG LƯỢNG', `Bấm ${esc(keybinds.label('use'))} lúc nào cũng biến được Chiến Giáp`, 5, 'good');
        else this.note(`CÒN ${e.ids.length} CHIẾN BINH SỐNG SÓT`, 'Họ có thể biến thành Chiến Giáp', 3, 'warn');
        break;
      case 'hero': if (e.id === p.id) { this.morph(HERO_LOOK[e.hero].glow, true); this.note(HEROES[e.hero].name.toUpperCase(), `${esc(keybinds.label('use'))} ${HEROES[e.hero].e.name} · ${esc(keybinds.label('lastWeapon'))} ${HEROES[e.hero].q.name}`, 4, 'good'); }
        else this.note(`${name(e.id)} thành ${HEROES[e.hero].name}`, 'Quái vật bị Chiến Giáp hạ sẽ bị loại', 3, 'warn'); break;
      case 'stall': if (e.on) this.note('DỊCH BỆNH BÙNG PHÁT', 'Kỹ năng Zombie hồi nhanh hơn', 4, 'bad'); break;
      case 'cut': this.note('ĐỒNG HỒ RÚT NGẮN', `Pha Chiến Giáp: vòng còn ${Math.round(e.left)} giây`, 4, 'warn'); break;
      case 'supplies': if (s.role === 'human') this.note('Hộp đạn đã tới', 'Đi theo dấu trên màn hình', 2.4); break;
      case 'result': {
        const mvp = m.char(e.mvp);
        this.close();
        this.note(WINNER[e.winner], mvp ? `MVP: ${name(e.mvp)}, ${m.rules.get(e.mvp!).roundScore} điểm. Bạn: ${s.roundScore} điểm` : '', INFECTION.resultSeconds, e.winner === 'human' ? 'good' : e.winner === 'zombie' ? 'bad' : '');
        break;
      }
      case 'over': this.close(); break;
    }
  }

  /** Dựng lại để hoạt ảnh chạy từ đầu, xong thì gỡ đi: để sót lại thì lần HUD hiện ra kế tiếp (vào trận mới) nó tự chạy lại. */
  private play(el: HTMLElement, html: string, ms: number) {
    el.innerHTML = html;
    const own = el.firstElementChild;
    setTimeout(() => { if (el.firstElementChild === own) el.innerHTML = ''; }, ms);
  }

  /** Vệt cào hiện thoáng trên màn hình khi người chơi trúng vuốt. Tắt khi bật Giảm hiệu ứng. */
  /** Chính mình biến hình: màn hình loé màu của hình mới, gân toả từ mép vào. */
  private morph(color: number, hero: boolean) {
    this.play(this.veil, this.morphHtml(color, hero), 1700);
  }
  private morphHtml(color: number, hero: boolean) { return `<div class="${hero ? 'hero' : 'zombie'}${this.reduced ? ' calm' : ''}" style="--m:${hex(color)}"><i></i>${this.reduced ? '' : RAYS + MORPH_VIEW}</div>`; }
  private castHtml(kind: SkillKind, color: number) { return `<div class="${kind}${HOLD.includes(kind) ? ' hold' : ''}${this.reduced ? ' calm' : ''}" style="--m:${hex(color)}"><i></i>${this.reduced ? '' : kind === 'shield' ? CELLS : RAYS}</div>`; }
  /**
   * Vẽ sẵn từng lớp phủ màn hình (kỹ năng, biến hình) một lần, gần như trong suốt, lúc đếm ngược đầu trận. Trình duyệt phải dựng cách vẽ
   * cho mỗi kiểu hình mới trong lần đầu hiện ra: không làm trước thì lần đầu bấm E khựng 0,1 giây (đo 2026-12-29).
   * `all`: đang ở màn hình chờ (Game.rehearse), bày hết ra một lượt; trong trận thì từng lớp một.
   */
  warm(all = false) {
    if (this.warmed) return;
    this.warmed = true;
    const list: [string, string][] = [...new Map(Object.values(ZOMBIES).map((z) => [z.kind, z])).values()].map((z) => ['inf-cast', this.castHtml(z.kind, z.look.glow)]);
    list.push(['inf-morph', this.morphHtml(MORPH.infect, false)], ['inf-morph', this.morphHtml(HERO_LOOK.guardian.glow, true)]);
    const el = document.createElement('div');
    el.style.opacity = '0.004';
    this.castEl.after(el);
    if (all) {
      el.innerHTML = list.map(([cls, html]) => `<div class="${cls}">${html}</div>`).join('');
      setTimeout(() => el.remove(), 900);
      return;
    }
    const next = () => {
      const x = list.shift();
      if (!x) { el.remove(); return; }
      el.className = x[0]; el.innerHTML = x[1];
      setTimeout(next, 260);
    };
    next();
  }
  /** Kỹ năng nhìn bằng mắt mình: mép màn hình có hình riêng của từng kỹ năng, giữa màn hình luôn trống. Kỹ năng có thời gian tác dụng thì hiện tới lúc hết. */
  cast(id: number, kind: SkillKind, color: number) {
    this.casting = { id, hold: HOLD.includes(kind), left: 0.9 };
    this.castEl.innerHTML = this.castHtml(kind, color);
  }
  private endCast() { this.casting = null; this.castEl.innerHTML = ''; }
  private scratch() {
    if (this.reduced) return;
    this.play(this.q('.inf-scratch'), SCRATCH, 1100);
  }

  /** Người chơi là Hero vừa chém trúng: vệt chém loé ở tâm ngắm, hạ được thì to hơn. */
  heroHit(hero: HeroId, dead: boolean) {
    this.play(this.q('.inf-cut'), `<div class="${hero}${dead ? ' dead' : ''}">${heroCut(hero)}</div>`, 1500);
  }

  /** Người chơi trên máy này vừa hạ / lây nhiễm `victim` (sự kiện đã xác nhận): hiện huy hiệu. */
  badge(e: Strike, victim: number) { this.badges.strike(e, victim, performance.now() / 1000, this.reduced); }

  private clearFeedback() {
    this.roundDamagePoints = this.pendingPoints = 0;
    this.feedback.replaceChildren();
  }

  /** Tách số nhận và gây ra. Khi quét nhiều mục tiêu, ưu tiên phía có mục tiêu trúng đòn. */
  meleeDamage(hp: number, side = 0) {
    if (!Number.isSafeInteger(hp) || !hp) return;
    const kind = hp < 0 ? 'taken' : 'dealt';
    const active = Array.from(this.feedback.querySelectorAll<HTMLElement>('.inf-melee-amount.' + kind));
    const lanes = side < 0 ? [-1, -2, 1, 2] : side > 0 ? [1, 2, -1, -2] : [1, -1, 2, -2];
    if (active.length >= lanes.length) active.shift()!.remove();
    const lane = lanes.find((i) => !active.some((n) => Number(n.dataset.lane) === i))!;
    const el = document.createElement('span');
    el.className = 'vd-amount inf-melee-amount ' + kind;
    el.dataset.lane = String(lane);
    el.style.setProperty('--side', String(Math.sign(lane)));
    el.style.setProperty('--row', String(Math.abs(lane) - 1));
    el.textContent = (hp < 0 ? '−' : '') + Math.abs(hp);
    this.feedback.append(el);
  }

  /** Gộp các mốc trong cùng khung hình, kể cả khi lựu trúng nhiều mục tiêu. */
  damagePoints(points: number) { if (Number.isSafeInteger(points) && points > 0) this.pendingPoints += points; }

  private updateFeedback(self: boolean, blocked: boolean) {
    if (!this.pendingPoints && !this.feedback.childElementCount) return;
    if (!self) { this.clearFeedback(); return; }
    this.feedback.classList.toggle('calm', this.reduced);
    this.feedback.style.visibility = blocked ? 'hidden' : '';
    if (!this.pendingPoints) return;
    const previous = this.roundDamagePoints;
    this.roundDamagePoints += this.pendingPoints;
    this.pendingPoints = 0;
    this.feedback.querySelector('.inf-score-gain')?.remove();
    const el = document.createElement('div');
    el.className = 'inf-score-gain';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Sát thương trong vòng');
    // Làm nổi cả mốc vừa gộp lẫn phần lẻ khi một phát vượt nhiều mốc.
    let sum = 0;
    // Màn hình nhỏ hoặc có bộ đếm FPS: chừa chỗ cho bảng hạ gục bằng cách ghi 1.000 ×N.
    const compact = innerWidth <= 1100 || innerHeight < 680 || (innerHeight < 840 && document.body.classList.contains('fps-on'));
    for (const points of damagePointGroups(this.roundDamagePoints, compact)) {
      sum += points;
      const tier = points >= 10 ? 10 : points >= 5 ? 5 : 1;
      const row = document.createElement('div');
      row.className = 'inf-score-row tier-' + tier + (sum > previous ? ' new' : '');
      const times = points > tier ? ` ×${points / tier}` : '';
      row.textContent = num(tier * SCORE.damagePer) + times;
      el.append(row);
    }
    this.feedback.append(el);
    this.onPoints();
  }

  /** Dòng lây nhiễm trong bảng hạ gục: biểu tượng vết cào, `verb` đọc cho trình đọc màn hình và khi rê chuột. */
  feed(by: string, victim: string, verb: string, mine: boolean) {
    const box = document.getElementById('killfeed')!, el = document.createElement('div');
    el.className = `kf inf-kf${mine ? ' mine' : ''}`;
    el.innerHTML = `<span class="orange">${esc(by)}</span><span class="w" title="${verb}">${CLAW}</span><span class="blue">${esc(victim)}</span>`;
    box.appendChild(el);
    while (box.children.length > 6) box.firstElementChild!.remove();
    setTimeout(() => el.remove(), 7000);
  }

  // ───────── Mỗi khung hình ─────────

  update(m: InfectionMode, p: Character, view: Character, camera: PerspectiveCamera, tabDown: boolean, title: string, dt: number, alpha = 1) {
    const r = m.rules, s = m.slot(view), me = m.slot(p);
    if (!this.warmed && (r.phase !== 'prep' || r.timeLeft < INFECTION.prepSeconds - 1.5)) this.warm();
    if (this.noteLeft > 0 && (this.noteLeft -= dt) <= 0) this.q('.inf-note').classList.remove('on');
    if (this.casting && (this.casting.id !== view.id || !view.alive || (this.casting.hold ? !r.skillActive(view.id) : (this.casting.left -= dt) <= 0))) this.endCast();
    document.body.classList.toggle('inf-melee', s.role !== 'human');
    this.html('.inf-top', this.topHtml(r, me.score, `${r.ranking().indexOf(p.id) + 1}`, r.combat && !r.isZombieSide(s) && !(view.alive && s.role === 'human') ? this.buffHtml(m) : ''));
    this.html('.inf-me', this.meHtml(m, view, s));
    this.html('.inf-line', this.lineHtml(m, view, s));
    this.html('.inf-lv', this.levelHtml(m, view, s));
    this.cards = [];
    this.html('.inf-paw', s.role === 'hero' ? this.armsHtml(m, view, s) : this.clawHtml(m, view, s));
    this.root.querySelectorAll<HTMLElement>('.inf-paw .card > i').forEach((el, i) => { const k = this.cards[i]; el.style.transform = `translateX(${((1 - coolLeft(k.ready - r.time, k.total)) * 100).toFixed(1)}%)`; });
    this.html('.inf-rage', r.combat && view.alive && s.role === 'human' ? this.rageHtml(m, me.offer && view === p) : '');
    this.html('.inf-alert', view.alive && r.combat ? this.alertHtml(m, view, s) : '');
    this.marks(m, view, s, camera, alpha);
    this.hits.update(camera, dt, this.reduced, !!this.panel || tabDown);
    this.updateFeedback(view === p, !!this.panel || tabDown);
    this.board.calm = this.reduced;
    this.board.draw(tabDown, () => this.boardView(m, title));
  }

  /** Súng của Chiến Binh đang đau thêm bao nhiêu: chỉ phe người thấy, kể cả khi đủ năng lượng mà chưa biến hay đã là Chiến Giáp; quái vật không thấy (người dùng 2026-12-27). */
  private buffHtml(m: InfectionMode) { return `<span>Sát thương súng <b>+${Math.round((m.rules.gunBuff - 1) * 100)}%</b></span>`; }

  /** Thanh năng lượng: mỗi người hoá zombie sáng một vạch và súng đau thêm; đầy thì bấm E chọn Hero. Chỉ phe Người thấy, thành zombie thì mất. */
  private rageHtml(m: InfectionMode, ready: boolean) {
    const { now, full } = m.rules.charge;
    const bar = Array.from({ length: full }, (_, i) => `<i class="${i < now ? 'on' : ''}${i === now - 1 ? ' last' : ''}"></i>`).join('');
    const face = creaturePortraitUrl('guardian');   // hình Hero ở cuối thanh: đầy thì sáng lên
    const top = ready ? `<strong>${key('use')}BIẾN HÌNH CHIẾN GIÁP</strong>${this.buffHtml(m)}` : `${this.buffHtml(m)}<span>Đã hoá quái vật <b>${now}</b>/${full}</span>`;
    return `<div class="${ready ? 'full' : ''}"><div class="col"><header>${top}</header><div class="bar">${bar}</div></div>${face ? `<img src="${face}" alt="">` : ''}</div>`;
  }

  /** Trên thanh có ảnh nhân vật (người dùng 2026-12-25): huyết thanh bên trái ảnh, sát thương dồn điểm bên phải. Chỉ phe Người. */
  private lineHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!c.alive || s.role !== 'human') return '';
    return `<div class="inf-serum${s.serum ? '' : ' lost'}">${s.serum ? SERUM : SERUM_LOST}<span>${s.serum ? 'Có huyết thanh' : 'Mất huyết thanh'}</span></div>`
      + (SCORE.damagePer && m.rules.combat ? `<div class="inf-gauge"><span>Sát thương ${num(s.damageLeft)}/${num(SCORE.damagePer)}</span><i><b style="width:${Math.floor((s.damageLeft / SCORE.damagePer) * 50) * 2}%"></b></i></div>` : '');
  }

  private meHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!c.alive) return '';
    if (s.role === 'human') {
      const next = m.rules.nextSupply, soon = next !== null && next <= SUPPLY.warn && next > 0;
      return (soon ? `<div class="inf-serum soon">Hòm đạn sau ${secs(next!)} giây</div>` : '');
    }
    if (s.role !== 'zombie' || m.turning(c)) return '';
    return this.mendHtml(m, c, s);
  }

  /** Còn lây mấy người nữa thì lên cấp. */
  private nextLevel(s: InfSlot) {
    const next = evolution().at[s.level];
    return next === undefined ? 'Đang ở cấp cao nhất' : `Lây ${next - s.infections} người nữa lên cấp ${s.level + 1}`;
  }
  /** Dải huy hiệu cấp ở giữa, cùng chỗ với thanh biến Hero của người: cấp đã đạt xanh, cấp đang lên đỏ (đếm người đã lây), cấp sau xám. */
  private levelHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!c.alive || s.role !== 'zombie' || m.turning(c)) return '';
    const from = evolution().at[s.level - 1], next = evolution().at[s.level], just = s.level > 1 && s.infections === from;
    const hexes = evolution().at.map((_, i) => {
      const st = i < s.level ? `got${i === s.level - 1 ? ' now' : ''}${just && i === s.level - 1 ? ' just' : ''}` : i === s.level ? 'next' : '';
      return `<div class="${st}" style="--s:${26 + i * 4}px" title="Cấp ${i + 1}">${HEX}${i === s.level ? `<b>${s.infections - from}/${next - from}</b>` : ''}</div>`;
    }).join('<svg class="step" viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1l5 6-5 6M7 1l5 6-5 6"/></svg>');
    return `<header>CẤP ${s.level}</header><div class="row">${hexes}</div>`;
  }

  /** Ô kỹ năng chung cho quái vật và Chiến Giáp (người dùng 2026-12-28): đang hồi thì mảng đen lùi dần kèm số giây, dùng được thì cả ô sáng lên. */
  private cardHtml(k: SkillCard, t: number) {
    this.cards.push(k);
    const wait = k.ready - t, on = !!k.now || k.active > t, state = on ? 'active' : wait > 0 ? 'wait' : `ready${!this.reduced && k.ready > 0 && wait > -READY_FLASH ? ' just' : ''}`;
    return `<div class="card ${state}" style="--z:${hex(k.color)}"><header>${key(k.id)}<b>${k.name}</b><em>${k.now ?? (on ? 'Đang dùng' : wait > 0 ? `${secs(wait)}<small>giây</small>` : 'Sẵn sàng')}</em></header><p>${k.tip}</p><i></i></div>`;
  }

  /** Góc phải dưới của quái vật (người dùng 2026-12-25): hai bàn tay nằm ngang của chính chủng đó thay icon vũ khí, phía trên là kỹ năng và mô tả để người chơi nhớ. */
  private clawHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!c.alive || s.role !== 'zombie' || m.turning(c)) return '';
    const z = ZOMBIES[s.cls], hand = creatureHandUrl(s.cls), bomb = m.holding(c), use = esc(keybinds.label('use'));
    const tip = bomb === 'on' ? 'Thả chuột để ném. Giữ cả hai nút: ném vừa.' : bomb ? `Giữ chuột trái: ném xa. Chuột phải: ném gần. Thả để ném, bấm ${use} để cất.` : z.tip.replace('Bấm E', `Bấm ${use}`);
    return this.cardHtml({ id: 'use', name: z.skill, tip, color: z.look.glow, ready: s.readyE, active: s.activeE, total: z.cooldown * (m.rules.stalled ? V42.M6.mul : 1), now: bomb === 'on' ? 'Đang ngắm' : bomb ? 'Đang cầm' : undefined }, m.rules.time)
      + `<div class="hand" style="--z:${hex(z.look.glow)}"><b>${z.name}</b>${hand ? `<img src="${hand}" alt="Vuốt ${z.name}">` : ''}${m.finishable(c) ? '<small>Sắp chết: tránh dao</small>' : ''}</div>`;
  }

  /** Góc phải dưới của Chiến Giáp, cùng kiểu với quái vật (người dùng 2026-12-28): hai kỹ năng kèm mô tả, tên và vũ khí của chính Chiến Giáp đó. */
  private armsHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!c.alive) return '';
    const h = HEROES[s.hero!], color = HERO_LOOK[h.id].glow, t = m.rules.time;
    const more = [s.solo ? `+${Math.round((V42.M8.hp - 1) * 100)}% máu` : '', m.rules.hasted(c.id) ? 'Đang tăng tốc' : ''].filter(Boolean).join(' · ');
    return `${this.cardHtml({ id: 'use', name: h.e.name, tip: h.e.tip, color, ready: s.readyE, active: s.activeE, total: h.e.cooldown }, t)}${this.cardHtml({ id: 'lastWeapon', name: h.q.name, tip: h.q.tip, color, ready: s.readyQ, active: s.activeQ, total: h.q.cooldown }, t)}<div class="hand arms" style="--z:${hex(color)}"><b>${h.name}</b><img src="${heroWeaponUrl(h.id)}" alt="${h.weapon}">${more ? `<small>${more}</small>` : ''}</div>`;
  }

  /** Thanh hồi máu khi đứng yên: vòng chờ 3 giây, rồi từng nhịp; trúng đòn thì báo bị ngắt. */
  private mendHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!REGEN.hp) return '';
    const t = m.rules.time, k = this.mend;
    if (k.id !== c.id) { k.id = c.id; k.at = 0; k.brokenUntil = 0; }
    // Mốc hồi lùi xa hơn một nhịp, hoặc mất hẳn khi chưa đầy máu: vừa bị ngắt
    if (k.at > 0 && c.health < m.maxHp(c) && (s.regenAt === 0 || s.regenAt - k.at > REGEN.period + 0.2)) k.brokenUntil = t + 0.9;
    k.at = s.regenAt;
    if (t < k.brokenUntil) return '<div class="inf-gauge cut"><span>Ngắt hồi máu</span></div>';
    if (c.health >= m.maxHp(c)) return '';
    if (!s.regenAt) return '<div class="inf-gauge"><span>Đứng yên để hồi máu</span></div>';
    const left = s.regenAt - t, wait = left > REGEN.period, k01 = 1 - Math.max(0, left) / (wait ? REGEN.wait : REGEN.period);
    return `<div class="inf-gauge heal"><span>${wait ? `Hồi máu sau ${left.toFixed(1)} giây` : `Đang hồi ${num(REGEN.hp)}/giây`}</span><i><b style="width:${Math.floor(k01 * 25) * 4}%"></b></i></div>`;
  }

  /**
   * Thanh trên cùng theo kiểu Đột Kích (người dùng 2026-12-25): phe, số vòng thắng của từng phe, vòng thứ mấy; dưới là đồng hồ, chấm và số người / quái vật đang có trong vòng (đổi chỗ theo ý người dùng 2026-12-26).
   */
  private topHtml(r: InfectionMode['rules'], score: number, rank: string, buff: string) {
    const t = Math.max(0, Math.ceil(r.timeLeft)), alive = r.survivors, infected = r.infectedLeft;
    // Mỗi chấm là một người chơi đang có trong phe; không vẽ chấm trống (người dùng 2026-12-26)
    const dots = (n: number) => '<i></i>'.repeat(n);
    const { human, zombie } = r.roundWins;
    return `<div class="bar"><div class="human"><span>Chiến Binh</span><b title="Số vòng Chiến Binh thắng">${human}</b></div><div class="round" title="Vòng">${r.round}/${r.rounds}</div><div class="zombie"><b title="Số vòng quái vật thắng">${zombie}</b><span>Quái vật</span></div></div>`
      + `<div class="under"><div class="human" title="Số Chiến Binh trong vòng"><span>${dots(alive)}</span><b>${alive}</b></div><time${r.phase === 'active' && t <= 10 ? ' class="low"' : ''}>${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}</time><div class="zombie" title="Số quái vật trong vòng"><b>${infected}</b><span>${dots(infected)}</span></div></div>`
      + `<div class="mine">Điểm <b>${score}</b> · Hạng <b>${rank}</b>${buff && ` · ${buff}`}${r.stalled ? ' · <b>Dịch bệnh bùng phát: kỹ năng Zombie hồi nhanh hơn</b>' : ''}</div>`;
  }

  /** Cảnh báo giữa màn hình: dấu ký sinh trên mình, vùng sắp nổ và hướng thoát. */
  private alertHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (m.marked(c)) {
      const left = s.markUntil - m.rules.time;
      return `<div class="mark"><b>${left.toFixed(1)}</b><span>KÝ SINH · đồng đội đã bắn ${s.markHits}/${PARASITE.hits}</span><span>Lại gần đồng đội để được cứu</span><i><em style="width:${Math.round((s.markHits / PARASITE.hits) * 100)}%"></em></i></div>`;
    }
    if (c.team !== 'blue') return '';
    let near: { x: number; z: number; d: number; push: boolean } | null = null;
    for (const o of m.orbs) {
      if (!o.boom || (o.kind === 'parasite' && s.role !== 'human')) continue;
      const push = o.kind === 'impulse', d = Math.hypot(o.x - c.pos.x, o.y - c.pos.y - 1, o.z - c.pos.z);
      if (d < (push ? IMPULSE : PARASITE).radius + 0.8 && (!near || d < near.d)) near = { x: o.x, z: o.z, d, push };
    }
    if (!near) return '';
    // Mũi tên chỉ ra xa tâm nổ, tính theo hướng đang nhìn (bước 15° cho đỡ vẽ lại)
    const dx = c.pos.x - near.x, dz = c.pos.z - near.z, sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), a = Math.round((Math.atan2(dx * cos - dz * sin, -(dx * sin + dz * cos)) * 180) / Math.PI / 15) * 15;
    return `<div class="blast"><svg viewBox="0 0 24 24" style="rotate:${a}deg" aria-hidden="true"><path fill="currentColor" d="M12 2l8 10h-5v10H9V12H4z"/></svg><span>${near.push ? 'BOM XUNG LỰC · tránh mép cao' : 'BOM KÝ SINH · chạy ra xa'}</span></div>`;
  }

  /** Dấu nổi: hai hòm đạn gần nhất, đồng đội dính ký sinh (chỉ người thấy), tên Quái Trùm và Chiến Giáp (ai cũng thấy, xuyên tường). */
  private marks(m: InfectionMode, view: Character, s: InfSlot, camera: PerspectiveCamera, alpha: number) {
    const box = this.q('.inf-marks'), list: Mark[] = [], at = (c: Character, up: number) => ({ x: c.prevPos.x + (c.pos.x - c.prevPos.x) * alpha, y: c.prevPos.y + (c.pos.y - c.prevPos.y) * alpha + up, z: c.prevPos.z + (c.pos.z - c.prevPos.z) * alpha }), far = (x: number, z: number) => Math.hypot(x - view.pos.x, z - view.pos.z);
    if (s.role === 'human' && view.alive) {
      if (!SUPPLY.warn || m.needsAmmo(view)) for (const b of m.rules.supplies.filter((x) => m.rules.canTake(view.id, x.id)).sort((p, q) => far(p.x, p.z) - far(q.x, q.z)).slice(0, SUPPLY.nearest)) list.push({ x: b.x, y: b.y + 1.1, z: b.z, html: `Đạn ${Math.round(far(b.x, b.z))} m`, cls: '', pin: false });
      for (const c of m.g.chars) if (c !== view && c.alive && m.marked(c)) { const q = m.slot(c); list.push({ ...at(c, 2.15), html: `CỨU ${secs(q.markUntil - m.rules.time)} · ${q.markHits}/${PARASITE.hits}`, cls: 'rescue', pin: false }); }
    }
    for (const c of m.g.chars) if (c !== view && c.alive && m.isZombie(c) && m.slot(c).boss) list.push({ ...at(c, 1.8 * c.hitScale[1] + 0.42), html: BOSS, cls: 'boss', pin: true });
    // Chiến Giáp: biển tên như Quái Trùm, cả hai phe thấy ở mọi khoảng cách, xuyên tường (người dùng 2026-12-26)
    for (const c of m.g.chars) if (c !== view && c.alive && m.isHero(c)) list.push({ ...at(c, 1.8 * c.hitScale[1] + 0.42), html: ARMOR, cls: 'boss', pin: true });
    // Quái Trùm: icon nhỏ trên đầu mọi người còn sống, thấy qua tường (người dùng 2026-12-25, như Đột Kích)
    for (const c of m.g.chars) if (m.bossSees(view, c) && !m.isHero(c)) { const p = at(c, c.height() * c.hitScale[1] + 0.32); list.push({ ...p, html: PREY, cls: 'prey', pin: true, k: preySize(Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z)) }); }
    const note = this.noteLeft > 0 ? this.noteBox : null, plates: [number, number][] = [];
    let mid = false;
    while (box.children.length < list.length) box.appendChild(document.createElement('div'));
    for (let i = 0; i < box.children.length; i++) {
      const el = box.children[i] as HTMLElement, b = list[i];
      if (!b) { el.style.display = 'none'; continue; }
      _v.set(b.x, b.y, b.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = _v.z > 0;
      _v.applyMatrix4(camera.projectionMatrix);
      let x = _v.x, y = _v.y;
      const hide = b.pin && (behind || Math.abs(x) > 1.05 || Math.abs(y) > 1.05);
      el.style.display = hide ? 'none' : '';
      if (hide) continue;
      if (!b.pin) {
        if (behind) { x = -x; y = -1; }
        const k = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.78, 1);
        x /= k; y /= k;
      }
      const px = (x + 1) / 2 * innerWidth;
      let py = (1 - y) / 2 * innerHeight;
      if (b.cls === 'boss') { py = clearOf(px, py, note, plates); plates.push([px, py]); mid ||= Math.abs(px - innerWidth / 2) < 190 && Math.abs(py - innerHeight * 0.52) < innerHeight * 0.17; }
      el.style.transform = markTransform(px, py, b.k);
      if (el.className !== b.cls) el.className = b.cls;
      if (el.dataset.t !== b.html) { el.dataset.t = b.html; el.innerHTML = b.html; }
    }
    this.root.classList.toggle('plate-mid', mid);   // biển tên đứng giữa màn hình: vệt chém, vết cào nhạt đi để đọc được chữ
  }

  roleLabel(m: InfectionMode, p: Character) {
    const s = m.slot(p);
    return s.role === 'human' ? 'Chiến Binh' : s.role === 'hero' ? `Chiến Giáp ${HEROES[s.hero!].name}` : s.role === 'eliminated' ? (s.hero ? 'Chiến Binh · Đã bị loại' : 'Đã bị loại') : (s.cls === 'boss' ? ZOMBIES.boss.name : `Quái vật ${ZOMBIES[s.cls].name}`);
  }
  spectateText(m: InfectionMode, p: Character, view: Character) {
    const s = m.slot(p);
    if (s.role === 'respawning') return `Hồi sinh sau ${secs(s.respawnAt - m.rules.time)} giây${s.boss ? '' : ` · ${esc(keybinds.label('buy'))}: đổi chủng`}`;
    if (m.turning(p)) return `${ZOMBIES[s.cls].name}, bắt đầu sau ${secs(s.turnUntil - m.rules.time)} giây · ${esc(keybinds.label('buy'))}: đổi chủng`;
    if (s.role === 'eliminated') return view === p ? `${s.hero ? 'Chiến Giáp của bạn đã ngã' : 'Bạn đã bị kết liễu'}, chờ vòng sau` : `Đang xem ${esc(view.name)} · Chuột trái: người tiếp · Chuột phải: người trước`;
    return p.alive && p.isSpawnProtected(m.g.time) ? 'Đang được bảo vệ, tấn công là mất' : '';
  }

  // ───────── Bảng điểm ─────────

  /** Bảng giữ Tab: hai phe hai cột, quái vật hiện hình chủng đang mang. */
  private boardView(m: InfectionMode, mode: string): BoardView {
    const r = m.rules, order = r.ranking(), zombie = (id: number) => r.isZombieSide(r.get(id)), cols = '28px 32px minmax(110px,1fr) 34px 34px 38px 42px 38px 46px';
    const head = headRow(cols, '<span></span><span></span><span class="nm">Người chơi</span><span title="Người đã lây">Lây</span><span title="Quái vật đã hạ">Hạ</span><span title="Đối thủ đã loại hẳn">Loại</span><span title="Số vòng sống sót">Sống</span><span title="Số lần thành Chiến Giáp">Giáp</span><span>Điểm</span>');
    const line = (id: number) => {
      const c = m.char(id)!, s = r.get(id), z = zombie(id);
      const role = s.role === 'human' ? '' : s.role === 'hero' ? HEROES[s.hero!].name : s.role === 'eliminated' ? 'Bị loại' : s.role === 'respawning' ? 'Chờ hồi sinh' : r.turning(id) ? 'Đang biến đổi' : ZOMBIES[s.cls].name;
      return row(cols, c, z ? 'zom' : 'hum', rank(order.indexOf(id) + 1) + faceCell(c, z ? creaturePortraitUrl(s.cls) : s.role === 'hero' ? creaturePortraitUrl(s.hero!) : undefined) + nameCell(c, role)
        + cell(s.stats.infected) + cell(s.stats.zombieKills) + cell(s.stats.permanent) + cell(s.stats.survived) + cell(s.stats.heroTimes) + cell(s.score, 'k'));
    };
    const people = order.filter((id) => !zombie(id)), beasts = order.filter(zombie), boss = beasts.find((id) => r.get(id).cls === 'boss');
    return {
      html: title(mode, '', boss === undefined ? '' : `Quái Trùm: ${boss === m.g.player.id ? 'Bạn' : esc(m.char(boss)!.name)}`)
        + scoreBar(side('hum', 'l', 'Chiến Binh', `Còn ${r.survivors} người`, r.roundWins.human), side('zom', 'r', 'Quái vật', `Còn ${r.infectedLeft} con`, r.roundWins.zombie), clock(r.timeLeft), `Vòng ${r.round}/${r.rounds}`)
        + twoColumns(head + people.map(line).join(''), head + beasts.map(line).join('')),
      rows: Math.max(people.length, beasts.length, 8), rest: 250, max: 30,
    };
  }
  /** Bảng xếp hạng lúc hết trận. */
  endTable(m: InfectionMode, order: number[]) {
    const line = (id: number, i: number) => { const c = m.char(id)!, s = m.rules.get(id); return `<tr class="${c.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${c.isPlayer ? 'Bạn' : esc(c.name)}</td><td>${s.stats.infected}</td><td>${s.stats.zombieKills}</td><td>${s.stats.permanent}</td><td>${s.stats.survived}</td><td>${s.stats.heroTimes}</td><td><b>${s.score}</b></td></tr>`; };
    return `<thead><tr><th>#</th><th>Người chơi</th><th>Lây</th><th>Hạ gục</th><th>Loại hẳn</th><th>Sống sót</th><th>Chiến Giáp</th><th>Điểm</th></tr></thead><tbody>${order.map(line).join('')}</tbody>`;
  }
}
