import { Vector3, type PerspectiveCamera } from 'three';
import { keybinds } from '../core/keybinds';
import { headTopY, type Character } from '../game/character';
import { Boar, Dragon } from '../game/vucDa/boss';
import { BOSSES, BOTS, DODGE, MOBS, RULES, TIERS, UPGRADES, type BossKind, type MobKind, type UpKind } from '../game/vucDa/config';
import { sceneGloom, SCENES, type SceneId } from '../game/vucDa/cutscene';
import { objective, TIPS } from '../game/vucDa/guide';
import type { VucDaMode, VucFx } from '../game/vucDa/mode';
import { canUp, maxHp, mvpPoints, points } from '../game/vucDa/rules';
import { colorIconUrl } from '../game/weaponIcons';
import { WEAPONS, type WeaponId } from '../game/weapons';
import { marks, room } from '../world/kheVong/layout';
import { GUN_TABS, itemsOf, WHEEL_GAP } from './gunTabs';
import type { RadarFoe } from './hud';
import { VucDaHits } from './vucDaHits';

/**
 * Giao diện Vực Đá Thức Giấc (Diem_Nong_Vuc_Da_5P.md mục 11): mục tiêu và thanh boss, năm chân dung, dấu tời và máy,
 * túi / lựu / vé, kho súng và nâng cấp, khung phim ra mắt boss, bảng điểm. Chỉ vẽ; yêu cầu đi qua {@link VucDaHud.onAct}.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));
const num = (v: number) => Math.round(v).toLocaleString('vi-VN');
const TABS = GUN_TABS, GUNS = itemsOf(TABS);
/** Các ô HUD mà dấu trong thế giới phải tránh. */
const BLOCKS = '#radar, #zone-name, #radio, #chat-log .cl:not(.old), #chat-row, #vitals, #emblem, #ammo, #weaponbox, #killfeed .kf, .vd-top, .vd-team, .vd-bag, .vd-use, .vd-note.on, .vd-tip.on, .vd-down';
/** Chữ của các phim boss gục. */
const ENDINGS = {
  ket: { name: 'Bình minh trên Khe Vọng', title: 'Hắc Long Địa Tâm đã ngã' },
  chet_thiet_giac: { name: 'Thiết Giác đã gục', title: 'Đường ray đã thông' },
  chet_liem_trieu: { name: 'Liêm Triều đã gục', title: 'Nước trong nhà bơm đang rút' },
};
const UPS = Object.keys(UPGRADES) as UpKind[];
const UP_ICON: Record<UpKind, string> = {
  life: '<path d="M12 21s-8-5-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6-8 11-8 11z"/>', fire: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-2 2-5 1-9z"/>',
  supply: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zm9 5l7-4m-7 4v7m0-7L5 9" fill="none" stroke="currentColor" stroke-width="2"/>', rescue: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
};
const icon = (p: string) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${p}</svg>`;
const SHIELD = icon('<path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z"/>'), CROSS = icon(UP_ICON.rescue), GEAR = icon('<path d="M10 2h4l.6 3 2.600 1.500L20 5.500l2 3.500-2.200 2v2L22 15l-2 3.500-2.800-1L14.600 19 14 22h-4l-.6-3-2.600-1.500-2.800 1L2 15l2.200-2v-2L2 9l2-3.500 2.800 1L9.400 5zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>');
const NADE = icon('<path d="M10 2h5l3 3-1 1-2-1v2.500A7 7 0 1 1 9 7.500V4z"/>'), TICKET = icon('<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/>'), DOOR = icon('<path d="M5 21V3h14v18h-4V7H9v14z"/>'), AIM = icon('<path d="M11 1h2v4a7 7 0 0 1 6 6h4v2h-4a7 7 0 0 1-6 6v4h-2v-4a7 7 0 0 1-6-6H1v-2h4a7 7 0 0 1 6-6zm1 6a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>');
const AMMO = icon('<path d="M6 22V10l2-5 2 5v12zm8 0V10l2-5 2 5v12z"/>');
/** Dấu thùng đạn: tầm hiện khi còn đạn (m) và mức đạn dự trữ coi là sắp hết; cửa thả quái còn nháy trên bản đồ bao lâu (giây). */
const AMMO_NEAR = 14, LOW_AMMO = 0.35, DOOR_SHOW = 3;
export type VdPanel = 'shop' | 'up';
/** Khe hở (m) giữa đỉnh mũ và chân chữ tên đồng đội: sát đầu mà không chạm (người dùng 2026-12-26). */
const NAME_GAP = 0.06;
interface Mark { x: number; y: number; z: number; cls: string; icon: string; text: string; edge?: boolean; k?: number; /** Chữ nằm hẳn phía trên điểm này (tên trên đầu) thay vì lấy điểm làm tâm. */ over?: boolean }

export class VucDaHud {
  onAct: (a: string, v?: unknown) => void = () => {};
  panel: VdPanel | null = null;
  reduced = false;
  readonly hits = new VucDaHits();
  private root = document.createElement('div');
  private cursor = document.getElementById('vcursor')!;
  private cache = new Map<string, string>();
  private hovered: HTMLElement | null = null;
  private cx = 0; private cy = 0; private tab = -1;
  private m: VucDaMode | null = null; private p: Character | null = null;
  private noteLeft = 0; private tipLeft = 0; private told = new Set<string>(); private tips: string[] = [];
  private seenRest = '';
  private marksEl: HTMLElement[] = [];

  constructor(parent: HTMLElement) {
    this.root.id = 'vd-hud'; this.root.className = 'hidden';
    this.root.innerHTML = ['top', 'team', 'bag', 'marks', 'use', 'note', 'tip', 'down', 'board hidden', 'panel hidden', 'scene hidden'].map((c) => `<div class="vd-${c}"></div>`).join('') + '<div class="vd-flash"></div>';
    this.root.append(this.hits.layer);
    parent.insertBefore(this.root, this.cursor.parentElement === parent ? this.cursor : null);
    this.q('.vd-panel').addEventListener('click', (e) => this.press(this.target(e.target as HTMLElement)));
    window.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
  }
  private q(s: string) { return this.root.querySelector<HTMLElement>(s)!; }
  private html(sel: string, html: string) { if (this.cache.get(sel) === html) return; this.cache.set(sel, html); this.q(sel).innerHTML = html; }
  show(on: boolean) {
    this.close(); this.root.classList.toggle('hidden', !on);
    this.hits.clear();
    this.noteLeft = this.tipLeft = 0; this.doors = []; this.told.clear(); this.tips = []; this.seenRest = ''; this.cache.clear();
    for (const c of ['.vd-note', '.vd-tip']) this.q(c).classList.remove('on');
    this.q('.vd-scene').classList.add('hidden'); this.q('.vd-board').classList.add('hidden');
    document.body.classList.remove('vuc-scene', 'vuc-down');
    if (on) this.tip('start');
  }

  // ───────── Bảng kho súng, nâng cấp ─────────

  open(panel: VdPanel, m: VucDaMode, p: Character) {
    if (!m.shopping || (panel === 'up' && m.phase !== 'rest')) return;
    this.panel = panel; this.m = m; this.p = p; this.tab = -1;
    this.q('.vd-panel').classList.remove('hidden'); this.cursor.classList.remove('hidden');
    this.cx = innerWidth / 2; this.cy = innerHeight / 2; this.draw(); this.moveCursor(0, 0, !!document.pointerLockElement);
  }
  close(_unlocked = false) { if (this.panel) this.cursor.classList.add('hidden'); this.panel = null; this.hovered = null; this.q('.vd-panel').classList.add('hidden'); }
  relocked() { /* không có dòng nhắc riêng */ }
  /** Phím B: kho súng (giữa ải thì bảng nâng cấp trước). */
  toggle(m: VucDaMode, p: Character) {
    if (this.panel === 'shop' && this.tab >= 0) { this.tab = -1; this.draw(); return; }
    if (this.panel) { this.close(); return; }
    this.open('shop', m, p);
  }
  back() { if (this.panel === 'shop' && this.tab >= 0) { this.tab = -1; this.draw(); } }
  private wheelAt = 0;
  /** Lăn chuột khi đang xem một nhóm: sang nhóm kế, như cửa hàng Đại Dịch. */
  private wheel(e: WheelEvent) {
    if (this.panel !== 'shop' || this.tab < 0 || !e.deltaY) return;
    e.preventDefault();
    if (e.timeStamp - this.wheelAt < WHEEL_GAP) return;
    this.wheelAt = e.timeStamp; this.tab = (this.tab + (e.deltaY > 0 ? 1 : TABS.length - 1)) % TABS.length; this.draw();
  }
  digit(n: number) {
    if (this.panel === 'up') { if (UPS[n - 1]) this.up(UPS[n - 1]); return; }
    if (this.tab < 0) { if (TABS[n - 1]) { this.tab = n - 1; this.draw(); } return; }
    const id = GUNS[this.tab][n - 1]; if (id) this.gun(id);
  }
  private up(k: UpKind) { if (canUp(this.m!.slot(this.p!).ups, k)) { this.onAct('up', k); this.close(); } }
  private gun(id: WeaponId) { this.onAct('gun', id); this.tab = -1; this.draw(); }
  private press(el: HTMLElement | null) {
    if (!el || !this.panel || (el as HTMLButtonElement).disabled) return;
    const d = el.dataset;
    if (d.tab !== undefined) { this.tab = Number(d.tab); this.draw(); } else if (d.gun) this.gun(d.gun as WeaponId); else if (d.up) this.up(d.up as UpKind);
    else if (d.back) this.back(); else if (d.go) { this.panel = null; this.cursor.classList.add('hidden'); this.open(d.go as VdPanel, this.m!, this.p!); } else if (d.ready) { this.onAct('ready'); this.close(); }
  }
  private target(el: HTMLElement | null) { return el?.closest<HTMLElement>('#vd-hud .vd-panel button') ?? null; }
  moveCursor(dx: number, dy: number, locked = true) {
    this.cx = Math.max(0, Math.min(innerWidth - 2, this.cx + dx)); this.cy = Math.max(0, Math.min(innerHeight - 2, this.cy + dy));
    this.cursor.style.display = locked ? '' : 'none';
    if (!locked) return;
    this.cursor.style.transform = `translate(${this.cx}px, ${this.cy}px)`;
    const el = this.target(document.elementFromPoint(this.cx, this.cy) as HTMLElement | null);
    if (el !== this.hovered) { this.hovered?.classList.remove('hover'); el?.classList.add('hover'); this.hovered = el; }
  }
  clickVirtual() { this.press(this.hovered); }
  sync(m: VucDaMode, p: Character) {
    // Vào giờ nghỉ: mở sẵn bảng nâng cấp một lần
    const key = `${m.stage}:${m.attempt}`;
    if (m.phase === 'rest' && this.seenRest !== key) { this.seenRest = key; this.close(); this.open('up', m, p); }
    if (!this.panel) return;
    if (!m.shopping || (this.panel === 'up' && m.phase !== 'rest')) this.close(); else this.draw();
  }
  private draw() {
    const m = this.m!, p = this.p!, s = m.slot(p), left = Math.max(0, Math.ceil(m.left)), n = (i: number) => (i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : '');
    const ready = `<button data-ready="1" class="vd-ready${s.ready ? ' on' : ''}">${s.ready ? 'Đã sẵn sàng' : 'Sẵn sàng'}</button>`;
    let h = '';
    if (this.panel === 'up') h = `<header><b>Chọn một nâng cấp</b><span>Còn <b>${left}</b> giây</span></header><div class="ups">${UPS.map((k, i) => { const v = s.ups[k], full = !canUp(s.ups, k); return `<button data-up="${k}"${full ? ' disabled' : ''} class="${s.pick === k ? 'on' : ''}">${n(i)}${icon(UP_ICON[k])}<h3>${UPGRADES[k].name}</h3><p>${UPGRADES[k].text}</p><small>${full ? 'Đã đủ 2 bậc' : `Bậc ${v}/2`}</small></button>`; }).join('')}</div><footer><button data-go="shop">Đổi súng</button><span>Không chọn thì game tự lấy theo thứ tự Sinh tồn, Hỏa lực, Hậu cần, Cứu hộ</span>${ready}</footer>`;
    else {
      const img = (id: WeaponId) => { const u = colorIconUrl(id); return u ? `<img alt="" src="${u}">` : ''; }, own = (id: WeaponId) => s.gun.primary === id || s.gun.secondary === id;
      const cards = this.tab < 0 ? TABS.map((t, i) => { const o = GUNS[i].find(own); return `<button data-tab="${i}" class="${o ? 'on' : ''}">${n(i)}${img(o ?? GUNS[i][0])}<span>${t.name}</span>${o ? `<small>${WEAPONS[o].name}</small>` : ''}</button>`; })
        : GUNS[this.tab].map((id, i) => `<button data-gun="${id}" class="${own(id) ? 'on' : ''}">${n(i)}${img(id)}<span>${WEAPONS[id].name}</span>${own(id) ? '<small>Đang mang</small>' : ''}</button>`);
      h = `<header><b>${this.tab < 0 ? 'Kho súng' : TABS[this.tab].name}</b><span>Miễn phí, còn <b>${left}</b> giây</span></header><div class="guns" style="--n:${cards.length > 5 ? Math.ceil(cards.length / 2) : cards.length}">${cards.join('')}</div><footer>${this.tab < 0 ? '' : '<button data-back="1">Quay lại</button>'}${m.phase === 'rest' ? '<button data-go="up">Nâng cấp</button>' : ''}<span>Súng khác nhau về cách bắn, sát thương bền gần như nhau trong chế độ này</span>${ready}</footer>`;
    }
    this.html('.vd-panel', h);
    if (this.hovered && !this.hovered.isConnected) { this.hovered = null; if (document.pointerLockElement) this.moveCursor(0, 0); }
  }

  // ───────── Thông báo ─────────

  note(title: string, sub = '', secs = 3, cls = '') { const el = this.q('.vd-note'); el.className = `vd-note on ${cls}`; el.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; this.noteLeft = secs; }
  /** Gợi ý chỉ hiện một lần mỗi trận, xếp hàng để không đè nhau. */
  tip(k: string) { if (!TIPS[k] || this.told.has(k)) return; this.told.add(k); this.tips.push(TIPS[k]); }
  event(e: VucFx, m: VucDaMode, p: Character) {
    const who = (id: number) => (id === p.id ? 'Bạn' : m.char(id)?.name ?? '');
    switch (e.k) {
      case 'state':
        if (e.p === 'prep') this.note(`Ải ${e.s}: ${room(e.s).name}`, m.attempt ? 'Trở lại mốc lưu' : `Bấm ${keybinds.label('buy')} để chọn súng`, 4);
        else if (e.p === 'wave') this.note(`Đợt ${m.waveDef?.id ?? ''}`, objective(m, p), 3);
        else if (e.p === 'gather') this.note('Đã qua ải', 'Cửa hang mở, đi tiếp', 3.5, 'good');
        else if (e.p === 'retry') this.note('Cả đội gục', `Dùng một vé, còn ${m.tickets} vé`, 4.5, 'bad');
        else if (e.p === 'defeat') this.note('Vực Đá nuốt cả đội', 'Đã hết vé', 4, 'bad');
        break;
      case 'expose': this.note('Lộ điểm yếu', objective(m, p), 2.4, 'good'); break;
      case 'phase': this.note(e.p === 2 ? 'Cuồng nộ' : 'Đổi pha', m.boss ? objective(m, p) : '', 2.6, 'bad'); break;
      case 'latchMiss': this.note('Tuột tời', 'Hai người cần kéo gần cùng lúc', 2.6, 'warn'); break;
      case 'down': if (e.c === p.id) { this.close(); this.note('Bạn đã gục', DODGE[e.src] ?? '', 4.5, 'bad'); this.tip('down'); } else { this.note(`${who(e.c)} đã gục`, 'Tới cứu trước khi hết giờ', 2.4, 'warn'); this.tip('mate'); } break;
      case 'out': if (e.c === p.id) this.note('Bạn đã bị loại khỏi đợt này', 'Trở lại khi đợt kết thúc hoặc boss đổi pha', 4, 'bad'); break;
      case 'revive': if (e.c === p.id) this.note(`${who(e.by)} đã cứu bạn`, 'Được bảo vệ 2 giây', 2, 'good'); break;
      case 'back': if (e.c === p.id) this.note('Bạn trở lại trận', '', 2, 'good'); break;
      case 'ping': if (e.c === p.id) this.note({ attack: 'Tập trung bắn', use: 'Thao tác máy này', revive: 'Cứu người này', go: 'Tập kết ở đây' }[e.p as string] ?? '', '', 1.2); break;
      case 'howl': this.tip('goi_bay'); break;
      case 'door': this.doors.push({ x: e.x, z: e.z, until: m.time + DOOR_SHOW }); break;
    }
  }

  // ───────── Mỗi khung ─────────

  update(m: VucDaMode, p: Character, view: Character, camera: PerspectiveCamera, tab: boolean, dt: number, scene: { id: SceneId; t: number } | null) {
    if (this.noteLeft > 0 && (this.noteLeft -= dt) <= 0) this.q('.vd-note').classList.remove('on');
    if (this.tipLeft > 0) { if ((this.tipLeft -= dt) <= 0) this.q('.vd-tip').classList.remove('on'); } else if (this.tips.length && !scene && !this.panel) { this.q('.vd-tip').textContent = this.tips.shift()!; this.q('.vd-tip').classList.add('on'); this.tipLeft = 7; }
    const me = m.slot(p), down = me.state !== 'up';
    document.body.classList.toggle('vuc-scene', !!scene); document.body.classList.toggle('vuc-down', down && !scene);
    this.sceneHtml(scene);
    this.hits.update(camera, dt, this.reduced, !!this.panel || tab || down, scene?.id);
    this.html('.vd-top', this.topHtml(m, p));
    this.html('.vd-team', this.teamHtml(m, p));
    this.html('.vd-bag', `<span class="${me.kits ? '' : 'none'}"><kbd>${keybinds.label('drop')}</kbd>${CROSS}<b>${me.kits}</b></span><span class="${p.grenades.length ? '' : 'none'}"><kbd>${keybinds.label('slot4')}</kbd>${NADE}<b>${p.grenades.length}</b></span><span title="Vé đội">${TICKET}<b>${m.tickets}</b> vé đội</span>`);
    this.useHtml(m, p);
    this.html('.vd-down', !down || scene ? '' : me.state === 'down' ? this.downHtml(m, p) : `<b>Đang xem ${esc(view.name)}</b><span>Bạn trở lại khi đợt này kết thúc hoặc boss đổi pha. Bấm chuột trái để đổi người</span>`);
    this.drawMarks(scene ? [] : this.marks(m, p), camera);
    for (const o of m.mobs.list) if (TIPS[o.kind]) this.tip(o.kind);
    if ([...m.slots.values()].some((s) => s.cocoon > 0)) this.tip('cocoon');
    this.q('.vd-board').classList.toggle('hidden', !tab); if (tab) this.html('.vd-board', `<header><b>Vực Đá Thức Giấc</b><span>${TIERS[m.tier].name}. Mốc lưu: ${m.client ? m.netCheckpoint : m.checkpointName}</span></header>${this.table(m, p)}`);
  }
  private topHtml(m: VucDaMode, p: Character) {
    const b = m.boss, n = m.client ? m.netEnemies : m.enemies, f = keybinds.label('inspect');
    const obj = `<div class="obj">${esc(objective(m, p, f))}</div>`;
    if (!b || m.phase !== 'boss' || b.state === 'intro') return `<div class="line"><b>${room(m.stage).name}</b><i>Ải ${m.stage}/5</i>${m.phase === 'wave' ? `<i>Còn ${n} quái</i>` : ''}</div>${obj}`;
    const d = BOSSES[b.kind], pct = b.frac * 100, weak = b.weak ? Math.max(0, b.weak.until - m.time) : 0;
    return `<div class="line boss"><b>${d.name}</b><i>${d.title}</i><i>${num(b.hp)} / ${num(b.max)}</i></div><div class="hp${b.weak ? ' weak' : b.hidden ? ' off' : ''}"><u style="width:${pct.toFixed(1)}%"></u>${d.thresholds.map((t) => `<s style="left:${t}%"></s>`).join('')}</div>`
      + (b.weak ? `<div class="open">${AIM}<b>Điểm yếu mở</b> ${weak.toFixed(1)} giây</div>` : '') + obj;
  }
  private teamHtml(m: VucDaMode, p: Character) {
    return m.chars().map((c) => {
      const s = m.slot(c), max = maxHp(s.ups), hp = s.state === 'up' ? c.health : 0, by = m.chars().find((o) => { const u = m.slot(o).use; return u?.kind === 'revive' && u.id === c.id; }), role = c.human ? (c === p ? 'Bạn' : 'Người chơi') : BOTS.find((b) => b.name === c.name)?.label ?? '';
      const use = by ? m.slot(by).use! : null, state = s.state === 'down' ? (use ? `${esc(by!.name)} đang cứu` : `Gục, còn ${Math.ceil(s.bleed)} giây`) : s.state === 'out' ? 'Chờ trở lại' : s.cocoon > 0 ? 'Bị trói kén' : s.heal ? 'Đang băng bó' : s.use ? esc(s.use.label) : m.shopping && s.ready ? 'Sẵn sàng' : esc(s.task || role);
      const bar = s.state === 'down' ? (use ? use.held / use.need : s.bleed / RULES.bleed) : hp / max;
      return `<div class="${s.state}${use ? ' help' : ''}${c === p ? ' me' : ''}${hp / max < 0.35 ? ' low' : ''}"><em>${esc(c.name.slice(0, 1).toUpperCase())}</em><span><b>${esc(c.name)}</b><small>${state}</small><u><i style="width:${(Math.min(1, Math.max(0, bar)) * 100).toFixed(0)}%"></i></u></span><strong>${s.state === 'up' ? Math.ceil(hp) : ''}</strong></div>`;
    }).join('');
  }
  private useHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), f = keybinds.label('inspect'), u = s.use ?? (s.state === 'up' && m.phase !== 'over' && !s.heal && !m.scene ? m.usable(p) : null);
    const pct = s.heal ? 1 - (s.heal.until - m.time) / RULES.medkit.time : s.use ? s.use.held / s.use.need : 0;
    this.html('.vd-use', s.heal ? `<b>Đang băng bó</b><u><i style="width:${(pct * 100).toFixed(0)}%"></i></u>` : u ? `<b><kbd>${f}</kbd>${s.use ? esc(u.label) : `Giữ: ${esc(u.label)}`}</b>${s.use ? `<u><i style="width:${(pct * 100).toFixed(0)}%"></i></u>` : ''}` : '');
  }
  /** Bạn gục: bot nào đang tới và còn bao xa (mục 09). */
  private downHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), by = m.chars().find((o) => m.slot(o).use?.kind === 'revive' && m.slot(o).use!.id === p.id);
    const mate = by ?? m.up().filter((o) => o !== p).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
    return `<b>${by ? `${esc(by.name)} đang cứu bạn` : `Bạn gục, còn ${Math.ceil(s.bleed)} giây`}</b><span>${by ? '' : mate ? `${esc(mate.name)} cách ${Math.round(mate.pos.distanceTo(p.pos))} m${/cứu/i.test(m.slot(mate).task) ? ', đang tới' : ''}` : 'Không còn ai đứng'}</span>`;
  }
  private marks(m: VucDaMode, p: Character): Mark[] {
    const out: Mark[] = [], t = m.time, b = m.boss, far = (o: { x: number; z: number }) => `${Math.round(Math.hypot(o.x - p.pos.x, o.z - p.pos.z))} m`;
    for (const c of m.chars()) { const s = m.slot(c); if (c === p) continue; if (s.state === 'down') out.push({ x: c.pos.x, y: c.pos.y + 1.1, z: c.pos.z, cls: 'mate', icon: CROSS, text: `${c.name} ${Math.ceil(s.bleed)}`, edge: true, k: s.bleed / RULES.bleed }); else if (s.state === 'up') out.push({ x: c.pos.x, y: c.pos.y + headTopY(c.crouchAmt) + NAME_GAP, z: c.pos.z, cls: 'name', icon: '', text: c.name, over: true }); }
    m.machines.forEach((o) => {
      if (Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < 2.5) return;   // đứng sát máy: dòng Giữ F đã chỉ rồi
      if (b instanceof Dragon && o.kind === 'winch') { const side = o.x < b.x ? 'Trái' : 'Phải'; out.push({ x: o.x, y: 2.1, z: o.z, cls: `winch ${o.state}`, icon: GEAR, edge: true, text: o.state === 'latched' ? `${side}: đã chốt ${Math.ceil(o.until - t)}` : o.state === 'cool' ? `${side}: hồi ${Math.max(0, Math.ceil(o.until - t))}` : `${side}: ${far(o)}` }); }
      else if (m.machineOpen(o)) out.push({ x: o.x, y: o.y + 2, z: o.z, cls: `use${o.kind === 'cabinet' ? ' hot' : ''}`, icon: GEAR, text: `${o.label} ${far(o)}`, edge: true });
    });
    if (m.hold >= 0 && m.hold < RULES.circle.seconds && m.phase === 'wave') { const h = m.holdSpot; out.push({ x: h.x, y: 1.2, z: h.z, cls: 'use', icon: SHIELD, text: `Giữ vòng ${far(h)}`, edge: true }); }
    if (m.cart && m.phase === 'wave') out.push({ x: m.cart.x, y: 2.6, z: m.cart.z, cls: 'use', icon: GEAR, text: `Toa quặng ${far(m.cart)}`, edge: true });
    if (m.phase === 'gather') { const z = marks(m.stage + 1, 'P')[0]; out.push({ x: 0, y: 1.8, z: z.z, cls: 'use', icon: DOOR, text: `Cửa hang ${far({ x: 0, z: z.z })}`, edge: true }); }
    if (b instanceof Boar && b.state === 'track' && b.action === 'rush') { const i = b.baitPillar(p.pos), o = b.pillars[i]; if (o) out.push({ x: o.x, y: 3.9, z: o.z, cls: 'hot', icon: SHIELD, text: 'Dụ vào trụ này', edge: true }); }
    if (b instanceof Dragon && b.state === 'warn' && b.action === 'eclipse') marks(5, 'S').forEach((o) => out.push({ x: o.x, y: 2.6, z: o.z, cls: 'safe', icon: SHIELD, text: `Nấp ${far(o)}`, edge: true }));
    // Thùng đạn: sắp hết đạn thì chỉ thùng gần nhất dù ở xa, còn đạn thì chỉ hiện khi lại gần
    const box = m.slot(p).state === 'up' && m.needsAmmo(p) ? this.crates(m, p).map((o) => ({ o, d: Math.hypot(o.x - p.pos.x, o.z - p.pos.z) })).sort((q, w) => q.d - w.d)[0] : null, low = m.ammoShare(p) < LOW_AMMO;
    if (box && box.d > 2 && (low || box.d < AMMO_NEAR)) out.push({ x: box.o.x, y: box.o.y + 1.3, z: box.o.z, cls: low ? 'hot' : 'use', icon: AMMO, text: `Thùng đạn ${far(box.o)}`, edge: low });
    if (m.order) out.push({ x: m.order.x, y: m.order.y + 0.8, z: m.order.z, cls: 'order', icon: AIM, text: m.order.taken >= 0 ? `${m.char(m.order.taken)?.name ?? ''} nhận` : '', edge: true });
    return out;
  }
  private doors: { x: number; z: number; until: number }[] = [];
  /** Quái, boss và cửa vừa thả quái cho bản đồ nhỏ / bản đồ lớn (người dùng 2026-12-26: "để biết nó xuất hiện ở đâu"). */
  foes(m: VucDaMode): RadarFoe[] {
    if (m.scene) return [];
    this.doors = this.doors.filter((d) => m.time < d.until && d.until - m.time <= DOOR_SHOW);
    const out: RadarFoe[] = this.doors.map((d) => ({ x: d.x, z: d.z, kind: 'door' })), b = m.boss;
    for (const o of m.mobs.list) out.push({ x: o.x, z: o.z, kind: MOBS[o.kind].elite ? 'elite' : 'mob' });
    if (b && b.state !== 'dead' && !b.hidden) out.push({ x: b.x, z: b.z, kind: 'boss' });   // boss đang lặn thì không lộ chỗ
    return out;
  }
  /** Thùng đạn người này lấy được ngay lúc này. */
  crates(m: VucDaMode, c: Character) { return m.scene ? [] : m.ammoSpots().filter((_, i) => m.ammoLeft(c, i) <= 0); }
  private v = new Vector3();
  private taken: DOMRect[] = []; private takenAt = 0;
  /** Chỗ các ô HUD đang chiếm; đọc lại 4 lần mỗi giây để khỏi tính bố cục mỗi khung. */
  private blocks(): DOMRect[] {
    const now = performance.now();
    if (now - this.takenAt > 250) { this.takenAt = now; this.taken = [...document.querySelectorAll(BLOCKS)].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => e.getBoundingClientRect()).filter((v) => v.width > 2 && v.height > 2); }
    return this.taken;
  }
  private drawMarks(list: Mark[], cam: PerspectiveCamera) {
    const box = this.q('.vd-marks'), W = innerWidth, H = innerHeight;
    while (this.marksEl.length < list.length) { const d = document.createElement('div'); box.appendChild(d); this.marksEl.push(d); }
    this.marksEl.forEach((el, i) => {
      const o = list[i];
      if (!o) { el.style.display = 'none'; return; }
      this.v.set(o.x, o.y, o.z).applyMatrix4(cam.matrixWorldInverse); const behind = this.v.z > -0.1;
      this.v.applyMatrix4(cam.projectionMatrix);
      let x = this.v.x, y = this.v.y; if (behind) { x = -x; y = -1.2; }
      const out = behind || Math.abs(x) > 0.94 || Math.abs(y) > 0.86;
      if (out && !o.edge) { el.style.display = 'none'; return; }
      if (out) { const k = Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.78, 1); x /= k; y /= k; x = Math.max(-0.94, Math.min(0.94, x)); }
      // Không đè lên ô HUD: tên đồng đội thì ẩn, dấu nhiệm vụ thì dời tới chỗ trống gần nhất
      let px = ((x + 1) / 2) * W, py = ((1 - y) / 2) * H - (o.over ? el.offsetHeight / 2 + 1 : 0); const hw = Math.max(20, el.offsetWidth / 2) + 4, hh = Math.max(10, el.offsetHeight / 2) + 3;
      const blocks = this.blocks(), free = (a: number, c: number) => a >= hw && a <= W - hw && c >= hh && c <= H - hh && !blocks.some((b) => a + hw > b.left && a - hw < b.right && c + hh > b.top && c - hh < b.bottom);
      const hit = blocks.some((b) => px + hw > b.left && px - hw < b.right && py + hh > b.top && py - hh < b.bottom);
      // Dò vòng rộng dần quanh chỗ cũ tới ô trống đầu tiên
      if (hit && o.edge) search: for (let q = 14; q < 420; q += 14) for (let n = 0; n < 12; n++) { const g = -Math.PI / 2 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (Math.PI / 6), a = px + Math.cos(g) * q, c = py + Math.sin(g) * q; if (free(a, c)) { px = a; py = c; break search; } }
      if (hit && !o.edge) { el.style.display = 'none'; return; }
      const html = `${o.icon}<span>${esc(o.text)}</span>`, cls = `${o.cls}${out ? ' out' : ''}`;
      if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } if (el.className !== cls) el.className = cls;
      el.style.display = ''; el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`;
    });
  }

  // ───────── Phim ─────────

  private sceneHtml(scene: { id: SceneId; t: number } | null) {
    this.q('.vd-scene').classList.toggle('hidden', !scene);
    if (!scene) return;
    const d = scene.id in ENDINGS ? ENDINGS[scene.id as keyof typeof ENDINGS] : BOSSES[scene.id as BossKind], on = scene.t >= SCENES[scene.id].title;
    this.q('.vd-scene').style.backgroundColor = `rgba(4,6,12,${sceneGloom(scene.id, scene.t).toFixed(3)})`;
    this.html('.vd-scene', `<i class="bar"></i><i class="bar low"></i>${on ? `<div class="name ${scene.id}"><b>${d.name}</b><span>${d.title}</span></div>` : ''}`);
  }
  /** Chớp tối ngắn khi chuyển từ phim về mắt người chơi. */
  cut() { const el = this.q('.vd-flash'); el.innerHTML = '<i></i>'; }

  // ───────── Bảng điểm, kết quả ─────────

  table(m: VucDaMode, p: Character) {
    return `<table><tr><th>Người chơi</th><th>Điểm</th><th>Sát thương</th><th>Kéo tời</th><th>Cứu người</th><th>Phá kén</th><th>Bắn lõi</th></tr>${m.ranking().map((s) => `<tr class="${s.id === p.id ? 'me' : ''}"><td>${esc(s.name)}</td><td>${num(points(s.score))}</td><td>${num(s.score.damage)}</td><td>${s.tally.winch}</td><td>${s.tally.rescue}</td><td>${s.tally.cocoon}</td><td>${num(s.tally.core)}</td></tr>`).join('')}</table>`;
  }
  end(m: VucDaMode, p: Character) {
    const mvp = [...m.ranking()].sort((a, b) => mvpPoints(b.score) - mvpPoints(a.score))[0], cp = m.client ? m.netCheckpoint : m.checkpointName, card = (a: string, b: string) => `<div class="gg-title"><b>${a}</b> ${esc(b)}</div>`;
    return { title: m.won ? 'CHIẾN THẮNG' : 'THẤT BẠI', score: `${TIERS[m.tier].name}. ${m.won ? `Còn ${m.tickets} vé` : `Dừng ở ải ${m.stage}: ${room(m.stage).name}`}`, table: this.table(m, p),
      rounds: `<div class="gg-titles">${m.won ? card('MVP', `${mvp?.name ?? ''}, ${mvp ? num(mvpPoints(mvp.score)) : 0} điểm`) : `${m.defeatInfo ? card('Cách né đòn cuối', m.defeatInfo) : ''}${card('Mốc đã lưu', cp)}`}</div>` };
  }
}
export const mobName = (k: MobKind) => MOBS[k].name;
