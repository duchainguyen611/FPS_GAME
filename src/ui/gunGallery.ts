import { nextFrame } from '../core/nextFrame';
import type { Game } from '../game/game';
import { GunStage } from '../game/gunStage';
import { SEAL_TIERS } from '../game/vucDa/an';
import { colorIconUrl } from '../game/weaponIcons';
import { WEAPONS, type WeaponId } from '../game/weapons';
import {
  canTry, damageTable, facts, falloff, GALLERY_LISTS, groupOf, length, modesOf, recoilPath, spreadAt20, statBars, traits, vi, type DamageTable,
} from './gunFacts';
import { findItems, searchKey, tint } from './gunShop';
import { iconClass } from './gunTabs';
import './gunGallery.css';

/** Giữ phím lên / xuống: các khẩu đổi cách nhau ít nhất chừng này (ms) để kịp nhìn. */
const KEY_GAP = 90;
/** Công cụ kiểm thử mở trang cả trăm lần, không dựng sẵn shader ở màn hình chờ (cùng điều kiện với main.ts): bỏ lượt vẽ thử cho nhanh. */
const quick = import.meta.env.DEV && navigator.webdriver && !new URLSearchParams(location.search).has('taihet');
const RECOIL = { w: 150, h: 128 };
const ALL = GALLERY_LISTS.flatMap((l) => l.items);

/**
 * Màn "Bộ sưu tập" ở sảnh: xem chi tiết mọi khẩu súng của game (người dùng 2026-12-30). Trái: loại súng, ô tìm, danh sách. Giữa: súng 3D xoay được
 * (gunStage.ts). Phải: số liệu thật (gunFacts.ts). Phím lên / xuống đổi khẩu.
 */
export class GunGallery {
  private stage: GunStage;
  /** Xong khi mở màn này là hiện ngay; màn hình chờ đợi tới lúc đó. */
  readonly ready: Promise<void>;
  private on = false;
  private id: WeaponId = 'ak47';
  /** Loại đang lọc, -1: tất cả. */
  private tab = -1;
  private shown: WeaponId[] = [];
  private cards = new Map<WeaponId, HTMLElement>();
  private keyAt = 0;

  constructor(private root: HTMLElement, private game: Game, private onTry: (id: WeaponId) => void) {
    root.innerHTML = `
      <div class="bst-side">
        <label class="bst-find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg><input type="text" placeholder="Tìm súng" aria-label="Tìm súng" autocomplete="off" spellcheck="false" maxlength="24"></label>
        <nav class="bst-tabs">${GALLERY_LISTS.map((l, i) => `<button data-tab="${i}">${l.name}</button>`).join('')}</nav>
        <div class="bst-box"><div class="bst-list"></div></div>
      </div>
      <div class="bst-main">
        <canvas class="bst-stage" aria-label="Mô hình súng, kéo để xoay"></canvas>
        <header><h2 class="bst-name"></h2><p class="bst-kind"></p><ul class="bst-traits"></ul></header>
        <p class="bst-hint">Kéo để xoay, cuộn để phóng to, bấm đúp để về góc đầu</p>
        <div class="bst-strip"></div>
      </div>
      <aside class="bst-info"><div class="bst-data"></div><button class="go bst-try">BẮN THỬ</button><p class="bst-get">Chỉ có từ ${SEAL_TIERS.kim.name} trong Vượt ải</p></aside>`;
    this.stage = new GunStage(this.q<HTMLCanvasElement>('.bst-stage'));
    game.lobbyPaint = () => this.stage.paint(game.renderer, game.hdrOn);
    this.listen();
    this.ready = quick ? Promise.resolve() : this.warm();
  }
  private q<T extends Element = HTMLElement>(s: string) { return this.root.querySelector<T>(s)!; }

  /** Lúc còn màn hình chờ: dựng danh sách, tách sẵn mô hình và vẽ thử từng khẩu, để sau đó mở màn và đổi khẩu đều hiện ngay. */
  private async warm() {
    const { game, stage } = this;
    try {
      this.build();
      stage.compile(game.renderer, game.hdrOn, ALL);
      await game.settleShaders();
      for (const [i, id] of ALL.entries()) { stage.warm(game.renderer, game.hdrOn, id); if (i % 8 === 7) await nextFrame(); }
      // Dàn trang thử một lần trong lúc còn khuất: trình duyệt nhớ sẵn hình chữ, lần mở đầu tiên bớt được chừng 30 ms
      const css = this.root.style;
      css.display = 'grid'; css.visibility = 'hidden';
      void this.root.offsetHeight;
      css.display = css.visibility = '';
    } catch (e) { console.warn('Bộ sưu tập chưa dựng sẵn được', e); }   // lúc mở màn sẽ dựng lại
  }

