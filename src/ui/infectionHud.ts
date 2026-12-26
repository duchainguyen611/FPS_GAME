/**
 * Giao diện chế độ Đại Dịch (Diem_Nong_Dai_Dich_V4_1_1_Update.md mục 7): thanh trạng thái, thông báo,
 * cửa hàng 20 giây đầu vòng, bảng chọn chủng zombie, bảng biến hình Hero, bảng điểm 16 người.
 * Chỉ vẽ và gửi yêu cầu qua {@link InfectionHud.onAct}; luật nằm ở game/infection.
 */
import { Vector3, type PerspectiveCamera } from 'three';
import { keybinds } from '../core/keybinds';
import type { Character } from '../game/character';
import {
  evolution, HERO_LIST, HERO_LOOK, HEROES, heroSpeed, V42, IMPULSE, INFECTION, MORPH, PARASITE, PICKABLE, REGEN, SCORE, SUPPLY, ZOMBIES, type HeroId, type ZombieId,
} from '../game/infection/config';
import { type InfAction, type InfectionMode } from '../game/infection/mode';
import { zombieMaxHp, type InfEvent, type InfSlot, type RoundWinner } from '../game/infection/rules';
import { WEAPONS, type GrenadeId, type WeaponId } from '../game/weapons';
import { GUN_TABS, itemsOf, WHEEL_GAP, type ShopTab } from './gunTabs';
import { creatureFigureUrl, creatureHandUrl, creaturePortraitUrl } from '../game/portraits';
import { colorIconUrl } from '../game/weaponIcons';

/** Ảnh toàn thân zombie / Hero trên thẻ chọn. */
const figure = (id: ZombieId | HeroId) => { const u = creatureFigureUrl(id); return u ? `<img class="inf-fig" src="${u}" alt="">` : ''; };
export type InfPanel = 'shop' | 'class' | 'hero';

/** 7 nhóm của cửa hàng, bấm 1→7 (người dùng 2026-12-25): đủ mọi súng và lựu đạn trong bảng vũ khí; dao lúc nào cũng mang sẵn. */
const TABS: ShopTab[] = [
  ...GUN_TABS,
  { name: 'Lựu đạn', has: (d) => d.kind === 'grenade' && !INFECTION.bannedGrenades.includes(d.id as GrenadeId) },
];
/** Món của từng nhóm, theo thứ tự phím. */
export const SHOP_ITEMS = itemsOf(TABS);
const WINNER: Record<RoundWinner, string> = { human: 'CHIẾN BINH THẮNG', zombie: 'QUÁI VẬT THẮNG', draw: 'HÒA' };
const SERUM = '<svg viewBox="0 0 24 24" aria-label="Huyết thanh"><path d="M9 2h6v2h-1v5l4.6 8.6A3 3 0 0 1 16 22H8a3 3 0 0 1-2.6-4.4L10 9V4H9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 15h8l1.6 3.2A1.4 1.4 0 0 1 16.3 20H7.7a1.4 1.4 0 0 1-1.3-1.8z" fill="currentColor"/></svg>';
/**
 * Bốn vết vuốt xé chéo, mỗi vết phình giữa nhọn hai đầu, mép răng cưa, lõi sáng và giọt máu văng (người dùng 2026-12-25: "đẹp hơn").
 * Dùng ở bảng hạ gục và vệt cào trên màn hình. Màu theo `color` của thẻ; lõi (.core) và viền tối (.edge) chỉnh ở style.css.
 */
