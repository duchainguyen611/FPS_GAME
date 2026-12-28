import { Vector3, type PerspectiveCamera } from 'three';
import { keybinds } from '../core/keybinds';
import { outfitOf } from '../game/assets';
import { headTopY, type Character } from '../game/character';
import { GIFTS, keyed } from '../game/vucDa/relics';
import { FLOORS, sealGun, sealHp, sealMag, sealReserve, SKILL_MAX } from '../game/vucDa/run';
import { BOSSES, BOTS, dodge, MOBS, RULES, TIERS, type MobKind } from '../game/vucDa/config';
import { sceneGloom, SCENES, type SceneId } from '../game/vucDa/cutscene';
import { objective, TIPS } from '../game/vucDa/guide';
import type { VucDaMode, VucFx } from '../game/vucDa/mode';
import { isElite, mvpPoints, points } from '../game/vucDa/rules';
import { portraitUrl } from '../game/portraits';
import { colorIconUrl } from '../game/weaponIcons';
import { WEAPONS, type WeaponId } from '../game/weapons';
import { room } from '../world/kheVong/layout';
import { GUN_TABS, itemsOf, WHEEL_GAP } from './gunTabs';
import type { RadarFoe } from './hud';
import { skillIcon } from './skillIcons';
import { VucDaHits } from './vucDaHits';