  private listen() {
    const input = this.q<HTMLInputElement>('.bst-find input'), cv = this.q<HTMLCanvasElement>('.bst-stage');
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.dataset.tab !== undefined) {
        const i = Number(b.dataset.tab);
        this.tab = i === this.tab && !input.value ? -1 : i;
        input.value = '';
        this.filter();
      } else if (b.dataset.gun) this.pick(b.dataset.gun as WeaponId);
      else if (b.classList.contains('bst-try') && canTry(this.id)) this.onTry(this.id);
    });
    input.addEventListener('input', () => this.filter());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { input.value = ''; this.filter(); input.blur(); e.stopPropagation(); } else if (e.key === 'Enter' && !e.isComposing) { input.blur(); if (searchKey(input.value) && this.shown[0]) this.pick(this.shown[0]); }
    });
    window.addEventListener('keydown', (e) => {
      if (!this.on || !this.root.offsetParent || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
      e.preventDefault();
      if (e.repeat && performance.now() - this.keyAt < KEY_GAP) return;
      this.keyAt = performance.now();
      const at = this.shown.indexOf(this.id), next = this.shown[at < 0 ? 0 : Math.max(0, Math.min(this.shown.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (next && next !== this.id) { this.pick(next); this.cards.get(next)!.scrollIntoView({ block: 'nearest' }); }
    });
    // Xoay và phóng to khẩu súng
    let x = 0, y = 0, at = 0;
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      cv.setPointerCapture(e.pointerId);
      x = e.clientX; y = e.clientY; at = e.timeStamp;
      this.stage.hold(true); cv.classList.add('held');
    });
    cv.addEventListener('pointermove', (e) => {
      if (!cv.hasPointerCapture(e.pointerId)) return;
      this.stage.drag((e.clientX - x) / cv.clientWidth, (e.clientY - y) / cv.clientWidth, (e.timeStamp - at) / 1000);
      x = e.clientX; y = e.clientY; at = e.timeStamp;
    });
    const drop = (e: PointerEvent) => {
      if (!cv.classList.contains('held')) return;
      cv.classList.remove('held');
      this.stage.hold(false, e.timeStamp - at > 60);   // dừng tay rồi mới thả: không có đà
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) cv.addEventListener(n, drop);
    cv.addEventListener('dblclick', () => this.stage.home());
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect(), steps = e.deltaMode === 1 ? e.deltaY / 3 : e.deltaY / 100;
      this.stage.zoomAt(-Math.max(-3, Math.min(3, steps)), ((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    }, { passive: false });
    new ResizeObserver(() => this.stage.refresh()).observe(cv);
  }

  /** Dựng danh sách một lần; lọc và tìm chỉ ẩn hiện. */
  private build() {
    if (this.cards.size) return;
    const list = this.q('.bst-list');
    list.innerHTML = GALLERY_LISTS.map((l) => `<section><h3>${l.name}</h3>${l.items.map((id) => {
      const icon = colorIconUrl(id);
      return `<button data-gun="${id}" style="--c:${tint(id)}">${icon ? `<img alt="" class="${iconClass(id)}" src="${icon}">` : '<i></i>'}<span>${WEAPONS[id].name}</span></button>`;
    }).join('')}</section>`).join('') + '<p class="bst-none">Không có khẩu nào tên như vậy</p>';
    for (const b of list.querySelectorAll<HTMLElement>('button')) this.cards.set(b.dataset.gun as WeaponId, b);
    this.filter();
    this.pick(this.id, true);
  }
  private filter() {
    const text = this.q<HTMLInputElement>('.bst-find input').value, find = !!searchKey(text), list = this.q('.bst-list');
    const ids = new Set(find ? findItems(GALLERY_LISTS, text) : GALLERY_LISTS[this.tab]?.items ?? ALL);
    this.shown = ALL.filter((id) => ids.has(id));
    for (const [id, el] of this.cards) el.hidden = !ids.has(id);
    list.querySelectorAll('section').forEach((s, i) => { s.hidden = !GALLERY_LISTS[i].items.some((id) => ids.has(id)); });
    this.q('.bst-none').hidden = ids.size > 0;
    this.root.querySelectorAll<HTMLElement>('.bst-tabs button').forEach((b, i) => b.classList.toggle('on', !find && i === this.tab));
    list.scrollTop = 0;
  }

  private pick(id: WeaponId, first = false) {
    if (id === this.id && !first) return;
    this.cards.get(this.id)?.classList.remove('on');
    this.id = id;
    this.cards.get(id)?.classList.add('on');
    const def = WEAPONS[id], gun = def.slot === 'primary' || def.slot === 'secondary';
    this.root.style.setProperty('--c', tint(id));
    this.q('.bst-name').textContent = def.name;
    this.q('.bst-kind').textContent = `${groupOf(id)}. Có trong: ${modesOf(id).join(', ')}`;
    this.q('.bst-traits').innerHTML = traits(def).map((t) => `<li>${t}</li>`).join('');
    this.q('.bst-main').classList.toggle('plain', !gun);
    this.q('.bst-strip').innerHTML = gun ? this.strip() : '';
    this.q('.bst-data').innerHTML = (gun ? this.bars() : '') + damageHtml(damageTable(def)) + `<dl class="bst-facts">${facts(def).map((f) => `<div><dt>${f.name}</dt><dd>${f.value}</dd></div>`).join('')}</dl>`;
    this.q('.bst-try').hidden = !canTry(id);
    this.q('.bst-get').hidden = !def.forge;
    if (this.on) this.stage.show(id, tint(id));
  }
  private bars() {
    return `<section class="bst-bars"><h3>So với các súng khác</h3>${statBars(WEAPONS[this.id]).map((b) => `<div><span>${b.name}</span><i style="--v:${b.rank.toFixed(3)}"></i><b>${b.text}</b></div>`).join('')}</section>`;
  }
  /** Ba ô dưới khẩu súng: đường giật, sát thương theo khoảng cách, độ lệch của đạn. */
  private strip() {
    const def = WEAPONS[this.id], pts = recoilPath(def, RECOIL.w, RECOIL.h, 7).map(([x, y]) => [x.toFixed(1), y.toFixed(1)]);
    const spread = spreadAt20(def), wide = Math.max(...spread.map((s) => s.cm));
    const row = (name: string, v: number, text: string) => `<div><span>${name}</span><i style="--v:${v.toFixed(3)}"></i><b>${text}</b></div>`;
    return `<section><h3>Đường giật</h3><svg class="bst-recoil" viewBox="0 0 ${RECOIL.w} ${RECOIL.h}" aria-hidden="true"><polyline points="${pts.map((p) => p.join()).join(' ')}"/>${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i ? 2 : 3.6}"${i ? '' : ' class="first"'}/>`).join('')}</svg></section>`
      + `<section class="bst-rows"><h3>${def.forge ? 'Còn lại theo khoảng cách' : 'Vào ngực, theo khoảng cách'}</h3>${falloff(def).map((f) => row(`${f.at} m`, f.keep, f.dmg === null ? 'Hết tầm' : def.forge ? `${vi(f.keep * 100)}%` : vi(f.dmg))).join('')}</section>`
      + `<section class="bst-rows"><h3>Đạn lệch xa nhất ở 20 m</h3>${spread.map((s) => row(s.name, Math.sqrt(s.cm / wide), length(s.cm))).join('')}</section>`;
  }

  /** Mở / đóng màn. Đóng (đổi tab, vào trận) thì thôi vẽ và trả bộ nhớ. */
  show(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    if (!on) { this.stage.sleep(); this.q<HTMLInputElement>('.bst-find input').blur(); return; }
    this.build();
    this.stage.active = true;
    this.stage.show(this.id, tint(this.id));
  }
}

function damageHtml(t: DamageTable): string {
  if (!t.sections.length) return '<section class="bst-dmg"><h3>Không gây sát thương</h3></section>';
  return `<section class="bst-dmg" style="--n:${t.cols.length || 4}">${t.sections.map((s) => `<div class="bst-dmg-head${s.title === 'Lên quái vật' ? ' beast' : ''}"><h3>${s.title}</h3>${t.cols.map((c) => `<span>${c}</span>`).join('')}</div>`
    + s.rows.map((r) => `<div class="bst-dmg-row"><span>${r.label}</span>${r.cells.map((c) => `<b style="grid-column:span ${c.span ?? 1}">${c.value}${c.sub ? `<small>${c.sub}</small>` : ''}</b>`).join('')}</div>`).join('') + (s.note ? `<p>${s.note}</p>` : '')).join('')}</section>`;
}
