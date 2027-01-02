import { Vector3, type PerspectiveCamera } from 'three';
import { keybinds, keyLabel } from '../core/keybinds';
import { outfitOf } from '../game/assets';
import { headTopY, type Character } from '../game/character';
import { GIFTS, GROUP_NAMES, keyed, SEAL_TIERS, SKILL_MAX, tierAt } from '../game/vucDa/an';
import { FLOORS, sealGun, sealMag, sealReserve } from '../game/vucDa/run';
import { BOSS_RULES as BR, BOSSES, BOTS, dodge, formOf, MOBS, RULES, SIDE, TIERS, type MobKind } from '../game/vucDa/config';
import { sceneGloom, SCENES, type SceneId } from '../game/vucDa/cutscene';
import './hacLong.css';
import './vucDaSeals.css';
import { bossSpots, lureSpot, objective, plan, planText, TIPS, tipTime } from '../game/vucDa/guide';
import type { Phase, VucDaMode, VucFx } from '../game/vucDa/mode';
import { LADDER_DOWN, REST } from '../game/vucDa/rest';
import { isElite, mvpPoints, points } from '../game/vucDa/rules';
import { SIDE_TEXT, type SideAct, type SideKind } from '../game/vucDa/sideTypes';
import { portraitUrl } from '../game/portraits';
import { room } from '../world/kheVong/layout';
import { GunShop } from './gunShop';
import { GUN_TABS, listsOf } from './gunTabs';
import type { RadarFoe } from './hud';
import { sealIcon } from './skillIcons';
import { VucDaHits } from './vucDaHits';
import { Passives } from './vucDaPassives';
import { sideHtml, sideMarks, sidePrize } from './vucDaSide';
import { esc, gainHtml, infoHtml, keyHtml, mineHtml, mineShell, rowsHtml, sealCells, sealKey, type SealRow, shellHtml, shown, words } from './vucDaTeamSeals';
import { clock, column, damageCell, faceCell, headRow, int, nameCell, num as cell, row, scoreBar, side, steps, TabBoard, title, type BoardView } from './tabBoard';