/** Bảng chiến đấu, chọn súng và kỹ năng. Máy chủ xác nhận mọi lựa chọn. */
const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));
const num = (v: number) => Math.round(v).toLocaleString('vi-VN');
const TABS = GUN_TABS, GUNS = itemsOf(TABS);
/** Các ô HUD mà dấu trong thế giới phải tránh. */
const BLOCKS = '#radar, #zone-name, #radio, #chat-log .cl:not(.old), #chat-row, #vitals, #emblem, #ammo, #weaponbox, #killfeed .kf, .vd-top, .vd-team, .vd-bag, .vd-skills, .vd-use, .vd-note.on, .vd-tip.on, .vd-down';
const UP_ICON = {
  life: '<path d="M12 21s-8-5-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6-8 11-8 11z"/>', fire: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-2 2-5 1-9z"/>',
  supply: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zm9 5l7-4m-7 4v7m0-7L5 9" fill="none" stroke="currentColor" stroke-width="2"/>', rescue: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
};
const icon = (p: string) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${p}</svg>`;
const SHIELD = icon('<path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z"/>'), CROSS = icon(UP_ICON.rescue), GEAR = icon('<path d="M10 2h4l.6 3 2.600 1.500L20 5.500l2 3.500-2.200 2v2L22 15l-2 3.500-2.800-1L14.600 19 14 22h-4l-.6-3-2.600-1.500-2.800 1L2 15l2.200-2v-2L2 9l2-3.500 2.800 1L9.400 5zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>');
const NADE = icon('<path d="M10 2h5l3 3-1 1-2-1v2.500A7 7 0 1 1 9 7.500V4z"/>'), TICKET = icon('<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/>'), AIM = icon('<path d="M11 1h2v4a7 7 0 0 1 6 6h4v2h-4a7 7 0 0 1-6 6v4h-2v-4a7 7 0 0 1-6-6H1v-2h4a7 7 0 0 1 6-6zm1 6a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>');
const AMMO = icon('<path d="M6 22V10l2-5 2 5v12zm8 0V10l2-5 2 5v12z"/>');
/** Phím vật lý của bốn ô kỹ năng; trong Vượt ải các phím này không làm việc khác (Q đổi súng, C ngồi, X ping tạm nghỉ). */
export const SKILL_KEYS = ['KeyE', 'KeyQ', 'KeyC', 'KeyX'];
const KEY = SKILL_KEYS.map((k) => k.slice(3)), GROUP = { counter: 'Khắc chế boss', weapon: 'Vũ khí', support: 'Hậu cần', relic: 'Chiến lợi phẩm' };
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
  private cache = new Map<string, string>();
  private tab = -1;
  private m: VucDaMode | null = null; private p: Character | null = null;
  private noteLeft = 0; private tipLeft = 0; private told = new Set<string>(); private tips: string[] = [];
  private seenRest = '';
  /** Bảng sức mạnh (phím H) đang mở; không giữ chuột nên vẫn đi và bắn được. */ private powers = false;
  private marksEl: HTMLElement[] = [];

  constructor(parent: HTMLElement) {
    this.root.id = 'vd-hud'; this.root.className = 'hidden';
    this.root.innerHTML = ['top', 'team', 'bag', 'skills', 'marks', 'use', 'note', 'tip', 'down', 'board hidden', 'board mine hidden', 'panel hidden', 'scene hidden'].map((c) => `<div class="vd-${c}"></div>`).join('') + '<div class="vd-flash"></div>';
    this.root.append(this.hits.layer);
    parent.append(this.root);
    this.q('.vd-panel').addEventListener('click', (e) => this.press((e.target as HTMLElement).closest('button')));
    window.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
  }
  private q(s: string) { return this.root.querySelector<HTMLElement>(s)!; }
  private html(sel: string, html: string) { if (this.cache.get(sel) === html) return; this.cache.set(sel, html); this.q(sel).innerHTML = html; }
  show(on: boolean) {
    this.close(); this.powers = false; this.root.classList.toggle('hidden', !on);
    this.hits.clear();
    this.noteLeft = this.tipLeft = 0; this.doors = []; this.told.clear(); this.tips = []; this.seenRest = ''; this.cache.clear(); this.faces = [];
    for (const c of ['.vd-note', '.vd-tip']) this.q(c).classList.remove('on');
    for (const c of ['.vd-scene', '.vd-board', '.mine']) this.q(c).classList.add('hidden');
    document.body.classList.remove('vuc-scene', 'vuc-down');
    if (on) this.tip('start');
  }

  // ───────── Bảng kho súng, kỹ năng ─────────

  open(panel: VdPanel, m: VucDaMode, p: Character) {
    if (!m.shopping || (panel === 'up' && m.phase !== 'gift')) return;
    this.powers = false; this.panel = panel; this.m = m; this.p = p; this.tab = -1;
    this.q('.vd-panel').classList.remove('hidden');
    this.draw();
  }
  close(_unlocked = false) { this.panel = null; this.q('.vd-panel').classList.add('hidden'); }
  relocked() { /* không có dòng nhắc riêng */ }
  /** Phím B: kho súng (giữa ải thì bảng kỹ năng trước). */
  toggle(m: VucDaMode, p: Character) {
    if (this.panel === 'shop' && this.tab >= 0) { this.tab = -1; this.draw(); return; }
    if (this.panel) { this.close(); return; }
    this.open(m.phase === 'gift' ? 'up' : 'shop', m, p);
  }
  /** Phím H: mở / đóng bảng sức mạnh đang có. */
  togglePowers() { this.powers = !this.powers; if (this.powers) this.close(); }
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
    if (this.panel === 'up') { this.pick(n - 1); return; }
    if (this.tab < 0) { if (TABS[n - 1]) { this.tab = n - 1; this.draw(); } return; }
    const id = GUNS[this.tab][n - 1]; if (id) this.gun(id);
  }
  private pick(i: number) { if (this.m?.phase === 'gift' && this.m.canTake(this.m.slot(this.p!), i)) { this.onAct('gift', i); this.close(); } }
  private gun(id: WeaponId) { this.onAct('gun', id); this.tab = -1; this.draw(); }
  private press(el: HTMLButtonElement | null) {
    if (!el || !this.panel || el.disabled) return;
    const d = el.dataset;
    if (d.tab !== undefined) { this.tab = Number(d.tab); this.draw(); } else if (d.gun) this.gun(d.gun as WeaponId); else if (d.up) this.pick(Number(d.up));
    else if (d.back) this.back(); else if (d.go) this.swap(); else if (d.ready) this.ready();
  }
  /** E đổi qua lại kỹ năng và kho súng ở giờ nghỉ; R sẵn sàng. */
  swap() { if (this.panel && this.m!.phase === 'gift') this.open(this.panel === 'up' ? 'shop' : 'up', this.m!, this.p!); }
  ready() { if (this.panel && this.m?.phase !== 'gift' && this.m?.phase !== 'hint') { this.onAct('ready'); this.close(); } }
  sync(m: VucDaMode, p: Character) {
    // Vào giờ nghỉ: mở sẵn bảng kỹ năng một lần
    const key = `${m.run.id}:${m.floor}`;
    if (!m.frozen && m.phase === 'gift' && m.slot(p).pick < 0 && this.seenRest !== key) { this.seenRest = key; this.close(); this.open('up', m, p); }
    if (!this.panel) return;
    if (!m.shopping || (this.panel === 'up' && m.phase !== 'gift')) this.close(); else this.draw();
  }
  private draw() {
    const m = this.m!, p = this.p!, s = m.slot(p), left = Math.max(0, Math.ceil(m.left)), n = (i: number) => (i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : '');
    const ready = m.phase !== 'prep' && m.phase !== 'station' ? '' : `<button data-ready="1" class="vd-ready${s.ready ? ' on' : ''}">${s.ready ? 'Đã sẵn sàng' : 'Sẵn sàng'} <kbd>${keybinds.label('reload')}</kbd></button>`;
    let h = '';
    if (this.panel === 'up') {
      const next = BOSSES[m.run.order[m.floor]], mine = keyed(s), use = (id: string) => `<small class="${GIFTS[id].manual ? 'key' : ''}">${GIFTS[id].manual ? 'Bấm phím để dùng' : 'Tự chạy'}</small>`;
      const card = (id: string, attr: string, key: string, tag: string) => `<button ${attr}><kbd>${key}</kbd>${skillIcon(id)}<small>${tag}</small><h3>${esc(GIFTS[id].name)}</h3><p>${esc(GIFTS[id].effect)}</p>${use(id)}</button>`;
      h = `<header><b>Ải ${m.floor + 1} · ${next.name}</b><span>Chọn một kỹ năng trong <b>${left}</b> giây</span></header>
        <p class="vd-danger">${esc(next.phases[0].cue)}</p><div class="ups">${s.offer.map((id, i) => card(id, `data-up="${i}" class="${s.pick === i ? 'on' : ''}"${m.canTake(s, i) ? '' : ' disabled'}`, String(i + 1), !m.canTake(s, i) ? 'Đã đủ 4 kỹ năng' : i ? GROUP[GIFTS[id].group] : 'Của boss vừa hạ')).join('')}</div>
        <footer><button data-go="shop">Đổi súng <kbd>${KEY[0]}</kbd></button><span>Kỹ năng bấm phím ${mine.length}/${SKILL_MAX}${mine.length >= SKILL_MAX ? ': đã đủ, chỉ còn lấy món tự chạy' : ', đủ 4 là không đổi được nữa nên hãy chọn kỹ'}. Món tự chạy không chiếm ô.</span></footer>`;
    }
    else {
      const img = (id: WeaponId) => { const u = colorIconUrl(id); return u ? `<img alt="" src="${u}">` : ''; }, own = (id: WeaponId) => s.gun.primary === id || s.gun.secondary === id;
      const cards = this.tab < 0 ? TABS.map((t, i) => { const o = GUNS[i].find(own); return `<button data-tab="${i}" class="${o ? 'on' : ''}">${n(i)}${img(o ?? GUNS[i][0])}<span>${t.name}</span>${o ? `<small>${WEAPONS[o].name}</small>` : ''}</button>`; })
        : GUNS[this.tab].map((id, i) => `<button data-gun="${id}" class="${own(id) ? 'on' : ''}">${n(i)}${img(id)}<span>${WEAPONS[id].name}</span>${own(id) ? '<small>Đang mang</small>' : ''}</button>`);
      h = `<header><b>${this.tab < 0 ? 'Kho súng' : TABS[this.tab].name}</b><span>Miễn phí, còn <b>${left}</b> giây</span></header><div class="guns" style="--n:${cards.length > 5 ? Math.ceil(cards.length / 2) : cards.length}">${cards.join('')}</div><footer>${this.tab < 0 ? '' : `<button data-back="1">Quay lại <kbd>${keybinds.label('buy')}</kbd></button>`}${m.phase === 'gift' ? `<button data-go="up">Kỹ năng <kbd>${KEY[0]}</kbd></button>` : ''}<span>Súng khác nhau về cách bắn, sát thương bền gần như nhau trong chế độ này</span>${ready}</footer>`;
    }
    this.html('.vd-panel', h);
  }

  // ───────── Thông báo ─────────

  note(title: string, sub = '', secs = 3, cls = '') { const el = this.q('.vd-note'); el.className = `vd-note on ${cls}`; el.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; this.noteLeft = secs; }
  /** Gợi ý chỉ hiện một lần mỗi trận, xếp hàng để không đè nhau. */
  tip(k: string) { if (!TIPS[k] || this.told.has(k)) return; this.told.add(k); this.tips.push(TIPS[k]); }
  event(e: VucFx, m: VucDaMode, p: Character) {
    const who = (id: number) => (id === p.id ? 'Bạn' : m.char(id)?.name ?? '');
    switch (e.k) {
      case 'state':
        if (e.p === 'prep') this.note(`Ải ${e.f} · ${room(e.s).name}`, `Bấm ${keybinds.label('buy')} để chọn súng`, 4);
        else if (e.p === 'wave') this.note(`Hiệp ${e.w + 1}/${m.waves}`, '', 2);
        else if (e.p === 'station') this.note('Trạm nghỉ', 'Chọn súng trước khi gặp boss');
        else if (e.p === 'hint') this.note(`Đã nhận ấn thứ ${e.f}`, 'Chuẩn bị chọn kỹ năng', 3, 'good');
        else if (e.p === 'defeat') this.note('Cả đội đã gục', 'Lượt leo kết thúc', 4, 'bad');
        break;
      case 'saveFail': this.note('Không lưu được lượt', 'Trận đấu tiếp tục', 4, 'bad'); break;
      case 'expose': this.note('Lộ điểm yếu', objective(m, p), 2.4, 'good'); break;
      case 'phase': this.note(e.p === 2 ? 'Cuồng nộ' : 'Đổi pha', m.boss ? objective(m, p) : '', 2.6, 'bad'); break;
      case 'latchMiss': this.note('Tuột tời', 'Hai người cần kéo gần cùng lúc', 2.6, 'warn'); break;
      case 'down': if (e.c === p.id) { this.close(); this.note('Bạn đã gục', dodge(e.src)?.tip ?? '', 4.5, 'bad'); this.tip('down'); } else { this.note(`${who(e.c)} đã gục`, 'Tới cứu trước khi hết giờ', 2.4, 'warn'); this.tip('mate'); } break;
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
    this.sceneHtml(scene, m);
    if (scene || m.phase === 'over') this.powers = false;
    const mine = this.powers && !tab;
    this.hits.update(camera, dt, this.reduced, !!this.panel || tab || mine || down, scene?.id);
    this.html('.vd-top', this.topHtml(m, p));
    this.html('.vd-team', this.teamHtml(m, p));
    this.html('.vd-bag', `<span class="${me.kits ? '' : 'none'}"><kbd>${keybinds.label('drop')}</kbd>${CROSS}<b>${me.kits}</b></span><span class="${p.grenades.length ? '' : 'none'}"><kbd>${keybinds.label('slot4')}</kbd>${NADE}<b>${p.grenades.length}</b></span><span>${TICKET}<b>${m.run.seals}</b> ấn</span><span><kbd>${keybinds.label('powers')}</kbd>Sức mạnh</span>`);
    this.html('.vd-skills', down || scene ? '' : this.skillsHtml(m, p));
    this.useHtml(m, p);
    this.html('.vd-down', !down || scene ? '' : me.state === 'down' ? this.downHtml(m, p) : `<b>Đang xem ${esc(view.name)}</b><span>Bạn trở lại khi đợt này kết thúc hoặc boss đổi pha. Bấm chuột trái để đổi người</span>`);
    this.drawMarks(scene ? [] : this.marks(m, p), camera);
    this.q('.vd-board').classList.toggle('hidden', !tab);
    this.q('.mine').classList.toggle('hidden', !mine);
    if (mine) this.html('.mine', this.powersHtml(m, p));
    if (tab) this.html('.vd-board', `<header><b>Vượt ải · ${TIERS[m.tier].name}</b><span>Ải ${m.floor}/${FLOORS} · ${m.run.seals} ấn · F2 ${me.vote ? 'hủy đề nghị' : 'lưu và rời'} (${m.votes.yes}/${m.votes.need})</span></header>${this.table(m, p)}`);
  }
  /** Bốn ô kỹ năng trên một hàng ngang: phím, hình, tên, giây hồi. */
  private skillsHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), mine = keyed(s);
    return KEY.map((key, i) => {
      const g = GIFTS[mine[i]];
      if (!g) return `<div class="none"><i><kbd>${key}</kbd></i><span>Trống</span></div>`;
      const q = s.g[g.id], cd = Math.ceil((q?.cd ?? 0) - m.time);
      return `<div class="${q && q.until > m.time ? 'on' : cd > 0 ? 'cool' : ''}"><i><kbd>${key}</kbd>${skillIcon(g.id)}${cd > 0 ? `<b>${cd}</b>` : ''}</i><span>${esc(g.name)}</span></div>`;
    }).join('');
  }
  /** Mọi kỹ năng đang có và chỉ số cộng từ ấn. */
  private powersHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), seals = m.run.seals, mine = keyed(s), auto = s.took.filter((id) => GIFTS[id] && !GIFTS[id].manual);
    const pct = (k: number) => `+${Math.round((k - 1) * 100)}%`, stat = (v: string, t: string) => `<div><b>${v}</b><span>${t}</span></div>`;
    const rows = (l: string[], tag: (i: number) => string) => `<ul>${l.map((id, i) => { const g = GIFTS[id], cd = Math.ceil((s.g[id]?.cd ?? 0) - m.time); return `<li><i>${skillIcon(id)}</i><b>${esc(g.name)}</b><span>${esc(g.effect)}</span><small class="${g.manual ? 'key' : ''}">${cd > 0 ? `Hồi ${cd} giây` : tag(i)}</small></li>`; }).join('')}</ul>`;
    const none = m.phase === 'gift' ? `Bấm ${keybinds.label('buy')} để chọn.` : 'Chưa có. Hạ boss để được chọn.';
    return `<header><b>Sức mạnh của bạn</b><span>${keybinds.label('powers')} để đóng</span></header>
      <h4>Cộng thêm nhờ qua ${seals} ải</h4><div class="stats">${stat(`+${sealHp(seals) - sealHp(0)}`, 'Máu tối đa')}${stat(pct(sealGun(seals)), 'Sát thương súng')}${stat(pct(sealMag(seals)), 'Băng đạn đang lắp')}${stat(pct(sealReserve(seals)), 'Đạn dự trữ')}</div>
      <h4>Kỹ năng bấm phím: ${mine.length}/${SKILL_MAX}</h4>${mine.length ? rows(mine, (i) => `Bấm ${KEY[i]}`) : `<p class="none">${none}</p>`}
      <h4>Tự chạy: ${auto.length}, giữ đến hết lượt</h4>${auto.length ? rows(auto, () => 'Tự chạy') : `<p class="none">${none}</p>`}`;
  }
  private topHtml(m: VucDaMode, p: Character) {
    const b = m.boss, n = m.enemies, f = keybinds.label('inspect');
    const obj = `<div class="obj">${m.votes.yes ? `F2 lưu và rời (${m.votes.yes}/${m.votes.need}) · ` : ''}${esc(objective(m, p, f))}</div>`;
    if (!b || m.phase !== 'boss' || b.state === 'intro') return `<div class="line"><b>${room(m.stage).name}</b><i>Ải ${m.floor}/${FLOORS}</i>${m.phase === 'wave' ? `<i>Hiệp ${m.wave + 1}/${m.waves} · ${n} quái</i>` : ''}</div>${obj}`;
    const d = BOSSES[b.kind], pct = b.hp / b.max * 100, weak = b.weak ? Math.max(0, b.weak.until - m.time) : 0;
    return `<div class="line boss"><b>${d.name}</b><i>Ải ${m.floor}/${FLOORS} · Pha ${b.phase + 1}/3</i><i>${num(b.hp)} / ${num(b.max)}</i></div><div class="hp${b.weak ? ' weak' : !b.vulnerable ? ' off' : ''}"><u style="width:${pct.toFixed(1)}%"></u>${d.thresholds.map((t) => `<s style="left:${t}%"></s>`).join('')}</div>`
      + (b.weak ? `<div class="open">${AIM}<b>Điểm yếu mở</b> ${weak.toFixed(1)} giây</div>` : '') + obj;
  }
  /** Ảnh đại diện của người ở chỗ `i`, đặt làm biến CSS để bảng đội vẽ lại không phải nạp lại ảnh. false: chưa có ảnh. */
  private face(c: Character, i: number): boolean {
    const key = `${outfitOf(c.side)}:${c.id}`;
    if (this.faces[i]?.key !== key) { const url = portraitUrl(outfitOf(c.side), c.id); this.faces[i] = { key, ok: !!url }; this.q('.vd-team').style.setProperty(`--face${i}`, url ? `url("${url}")` : 'none'); }
    return this.faces[i].ok;
  }
  private faces: { key: string; ok: boolean }[] = [];
  private teamHtml(m: VucDaMode, p: Character) {
    return m.host.chars.map((c, i) => {
      const s = m.slot(c), max = m.maxHp, hp = s.state === 'up' ? c.health : 0, by = m.host.chars.find((o) => { const u = m.slot(o).use; return u?.kind === 'revive' && u.id === c.id; }), role = c.human ? (c === p ? 'Bạn' : 'Người chơi') : BOTS.find((b) => b.name === c.name)?.label ?? '';
      const use = by ? m.slot(by).use! : null, state = s.state === 'down' ? (use ? `${esc(by!.name)} đang cứu` : `Gục, còn ${Math.ceil(s.bleed)} giây`) : s.state === 'out' ? 'Chờ trở lại' : s.heal ? 'Đang băng bó' : s.use ? esc(s.use.label) : m.shopping && s.ready ? 'Sẵn sàng' : esc(s.task || role);
      const bar = s.state === 'down' ? (use ? use.held / use.need : s.bleed / RULES.bleed) : hp / max;
      return `<div class="${s.state}${use ? ' help' : ''}${c === p ? ' me' : ''}${hp / max < 0.35 ? ' low' : ''}"><em style="background-image:var(--face${i})">${this.face(c, i) ? '' : esc(c.name.slice(0, 1).toUpperCase())}</em><span><b>${esc(c.name)}</b><small>${state}</small><u><i style="width:${(Math.min(1, Math.max(0, bar)) * 100).toFixed(0)}%"></i></u></span><strong>${s.state === 'up' ? Math.ceil(hp) : ''}</strong></div>`;
    }).join('');
  }
  private useHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), f = keybinds.label('inspect'), u = s.use ?? (s.state === 'up' && m.phase !== 'over' && !s.heal && !m.scene ? m.usable(p) : null);
    const pct = s.heal ? 1 - (s.heal.until - m.time) / RULES.medkit.time : s.use ? s.use.held / s.use.need : 0;
    this.html('.vd-use', s.heal ? `<b>Đang băng bó</b><u><i style="width:${(pct * 100).toFixed(0)}%"></i></u>` : u ? `<b><kbd>${f}</kbd>${s.use ? esc(u.label) : `Giữ: ${esc(u.label)}`}</b>${s.use ? `<u><i style="width:${(pct * 100).toFixed(0)}%"></i></u>` : ''}` : '');
  }
  /** Bạn gục: bot nào đang tới và còn bao xa (mục 09). */
  private downHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), by = m.host.chars.find((o) => m.slot(o).use?.kind === 'revive' && m.slot(o).use!.id === p.id);
    const mate = by ?? m.up().filter((o) => o !== p).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
    return `<b>${by ? `${esc(by.name)} đang cứu bạn` : `Bạn gục, còn ${Math.ceil(s.bleed)} giây`}</b><span>${by ? '' : mate ? `${esc(mate.name)} cách ${Math.round(mate.pos.distanceTo(p.pos))} m${/cứu/i.test(m.slot(mate).task) ? ', đang tới' : ''}` : 'Không còn ai đứng'}</span>`;
  }
  private marks(m: VucDaMode, p: Character): Mark[] {
    const out: Mark[] = [], t = m.time, far = (o: { x: number; z: number }) => `${Math.round(Math.hypot(o.x - p.pos.x, o.z - p.pos.z))} m`;
    for (const c of m.host.chars) { const s = m.slot(c); if (c === p) continue; if (s.state === 'down') out.push({ x: c.pos.x, y: c.pos.y + 1.1, z: c.pos.z, cls: 'mate', icon: CROSS, text: `${c.name} ${Math.ceil(s.bleed)}`, edge: true, k: s.bleed / RULES.bleed }); else if (s.state === 'up') out.push({ x: c.pos.x, y: c.pos.y + headTopY(c.crouchAmt) + NAME_GAP, z: c.pos.z, cls: 'name', icon: '', text: c.name, over: true }); }
    for (const o of m.devices) {
      if (o.state !== 'held' && (o.state !== 'ready' || o.act === 'none')) continue;
      if (o.act === 'use' && Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < 2.2 && o.state === 'ready') continue;
      const action = { shoot: 'Bắn', bait: 'Dụ vào', stand: 'Đứng lên', use: '', none: '' }[o.act];
      const text = o.state === 'held' ? `${o.label} · ${Math.ceil(o.until - t)}s` : `${action} ${o.label} · ${far(o)}`;
      out.push({ x: o.x, y: o.y + 2, z: o.z, cls: o.tell ? 'hot' : 'use', icon: o.act === 'shoot' ? AIM : GEAR, edge: true, text });
    }
    const aim = m.marchAim; if (aim && m.march!.step !== 1 && !m.past(p) && Math.hypot(aim.x - p.pos.x, aim.z - p.pos.z) > 6) out.push({ x: aim.x, y: 2.4, z: aim.z, cls: 'use', icon: SHIELD, text: `Lối sang ${room(m.march!.to).name} · ${far(aim)}`, edge: true });
    const task = m.task;
    if (task && task.r && task.got < task.need && !task.on && m.phase === 'wave') out.push({ ...task, y: task.y + 1.5, cls: 'use', icon: SHIELD, text: `${task.kind === 'cart' ? 'Toa quặng' : 'Giữ vòng'} · ${far(task)}`, edge: true });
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
    for (const o of m.mobs.list) out.push({ x: o.x, z: o.z, kind: isElite(o.kind) ? 'elite' : 'mob' });
    if (b && b.state !== 'dead') out.push({ x: b.x, z: b.z, kind: 'boss' });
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
    const box = this.q('.vd-marks'), W = innerWidth, H = innerHeight, placed: DOMRect[] = [];   // dấu đã đặt trong khung này: dấu sau tránh dấu trước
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
      // Ghi chữ trước rồi mới đo bề rộng, để dấu vừa hiện cũng nằm trọn trong màn hình
      const html = `${o.icon}<span>${esc(o.text)}</span>`, cls = `${o.cls}${out ? ' out' : ''}`;
      if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } if (el.className !== cls) el.className = cls;
      el.style.display = '';
      // Không đè lên ô HUD: tên đồng đội thì ẩn, dấu nhiệm vụ thì dời tới chỗ trống gần nhất
      let px = ((x + 1) / 2) * W, py = ((1 - y) / 2) * H - (o.over ? el.offsetHeight / 2 + 1 : 0); const hw = Math.max(20, el.offsetWidth / 2) + 4, hh = Math.max(10, el.offsetHeight / 2) + 3;
      const blocks = o.edge ? [...this.blocks(), ...placed] : this.blocks(), free = (a: number, c: number) => a >= hw && a <= W - hw && c >= hh && c <= H - hh && !blocks.some((b) => a + hw > b.left && a - hw < b.right && c + hh > b.top && c - hh < b.bottom);
      if (o.edge) { px = Math.max(hw, Math.min(W - hw, px)); py = Math.max(hh, Math.min(H - hh, py)); }
      const hit = blocks.some((b) => px + hw > b.left && px - hw < b.right && py + hh > b.top && py - hh < b.bottom);
      // Dò vòng rộng dần quanh chỗ cũ tới ô trống đầu tiên
      if (hit && o.edge) search: for (let q = 14; q < 420; q += 14) for (let n = 0; n < 12; n++) { const g = -Math.PI / 2 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (Math.PI / 6), a = px + Math.cos(g) * q, c = py + Math.sin(g) * q; if (free(a, c)) { px = a; py = c; break search; } }
      if (hit && !o.edge) { el.style.display = 'none'; return; }
      if (o.edge) placed.push(new DOMRect(px - hw + 3, py - hh + 3, hw * 2 - 6, hh * 2 - 6));
      el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`;
    });
  }

  // ───────── Phim ─────────

  private sceneHtml(scene: { id: SceneId; t: number } | null, m: VucDaMode) {
    this.q('.vd-scene').classList.toggle('hidden', !scene);
    if (!scene) return;
    const boss = BOSSES[m.kind], on = scene.t >= SCENES[scene.id].title;
    const d = scene.id.startsWith('ket_') ? { name: 'Bình minh trên đỉnh mỏ', title: 'Đã phá đủ 12 ấn' }
      : scene.id.startsWith('chet_') ? { name: boss.name + ' đã gục', title: boss.death }
      : { name: boss.name, title: `Ải ${m.floor} · ${boss.sign} · ${boss.yard}` };
    this.q('.vd-scene').style.backgroundColor = `rgba(4,6,12,${sceneGloom(scene.id, scene.t).toFixed(3)})`;
    this.html('.vd-scene', `<i class="bar"></i><i class="bar low"></i>${on ? `<div class="name ${scene.id}"><b>${d.name}</b><span>${d.title}</span></div>` : ''}`);
  }
  /** Chớp tối ngắn khi chuyển từ phim về mắt người chơi. */
  cut() { const el = this.q('.vd-flash'); el.innerHTML = '<i></i>'; }

  // ───────── Bảng điểm, kết quả ─────────

  table(m: VucDaMode, p: Character) {
    return `<table><tr><th>Người chơi</th><th>Điểm</th><th>Sát thương</th><th>Thao tác</th><th>Cứu người</th><th>Ngắt chiêu</th><th>Điểm yếu</th></tr>${m.ranking().map((s) => `<tr class="${s.id === p.id ? 'me' : ''}"><td>${esc(s.name)}</td><td>${num(points(s.score))}</td><td>${num(s.score.damage)}</td><td>${s.tally.steps}</td><td>${s.tally.rescue}</td><td>${s.tally.cuts}</td><td>${num(s.tally.core)}</td></tr>`).join('')}</table>`;
  }
  end(m: VucDaMode, p: Character) {
    const mvp = [...m.ranking()].sort((a, b) => mvpPoints(b.score) - mvpPoints(a.score))[0], card = (a: string, b: string) => `<div class="gg-title"><b>${a}</b> ${esc(b)}</div>`;
    const saved = m.ended === 'suspended';
    return { title: saved ? 'ĐÃ TẠM NGHỈ' : m.won ? 'CHIẾN THẮNG' : 'THẤT BẠI',
      score: `${TIERS[m.tier].name} · Ải ${m.floor}/${FLOORS} · ${m.run.seals} ấn`, table: this.table(m, p),
      rounds: `<div class="gg-titles">${saved ? card('Tiếp tục', 'Chủ phòng có thể mở lại lượt này từ sảnh') : m.won ? card('MVP', `${mvp?.name ?? ''}, ${mvp ? num(mvpPoints(mvp.score)) : 0} điểm`) : m.defeatInfo ? card(esc(m.defeatInfo.name), m.defeatInfo.tip) : ''}</div>` };
  }
}
export const mobName = (k: MobKind) => MOBS[k].name;
