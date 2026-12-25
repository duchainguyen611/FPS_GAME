/**
 * Giao diện chế độ Đại Dịch (Diem_Nong_Dai_Dich_16_Player_V4_Balanced_Bots.md mục 8, 11.2): thanh trạng thái, thông báo,
 * cửa hàng 20 giây đầu vòng, bảng chọn chủng zombie, bảng biến hình Hero, bảng điểm 16 người.
 * Chỉ vẽ và gửi yêu cầu qua {@link InfectionHud.onAct}; luật nằm ở game/infection.
 */
import { Vector3, type PerspectiveCamera } from 'three';
import type { Character } from '../game/character';
import { BUY_ITEMS } from '../game/economy';
import {
  EVOLUTION, HEROES, INFECTION, PICKABLE, ZOMBIES, type HeroId, type ZombieId,
} from '../game/infection/config';
import { fullReserve, type InfAction, type InfectionMode } from '../game/infection/mode';
import { levelFor, zombieMaxHp, type InfEvent, type InfSlot, type RoundWinner } from '../game/infection/rules';
import { WEAPONS, type WeaponDef, type WeaponId } from '../game/weapons';
import { creatureFigureUrl, creaturePortraitUrl } from '../game/portraits';
import { colorIconUrl } from '../game/weaponIcons';

/** Hai lần đổi loại súng bằng con lăn cách nhau ít nhất (mili giây). */
const WHEEL_GAP = 70;
/** Ảnh toàn thân zombie / Hero trên thẻ chọn. */
const figure = (id: ZombieId | HeroId) => { const u = creatureFigureUrl(id); return u ? `<img class="inf-fig" src="${u}" alt="">` : ''; };
export type InfPanel = 'shop' | 'class' | 'hero';