/** Bảng chiến đấu, chọn súng và chọn ấn. Máy chủ xác nhận mọi lựa chọn. */
const num = (v: number) => Math.round(v).toLocaleString('vi-VN');
const SHOP = listsOf(GUN_TABS);
/** Các ô HUD mà dấu trong thế giới phải tránh. */
const BLOCKS = '#radar, #zone-name, #radio, #chat-hint, #chat-log .cl:not(.old), #chat-row, #vitals, #emblem, #ammo, #weaponbox, #killfeed .kf, .vd-top, .vd-job > *, .vd-team, .vd-bag, .vd-skills, .vd-use, .vd-note.on, .vd-tip.on, .vd-down';
const UP_ICON = {
  life: '<path d="M12 21s-8-5-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6-8 11-8 11z"/>', fire: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-2 2-5 1-9z"/>',
  supply: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zm9 5l7-4m-7 4v7m0-7L5 9" fill="none" stroke="currentColor" stroke-width="2"/>', rescue: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
};
const icon = (p: string) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${p}</svg>`;
const SHIELD = icon('<path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z"/>'), CROSS = icon(UP_ICON.rescue), GEAR = icon('<path d="M10 2h4l.6 3 2.600 1.500L20 5.500l2 3.500-2.200 2v2L22 15l-2 3.500-2.800-1L14.600 19 14 22h-4l-.6-3-2.600-1.500-2.800 1L2 15l2.200-2v-2L2 9l2-3.500 2.800 1L9.400 5zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>');
const TICKET = icon('<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/>'), AIM = icon('<path d="M11 1h2v4a7 7 0 0 1 6 6h4v2h-4a7 7 0 0 1-6 6v4h-2v-4a7 7 0 0 1-6-6H1v-2h4a7 7 0 0 1 6-6zm1 6a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>');
/** Hình của việc riêng theo cách làm, dùng chung cho thẻ và dấu chỉ chỗ. */
const sideIcon = (act: SideAct) => (act === 'shoot' ? AIM : act === 'use' ? GEAR : SHIELD);
const AMMO = icon('<path d="M6 22V10l2-5 2 5v12zm8 0V10l2-5 2 5v12z"/>');
/** Phím vật lý của bốn ô kỹ năng; trong Vượt ải các phím này không làm việc khác (Q đổi súng, C ngồi, X ping tạm nghỉ). */
export const SKILL_KEYS = ['KeyE', 'KeyQ', 'KeyC', 'KeyX'];
const KEY = SKILL_KEYS.map((k) => k.slice(3));
/** Phím chính của bảng ấn của đội, của riêng mình. */
const powersKey = () => keyLabel(keybinds.get('powers')[0]), ownKey = () => keyLabel(keybinds.get('ownSeals')[0]);
const roleOf = (c: Character, p: Character) => (c.human ? (c === p ? 'Bạn' : 'Người chơi') : BOTS.find((b) => b.name === c.name)?.label ?? '');
/** Mặt ấn trong khung đúng mốc. */
const seal = (id: string) => sealIcon(id, GIFTS[id].tier);
/** Dấu thùng đạn: tầm hiện khi còn đạn (m) và mức đạn dự trữ coi là sắp hết; cửa thả quái còn nháy trên bản đồ bao lâu (giây). */
const AMMO_NEAR = 14, LOW_AMMO = 0.35, DOOR_SHOW = 3;
/** Tên từng pha, ghi ở bảng Tab. */
const PHASE_NAME: Partial<Record<Phase, string>> = { prep: 'chuẩn bị', wave: 'đang dọn quái', gap: 'nghỉ giữa hiệp', station: 'trạm nghỉ', boss: 'đánh boss', slain: 'boss đã gục', hint: 'đã qua ải', gift: 'chọn ấn', march: 'sang ải sau', victory: 'chiến thắng', defeat: 'cả đội đã gục' };
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** seals: ấn của cả đội (~); mine: ấn của riêng mình (H). */
export type VdPanel = 'shop' | 'up' | 'seals' | 'mine';
const isSeals = (p: VdPanel | null): p is 'seals' | 'mine' => p === 'seals' || p === 'mine';
/** Khe hở (m) giữa đỉnh mũ và chân chữ tên đồng đội: sát đầu mà không chạm (người dùng 2026-12-26). */
const NAME_GAP = 0.06;
interface Mark { x: number; y: number; z: number; cls: string; icon: string; text: string; edge?: boolean; k?: number; /** Chữ nằm hẳn phía trên điểm này (tên trên đầu) thay vì lấy điểm làm tâm. */ over?: boolean }

export class VucDaHud {
  onAct: (a: string, v?: unknown) => void = () => {};
  panel: VdPanel | null = null;
  reduced = false;
  readonly hits = new VucDaHits();
  /** Icon nhỏ của các ấn tự chạy đang có hiệu lực hoặc đang hồi. */ readonly passives = new Passives();
  private root = document.createElement('div');
  private cache = new Map<string, string>();
  private shop = new GunShop();
  private m: VucDaMode | null = null; private p: Character | null = null;
  private noteLeft = 0; private tipLeft = 0; private told = new Set<string>(); private tips: string[] = [];
  private seenRest = '';
  /** Ô ấn vừa bị đồng đội lấy mất và đổi sang ấn khác: báo ngay trong bảng vì bảng che dòng thông báo. */ private lost = { i: -1, text: '', until: 0 };
  /** Bảng ấn của đội: ấn đang xem, và bảng phải quay về khi đóng (mở từ bảng chọn ấn hoặc kho súng). */ private look = ''; private from: VdPanel | null = null;
  private marksEl: HTMLElement[] = [];
  /** Số lá chắn cạnh số máu; ẩn khi không có lá chắn. */ private guardEl = document.createElement('div'); private guardN = -1;

  private titled = false;
  private board: TabBoard;
  constructor(parent: HTMLElement) {
    this.root.id = 'vd-hud'; this.root.className = 'hidden';
    this.root.innerHTML = ['top', 'job', 'team', 'bag', 'skills', 'marks', 'use', 'note', 'tip', 'down', 'board hidden', 'panel hidden', 'scene hidden'].map((c) => `<div class="vd-${c}"></div>`).join('') + '<div class="vd-flash"></div>';
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(([e]) => this.root.style.setProperty('--job-h', `${Math.ceil(e.contentRect.height)}px`)).observe(this.q('.vd-job'));
    this.root.append(this.hits.layer, this.passives.root);
    parent.append(this.root);
    this.board = new TabBoard(this.q('.vd-board'));
    this.guardEl.className = 'vital sh hidden'; this.guardEl.innerHTML = `${SHIELD}<span></span>`; document.getElementById('vitals')?.append(this.guardEl);
    this.q('.vd-panel').addEventListener('click', (e) => { const at = e.target as HTMLElement, seal = at.closest<HTMLElement>('[data-seal]'); if (seal) this.lookAt(seal.dataset.seal!); else this.press(at.closest('button')); });
    this.shop.onTake = (id) => this.onAct('gun', id);
  }
  private q(s: string) { return this.root.querySelector<HTMLElement>(s)!; }
  /** Ghi số lá chắn đang có; 0 thì ẩn hẳn. */
  private showGuard(n: number) { n = Math.ceil(n); if (n === this.guardN) return; this.guardN = n; this.guardEl.classList.toggle('hidden', n <= 0); this.guardEl.lastElementChild!.textContent = String(n); }
  private html(sel: string, html: string) { if (this.cache.get(sel) === html) return; this.cache.set(sel, html); this.q(sel).innerHTML = html; }
  show(on: boolean) {
    if (on) this.warmTitle();
    this.close(); this.root.classList.toggle('hidden', !on);
    this.hits.clear(); this.passives.clear(); this.showGuard(0);
    this.noteLeft = this.tipLeft = 0; this.doors = []; this.told.clear(); this.tips = []; this.seenRest = ''; this.cache.clear(); this.faces = [];
    for (const c of ['.vd-note', '.vd-tip']) this.q(c).classList.remove('on');
    for (const c of ['.vd-scene', '.vd-board']) this.q(c).classList.add('hidden');
    document.body.classList.remove('vuc-scene', 'vuc-ket', 'vuc-down');
    if (on) this.tip('start');
  }

  // ───────── Bảng kho súng, chọn ấn ─────────

  open(panel: VdPanel, m: VucDaMode, p: Character) {
    if (!this.fits(panel, m)) return;
    this.from = null; this.panel = panel; this.m = m; this.p = p;
    this.cache.delete('.vd-panel');
    for (const c of ['.ts-rows', '.ts-info', '.ts-gain', '.ts-list']) this.cache.delete(c);
    if (panel === 'shop') { this.q('.vd-panel').replaceChildren(this.shop.root); this.shop.open(); } else this.shop.close();
    this.q('.vd-panel').classList.remove('hidden');
    this.draw();
  }
  /** Lúc này bảng đó có được mở không: kho súng lúc nghỉ, chọn ấn đúng lúc chọn, ấn của đội thì mọi lúc trong ải. */
  private fits(panel: VdPanel, m: VucDaMode) { return isSeals(panel) ? !m.scene && m.phase !== 'over' : m.shopping && (panel !== 'up' || m.phase === 'gift'); }
  private entering = 0;
  /** Bảng chọn ấn vừa tới lượt: vạch sáng kéo ngang, nền đen mở ra từ vạch rồi từng thẻ trồi lên (vucDaSeals.css). Tự mở lại bằng phím B thì hiện ngay. */
  private enter() { this.settle(); this.q('.vd-panel').classList.add('enter'); this.entering = window.setTimeout(() => this.settle(), 2000); }
  private settle() { clearTimeout(this.entering); this.q('.vd-panel').classList.remove('enter'); }
  close(_unlocked = false) { this.settle(); this.panel = this.from = null; this.shop.close(); this.q('.vd-panel').classList.add('hidden'); }
  relocked() { /* không có dòng nhắc riêng */ }
  /** Phím B: kho súng (lúc chọn ấn thì bảng ấn trước). */
  toggle(m: VucDaMode, p: Character) {
    if (isSeals(this.panel)) { if (!m.shopping) return; } else if (this.panel) { this.close(); return; }
    this.open(m.phase === 'gift' ? 'up' : 'shop', m, p);
  }
  /** Phím ~: bảng ấn của đội, phím H: bảng ấn của riêng mình; bấm lại thì đóng, hoặc quay về bảng đang mở lúc trước. Đang mở bảng này mà bấm phím kia thì đổi bảng. */
  toggleSeals(m: VucDaMode, p: Character, which: 'seals' | 'mine' = 'seals') {
    const from = isSeals(this.panel) ? this.from : this.panel;
    if (this.panel === which) { this.close(); if (from) this.open(from, m, p); return; }
    this.look = ''; this.open(which, m, p);
    if (this.panel) this.from = from;
  }
  back() { if (this.panel === 'shop') this.shop.back(); else if (isSeals(this.panel)) this.toggleSeals(this.m!, this.p!, this.panel); }
  digit(n: number) { if (this.panel === 'up') this.pick(n - 1); }
  private pick(i: number) { if (this.m?.phase === 'gift' && this.m.canTake(this.m.slot(this.p!), i)) { this.onAct('gift', i); this.close(); } }
  /** Bấm một ấn trên bảng ấn của đội: khung bên phải đổi sang ấn đó. Rê chuột không đổi (người dùng 2026-12-31). */
  private lookAt(key: string) { if (this.panel === 'seals') { this.look = key; this.drawSeals(this.m!, this.p!); } }
  private press(el: HTMLButtonElement | null) {
    if (!el || !this.panel || el.disabled) return;
    const d = el.dataset;
    if (d.up) this.pick(Number(d.up)); else if (d.go) this.open(d.go as VdPanel, this.m!, this.p!); else if (d.ready) this.ready();
  }
  /** E từ kho súng về bảng ấn. Ở bảng ấn thì E không làm gì: thẻ đang ghi "Bấm phím E" là phím dùng ấn trong trận, bấm thử mà nhảy sang kho súng thì dễ nhầm. */
  swap() { if (this.panel === 'shop' && this.m!.phase === 'gift') this.open('up', this.m!, this.p!); }
  ready() { if (this.panel && !isSeals(this.panel) && this.m?.phase !== 'gift' && this.m?.phase !== 'hint') { this.onAct('ready'); this.close(); } }
  sync(m: VucDaMode, p: Character) {
    // Vào giờ nghỉ: mở sẵn bảng chọn ấn một lần
    const key = `${m.run.id}:${m.pickNo}`;
    if (!m.frozen && m.phase === 'gift' && m.slot(p).pick < 0 && this.seenRest !== key) { this.seenRest = key; this.lost.until = 0; this.close(); this.open('up', m, p); if (this.panel) this.enter(); }
    if (!this.panel) return;
    if (!this.fits(this.panel, m)) this.close(); else this.draw();
  }
  private draw() {
    if (isSeals(this.panel)) { if (this.panel === 'mine') this.drawMine(this.m!, this.p!); else this.drawSeals(this.m!, this.p!); return; }
    const m = this.m!, p = this.p!, s = m.slot(p), left = Math.max(0, Math.ceil(m.left));
    const ready = m.phase !== 'prep' && m.phase !== 'station' ? '' : `<button data-ready="1" class="vd-ready${s.ready ? ' on' : ''}">${s.ready ? 'Đã sẵn sàng' : 'Sẵn sàng'} <kbd>${keybinds.label('reload')}</kbd></button>`;
    let h = '';
    if (this.panel === 'up') {
      const no = m.pickNo, next = BOSSES[m.run.order[no]], keys = keyed(s).length, tier = tierAt(m.run, no), mine = GIFTS[s.offer[s.pick]], lost = !mine && m.time < this.lost.until ? this.lost : null;
      const card = (id: string, i: number) => { const g = GIFTS[id]; return g ? `<button data-up="${i}" class="an-card ${g.tier}${s.pick === i ? ' on' : ''}${lost?.i === i ? ' new' : ''}"${m.canTake(s, i) ? '' : ' disabled'}><kbd>${i + 1}</kbd>${seal(id)}<h3>${esc(g.name)}</h3><small>${GROUP_NAMES[g.group]}</small><p>${words(g.effect)}</p><span class="how${g.manual ? ' key' : ''}">${g.manual ? `Bấm phím <kbd>${KEY[Math.min(keys, SKILL_MAX - 1)]}</kbd>` : 'Tự chạy'}</span></button>` : ''; };
      h = `<header><b>${mine ? `Bạn đã chọn ${esc(mine.name)}` : `Chọn một ${SEAL_TIERS[tier].name}`}</b><span>Còn <b class="vd-left"></b> giây</span></header>
        <p class="vd-danger">Ải ${no + 1} · ${next.name}: ${esc(next.phases[0].cue)}</p><div class="an-pick ${tier}">${s.offer.map(card).join('')}</div>
        <footer><button data-go="shop">Đổi súng</button><span${lost ? ' class="lost"' : ''}>${lost ? esc(lost.text) : mine ? 'Đang chờ đồng đội chọn.' : `Đang có ${keys}/${SKILL_MAX} ấn bấm phím. Ấn giữ tới hết lượt.`}</span></footer>`;
    }
    else {
      this.shop.draw({
        lists: SHOP, closesIn: left, own: (id) => s.gun.primary === id || s.gun.secondary === id,
        buttons: `${m.phase === 'gift' ? `<button data-go="up">Chọn ấn <kbd>${KEY[0]}</kbd></button>` : ''}${ready}`,
      });
      return;
    }
    this.html('.vd-panel', h);
    const clock = this.q('.vd-left'); if (clock.textContent !== `${left}`) clock.textContent = `${left}`;   // số giây ghi riêng: vẽ lại cả bảng mỗi giây thì cú bấm chuột đúng lúc đó bị mất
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
        else if (e.p === 'station') { this.note('Trạm nghỉ', 'Chọn súng trước khi gặp boss'); this.tip('armour'); }
        else if (e.p === 'hint') this.note(`Đã qua ải ${e.f}`, `Sắp được chọn một ${SEAL_TIERS[tierAt(m.run, e.f)].name}`, 3, 'good');
        else if (e.p === 'defeat') this.note('Cả đội đã gục', 'Lượt leo kết thúc', 4, 'bad');
        break;
      case 'swapped': if (e.c === p.id) { this.settle(); const by = `${who(e.by)} đã lấy ${GIFTS[e.id]?.name ?? 'ấn này'}`; this.lost = { i: e.i, text: `${by}, ô ${e.i + 1} đổi sang ấn khác.`, until: m.time + 4 }; if (!this.panel) this.note(by, `Ô ${e.i + 1} của bạn đổi sang ấn khác`, 2.4, 'warn'); } break;
      case 'saveFar': if (e.c === p.id) this.note('Chưa lưu được', m.ladder ? m.ladder.t < LADDER_DOWN ? 'Chờ trực thăng thả thang dây xuống' : `Lại gần ${REST.name} cạnh cổng rồi bấm F2` : 'Hạ xong boss mới có trực thăng thả thang dây để lưu', 2.6, 'warn'); break;
      case 'saveFail': if (e.c === p.id) this.note('Không lưu được lượt', 'Trình duyệt không cho ghi, hoặc lượt này đã mở ở cửa sổ khác', 4, 'bad'); break;
      case 'expose': this.note(e.by === p.id ? 'Bạn đã phá giáp' : `${who(e.by) || 'Đội'} đã phá giáp`, m.boss ? `Điểm yếu đã lộ, bắn vào đó ăn gấp ${(BR.spot[m.boss.phase] / BR.dull).toFixed(1).replace('.', ',')} lần` : '', 2.6, 'good'); break;
      case 'missed': if (e.why !== 'Boss đổi đòn') this.note('Chưa phá được giáp', `${e.why}. Lượt sau: ${e.tip}`, 3, 'warn'); break;
      case 'phase': this.note(m.boss ? `${e.p === 2 ? 'Hình thái cuối:' : 'Sang hình thái'} ${formOf(m.boss.kind, e.p)}` : 'Giáp kín lại', planText(m), 4, 'bad'); break;
      case 'final': this.note('Boss hoá điên', 'Đạn không ăn nữa, làm nhiệm vụ để kết liễu', 5, 'bad'); break;
      case 'latchMiss': this.note('Tuột tời', 'Hai người cần kéo gần cùng lúc', 2.6, 'warn'); break;
      case 'down': if (e.c === p.id) { this.close(); this.note('Bạn đã gục', dodge(e.src)?.tip ?? '', 4.5, 'bad'); } else { this.note(`${who(e.c)} đã gục`, 'Tới cứu trước khi hết giờ', 2.4, 'warn'); } break;
      case 'out': if (e.c === p.id) this.note('Bạn đã bị loại khỏi đợt này', 'Trở lại khi đợt kết thúc hoặc boss đổi hình thái', 4, 'bad'); break;
      case 'revive': if (e.c === p.id) this.note(`${who(e.by)} đã cứu bạn`, 'Được bảo vệ 2 giây', 2, 'good'); break;
      case 'back': if (e.c === p.id) this.note('Bạn trở lại trận', '', 2, 'good'); break;
      case 'ping': if (e.c === p.id) this.note({ attack: 'Tập trung bắn', use: 'Thao tác máy này', revive: 'Cứu người này', go: 'Tập kết ở đây' }[e.p as string] ?? '', '', 1.2); break;
      case 'howl': this.tip('goi_bay'); break;
      case 'gift': if (e.c === p.id) this.passives.pop(e.id, m.time); break;
      case 'side': if (e.e === 'done' && m.boss?.fin) this.note('Đòn kết liễu!', SIDE_TEXT[e.s as SideKind].name, 3, 'good'); else if (e.e === 'done' && this.noteLeft <= 0) this.note(`Xong: ${SIDE_TEXT[e.s as SideKind].name}`, sidePrize(e.s as SideKind), 3, 'good'); break;
      case 'door': this.doors.push({ x: e.x, z: e.z, until: m.time + DOOR_SHOW }); break;
    }
  }

  // ───────── Mỗi khung ─────────

  update(m: VucDaMode, p: Character, view: Character, camera: PerspectiveCamera, tab: boolean, dt: number, scene: { id: SceneId; t: number } | null) {
    if (this.noteLeft > 0 && (this.noteLeft -= dt) <= 0) this.q('.vd-note').classList.remove('on');
    const rest = tipTime(m.floor, m.phase);
    if (this.tipLeft > 0) { if ((this.tipLeft -= dt) <= 0 || !rest) { this.tipLeft = 0; this.q('.vd-tip').classList.remove('on'); } } else if (rest && this.tips.length && !scene && !this.panel) { this.q('.vd-tip').textContent = this.tips.shift()!; this.q('.vd-tip').classList.add('on'); this.tipLeft = 7; }
    const me = m.slot(p), down = me.state !== 'up';
    document.body.classList.toggle('vuc-scene', !!scene); document.body.classList.toggle('vuc-ket', !!scene?.id.startsWith('ket_')); document.body.classList.toggle('vuc-down', down && !scene);
    this.sceneHtml(scene, m); this.ladderNote(m);
    if (this.panel && !this.fits(this.panel, m)) this.close();
    this.hits.update(camera, dt, this.reduced, !!this.panel || tab || down, scene?.id);
    this.html('.vd-top', this.topHtml(m, p));
    this.html('.vd-job', scene ? '' : sideHtml(m, p, this.sideFor(m), sideIcon));   // góc phải trên, chừa giữa màn hình cho boss
    this.showGuard(scene ? 0 : m.gifts.shieldOf(m.slot(view)));
    this.html('.vd-team', this.teamHtml(m, p));
    this.html('.vd-bag', `<span class="${me.kits ? '' : 'none'}"><kbd>${keybinds.label('drop')}</kbd>${CROSS}<b>${me.kits}</b></span><span>${TICKET}<b>${me.took.length}</b> ấn</span><span>${keyHtml(ownKey())}Ấn của bạn</span><span>${keyHtml(powersKey())}Ấn của đội</span>`);
    this.html('.vd-skills', down || scene ? '' : this.skillsHtml(m, p));
    this.passives.update(m, down || scene ? null : me);
    this.useHtml(m, p);
    this.html('.vd-down', !down || scene ? '' : me.state === 'down' ? this.downHtml(m, p) : `<b>Đang xem ${esc(view.name)}</b><span>Bạn trở lại khi đợt này kết thúc hoặc boss đổi hình thái. Bấm chuột trái để đổi người</span>`);
    this.drawMarks(scene ? [] : this.marks(m, p), camera);
    this.board.calm = this.reduced;
    this.board.draw(tab, () => this.boardView(m));
  }
  /** Bốn ô kỹ năng trên một hàng ngang: phím, mặt ấn, tên, giây hồi (Song Ấn: còn mấy lần dùng). */
  private skillsHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), mine = keyed(s);
    return KEY.map((key, i) => {
      const g = GIFTS[mine[i]];
      if (!g) return `<div class="none"><i><kbd>${key}</kbd></i><span>Trống</span></div>`;
      const q = s.g[g.id], cd = Math.ceil(m.gifts.wait(s, g.id)), all = m.gifts.charges(s, g.id);
      return `<div class="${q && q.until > m.time ? 'on' : cd > 0 ? 'cool' : ''}"><i><kbd>${key}</kbd>${seal(g.id)}${cd > 0 ? `<b>${cd}</b>` : all > 1 ? `<em>×${m.gifts.stock(s, g.id)}</em>` : ''}</i><span>${esc(g.name)}</span></div>`;
    }).join('');
  }
  /** Người của đội trên bảng ấn: mình trước, rồi đồng đội theo thứ tự chỗ. */
  private sealRows(m: VucDaMode, p: Character): SealRow[] {
    return m.host.chars.map((c, i) => ({ id: c.id, me: c === p, name: c.name, role: roleOf(c, p), face: this.face(c, i) ? `var(--face${i})` : '', seals: sealCells(m.slot(c), m.gifts, KEY) })).sort((a, b) => Number(b.me) - Number(a.me));
  }
  /** Bảng ấn của đội (vucDaTeamSeals.ts). Vẽ từng phần nên cú bấm đúng lúc số giây hồi đổi không bị mất. */
  private drawSeals(m: VucDaMode, p: Character) {
    const rows = this.sealRows(m, p), at = shown(rows, this.look);
    this.look = at ? sealKey(at.row, at.seal) : '';
    this.html('.vd-panel', shellHtml(powersKey()));
    this.html('.ts-rows', rowsHtml(rows));
    this.html('.ts-info', infoHtml(at, keybinds.label('slot1'), this.noSeal(m)));
    this.drawGain(m, p);
    for (const el of this.q('.ts-rows').querySelectorAll<HTMLElement>('[data-seal]')) el.classList.toggle('on', el.dataset.seal === this.look);
  }
  /** Câu hiện khi chưa có ấn nào. */
  private noSeal(m: VucDaMode) { return m.phase === 'gift' ? `Bấm ${keybinds.label('buy')} để chọn ấn đầu tiên.` : 'Hạ boss ở cuối ải thì cả đội được chọn ấn, giữ tới hết lượt.'; }
  private drawGain(m: VucDaMode, p: Character) {
    const seals = m.run.seals, pct = (k: number) => `+${Math.round((k - 1) * 100)}%`;
    this.html('.ts-gain', gainHtml(seals, [[num(m.hpMax(p)), 'máu tối đa của bạn'], [pct(sealGun(seals)), 'sát thương súng'], [pct(sealMag(seals)), 'băng đạn đang lắp'], [pct(sealReserve(seals)), 'đạn dự trữ']]));
  }
  /** Bảng ấn của riêng mình (phím H). */
  private drawMine(m: VucDaMode, p: Character) {
    this.html('.vd-panel', mineShell(ownKey()));
    this.html('.ts-list', mineHtml(this.sealRows(m, p)[0], keybinds.label('slot1'), this.noSeal(m)));
    this.drawGain(m, p);
  }
  /** Các bước phá giáp: bước xong có dấu tích, bước đang làm sáng lên kèm số món đã xong và số giây còn lại. */
  private planHtml(m: VucDaMode) {
    const q = plan(m);
    if (!q) return '';
    return `<ol class="plan">${q.rows.map((r, i) => `<li class="${r.st}"><em>${r.st === 'done' ? '✓' : i + 1}</em>${esc(r.text)}${r.n ? `<b>${r.n}</b>` : ''}${r.st === 'now' && q.left ? `<b>${Math.ceil(q.left)} giây</b>` : ''}</li>`).join('')}</ol>`;
  }
  private topHtml(m: VucDaMode, p: Character) {
    const b = m.boss, n = m.enemies, f = keybinds.label('inspect');
    const obj = `<div class="obj">${esc(objective(m, p, f))}</div>`;
    if (!b || m.phase !== 'boss' || b.state === 'intro') return `<div class="line"><b>${room(m.stage).name}</b><i>Ải ${m.floor}/${FLOORS}</i>${m.phase === 'wave' ? `<i>Hiệp ${m.wave + 1}/${m.waves} · ${n} quái</i>` : ''}</div>${obj}`;
    const d = BOSSES[b.kind], pct = b.hp / b.max * 100, weak = b.weak ? Math.max(0, b.weak.until - m.time) : 0;
    return `<div class="line boss"><b>${d.name}</b><i>Ải ${m.floor}/${FLOORS}${b.fin ? ' · Hoá điên' : b.phase ? ` · Hình thái ${formOf(b.kind, b.phase)}` : ''}</i><i>${num(b.hp)} / ${num(b.max)}</i></div><div class="hp${b.fin ? ' fin' : b.weak ? ' weak' : !b.vulnerable ? ' off' : ''}"><u style="width:${pct.toFixed(1)}%"></u>${d.thresholds.map((t) => `<s style="left:${t}%"></s>`).join('')}${m.side ? `<s class="end" style="left:${SIDE.fin.at * 100}%"></s>` : ''}</div>`
      + (b.weak ? `<div class="open">${AIM}<b>Điểm yếu mở</b> ${weak.toFixed(1)} giây</div>` : '') + this.planHtml(m) + obj;
  }
  /** Ảnh đại diện của người ở chỗ `i`, đặt làm biến CSS để bảng đội vẽ lại không phải nạp lại ảnh. false: chưa có ảnh. */
  private face(c: Character, i: number): boolean {
    const key = `${outfitOf(c.side)}:${c.id}`;
    if (this.faces[i]?.key !== key) { const url = portraitUrl(outfitOf(c.side), c.id); this.faces[i] = { key, ok: !!url }; this.root.style.setProperty(`--face${i}`, url ? `url("${url}")` : 'none'); }
    return this.faces[i].ok;
  }
  private faces: { key: string; ok: boolean }[] = [];
  private teamHtml(m: VucDaMode, p: Character) {
    return m.host.chars.map((c, i) => {
      const s = m.slot(c), max = m.hpMax(c), hp = s.state === 'up' ? c.health : 0, by = m.host.chars.find((o) => { const u = m.slot(o).use; return u?.kind === 'revive' && u.id === c.id; }), sh = s.state === 'up' ? m.gifts.shieldOf(s) : 0, all = Math.max(max, hp + sh), role = roleOf(c, p);
      const use = by ? m.slot(by).use! : null, state = s.state === 'down' ? (use ? `${esc(by!.name)} đang cứu` : `Gục, còn ${Math.ceil(s.bleed)} giây`) : s.state === 'out' ? 'Chờ trở lại' : s.heal ? 'Đang băng bó' : s.use ? esc(s.use.label) : m.shopping && s.ready ? 'Sẵn sàng' : esc(s.task || role);
      const bar = s.state === 'down' ? (use ? use.held / use.need : s.bleed / RULES.bleed) : hp / all;
      return `<div class="${s.state}${use ? ' help' : ''}${c === p ? ' me' : ''}${hp / max < 0.35 ? ' low' : ''}"><em style="background-image:var(--face${i})">${this.face(c, i) ? '' : esc(c.name.slice(0, 1).toUpperCase())}</em><span><b>${esc(c.name)}</b><small>${state}</small><u><i style="width:${(Math.min(1, Math.max(0, bar)) * 100).toFixed(0)}%"></i>${sh > 0 ? `<i class="sh" style="width:${((sh / all) * 100).toFixed(0)}%"></i>` : ''}</u></span><strong>${s.state === 'up' ? Math.ceil(hp) : ''}</strong></div>`;
    }).join('');
  }
  private useHtml(m: VucDaMode, p: Character) {
    const s = m.slot(p), f = keybinds.label('inspect'), u = s.use ?? (s.state === 'up' && m.phase !== 'over' && !s.heal && !m.scene ? m.usable(p) : null);
    const pct = s.heal ? 1 - (s.heal.until - m.time) / RULES.medkit.time : s.use ? s.use.held / s.use.need : 0;
    this.html('.vd-use', s.heal ? `<b>Đang băng bó</b><u><i style="width:${(pct * 100).toFixed(0)}%"></i></u>` : u ? `<b><kbd>${f}</kbd>${s.use ? esc(u.label) : `Giữ: ${esc(u.label)}`}</b>${s.use ? `<u><i style="width:${(pct * 100).toFixed(0)}%"></i></u>` : ''}` : m.byLadder(p) ? '<b class="save"><kbd>F2</kbd>Lưu game và về sảnh</b>' : '');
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
    for (const o of bossSpots(m)) out.push({ x: o.x, y: o.y, z: o.z, cls: 'hot', icon: AIM, text: o.weak ? 'Điểm yếu' : 'Bắn vỡ chỗ này' });
    const g = lureSpot(m, p); if (g) out.push({ x: g.x, y: g.y + 1.2, z: g.z, cls: 'safe', icon: SHIELD, text: `Đứng đây để dụ · ${far(g)}`, edge: true });
    const l = m.ladder; if (l && !m.byLadder(p)) out.push({ x: l.x, y: l.y + 2.4, z: l.z, cls: 'safe', icon: SHIELD, text: l.t < LADDER_DOWN ? 'Trực thăng đang tới' : `Đến đây lưu game · ${far(l)}`, edge: true });
    const aim = m.marchAim; if (aim && m.march!.step !== 1 && !m.past(p) && Math.hypot(aim.x - p.pos.x, aim.z - p.pos.z) > 6) out.push({ x: aim.x, y: 2.4, z: aim.z, cls: 'use', icon: SHIELD, text: `Lối sang ${room(m.march!.to).name} · ${far(aim)}`, edge: true });
    const task = m.task;
    if (task && task.r && task.got < task.need && !task.on && m.phase === 'wave') out.push({ ...task, y: task.y + 1.5, cls: 'use', icon: SHIELD, text: `${task.kind === 'cart' ? 'Toa quặng' : 'Giữ vòng'} · ${far(task)}`, edge: true });
    // Thùng đạn: sắp hết đạn thì chỉ thùng gần nhất dù ở xa, còn đạn thì chỉ hiện khi lại gần
    const box = m.slot(p).state === 'up' && m.needsAmmo(p) ? this.crates(m, p).map((o) => ({ o, d: Math.hypot(o.x - p.pos.x, o.z - p.pos.z) })).sort((q, w) => q.d - w.d)[0] : null, low = m.ammoShare(p) < LOW_AMMO;
    if (box && box.d > 2 && (low || box.d < AMMO_NEAR)) out.push({ x: box.o.x, y: box.o.y + 1.3, z: box.o.z, cls: low ? 'hot' : 'use', icon: AMMO, text: `Thùng đạn ${far(box.o)}`, edge: low });
    for (const o of sideMarks(m, p, this.sideFor(m))) out.push({ ...o, cls: 'side', icon: sideIcon(o.act) });
    if (m.order) out.push({ x: m.order.x, y: m.order.y + 0.8, z: m.order.z, cls: 'order', icon: AIM, text: m.order.taken >= 0 ? `${m.char(m.order.taken)?.name ?? ''} nhận` : '', edge: true });
    return out;
  }
  /** Thang vừa thả xong: báo một lần cho cả đội biết chỗ lưu. */
  private ladderSaid = 0;
  private ladderNote(m: VucDaMode) {
    const l = m.ladder; if (!l) { this.ladderSaid = 0; return; }
    if (l.t < LADDER_DOWN || this.ladderSaid === m.floor) return;
    this.ladderSaid = m.floor; this.note('Đã thả thang dây', 'Muốn lưu game thì lại gần thang cạnh cổng, bấm F2', 5, 'good ladder');
  }
  private sideAt = { key: '', t: 0 };
  /** Số giây từ lúc sân này bày việc riêng. */
  private sideFor(m: VucDaMode) { const key = m.side ? `${m.side.kind}${m.floor}${m.phase === 'boss' ? `b${m.boss?.fin ? 1 : 0}` : ''}` : ''; if (key !== this.sideAt.key || m.time < this.sideAt.t) this.sideAt = { key, t: m.time }; return m.time - this.sideAt.t; }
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
    const d = scene.id === 'mo_dau' ? { name: 'Khe Vọng', title: `Ải 1 · ${room(m.stage).name}` } : scene.id.startsWith('ket_') ? { name: 'Bình minh trên đỉnh mỏ', title: 'Đã phá đủ 12 ấn' }
      : scene.id.startsWith('chet_') ? { name: boss.name + ' đã gục', title: boss.death }
      : { name: boss.name, title: `Ải ${m.floor} · ${boss.sign} · ${boss.yard}` };
    const screen = this.q('.vd-scene');
    screen.style.backgroundColor = `rgba(4,6,12,${sceneGloom(scene.id, scene.t).toFixed(3)})`;
    const dragon = m.kind === 'hac_long_dia_tam';
    screen.classList.toggle('vd-long', dragon);
    if (dragon) {
      // Giữ nguyên hai dải đen khi tên xuất hiện, tránh chạy lại hiệu ứng mở màn.
      this.html('.vd-scene', '<i class="bar"></i><i class="bar low"></i><div class="long-title"></div>');
      const win = scene.id.startsWith('ket_'), fallen = scene.id.startsWith('chet_');
      const label = win ? 'Toàn thắng' : fallen ? 'Đã hạ thủ lĩnh' : `Ải ${String(m.floor).padStart(2, '0')} · ${boss.sign}`;
      this.html('.long-title', on ? `<div class="name ${scene.id}"><em>${label}</em><b>${win ? d.name : boss.name}</b><span>${win ? d.title : boss.yard}</span></div>` : '');
      return;
    }
    if (scene.id === 'mo_dau') {
      // Dải đen đứng yên lúc hiện tựa
      this.html('.vd-scene', '<i class="bar"></i><i class="bar low"></i><div class="vd-cast"></div>');
      this.html('.vd-cast', on ? `<div class="name mo_dau"><b>${d.name}</b><span>${d.title}</span></div>` : '');
      return;
    }
    this.html('.vd-scene', `<i class="bar"></i><i class="bar low"></i>${on ? `<div class="name ${scene.id}"><b>${d.name}</b><span>${d.title}</span></div>` : ''}`);
  }
  /**
   * Vẽ thử thẻ tên rồng gần như trong suốt ngay lúc nạp trận: lần đầu Chrome phải dựng cách vẽ cho hoa văn nón
   * và viền cắt chéo, để đến giữa phim mới làm thì đứng hình khoảng 0,2 giây.
   */
  private warmTitle() {
    if (this.titled) return; this.titled = true;
    const el = document.createElement('div'); el.className = 'vd-scene vd-long'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;z-index:99999;opacity:.01;pointer-events:none';
    el.innerHTML = '<div class="long-title"><div class="name"><em>Ải</em><b>Hắc Long</b><span>Giếng</span></div></div>';
    document.body.append(el);
    let n = 0; const step = () => { if (++n < 20) requestAnimationFrame(step); else el.remove(); };
    requestAnimationFrame(step);
  }
  /** Chớp tối ngắn khi chuyển từ phim về mắt người chơi. */
  cut() { const el = this.q('.vd-flash'); el.innerHTML = '<i></i>'; }

  // ───────── Bảng điểm, kết quả ─────────

  /** Bảng giữ Tab: đang ở ải nào, còn mấy người, 12 ải đã qua tới đâu, và ai góp được gì. */
  private boardView(m: VucDaMode): BoardView {
    const cols = '48px minmax(150px,1fr) 170px 110px 110px 110px 130px 100px', list = m.ranking(), max = Math.max(0, ...list.map((s) => s.score.damage)), up = list.filter((s) => s.state === 'up').length, b = m.boss;
    const [mid, under] = m.phase === 'boss' && b ? [`${b.phase + 1}/3`, `hình thái ${formOf(b.kind, b.phase)}`.trim()] : m.phase === 'wave' ? [`${m.wave + 1}/${m.waves}`, 'hiệp'] : [m.left > 0 && m.left < 600 ? clock(m.left) : '—', PHASE_NAME[m.phase] ?? ''];
    const line = (s: (typeof list)[number]) => { const c = m.host.chars.find((x) => x.id === s.id)!; return row(cols, c, 'am', faceCell(c) + nameCell(c, s.state === 'down' ? 'Đang gục' : s.state === 'out' ? 'Chờ trở lại' : '') + damageCell(s.score.damage, max) + cell(int(s.tally.core)) + cell(s.tally.steps) + cell(s.tally.rescue) + cell(s.tally.cuts) + cell(int(points(s.score)), 'k')); };
    return {
      html: title(`Vượt ải, mức ${TIERS[m.tier].name}`, '')
        + scoreBar(side('am', 'l', b && m.phase === 'boss' ? BOSSES[b.kind].name : room(m.stage).name, m.phase === 'wave' ? `Còn ${m.enemies} quái` : capital(PHASE_NAME[m.phase] ?? ''), `Ải ${m.floor}`), side('un', 'r', 'Còn đứng', `Mỗi người ${m.picks} ấn`, `${up}/${list.length}`), mid, under)
        + steps(Array.from({ length: FLOORS }, (_, i) => String(i + 1)), m.floor - 1, true)
        + column(headRow(cols, '<span></span><span class="nm">Người chơi</span><span class="dh">Sát thương</span><span>Vào điểm yếu</span><span>Thao tác</span><span>Cứu người</span><span>Ngắt chiêu</span><span>Điểm</span>') + list.map(line).join(''))
        + `<div class="bf"><span><kbd class="cap">F2</kbd>Hạ xong mỗi boss, trực thăng thả ${REST.name} cạnh cổng: lại gần bấm F2 để lưu game và về sảnh</span></div>`,
      rows: list.length, rest: 320, max: 40,
    };
  }
  /** Bảng kết quả lượt leo. */
  private table(m: VucDaMode, p: Character) {
    return `<table><tr><th>Người chơi</th><th>Điểm</th><th>Sát thương</th><th>Thao tác</th><th>Cứu người</th><th>Ngắt chiêu</th><th>Điểm yếu</th></tr>${m.ranking().map((s) => `<tr class="${s.id === p.id ? 'me' : ''}"><td>${esc(s.name)}</td><td>${num(points(s.score))}</td><td>${num(s.score.damage)}</td><td>${s.tally.steps}</td><td>${s.tally.rescue}</td><td>${s.tally.cuts}</td><td>${num(s.tally.core)}</td></tr>`).join('')}</table>`;
  }
  end(m: VucDaMode, p: Character) {
    const mvp = [...m.ranking()].sort((a, b) => mvpPoints(b.score) - mvpPoints(a.score))[0], card = (a: string, b: string) => `<div class="gg-title"><b>${a}</b> ${esc(b)}</div>`;
    return { title: m.won ? 'CHIẾN THẮNG' : 'THẤT BẠI',
      score: `${TIERS[m.tier].name} · Ải ${m.floor}/${FLOORS} · ${m.picks} ấn`, table: this.table(m, p),
      rounds: `<div class="gg-titles">${m.won ? card('MVP', `${mvp?.name ?? ''}, ${mvp ? num(mvpPoints(mvp.score)) : 0} điểm`) : m.defeatInfo ? card(esc(m.defeatInfo.name), m.defeatInfo.tip) : ''}</div>` };
  }
}
export const mobName = (k: MobKind) => MOBS[k].name;