const TEARS: [string, string][] = [
  ['M12.6 1.2 11.5 6.2 10.9 6.6 10 10 8.9 11 7.3 14.9 6.3 15.4 1 22.2 3.2 16.4 3 15.2 5.6 10.8 6 9.2 8.8 5.2z', 'M11.2 3.8 9.3 8 6 13.6 3 18.6 5.8 12.2 8.6 7z'],
  ['M21.4.4 20.6 6.4 19.7 7.2 18.6 11.8 17.1 13.3 14.9 18 13.4 18.8 7.2 26.6 10.2 19.4 10 17.9 13 12.6 13.4 10.6 17 5z', 'M19.8 3.6 17.6 9.2 13.6 15.8 9.8 22 13 14.4 16.6 7.8z'],
  ['M30 1 29.2 7.2 28.3 8 27 12.8 25.5 14.2 23.2 19 21.8 19.8 15.6 27.4 18.4 20.4 18.3 18.8 21.4 13.4 21.8 11.4 25.6 5.8z', 'M28.4 4.4 26 10.2 22 16.8 18.2 23 21.4 15.4 25 8.8z'],
  ['M37.4 3.6 36.6 8.8 35.8 9.4 34.8 13.2 33.6 14.3 31.8 18.2 30.6 18.8 25.6 25 27.8 19.2 27.8 18 30.2 13.6 30.6 12 33.6 7.4z', 'M36 6.4 34 11 30.8 16.4 27.8 21.4 30.4 15.2 33.2 9.8z'],
];
export const CLAW = `<svg class="inf-claw" viewBox="-1 -1 41 30" role="img" aria-label="Cào"><g class="edge">${TEARS.map(([a]) => `<path d="${a}"/>`).join('')}</g><g fill="currentColor">${TEARS.map(([a]) => `<path d="${a}"/>`).join('')}<path d="M3.4 24.4l1.5.5-.7 1.7-1.5-.7z"/><path d="M36.4 1.2l1.4-1 .3 1.5-1.2.7z"/><path d="M23.6 26.4l1.4.4-.8 1.3-1.1-.5z"/></g><g class="core">${TEARS.map(([, b]) => `<path d="${b}"/>`).join('')}</g></svg>`;
/** Vệt chém cong hai lớp: quầng mờ và lưỡi sáng nhọn hai đầu. */
const SLASH = '<g class="arc"><path class="glow" d="M1.6 23.6C16 25.4 32.6 17.6 38.8 1.4 38 19.4 20.4 32 1.6 23.6z"/><path d="M4 23.9C17.4 24.6 32 17 37.6 4.4 34.8 18.6 19.4 28.4 4 23.9z"/><path class="core" d="M9 24.3C20 23.8 31.2 17.4 36 8 31.8 18.6 20.4 26 9 24.3z"/></g>';
/** Vũ khí của Hero vẽ chéo từ chuôi (dưới trái) lên mũi (trên phải); `.lit` là mặt lưỡi bắt sáng, `.grip` là chuôi. */
const GREATSWORD = '<path class="edge" d="M38.6-.4 32.8.8 13.2 17l4.6 5.2L36.2 5z"/><path fill="currentColor" d="M37.6.6 33.2 1.6 14 17.4l1.9 2.1z"/><path class="lit" d="M37.6.6 35.6 4.7 18.2 21.2l-2.3-1.7z"/><path class="edge" d="M8.8 14.4l2.4-1.4 10.4 11.4-1.4 2.6-2.6-.6-9-9.8z"/><path fill="currentColor" d="M9.8 14.8l1.2-.6 9.2 10-.6 1.4-1.4-.3-8.1-8.9z"/><path class="grip" d="M12.4 20.2l2.2 2.4-7 5.8-2.2-2.4z"/><path fill="currentColor" d="M5.6 25l3 3.3-1.9 1.5-2.8-.2-.4-2.8z"/>';
const SABER = '<path class="edge" d="M38.4-.2C32 .6 19.4 8.4 11.8 18.8l3.6 3.4C25.6 16 35.6 8 38.4-.2z"/><path fill="currentColor" d="M37 1C31 2.4 19.8 9.6 12.8 18.8l1.4 1.3C21.4 12 29.6 5.8 37 1z"/><path class="lit" d="M37 1c-7.4 4.8-15.6 11-22.8 19.1l1.4 1.2C24.6 15.6 33.6 8.6 37 1z"/><path class="edge" d="M8.6 16.6l1.8-1.6 7.8 8-1.6 1.8z"/><path fill="currentColor" d="M9.6 16.6l.9-.7 6.8 7-.8.9z"/><path class="grip" d="M11 19.4l2.4 2.4-5.6 6.4-3-2.6z"/>';
const THUNDER_AXE = '<path class="grip" d="M32.4 1.8l2 1.8L8 29.6l-2.1-1.9z"/><path class="edge" d="M31 5.4l8-2.6c2.6 7-1.4 15-9.6 17.6l-5-8z"/><path fill="currentColor" d="M31.4 6.6l7-2.6c1.8 6-1.6 12.6-8.6 15.2l-4-6.6z"/><path class="lit" d="M36.6 4.7l1.8-.7c1.8 6-1.6 12.6-8.6 15.2l-.8-1.4c5.8-2.6 8.6-7.6 7.6-13.1z"/>';
const pair = (d: string) => `<g transform="matrix(-1 0 0 1 40 0)">${d}</g>${d}`;
const swordSvg = (hero: HeroId, name: string, d: string) => `<svg class="inf-sword ${hero}" viewBox="0 -1 40 32" role="img" aria-label="${name}">${d}</svg>`;
/** Hero chém: Hộ Vệ một đại kiếm kèm vệt chém, Song Đao hai lưỡi cong bắt chéo, Lôi Kích hai rìu bắt chéo có tia sét. */
const SWORDS: Record<HeroId, string> = {
  guardian: swordSvg('guardian', 'Đại kiếm', SLASH + GREATSWORD),
  blade: swordSvg('blade', 'Song đao', pair(SABER)),
  thunder: swordSvg('thunder', 'Song rìu', `${pair(THUNDER_AXE)}<path class="spark" d="M21.8-1.4 16.4 7.6l3.2-.4L17.4 14l6.4-8.6-3.2.4z"/>`),
};
/** Vệt chém riêng của từng Hero ở tâm ngắm khi chém trúng: đại kiếm một vệt, song đao hai vệt chéo, song rìu hai vệt kèm tia sét. */
const CUTS: Record<HeroId, string> = {
  guardian: SLASH,
  blade: pair(SLASH),
  thunder: `${pair(SLASH)}<path class="bolt" d="M22.6-.6 14.6 14.4l4.8-.6-3.4 15 10.2-18.6-5 .8z"/>`,
};
/** Biểu tượng vũ khí của Hero cho bảng hạ gục. */
export const heroIcon = (hero: HeroId) => SWORDS[hero];
/** Icon nhỏ trên đầu từng người khi nhìn bằng mắt Quái Trùm: đầu và vai người, mũi nhọn chỉ xuống. */
const PREY = '<svg viewBox="0 0 20 24" aria-label="Chiến Binh"><path class="rim" d="M10 1a4.6 4.6 0 0 1 3 8.1c3 1 5 3.5 5 6.9H12.6L10 22l-2.6-6H2c0-3.4 2-5.9 5-6.9A4.6 4.6 0 0 1 10 1z"/></svg>';
/** Cỡ icon theo khoảng cách: tới `near` mét giữ nguyên cỡ, xa hơn nhỏ dần, không nhỏ hơn `min` lần để còn thấy. */
const PREY_SIZE = { near: 10, min: 0.55 };
export const preySize = (dist: number) => Math.max(PREY_SIZE.min, Math.min(1, PREY_SIZE.near / Math.max(dist, 0.01)));
const _v = new Vector3();
const esc = (t: string) => t.replace(/[&<>"]/g, '');
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const secs = (x: number) => Math.max(0, Math.ceil(x));
const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
/** Tên phím thật người chơi đang gán. */
const key = (id: 'use' | 'lastWeapon' | 'buy') => `<kbd>${esc(keybinds.label(id))}</kbd>`;
/** Biển tên Quái Trùm (người dùng 2026-12-25): đầu lâu sừng quỷ mắt rực, chữ như máu, hai vệt cào hai bên. */
const TEAR = '<path d="M0 4.5C6 1.6 13 1 22 2.6 14 3.6 7 4.6 0 4.5zM4 10C10 7 17 6.6 26 8.4 18 9.4 11 10.4 4 10zM1 15.6C7 12.8 13 12.4 21 14 14 15 7 16 1 15.6z"/>';
const BOSS = `<div class="inf-boss"><svg viewBox="0 0 64 44" aria-hidden="true"><path class="horn" d="M20 21C9 19 3 11 5 0c3 7 8 10.5 18 11zM44 21c11-2 17-10 15-21-3 7-8 10.5-18 11z"/><path class="bone" d="M32 7c-9 0-15 5.5-15 14 0 4 1.5 7 4 9l-.5 4.5 4 1L25.5 40l3-1.5L30 42h4l1.5-3.5 3 1.5 1-4.5 4-1-.5-4.5c2.5-2 4-5 4-9 0-8.5-6-14-15-14z"/><path class="pit" d="M20.5 19l9 4.5c-.5 4-3 5.5-5.5 5-3-.5-4-4-3.5-9.5zM43.5 19l-9 4.5c.5 4 3 5.5 5.5 5 3-.5 4-4 3.5-9.5zM32 27l2.5 4.5h-5zM27 34.5h1.200V39H27zM31.400 34.5h1.200v5h-1.200zM35.800 34.5H37V39h-1.200z"/><path class="eye" d="M22.5 22.200l5.5 2.600c-1 2-4.700 2-5.5-2.600zM41.5 22.200L36 24.800c1 2 4.700 2 5.5-2.600z"/></svg><p><svg class="tear" viewBox="0 0 26 17" aria-hidden="true">${TEAR}</svg><b>QUÁI TRÙM</b><svg class="tear r" viewBox="0 0 26 17" aria-hidden="true">${TEAR}</svg></p></div>`;
/** Biển tên Chiến Giáp (người dùng 2026-12-26), cùng cỡ với biển Quái Trùm: mũ giáp mào lửa, hai kiếm bắt chéo, chữ vàng. */
const ARMOR = '<div class="inf-boss armor"><svg viewBox="0 0 64 44" aria-hidden="true"><path class="sword" d="M4 1l5 1.500 38 31 4-1 1.500 2-4 3 5 4-2.500 2.500-5-4-3 3.500-2-1.500 1-4.500L5 6zM60 1l-5 1.500-38 31-4-1-1.500 2 4 3-5 4 2.500 2.500 5-4 3 3.500 2-1.500-1-4.500L59 6z"/><path class="crest" d="M32 0c5 3 7 7 6.500 12h-13C25 7 27 3 32 0z"/><path class="helm" d="M32 7c-9 0-14 6-14 14v11l8 9h12l8-9V21c0-8-5-14-14-14z"/><path class="slit" d="M21 21l9.500 3.500V38h3V24.500L43 21v5.500l-7 2.500h-8l-7-2.500z"/><path class="look" d="M22.500 23.500l6 2.300-.5 1.700-5.500-2zM41.500 23.500l-6 2.300.5 1.700 5.500-2z"/></svg><p><b>CHIẾN GIÁP</b></p></div>';
/** Một dấu nổi trên màn hình; `pin`: ra ngoài khung nhìn thì ẩn thay vì kẹp vào mép. */
interface Mark { x: number; y: number; z: number; html: string; cls: string; pin: boolean; /** Tỉ lệ phóng (bỏ trống = 1). */ k?: number }

/** Huy hiệu cấp quái vật (ảnh Đột Kích người dùng gửi 2026-12-25): lục giác viền thép, dấu độc bên trong. */
const HEX = `<svg viewBox="-20 -18 40 36" aria-hidden="true"><path class="rim" d="M-19 0L-9.5-16.5H9.5L19 0L9.5 16.5H-9.5Z"/><path class="well" d="M-14.6 0L-7.3-12.6H7.3L14.6 0L7.3 12.6H-7.3Z"/><g class="bio">${[0, 120, 240].map((a) => `<path transform="rotate(${a})" d="M-2.5-9.4A4.5 4.5 0 1 0 2.5-9.4"/>`).join('')}<circle r="1.7"/></g></svg>`;

export class InfectionHud {
  panel: InfPanel | null = null;
  /** Bớt rung, chớp, sương màn hình (tuỳ chọn trong Cài đặt › Hình ảnh). */
  reduced = false;
  onAct: (a: InfAction, v: unknown) => void = () => {};
  private root = document.createElement('div');
  private q = <T extends HTMLElement = HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
  private cursor = document.getElementById('vcursor')!;
  private cx = 0;
  private cy = 0;
  private hovered: HTMLElement | null = null;
  /** Nhóm đang mở trong cửa hàng; -1: đang ở bảng 7 nhóm. */
  private tab = -1;
  private wheelAt = -1e9;
  private cache = new Map<string, string>();
  private noteLeft = 0;
  /** Hồi máu của zombie đang xem: mốc nhịp trước, còn hiện chữ ngắt hồi tới lúc nào. */
  private mend = { id: -1, at: 0, brokenUntil: 0 };
  private openedDead = false;
  private openedTurning = false;
  private m: InfectionMode | null = null;
  private p: Character | null = null;

  constructor(parent: HTMLElement) {
    this.root.id = 'inf-hud';
    this.root.className = 'hidden';
    this.root.innerHTML = '<div class="inf-scratch"></div><div class="inf-cut"></div><div class="inf-top"></div><div class="inf-count"></div><div class="inf-note"></div><div class="inf-rage"></div><div class="inf-line"></div><div class="inf-lv"></div><div class="inf-me"></div><div class="inf-paw"></div><div class="inf-marks"></div><div class="inf-alert"></div><div class="inf-morph"></div>'
      + '<div class="inf-hint"></div><div class="inf-board hidden"></div><div class="inf-panel hidden"></div>';
    parent.insertBefore(this.root, this.cursor.parentElement === parent ? this.cursor : null);
    this.root.addEventListener('click', (e) => { e.stopPropagation(); this.press(this.target(e.target as HTMLElement)); });
    this.root.addEventListener('mouseover', (e) => this.hover(this.target(e.target as HTMLElement)));
    window.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
  }

  show(on: boolean) {
    this.root.classList.toggle('hidden', !on);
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
  /** Phím B: cửa hàng lúc chuẩn bị (đang xem một nhóm súng thì lùi về 7 nhóm), bảng chọn chủng khi đã là quái vật. */
  toggle(m: InfectionMode, p: Character) {
    if (this.back()) return;
    if (this.panel) { this.close(); return; }
    this.open(m.rules.phase === 'prep' ? 'shop' : 'class', m, p);
  }
  /** Từ danh sách súng lùi về 7 nhóm. false: không có gì để lùi. */
  back(): boolean {
    if (this.panel !== 'shop' || this.tab < 0) return false;
    this.setTab(-1);
    return true;
  }
  open(panel: InfPanel, m: InfectionMode, p: Character) {
    if (!this.allowed(panel, m, p) || this.panel === panel) return;
    this.panel = panel;
    this.m = m;
    this.p = p;
    this.openedDead = m.role(p) === 'respawning';
    this.openedTurning = m.turning(p);
    this.tab = -1;
    this.q('.inf-panel').classList.remove('hidden');
    this.q('.inf-hint').textContent = '';
    this.cursor.classList.remove('hidden');
    this.cx = innerWidth / 2;
    this.cy = innerHeight / 2;
    this.draw();
    this.moveCursor(0, 0, !!document.pointerLockElement);
  }
  /** unlocked: đóng bằng Esc nên trình duyệt đã nhả chuột → nhắc click để chơi tiếp. */
  close(unlocked = false) {
    if (this.panel) this.cursor.classList.add('hidden');
    this.panel = null;
    this.hovered = null;
    this.q('.inf-panel').classList.add('hidden');
    this.q('.inf-hint').textContent = unlocked ? 'Click vào màn hình để điều khiển' : '';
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
    this.html('.inf-panel', this.panel === 'shop' ? this.shopHtml(m, p) : this.panel === 'class' ? this.classHtml(m, p) : this.heroHtml(m));
    const t = this.root.querySelector('.inf-left');
    if (t) t.textContent = String(secs(this.panel === 'shop' ? m.rules.timeLeft : (m.turning(p) ? m.slot(p).turnUntil : m.slot(p).respawnAt) - m.rules.time));
    // Vẽ lại bảng thì thẻ đang rê bị thay: gắn lại dấu rê
    if (this.hovered && !this.hovered.isConnected) { this.hovered = null; if (document.pointerLockElement) this.moveCursor(0, 0); }
  }

  private owned(p: Character, id: WeaponId) { return id === 'dao' || p.slots.primary?.def.id === id || p.slots.secondary?.def.id === id || p.grenades.some((g) => g === id); }

  private shopHtml(_m: InfectionMode, p: Character) {
    const img = (id: WeaponId) => { const u = colorIconUrl(id); return u ? `<img alt="" src="${u}">` : ''; }, n = (i: number) => (i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : '');
    const has = (l: readonly WeaponId[]) => l.find((id) => this.owned(p, id)), t = this.tab, nades = t === TABS.length - 1;
    const cards = t < 0
      ? TABS.map((g, i) => { const own = has(SHOP_ITEMS[i]); return `<button data-tab="${i}" class="${own ? 'on' : ''}">${n(i)}${img(own ?? SHOP_ITEMS[i][0])}<span>${g.name}</span>${own ? `<small>${i === TABS.length - 1 ? `Đang mang ${p.grenades.length} quả` : WEAPONS[own].name}</small>` : ''}</button>`; })
      : SHOP_ITEMS[t].map((id, i) => { const own = this.owned(p, id); return `<button data-item="${id}" class="${own ? 'on' : ''}">${n(i)}${img(id)}<span>${WEAPONS[id].name}</span>${own ? `<small>${nades ? `Mang ${p.grenades.filter((x) => x === id).length}/${INFECTION.grenadePerType}` : 'Đang mang'}</small>` : ''}</button>`; });
    const carry = [p.slots.primary?.def.id, p.slots.secondary?.def.id, ...p.grenades].filter((x) => !!x).map((id) => WEAPONS[id as WeaponId].name).join(', ');
    return `<header><b>${t < 0 ? 'CHỌN NHÓM SÚNG' : TABS[t].name.toUpperCase()}</b><span>Miễn phí, đóng sau <b class="inf-left"></b> giây</span></header>`
      + `<div class="inf-guns" style="--n:${Math.min(5, cards.length > 5 ? Math.ceil(cards.length / 2) : cards.length)}">${cards.join('')}</div>`
      + `<footer>${t < 0 ? '' : '<button data-back="1">Quay lại 7 nhóm</button>'}<span>${nades ? `Đang mang ${p.grenades.length}/${INFECTION.grenadeSlots} quả, mỗi loại tối đa ${INFECTION.grenadePerType}. Đủ ${INFECTION.grenadePerType} thì bấm nữa để bỏ` : `Đang mang: ${carry}`}</span><span>${key('buy')}${t < 0 ? 'đóng' : 'hoặc chuột phải: quay lại'}</span></footer>`;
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

  private target(el: HTMLElement | null) { return el?.closest<HTMLElement>('#inf-hud .inf-panel button') ?? null; }
  private hover(el: HTMLElement | null) {
    if (el === this.hovered) return;
    this.hovered?.classList.remove('hover');
    el?.classList.add('hover');
    this.hovered = el;
  }
  private setTab(i: number) { this.tab = i; this.draw(); }
  moveCursor(dx: number, dy: number, locked = true) {
    this.cx = Math.max(0, Math.min(innerWidth - 2, this.cx + dx));
    this.cy = Math.max(0, Math.min(innerHeight - 2, this.cy + dy));
    this.cursor.style.display = locked ? '' : 'none';
    if (!locked) return;
    this.cursor.style.transform = `translate(${this.cx}px, ${this.cy}px)`;
    this.hover(this.target(document.elementFromPoint(this.cx, this.cy) as HTMLElement | null));
  }
  clickVirtual() { this.press(this.hovered); }
  /** Lăn chuột khi đang xem một nhóm: đổi loại súng, lăn xuống là loại kế (người dùng 2026-12-25). */
  private wheel(e: WheelEvent) {
    if (this.panel !== 'shop' || this.tab < 0 || !e.deltaY) return;
    e.preventDefault();
    if (e.timeStamp - this.wheelAt < WHEEL_GAP) return;   // bàn di chuột bắn nhiều sự kiện cho một lần vuốt
    this.wheelAt = e.timeStamp;
    this.setTab((this.tab + (e.deltaY > 0 ? 1 : TABS.length - 1)) % TABS.length);
  }
  /** Lấy một món. Súng thì về lại 7 nhóm để chọn tiếp; lựu đạn ở lại để lấy đủ số quả. */
  private take(id: WeaponId) {
    this.onAct('equip', id);
    if (WEAPONS[id].kind === 'grenade') this.draw(); else this.setTab(-1);
  }
  /** Phím số: nhóm súng, rồi món trong nhóm (lấy luôn) / chủng / Hero. */
  digit(n: number) {
    if (this.panel === 'shop') { if (this.tab < 0) { if (TABS[n - 1]) this.setTab(n - 1); } else { const id = SHOP_ITEMS[this.tab][n - 1]; if (id) this.take(id); } }
    else if (this.panel === 'class') { if (PICKABLE[n - 1]) this.chooseClass(PICKABLE[n - 1]); }
    else if (this.panel === 'hero') this.chooseHero(n);
  }
  private chooseClass(id: ZombieId) { const m = this.m!, p = this.p!; if (m.role(p) !== 'human' && m.rules.seats(id, p.id) >= m.rules.seatLimit(id)) { this.note(`${ZOMBIES[id].name} đã đủ người`, 'Chọn quái vật khác', 1.8, 'warn'); return; } const now = this.openedTurning; this.onAct('class', id); if (!now) this.note(`Quái vật kế tiếp: ${ZOMBIES[id].name}`, '', 1.8); this.close(); }
  private chooseHero(n: number) {
    const id = HERO_LIST[n - 1];
    if (!id) return;
    this.onAct('hero', id);
    this.close();
  }
  private press(el: HTMLElement | null) {
    if (!el || !this.panel || (el as HTMLButtonElement).disabled) return;
    const d = el.dataset;
    if (d.tab !== undefined) this.setTab(Number(d.tab));
    else if (d.item) this.take(d.item as WeaponId);
    else if (d.back) this.back();
    else if (d.cls) this.chooseClass(d.cls as ZombieId);
    else if (d.hero) this.chooseHero(HERO_LIST.indexOf(d.hero as HeroId) + 1);
    else if (d.keep) { this.close(); this.note('GIỮ SÚNG', `Bấm ${esc(keybinds.label('use'))} khi nào muốn biến thành Chiến Giáp`, 2); }
    if (this.panel) this.draw();
  }

  /** Số đếm lùi trước lúc bùng dịch (giọng đọc ở game.ts); 0: ẩn. */
  count(n: number) { this.html('.inf-count', n > 0 ? `<span>Quái vật xuất hiện sau</span><b class="${n <= 5 ? 'hot' : ''}">${n}</b>` : ''); }

  // ───────── Thông báo ─────────

  private note(title: string, sub = '', seconds = 3, cls = '') {
    const el = this.q('.inf-note');
    el.className = `inf-note on ${cls}`;
    el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    this.noteLeft = seconds;
  }

  event(e: InfEvent, m: InfectionMode, p: Character) {
    const s = m.slot(p), name = (id: number | null) => { const c = m.char(id); return c ? (c === p ? 'Bạn' : esc(c.name)) : ''; };
    switch (e.t) {
      case 'prep': this.note(`VÒNG ${e.round} / ${m.rules.rounds}`, `Chuẩn bị ${INFECTION.prepSeconds} giây. Bấm B để chọn vũ khí`, 5); break;
      case 'selected':
        if (e.zombies.includes(p.id) && e.boss !== p.id) { this.close(); this.open('class', m, p); }
        else if (e.boss === p.id) this.note('BẠN LÀ QUÁI TRÙM', `Cào hai lần để lây Chiến Binh còn huyết thanh. ${esc(keybinds.label('use'))}: ${ZOMBIES.boss.skill}`, 5, 'bad');
        else this.note('DỊCH BÙNG PHÁT', `${name(e.boss)} là Quái Trùm. Quái vật nhấp nháy đỏ: dùng dao kết liễu để nó không hồi sinh`, 5, 'bad');
        break;
      case 'serum':
        if (e.id === p.id) { if (e.how !== 'parasite') this.scratch(); this.note('MẤT HUYẾT THANH', e.how === 'parasite' ? 'Đã chặn bom ký sinh. Trúng thêm một đòn là bị nhiễm' : 'Trúng thêm một đòn là bị nhiễm', 2.5, 'warn'); }
        else if (e.by === p.id) this.note('Đã phá huyết thanh', name(e.id), 1.5);
        break;
      case 'infected':
        if (e.id === p.id) { this.scratch(); this.morph(MORPH.infect, false); this.close(); this.q('.inf-note').classList.remove('on'); this.open('class', m, p); }
        else if (e.by === p.id) this.note(`Đã lây ${name(e.id)}`, `${s.infections} Chiến Binh trong vòng này`, 1.8);
        break;
      case 'mark':
        if (e.id === p.id) this.note('DÍNH KÝ SINH', 'Nhờ đồng đội bắn vào bọng sáng trên người, hoặc tự gỡ', 3, 'bad');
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

  /** Vệt cào hiện thoáng trên màn hình khi người chơi trúng vuốt. Tắt khi bật Giảm hiệu ứng. */
  /** Chính mình biến hình: màn hình loé màu của hình mới, gân toả từ mép vào. */
  private morph(color: number, hero: boolean) {
    const el = this.q('.inf-morph');
    el.innerHTML = `<i class="${hero ? 'hero' : 'zombie'}${this.reduced ? ' calm' : ''}" style="--m:#${color.toString(16).padStart(6, '0')}"></i>`;   // dựng lại để chạy từ đầu
  }
  private scratch() {
    if (this.reduced) return;
    const el = this.q('.inf-scratch');
    el.innerHTML = CLAW;   // dựng lại để hoạt ảnh chạy từ đầu
  }

  /** Người chơi là Hero vừa chém trúng: vệt chém loé ở tâm ngắm, hạ được thì to và có kiếm. */
  heroHit(hero: HeroId, dead: boolean) {
    this.q('.inf-cut').innerHTML = `<div class="${hero}${dead ? ' dead' : ''}">${dead ? SWORDS[hero] : swordSvg(hero, 'Chém trúng', CUTS[hero])}</div>`;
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

  update(m: InfectionMode, p: Character, view: Character, camera: PerspectiveCamera, tabDown: boolean, title: string, dt: number) {
    const r = m.rules, s = m.slot(view), me = m.slot(p);
    if (this.noteLeft > 0 && (this.noteLeft -= dt) <= 0) this.q('.inf-note').classList.remove('on');
    document.body.classList.toggle('inf-melee', s.role !== 'human');
    this.html('.inf-top', this.topHtml(r, me.score, `${r.ranking().indexOf(p.id) + 1}`));
    this.html('.inf-me', this.meHtml(m, view, s));
    this.html('.inf-line', this.lineHtml(m, view, s));
    this.html('.inf-lv', this.levelHtml(m, view, s));
    this.html('.inf-paw', this.clawHtml(m, view, s));
    this.html('.inf-rage', r.combat && view.alive && s.role === 'human' ? this.rageHtml(m, me.offer && view === p) : '');
    this.html('.inf-alert', view.alive && r.combat ? this.alertHtml(m, view, s) : '');
    this.marks(m, view, s, camera);
    const board = this.q('.inf-board');
    board.classList.toggle('hidden', !tabDown);
    if (tabDown) this.html('.inf-board', `<header><b>${esc(title)}</b><span>Vòng ${r.round}/${r.rounds} · Chiến Binh thắng ${r.roundWins.human} · Quái vật thắng ${r.roundWins.zombie}</span></header>${this.table(m, r.ranking(), true)}`);
  }

  /** Thanh năng lượng: mỗi người hoá zombie sáng một vạch và súng đau thêm; đầy thì bấm E chọn Hero. Chỉ phe Người thấy, thành zombie thì mất. */
  private rageHtml(m: InfectionMode, ready: boolean) {
    const { now, full } = m.rules.charge, buff = Math.round((m.rules.gunBuff - 1) * 100);
    const bar = Array.from({ length: full }, (_, i) => `<i class="${i < now ? 'on' : ''}${i === now - 1 ? ' last' : ''}"></i>`).join('');
    const face = creaturePortraitUrl('guardian');   // hình Hero ở cuối thanh: đầy thì sáng lên
    const top = ready ? `<strong>${key('use')}BIẾN HÌNH CHIẾN GIÁP</strong>` : `<span>Sát thương súng <b>+${buff}%</b></span><span>Đã hoá quái vật <b>${now}</b>/${full}</span>`;
    return `<div class="${ready ? 'full' : ''}"><div class="col"><header>${top}</header><div class="bar">${bar}</div></div>${face ? `<img src="${face}" alt="">` : ''}</div>`;
  }

  /** Trên thanh có ảnh nhân vật (người dùng 2026-12-25): huyết thanh bên trái ảnh, sát thương dồn điểm bên phải. Chỉ phe Người. */
  private lineHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!c.alive || s.role !== 'human') return '';
    return `<div class="inf-serum${s.serum ? '' : ' lost'}">${SERUM}<span>${s.serum ? 'Có huyết thanh' : 'Mất huyết thanh'}</span></div>`
      + (SCORE.damagePer && m.rules.combat ? `<div class="inf-gauge"><span>Sát thương ${num(s.damageLeft)}/${num(SCORE.damagePer)}</span><i><b style="width:${Math.floor((s.damageLeft / SCORE.damagePer) * 50) * 2}%"></b></i></div>` : '');
  }

  private meHtml(m: InfectionMode, c: Character, s: InfSlot) {
    const t = m.rules.time;
    const skill = (id: 'use' | 'lastWeapon', name: string, ready: number, active: number) => {
      const wait = ready - t, on = active > t;
      return `<div class="inf-skill${on ? ' active' : wait > 0 ? ' wait' : ''}">${key(id)}<span>${name}</span>${wait > 0 ? `<b>${secs(wait)}</b>` : ''}</div>`;
    };
    if (!c.alive) return '';
    if (s.role === 'human') {
      const next = m.rules.nextSupply, soon = next !== null && next <= SUPPLY.warn && next > 0;
      return (soon ? `<div class="inf-serum soon">Hòm đạn sau ${secs(next!)} giây</div>` : '');
    }
    if (s.role === 'hero') { const h = HEROES[s.hero!]; return `<div class="inf-cls hero">${h.name}${s.solo ? ` · +${Math.round((V42.M8.hp - 1) * 100)}% máu` : ''}${m.rules.hasted(c.id) ? ' · Đang tăng tốc' : ''}</div>${skill('use', h.e.name, s.readyE, s.activeE)}${skill('lastWeapon', h.q.name, s.readyQ, s.activeQ)}`; }
    if (s.role !== 'zombie' || m.turning(c)) return '';
    return this.mendHtml(m, c, s);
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

  /** Góc phải dưới của quái vật (người dùng 2026-12-25): hai bàn tay nằm ngang của chính chủng đó thay icon vũ khí, phía trên là kỹ năng và mô tả để người chơi nhớ. */
  private clawHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (!c.alive || s.role !== 'zombie' || m.turning(c)) return '';
    const z = ZOMBIES[s.cls], wait = s.readyE - m.rules.time, on = s.activeE > m.rules.time, hand = creatureHandUrl(s.cls);
    return `<div class="card${on ? ' active' : wait > 0 ? ' wait' : ''}"><header>${key('use')}<b>${z.skill}</b><em>${on ? 'Đang dùng' : wait > 0 ? `${secs(wait)} giây` : 'Sẵn sàng'}</em></header><p>${z.tip.replace('Giữ E', `Giữ ${esc(keybinds.label('use'))}`)}</p></div>`
      + `<div class="hand" style="--z:${hex(z.look.glow)}"><b>${z.name}</b>${hand ? `<img src="${hand}" alt="Vuốt ${z.name}">` : ''}${m.finishable(c) ? '<small>Sắp chết: tránh dao</small>' : ''}</div>`;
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
  private topHtml(r: InfectionMode['rules'], score: number, rank: string) {
    const t = Math.max(0, Math.ceil(r.timeLeft)), alive = r.survivors, infected = r.infectedLeft;
    // Mỗi chấm là một người chơi đang có trong phe; không vẽ chấm trống (người dùng 2026-12-26)
    const dots = (n: number) => '<i></i>'.repeat(n);
    const { human, zombie } = r.roundWins;
    return `<div class="bar"><div class="human"><span>Chiến Binh</span><b title="Số vòng Chiến Binh thắng">${human}</b></div><div class="round" title="Vòng">${r.round}/${r.rounds}</div><div class="zombie"><b title="Số vòng quái vật thắng">${zombie}</b><span>Quái vật</span></div></div>`
      + `<div class="under"><div class="human" title="Số Chiến Binh trong vòng"><span>${dots(alive)}</span><b>${alive}</b></div><time${r.phase === 'active' && t <= 10 ? ' class="low"' : ''}>${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}</time><div class="zombie" title="Số quái vật trong vòng"><b>${infected}</b><span>${dots(infected)}</span></div></div>`
      + `<div class="mine">Điểm <b>${score}</b> · Hạng <b>${rank}</b>${r.stalled ? ' · <b>Dịch bệnh bùng phát: kỹ năng Zombie hồi nhanh hơn</b>' : ''}</div>`;
  }

  /** Cảnh báo giữa màn hình: dấu ký sinh trên mình, vùng sắp nổ và hướng thoát. */
  private alertHtml(m: InfectionMode, c: Character, s: InfSlot) {
    if (m.marked(c)) {
      const left = s.markUntil - m.rules.time, held = s.selfHeld / PARASITE.selfSeconds;
      return `<div class="mark"><b>${left.toFixed(1)}</b><span>KÝ SINH · đồng đội đã bắn ${s.markHits}/${PARASITE.hits}</span><span>${held > 0 ? `Đang gỡ ${Math.round(held * 100)}%` : `Giữ ${key('use')}${PARASITE.selfSeconds} giây để tự gỡ`}</span><i><em style="width:${Math.round(held * 100)}%"></em></i></div>`;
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
  private marks(m: InfectionMode, view: Character, s: InfSlot, camera: PerspectiveCamera) {
    const box = this.q('.inf-marks'), list: Mark[] = [], far = (x: number, z: number) => Math.hypot(x - view.pos.x, z - view.pos.z);
    if (s.role === 'human' && view.alive) {
      if (!SUPPLY.warn || m.needsAmmo(view)) for (const b of m.rules.supplies.filter((x) => m.rules.canTake(view.id, x.id)).sort((p, q) => far(p.x, p.z) - far(q.x, q.z)).slice(0, SUPPLY.nearest)) list.push({ x: b.x, y: b.y + 1.1, z: b.z, html: `Đạn ${Math.round(far(b.x, b.z))} m`, cls: '', pin: false });
      for (const c of m.g.chars) if (c !== view && c.alive && m.marked(c)) { const q = m.slot(c); list.push({ x: c.pos.x, y: c.pos.y + 2.15, z: c.pos.z, html: `CỨU ${secs(q.markUntil - m.rules.time)} · ${q.markHits}/${PARASITE.hits}`, cls: 'rescue', pin: false }); }
    }
    for (const c of m.g.chars) if (c !== view && c.alive && m.isZombie(c) && m.slot(c).boss) list.push({ x: c.pos.x, y: c.pos.y + 1.8 * c.hitScale[1] + 0.42, z: c.pos.z, html: BOSS, cls: 'boss', pin: true });
    // Chiến Giáp: biển tên như Quái Trùm, cả hai phe thấy ở mọi khoảng cách, xuyên tường (người dùng 2026-12-26)
    for (const c of m.g.chars) if (c !== view && c.alive && m.isHero(c)) list.push({ x: c.pos.x, y: c.pos.y + 1.8 * c.hitScale[1] + 0.42, z: c.pos.z, html: ARMOR, cls: 'boss', pin: true });
    // Quái Trùm: icon nhỏ trên đầu mọi người còn sống, thấy qua tường (người dùng 2026-12-25, như Đột Kích)
    for (const c of m.g.chars) if (m.bossSees(view, c) && !m.isHero(c)) list.push({ x: c.pos.x, y: c.pos.y + 1.8 * c.hitScale[1] + 0.32, z: c.pos.z, html: PREY, cls: 'prey', pin: true, k: preySize(Math.hypot(c.pos.x - camera.position.x, c.pos.y - camera.position.y, c.pos.z - camera.position.z)) });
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
      el.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - y) / 2 * innerHeight).toFixed(1)}px)`;
      el.style.scale = b.k ? b.k.toFixed(2) : '';
      if (el.className !== b.cls) el.className = b.cls;
      if (el.dataset.t !== b.html) { el.dataset.t = b.html; el.innerHTML = b.html; }
    }
  }

  roleLabel(m: InfectionMode, p: Character) {
    const s = m.slot(p);
    return s.role === 'human' ? 'Chiến Binh' : s.role === 'hero' ? `Chiến Giáp ${HEROES[s.hero!].name}` : s.role === 'eliminated' ? (s.hero ? 'Chiến Binh · Đã bị loại' : 'Đã bị loại') : (s.cls === 'boss' ? ZOMBIES.boss.name : `Quái vật ${ZOMBIES[s.cls].name}`);
  }
  spectateText(m: InfectionMode, p: Character, view: Character) {
    const s = m.slot(p);
    if (s.role === 'respawning') return `Hồi sinh sau ${secs(s.respawnAt - m.rules.time)} giây${s.boss ? '' : ` · ${esc(keybinds.label('buy'))}: đổi chủng`}`;
    if (m.turning(p)) return `${ZOMBIES[s.cls].name}, bắt đầu sau ${secs(s.turnUntil - m.rules.time)} giây · ${esc(keybinds.label('buy'))}: đổi chủng`;
    if (s.role === 'eliminated') return view === p ? `${s.hero ? 'Chiến Giáp của bạn đã ngã' : 'Bạn đã bị kết liễu'}, chờ vòng sau` : `Đang xem ${esc(view.name)} · Click để đổi người`;
    return p.alive && p.isSpawnProtected(m.g.time) ? 'Đang được bảo vệ, tấn công là mất' : '';
  }

  // ───────── Bảng điểm ─────────

  private row(m: InfectionMode, id: number, rank: number, ping: boolean) {
    const c = m.char(id)!, s = m.rules.get(id);
    const role = s.role === 'human' ? 'Chiến Binh' : s.role === 'hero' ? HEROES[s.hero!].name : s.role === 'eliminated' ? (s.hero ? `${HEROES[s.hero].name} · Đã bị loại` : 'Bị loại') : s.role === 'respawning' ? 'Chờ hồi sinh' : m.rules.turning(id) ? 'Đang biến đổi' : ZOMBIES[s.cls].name;
    return `<tr class="${c.isPlayer ? 'me' : ''}${ping && !c.alive ? ' dead' : ''}"><td>${rank}</td><td>${c.isPlayer ? 'Bạn' : esc(c.name)}</td>${ping ? `<td>${role}</td>` : ''}<td>${s.stats.infected}</td><td>${s.stats.zombieKills}</td><td>${s.stats.permanent}</td><td>${s.stats.survived}</td><td>${s.stats.heroTimes}</td><td><b>${s.score}</b></td></tr>`;
  }
  private table(m: InfectionMode, order: number[], live: boolean) {
    const head = `<thead><tr><th>#</th><th>Người chơi</th>${live ? '<th>Vai</th>' : ''}<th>Lây</th><th>Hạ gục</th><th>Loại hẳn</th><th>Sống sót</th><th>Chiến Giáp</th><th>Điểm</th></tr></thead>`;
    const rows = (ids: number[]) => ids.map((id) => this.row(m, id, order.indexOf(id) + 1, live)).join('');
    if (!live) return `${head}<tbody>${rows(order)}</tbody>`;
    const zombie = (id: number) => m.rules.isZombieSide(m.rules.get(id)), humans = order.filter((id) => !zombie(id)), infected = order.filter(zombie);
    return `<table>${head}<tbody><tr class="sep human"><td colspan="9">Phe Chiến Binh · còn ${m.rules.survivors} · thắng ${m.rules.roundWins.human} vòng</td></tr>${rows(humans)}<tr class="sep zombie"><td colspan="9">Phe Quái vật · còn ${m.rules.infectedLeft} · thắng ${m.rules.roundWins.zombie} vòng</td></tr>${rows(infected)}</tbody></table>`;
  }
  endTable(m: InfectionMode, order: number[]) { return this.table(m, order, false); }
}