const MACHINE = new Set<WeaponId>(['m249', 'negev']);
/** 8 nhóm của cửa hàng (mục 11.2), chỉ gồm món có thật trong bảng vũ khí. */
const TABS: { name: string; has: (d: WeaponDef) => boolean }[] = [
  { name: 'Súng trường', has: (d) => d.kind === 'rifle' && !MACHINE.has(d.id) },
  { name: 'Tiểu liên', has: (d) => d.kind === 'smg' },
  { name: 'Súng săn', has: (d) => d.kind === 'shotgun' },
  { name: 'Súng ngắm', has: (d) => d.kind === 'sniper' },
  { name: 'Súng máy', has: (d) => MACHINE.has(d.id) },
  { name: 'Súng lục', has: (d) => d.kind === 'pistol' },
  { name: 'Cận chiến', has: (d) => d.kind === 'knife' },
  { name: 'Lựu đạn', has: (d) => d.kind === 'grenade' },
];
const ITEMS = TABS.map((t) => (Object.keys(WEAPONS) as WeaponId[]).filter((id) => t.has(WEAPONS[id]) && (WEAPONS[id].kind === 'knife' || BUY_ITEMS.some((b) => b.id === id))));
const WINNER: Record<RoundWinner, string> = { human: 'PHE NGƯỜI THẮNG', zombie: 'QUÁI VẬT THẮNG', draw: 'HÒA' };
const SERUM = '<svg viewBox="0 0 24 24" aria-label="Huyết thanh"><path d="M9 2h6v2h-1v5l4.6 8.6A3 3 0 0 1 16 22H8a3 3 0 0 1-2.6-4.4L10 9V4H9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 15h8l1.6 3.2A1.4 1.4 0 0 1 16.3 20H7.7a1.4 1.4 0 0 1-1.3-1.8z" fill="currentColor"/></svg>';
/** Ba vết cào chéo nhọn hai đầu (người dùng 2026-12-25). Dùng ở bảng hạ gục và vệt cào trên màn hình. */
const CLAW = '<svg class="inf-claw" viewBox="0 0 32 24" role="img" aria-label="Cào"><g fill="currentColor"><path d="M12 1C11.4 8.4 7.4 15.4.8 20.8 5 14.6 7.6 8.4 12 1z"/><path d="M21.6 0C21 9.6 15.8 18 7.4 24 12.8 16.4 16 9 21.6 0z"/><path d="M30.6 2.2C30 9.8 25.6 16.6 18.6 21.8 23.2 15.4 26 9.4 30.6 2.2z"/></g></svg>';
/** Hero chém (người dùng 2026-12-25): Hộ Vệ một đại kiếm, Song Đao hai lưỡi bắt chéo, kèm vệt chém cong. */
const SLASH = '<path class="arc" d="M3 21.5C14 21 25.4 14.6 29.6 3.4 28.8 16.6 17 25 3 21.5z"/>';
const BLADE = '<path d="M28.6 1.2l-1 4.4L12.4 18.4l-2-2.2L25 2.6z"/><path d="M8.2 14.6l5.8 6-1.4 1.2-2-2.2-4.4 3.8-1.8-2 4.4-3.8-2-1.8z"/>';
const SWORDS: Record<HeroId, string> = {
  guardian: `<svg class="inf-sword guardian" viewBox="0 0 32 25" role="img" aria-label="Đại kiếm"><g fill="currentColor">${SLASH}${BLADE}</g></svg>`,
  blade: `<svg class="inf-sword blade" viewBox="0 0 32 25" role="img" aria-label="Song đao"><g fill="currentColor">${BLADE}<g transform="matrix(-1 0 0 1 32 0)">${BLADE}</g></g></svg>`,
};
/** Biểu tượng vũ khí của Hero cho bảng hạ gục. */
export const heroIcon = (hero: HeroId) => SWORDS[hero];
const _v = new Vector3();
const esc = (t: string) => t.replace(/[&<>"]/g, '');
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const secs = (x: number) => Math.max(0, Math.ceil(x));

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
  private tab = 0;
  private wheelAt = -1e9;
  private pick: WeaponId = 'm4a4';
  private cache = new Map<string, string>();
  private noteLeft = 0;
  private openedDead = false;
  private openedTurning = false;
  private m: InfectionMode | null = null;
  private p: Character | null = null;

  constructor(parent: HTMLElement) {
    this.root.id = 'inf-hud';
    this.root.className = 'hidden';
    this.root.innerHTML = '<div class="inf-scratch"></div><div class="inf-cut"></div><div class="inf-top"></div><div class="inf-note"></div><div class="inf-rage"></div><div class="inf-me"></div><div class="inf-marks"></div>'
      + '<div class="inf-hint"></div><div class="inf-board hidden"></div><div class="inf-panel hidden"></div>';
    parent.insertBefore(this.root, this.cursor.parentElement === parent ? this.cursor : null);
    this.root.addEventListener('click', (e) => { e.stopPropagation(); this.press(this.target(e.target as HTMLElement)); });
    this.root.addEventListener('mouseover', (e) => this.hover(this.target(e.target as HTMLElement), e.timeStamp - this.wheelAt > 250));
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
        : r.phase === 'active' && !s.boss && s.role !== 'eliminated' && s.role !== 'hero';
  }
  /** Phím B: cửa hàng lúc chuẩn bị, bảng chọn chủng trong vòng. */
  toggle(m: InfectionMode, p: Character) {
    if (this.panel) { this.close(); return; }
    this.open(m.rules.phase === 'prep' ? 'shop' : 'class', m, p);
  }
  open(panel: InfPanel, m: InfectionMode, p: Character) {
    if (!this.allowed(panel, m, p) || this.panel === panel) return;
    this.panel = panel;
    this.m = m;
    this.p = p;
    this.openedDead = m.role(p) === 'respawning';
    this.openedTurning = m.turning(p);
    if (panel === 'shop') { this.pick = p.slots.primary?.def.id ?? 'm4a4'; this.tab = Math.max(0, ITEMS.findIndex((l) => l.includes(this.pick))); }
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
    const d = WEAPONS[this.pick], own = this.owned(p, d.id), img = (id: WeaponId) => { const u = colorIconUrl(id); return u ? `<img alt="" src="${u}">` : ''; };
    const nade = d.kind === 'grenade', knife = d.kind === 'knife';
    const bar = (name: string, v: number, text: string) => `<div class="inf-stat"><span>${name}</span><i><b style="width:${Math.round(Math.min(1, v) * 100)}%"></b></i><em>${text}</em></div>`;
    const dmg = d.damage * (d.pellets ?? 1);
    const stats = nade ? `<p>Mang tối đa ${INFECTION.grenadeSlots} quả mỗi vòng. Chọn thêm thì quả chọn trước bị thay.</p>`
      : bar('Sát thương', dmg / 220, d.pellets ? `${d.damage} × ${d.pellets}` : String(d.damage)) + bar('Tốc độ bắn', d.rpm / 1000, `${d.rpm}/phút`)
        + (knife ? '<p>Quái vật nhấp nháy đỏ là sắp chết: một nhát dao kết liễu, không hồi sinh.</p>' : bar('Băng đạn', d.mag / 100, `${d.mag} / ${fullReserve(d)}`)) + bar('Cơ động', (d.speed - 4) / 2.4, `${d.speed.toFixed(1)} m/s`);
    return `<header><b>CỬA HÀNG</b><span>Miễn phí, đóng sau <b class="inf-left"></b> giây</span></header>`
      + `<div class="inf-shop"><nav>${TABS.map((t, i) => `<button data-tab="${i}" class="${i === this.tab ? 'on' : ''}">${t.name}</button>`).join('')}</nav><div class="inf-items">${ITEMS[this.tab].map((id, i) => `<button data-item="${id}" class="${id === this.pick ? 'on' : ''}${this.owned(p, id) ? ' own' : ''}">${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}${img(id)}<span>${WEAPONS[id].name}</span>${this.owned(p, id) ? '<small>Đang mang</small>' : ''}</button>`).join('')}</div>`
      + `<aside><h3>${d.name}</h3><div class="inf-pic">${img(d.id)}</div>${stats}<button class="inf-go" data-equip="${d.id}"${own && !nade && !knife ? ' disabled' : ''}>${nade && own ? 'Bỏ ra' : own && !knife ? 'Đã trang bị' : 'Trang bị'}</button></aside></div>`
      + '<footer><span><b>Lăn chuột</b> đổi loại súng</span><span><kbd>1</kbd>–<kbd>9</kbd> lấy ngay khẩu đó</span><span><kbd>B</kbd> hoặc <kbd>Esc</kbd> đóng</span></footer>';
  }

  private classHtml(m: InfectionMode, p: Character) {
    const s = m.slot(p), dead = s.role === 'respawning', turn = m.turning(p);
    return `<header><b>${turn ? 'BẠN ĐÃ BỊ NHIỄM · CHỌN QUÁI VẬT' : 'CHỌN QUÁI VẬT'}</b><span>${turn ? 'Bấm số để đổi, còn <b class="inf-left"></b> giây' : dead ? 'Hồi sinh sau <b class="inf-left"></b> giây' : s.role === 'human' ? 'Dùng khi bạn bị nhiễm' : 'Dùng từ lần hồi sinh tới'}</span></header>`
      + `<div class="inf-cards">${PICKABLE.map((id, i) => { const z = ZOMBIES[id]; return `<button data-cls="${id}" class="${id === s.nextCls ? 'on' : ''}" style="--z:${hex(z.look.glow)}" title="${z.tip}">${figure(id)}<kbd>${i + 1}</kbd><h3>${z.name}</h3><small>${z.role}</small>`
        + `<dl><dt>Máu</dt><dd>${z.hp}</dd><dt>Tốc độ</dt><dd>${z.speed.toFixed(1)}</dd><dt>Hồi chiêu</dt><dd>${z.cooldown} giây</dd></dl><p><b>${z.skill}</b> ${z.tip}</p></button>`; }).join('')}</div>`
      + '<footer><kbd>1</kbd>–<kbd>7</kbd> chọn nhanh. <kbd>B</kbd> đóng</footer>';
  }

  private heroHtml(_m: InfectionMode) {
    return `<header><b>BIẾN HÌNH THÀNH HERO</b><span>Bấm <b>1</b> hoặc <b>2</b> để biến hình</span></header><div class="inf-cards two">${(Object.keys(HEROES) as HeroId[]).map((id, i) => {
      const h = HEROES[id];
      return `<button data-hero="${id}" class="inf-hero ${id}">${figure(id)}<kbd>${i + 1}</kbd><h3>${h.name}</h3><small>${h.weapon}</small><dl><dt>Máu</dt><dd>${h.hp}</dd><dt>Tốc độ</dt><dd>${h.speedMul >= 1 ? '+' : ''}${Math.round((h.speedMul - 1) * 100)}%</dd></dl>`
        + `<p><b>E ${h.e.name}</b> ${h.e.tip}</p><p><b>Q ${h.q.name}</b> ${h.q.tip}</p></button>`;
    }).join('')}</div><footer><span><kbd>E</kbd> đóng, lát nữa vẫn biến hình được</span><span>Biến hình thì bỏ súng. Quái vật bị Hero hạ không hồi sinh.</span></footer>`;
  }

  // ───────── Chuột / phím trong bảng ─────────

  private target(el: HTMLElement | null) { return el?.closest<HTMLElement>('#inf-hud .inf-panel button') ?? null; }
  private hover(el: HTMLElement | null, moved = true) {
    if (el === this.hovered) return;
    this.hovered?.classList.remove('hover');
    el?.classList.add('hover');
    this.hovered = el;
    // Rê vào tab là đổi nhóm ngay trong cùng cửa sổ (mục 11.2)
    if (moved && el?.dataset.tab !== undefined && Number(el.dataset.tab) !== this.tab) this.setTab(Number(el.dataset.tab));
  }
  private setTab(i: number) {
    this.tab = i;
    const own = ITEMS[i].find((id) => this.p && this.owned(this.p, id));
    this.pick = own ?? ITEMS[i][0];
    this.draw();
  }
  moveCursor(dx: number, dy: number, locked = true) {
    this.cx = Math.max(0, Math.min(innerWidth - 2, this.cx + dx));
    this.cy = Math.max(0, Math.min(innerHeight - 2, this.cy + dy));
    this.cursor.style.display = locked ? '' : 'none';
    if (!locked) return;
    this.cursor.style.transform = `translate(${this.cx}px, ${this.cy}px)`;
    this.hover(this.target(document.elementFromPoint(this.cx, this.cy) as HTMLElement | null), !!(dx || dy));   // vẽ lại bảng không tính là rê chuột
  }
  clickVirtual() { this.press(this.hovered); }
  /** Lăn chuột trong cửa hàng: đổi loại súng, lăn xuống là loại kế (người dùng 2026-12-25). */
  private wheel(e: WheelEvent) {
    if (this.panel !== 'shop' || !e.deltaY) return;
    e.preventDefault();
    if (e.timeStamp - this.wheelAt < WHEEL_GAP) return;   // bàn di chuột bắn nhiều sự kiện cho một lần vuốt
    this.wheelAt = e.timeStamp;
    this.setTab((this.tab + (e.deltaY > 0 ? 1 : TABS.length - 1)) % TABS.length);
  }
  /** Phím số: món trong nhóm đang mở (lấy luôn) / chủng / Hero. */
  digit(n: number) {
    if (this.panel === 'shop') { const id = ITEMS[this.tab][n - 1]; if (id) { this.pick = id; this.onAct('equip', id); this.draw(); } }
    else if (this.panel === 'class') { if (PICKABLE[n - 1]) this.chooseClass(PICKABLE[n - 1]); }
    else if (this.panel === 'hero') this.chooseHero(n);
  }
  private chooseClass(id: ZombieId) { const now = this.openedTurning; this.onAct('class', id); if (!now) this.note(`Quái vật kế tiếp: ${ZOMBIES[id].name}`, '', 1.8); this.close(); }
  private chooseHero(n: number) {
    const id = (Object.keys(HEROES) as HeroId[])[n - 1];
    if (!id) return;
    this.onAct('hero', id);
    this.close();
  }
  private press(el: HTMLElement | null) {
    if (!el || !this.panel || (el as HTMLButtonElement).disabled) return;
    const d = el.dataset;
    if (d.tab !== undefined) this.setTab(Number(d.tab));
    else if (d.item) { this.pick = d.item as WeaponId; this.draw(); }
    else if (d.equip) this.onAct('equip', d.equip);
    else if (d.cls) this.chooseClass(d.cls as ZombieId);
    else if (d.hero) this.chooseHero((Object.keys(HEROES) as string[]).indexOf(d.hero) + 1);
    if (this.panel) this.draw();
  }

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
        else if (e.boss === p.id) this.note('BẠN LÀ CHÚA DỊCH', 'Cào hai lần để lây người còn huyết thanh. E: kỹ năng', 5, 'bad');
        else this.note('DỊCH BÙNG PHÁT', `${name(e.boss)} là Chúa Dịch. Quái vật nhấp nháy đỏ: dùng dao kết liễu để nó không hồi sinh`, 5, 'bad');
        break;
      case 'serum':
        if (e.id === p.id) { this.scratch(); this.note('MẤT HUYẾT THANH', 'Trúng thêm một đòn là bị nhiễm', 2.5, 'warn'); }
        else if (e.by === p.id) this.note('Đã phá huyết thanh', name(e.id), 1.5);
        break;
      case 'infected':
        if (e.id === p.id) { this.scratch(); this.close(); this.q('.inf-note').classList.remove('on'); this.open('class', m, p); }
        else if (e.by === p.id) this.note(`Đã lây ${name(e.id)}`, `${s.infections} người trong vòng này`, 1.8);
        break;
      case 'turned': if (e.id === p.id) { this.close(); this.note(`BẠN LÀ ${ZOMBIES[s.cls].name.toUpperCase()}`, `E: ${ZOMBIES[s.cls].skill}. Cào hai lần để lây người còn huyết thanh`, 3.5, 'bad'); } break;
      case 'evolved': if (e.id === p.id) this.note(`TIẾN HOÁ CẤP ${e.level}`, `Máu tối đa ${zombieMaxHp(s.cls, e.level)}`, 2.6, 'good'); break;
      case 'down':
        if (e.id !== p.id) { if (e.by === p.id && e.permanent) this.note('KẾT LIỄU', `${name(e.id)} không hồi sinh trong vòng này`, 2, 'good'); break; }
        if (e.permanent) this.note(e.cause === 'knife' ? 'BỊ DAO KẾT LIỄU' : 'BỊ HERO KẾT LIỄU', 'Bạn không hồi sinh trong vòng này', 4, 'bad');
        else if (!s.boss) this.open('class', m, p);
        break;
      case 'offer':
        if (e.ids.includes(p.id)) this.note('ĐẦY NĂNG LƯỢNG', 'Bấm E để biến hình thành Hero', 4, 'good');
        else this.note(`CÒN ${e.ids.length} NGƯỜI SỐNG SÓT`, 'Họ có thể biến thành Hero', 3, 'warn');
        break;
      case 'hero': if (e.id === p.id) this.note(HEROES[e.hero].name.toUpperCase(), `E ${HEROES[e.hero].e.name} · Q ${HEROES[e.hero].q.name}`, 4, 'good');
        else this.note(`${name(e.id)} thành ${HEROES[e.hero].name}`, 'Quái vật bị Hero hạ sẽ bị loại', 3, 'warn'); break;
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
  private scratch() {
    if (this.reduced) return;
    const el = this.q('.inf-scratch');
    el.innerHTML = CLAW;   // dựng lại để hoạt ảnh chạy từ đầu
  }

  /** Người chơi là Hero vừa chém trúng: vệt chém loé ở tâm ngắm, hạ được thì to và có kiếm. */
  heroHit(hero: HeroId, dead: boolean) {
    this.q('.inf-cut').innerHTML = `<div class="${hero}${dead ? ' dead' : ''}">${dead ? SWORDS[hero] : `<svg class="inf-sword ${hero}" viewBox="0 0 32 25"><g fill="currentColor">${SLASH}</g></svg>`}</div>`;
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
    this.html('.inf-top', `<span>Người <b>${r.survivors}</b></span><span>Quái vật <b>${r.infectedLeft}</b></span><span>Điểm <b>${me.score}</b></span><span>Hạng <b>${r.ranking().indexOf(p.id) + 1}</b></span>`);
    this.html('.inf-me', this.meHtml(m, view, s));
    this.html('.inf-rage', r.combat && view.alive && s.role === 'human' ? this.rageHtml(m, me.offer && view === p) : '');
    this.marks(m, view, s, camera);
    const board = this.q('.inf-board');
    board.classList.toggle('hidden', !tabDown);
    if (tabDown) this.html('.inf-board', `<header><b>${esc(title)}</b><span>Vòng ${r.round}/${r.rounds} · Người thắng ${r.roundWins.human} · Quái vật thắng ${r.roundWins.zombie}</span></header>${this.table(m, r.ranking(), true)}`);
  }

  /** Thanh năng lượng: mỗi người hoá zombie sáng một vạch và súng đau thêm; đầy thì bấm E hoá Hero. Chỉ phe Người thấy, thành zombie thì mất. */
  private rageHtml(m: InfectionMode, ready: boolean) {
    const { now, full } = m.rules.charge, buff = Math.round((m.rules.gunBuff - 1) * 100);
    const bar = Array.from({ length: full }, (_, i) => `<i class="${i < now ? 'on' : ''}${i === now - 1 ? ' last' : ''}"></i>`).join('');
    const face = creaturePortraitUrl('guardian');   // hình Hero ở cuối thanh: đầy thì sáng lên
    const top = ready ? '<strong><kbd>E</kbd>BIẾN HÌNH HERO</strong>' : `<span>Sát thương súng <b>+${buff}%</b></span><span>Đã hoá quái vật <b>${now}</b>/${full}</span>`;
    return `<div class="${ready ? 'full' : ''}"><div class="col"><header>${top}</header><div class="bar">${bar}</div></div>${face ? `<img src="${face}" alt="">` : ''}</div>`;
  }

  private meHtml(m: InfectionMode, c: Character, s: InfSlot) {
    const t = m.rules.time;
    const skill = (key: string, name: string, ready: number, active: number) => {
      const wait = ready - t, on = active > t;
      return `<div class="inf-skill${on ? ' active' : wait > 0 ? ' wait' : ''}"><kbd>${key}</kbd><span>${name}</span>${wait > 0 ? `<b>${secs(wait)}</b>` : ''}</div>`;
    };
    if (!c.alive) return '';
    if (s.role === 'human') return `<div class="inf-serum${s.serum ? '' : ' lost'}">${SERUM}<span>${s.serum ? 'Có huyết thanh' : 'Đã mất huyết thanh'}</span></div>`;
    if (s.role === 'hero') { const h = HEROES[s.hero!]; return `<div class="inf-cls hero">${h.name}</div>${skill('E', h.e.name, s.readyE, s.activeE)}${skill('Q', h.q.name, s.readyQ, s.activeQ)}`; }
    if (s.role !== 'zombie' || m.turning(c)) return '';
    const z = ZOMBIES[s.cls], next = EVOLUTION.at[levelFor(s.infections)];
    return `<div class="inf-cls" style="--z:${hex(z.look.glow)}">${z.name} · Cấp ${s.level}<small>${m.finishable(c) ? 'Sắp chết: tránh dao' : next === undefined ? 'Cấp tối đa' : `Lây thêm ${next - s.infections} người để lên cấp`}</small></div>${skill('E', z.skill, s.readyE, s.activeE)}`;
  }

  /** Dấu hộp đạn (chỉ người thường thấy), kẹp vào mép màn hình khi ở ngoài khung nhìn. */
  private marks(m: InfectionMode, view: Character, s: InfSlot, camera: PerspectiveCamera) {
    const box = this.q('.inf-marks'), list = s.role === 'human' && view.alive ? m.rules.supplies : [];
    while (box.children.length < list.length) box.appendChild(document.createElement('div'));
    for (let i = 0; i < box.children.length; i++) {
      const el = box.children[i] as HTMLElement, b = list[i];
      el.style.display = b ? '' : 'none';
      if (!b) continue;
      _v.set(b.x, b.y + 1.1, b.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = _v.z > 0;
      _v.applyMatrix4(camera.projectionMatrix);
      let x = _v.x, y = _v.y;
      if (behind) { x = -x; y = -1; }
      const k = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.78, 1);
      x /= k; y /= k;
      el.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(0)}px, ${((1 - y) / 2 * innerHeight).toFixed(0)}px)`;
      const text = `Đạn ${Math.round(Math.hypot(b.x - view.pos.x, b.z - view.pos.z))} m`;
      if (el.textContent !== text) el.textContent = text;
    }
  }

  roleLabel(m: InfectionMode, p: Character) {
    const s = m.slot(p);
    return s.role === 'human' ? 'Phe Người' : s.role === 'hero' ? `Hero ${HEROES[s.hero!].name}` : s.role === 'eliminated' ? 'Đã bị loại' : `Quái vật ${ZOMBIES[s.cls].name}`;
  }
  spectateText(m: InfectionMode, p: Character, view: Character) {
    const s = m.slot(p);
    if (s.role === 'respawning') return `Hồi sinh sau ${secs(s.respawnAt - m.rules.time)} giây${s.boss ? '' : ' · B: đổi chủng'}`;
    if (m.turning(p)) return `${ZOMBIES[s.cls].name}, bắt đầu sau ${secs(s.turnUntil - m.rules.time)} giây · B: đổi chủng`;
    if (s.role === 'eliminated') return view === p ? 'Bạn đã bị kết liễu, chờ vòng sau' : `Đang xem ${esc(view.name)} · Click để đổi người`;
    return p.alive && p.isSpawnProtected(m.g.time) ? 'Đang được bảo vệ, tấn công là mất' : '';
  }

  // ───────── Bảng điểm ─────────

  private row(m: InfectionMode, id: number, rank: number, ping: boolean) {
    const c = m.char(id)!, s = m.rules.get(id);
    const role = s.role === 'human' ? 'Người' : s.role === 'hero' ? HEROES[s.hero!].name : s.role === 'eliminated' ? 'Bị loại' : s.role === 'respawning' ? 'Chờ hồi sinh' : m.rules.turning(id) ? 'Đang biến đổi' : ZOMBIES[s.cls].name;
    return `<tr class="${c.isPlayer ? 'me' : ''}${ping && !c.alive ? ' dead' : ''}"><td>${rank}</td><td>${c.isPlayer ? 'Bạn' : esc(c.name)}</td>${ping ? `<td>${role}</td>` : ''}<td>${s.stats.infected}</td><td>${s.stats.zombieKills}</td><td>${s.stats.permanent}</td><td>${s.stats.survived}</td><td>${s.stats.heroTimes}</td><td><b>${s.score}</b></td></tr>`;
  }
  private table(m: InfectionMode, order: number[], live: boolean) {
    const head = `<thead><tr><th>#</th><th>Người chơi</th>${live ? '<th>Vai</th>' : ''}<th>Lây</th><th>Hạ quái vật</th><th>Loại hẳn</th><th>Sống sót</th><th>Hero</th><th>Điểm</th></tr></thead>`;
    const rows = (ids: number[]) => ids.map((id) => this.row(m, id, order.indexOf(id) + 1, live)).join('');
    if (!live) return `${head}<tbody>${rows(order)}</tbody>`;
    const zombie = (id: number) => m.rules.isZombieSide(m.rules.get(id)), humans = order.filter((id) => !zombie(id)), infected = order.filter(zombie);
    return `<table>${head}<tbody><tr class="sep human"><td colspan="9">Phe Người · ${humans.length}</td></tr>${rows(humans)}<tr class="sep zombie"><td colspan="9">Phe Quái vật · ${infected.length}</td></tr>${rows(infected)}</tbody></table>`;
  }
  endTable(m: InfectionMode, order: number[]) { return this.table(m, order, false); }
}
