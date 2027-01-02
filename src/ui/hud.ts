import { wrapAngle } from '../core/math';
import { HIT_FEEL, markerScale } from '../game/hitFeel';
import type { Pierce } from '../game/damage';
import type { Character, Side, Team } from '../game/character';
import { SIDE_NAME } from '../game/character';
import { outfitOf } from '../game/assets';
import { isHeroForm, type FormId } from '../game/infection/creature';
import type { InfSlot } from '../game/infection/rules';
import { creaturePortraitUrl, portraitUrl } from '../game/portraits';
import { colorIconUrl } from '../game/weaponIcons';
import { deathmatchStandings, RULES, type Match } from '../game/match';
import { WEAPONS, type WeaponId } from '../game/weapons';
import { type MapData, type SiteId } from '../world/mapData';
import type { NavGrid } from '../world/nav';
import { buildMinimap, drawContact, drawFriendly, drawGround, FRIEND_MARGIN, MINIMAP_SIZE, SELF_COLOR, SITE_INK, SOLO_COLOR, VISION_PX } from './minimap';
import { avatarSvg } from '../game/appearance';
import { HudPlates } from './hudPlates';
import { KillBadge } from './killBadge';
import { KillCard } from './killCard';
import { LifeKills } from './killStreak';
import { drawPingIcon, drawWheel } from './pingWheel';
import { radarFrame, type StageMap } from './stageMap';
import { esc, TabBoard } from './tabBoard';
import { boardOf, type BoardInfo } from './tabModes';
import { bigMapView, drawBombIcon, drawCrateIcon, drawMapCursor, MAP_VIEW, placeLabels, rotXZ, siteLetterSpot } from './mapView';

const $ = (id: string) => document.getElementById(id)!;

/** HUD bằng HTML đặt chồng lên canvas. */
/** Màu chấm người trên radar / bản đồ lớn theo phe (không theo đội, vì hai đội đổi phe giữa trận): Tấn công cam, Phòng thủ xanh. */
/**
 * Biểu tượng hạ bằng phát vào đầu: đầu người trùm kín với vết đạn lớn toác ra trên đầu.
 * Vết đạn khoét thủng (mask) nên thấy nền phía sau.
 */
/** Biểu tượng bắn xuyên (hạ địch bằng phát đạn đã đi qua vật): tấm vách có lỗ thủng, viên đạn bay ra kèm tia vụn. */
const WALLBANG_SVG = `<svg class="hs wb" viewBox="0 0 34 30" width="25" height="22" aria-label="Bắn xuyên">`
  + `<defs><mask id="wb-hole"><rect width="34" height="30" fill="#fff"/><ellipse cx="8.2" cy="13.5" rx="3.2" ry="4.4" fill="#000"/></mask></defs>`
  + `<path mask="url(#wb-hole)" fill="#fff" d="M2 4.5 L14 1 L14 29 L2 25.5Z"/>`
  + `<path fill="#fff" d="M17 13.4 L26.2 13.4 L28 14.6 L26.2 15.8 L17 15.8Z"/>`
  + `<path stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" d="M29.6 10.4 L31.2 8.6 M30.6 14.6 L33 14.6 M29.6 18.8 L31.2 20.6 M27.7 9.4 L28 7.6 M27.7 19.8 L28 21.6"/>`
  + `</svg>`;

/** Bắn xiên: một viên đi qua người đứng trước rồi trúng người đứng sau. */
const BODY_PIERCE_SVG = `<svg class="hs wb" viewBox="0 0 44 30" width="34" height="23" aria-label="Bắn xiên">`
  + `<g fill="#fff"><circle cx="11" cy="5" r="4"/><path d="M4 11 Q11 8 18 11 V13 H4Z M4 17.500 H18 V20 L15.500 20 V29 H6.500 V20 H4Z"/>`
  + `<circle cx="28" cy="5" r="4"/><path d="M21 11 Q28 8 35 11 V13 H21Z M21 17.500 H35 V20 L32.500 20 V29 H23.500 V20 H21Z"/>`
  + `<path fill="#ffcf4a" d="M0 14.300 H37 V12 L44 15.250 L37 18.500 V16.200 H0Z"/></g></svg>`;

const HEADSHOT_SVG = `<svg class="hs" viewBox="0 0 27 30" width="22" height="24" aria-label="Trúng đầu">`
  + `<defs><mask id="hs-hole"><rect width="27" height="30" fill="#fff"/>`
  + `<path d="M20.2 13.2 L15.7 13.7 L17.1 17.3 L13.8 15.4 L12.7 19.8 L11.4 15.4 L8.1 17.5 L9.4 13.9 L4.9 13.5 L8.9 11.5 L6.4 8.6 L10.1 9.3 L9.7 4.7 L12.4 8.4 L14.7 5.4 L14.7 9.2 L19.2 7.9 L16.0 11.3Z" fill="#000"/>`
  + `<circle cx="12.5" cy="12" r="4.2" fill="#000"/></mask></defs>`
  + `<path mask="url(#hs-hole)" fill="#fff" d="M13.5 1.5 C20.5 1.5 23.5 6.5 23.2 13 C23 18.5 20.5 22.5 17.2 24 L17.6 28.5 L9.6 28.5 L10 24 C6.6 22.5 4 18.5 3.8 13 C3.5 6.5 6.5 1.5 13.5 1.5Z"/>`
  + `</svg>`;

/** Lớp màu theo phe cho bảng Tab / tỉ số: Tấn công cam, Phòng thủ xanh (lớp CSS .orange / .blue). */
/** Bản đồ lớn (giữ M): khung vẽ 800 × 800, tên khu trắng viền tối, chữ khu bom cùng màu với minimap; h = chiều cao chữ (px). */
export const BIG_MAP = {
  size: 800, /** Điểm ảnh thật trên mỗi đơn vị khung vẽ, để chân dung nét trên màn hình lớn. */ density: 2,
  /** Chân dung, mũi tên, chấm địch to gấp mấy lần trên minimap. */ icon: 2,
  font: '700 16px system-ui, sans-serif', color: '#fff', outline: 'rgba(0,0,0,0.85)', outlineW: 4, h: 16,
  siteFont: '900 30px system-ui, sans-serif', siteH: 30,
};

/** Khối cao có đáy dưới mức này (m) tính như nhà (đứng trên bệ / bục thấp), chữ khu bom tránh nó. */
const RAISED_BASE = 2.5;

export const sideClass = (side: Side) => (side === 'attack' ? 'orange' : 'blue');
/** Đại Dịch: hai phe là người / zombie (theo đội), không theo bộ đồ. */
const infTeam = () => document.body.classList.contains('inf');
/** Màu của một người ở mọi chỗ trên HUD (ô mặt, thông báo hạ gục, radio, chat, radar): Tấn công cam, Phòng thủ xanh, đổi phe thì đổi màu. */
export const nameClass = (c: Character): Team => (infTeam() ? c.team : sideClass(c.side));
const sideDot = (c: Character) => (nameClass(c) === 'orange' ? '#ff7a1f' : '#3f7dff');

/** Quái của Vực Đá trên radar: quái thường, tinh anh, boss, cửa vừa thả quái. */
export interface RadarFoe { x: number; z: number; kind: 'mob' | 'elite' | 'boss' | 'door' }
/** Vẽ một dấu quái; `far`: đang bị ghim ở mép radar, chỉ hướng. */
function drawFoe(g: CanvasRenderingContext2D, x: number, y: number, k: number, kind: RadarFoe['kind'], far: boolean) {
  g.save(); g.translate(x, y); g.globalAlpha = far ? 0.8 : 1;
  if (kind === 'door') {   // vòng lan ra ở cửa thả quái
    const v = (performance.now() / 700) % 1;
    g.strokeStyle = `rgba(255,170,40,${(1 - v * 0.8).toFixed(2)})`; g.lineWidth = 2 * k; g.beginPath(); g.arc(0, 0, (3 + v * 8) * k, 0, Math.PI * 2); g.stroke();
  } else {
    const r = (kind === 'boss' ? 8 : kind === 'elite' ? 5.6 : 4.4) * k * (far ? 0.9 : 1);
    g.fillStyle = kind === 'boss' ? '#ff2b2b' : kind === 'elite' ? '#ff7a1e' : '#ff4a3a'; g.strokeStyle = kind === 'mob' ? '#3a0806' : '#fff'; g.lineWidth = (kind === 'mob' ? 1 : 1.6) * k;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.restore();
}
/** Chấm giả trên radar (lựu mồi của địch đang bắn): vẽ theo phe của người ném, đặt ở chỗ quả lựu. */
export interface RadarFake { c: Character; x: number; z: number }

export class Hud {
  private root = $('hud');
  private crosshair = $('crosshair');
  private hitmarker = $('hitmarker');
  private hitTimer = 0;
  private flashRed = $('flash-red');
  private flashWhite = $('flash-white');
  private centerMsg = $('center-msg');
  private centerTimer = 0;
  private killfeed = $('killfeed');
  private radar = $('radar') as HTMLCanvasElement;
  private rctx = this.radar.getContext('2d')!;
  private minimap: ReturnType<typeof buildMinimap>;
  private radarSites: { k: SiteId; x: number; z: number }[];
  private dmgdirs = $('dmgdirs');
  private dirs: { el: HTMLElement; fromX: number; fromZ: number; time: number }[] = [];
  private portraits = new Map<number, HTMLElement>();
  private radarPortraits = new Map<number, { image: HTMLImageElement; form: FormId | null }>();
  private radarSolo = false;
  private radarSlots?: ReadonlyMap<number, InfSlot>;
  private moneyGainTimer = 0;
  private last: Record<string, string> = {};
  private plates = new HudPlates();
  private lives = new LifeKills();
  private card = new KillCard($('kcards'));
  private banner = new KillBadge($('killbanner'));
  private board = new TabBoard($('scoreboard'));

  /** Bản đồ lớn (giữ M): xem toàn bản đồ, click để ping. */
  private bigMap: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;

  constructor(private map: MapData, nav: NavGrid) {
    this.radar.width = this.radar.height = MINIMAP_SIZE * 2;
    this.minimap = buildMinimap(map, nav);
    this.radarSites = this.siteLabels();
    const wrap = document.createElement('div');
    wrap.id = 'bigmap';
    wrap.className = 'hidden';
    this.bigMap = document.createElement('canvas');
    this.bigMap.width = this.bigMap.height = BIG_MAP.size * BIG_MAP.density;
    this.bctx = this.bigMap.getContext('2d')!;
    wrap.append(this.bigMap);
    this.root.appendChild(wrap);
  }

  /** Đổi bản đồ: vẽ lại nền chung của minimap và bản đồ lớn. */
  setMap(map: MapData, nav: NavGrid) {
    this.map = map;
    this.minimap = buildMinimap(map, nav);
    this.radarSites = this.siteLabels();
  }

  /** Hiện / ẩn bản đồ lớn. Không có dòng chú thích (người dùng 2027-01-02). */
  showBigMap(v: boolean) { this.bigMap.parentElement!.classList.toggle('hidden', !v); }

  /** Vực Đá: bản đồ nhỏ và lớn chỉ hiện ải này, vẽ nét từ số liệu sân; null: bản đồ thường. */
  stage: StageMap | null = null;

  /** Khung nhìn bản đồ lớn xoay theo `yaw` (cũng dùng để đổi độ dời chuột thành độ dời con trỏ trong thế giới). */
  bigMapView(yaw: number) {
    if (this.stage) { const a = this.stage.full; return bigMapView([{ x: a.minX, z: a.minZ }, { x: a.maxX, z: a.maxZ }], yaw, BIG_MAP.size, 2); }
    const m = this.map, pts: { x: number; z: number }[] = [...m.spawns.attack, ...m.spawns.defend, ...m.callouts];
    if (!m.bombless) for (const k of m.sites) { const r = m.bombsites[k]; pts.push({ x: r.minX, z: r.minZ }, { x: r.maxX, z: r.maxZ }); }
    // Cùng tâm với minimap để xoay góc nào cũng cân giữa khung; lối đi xa nhất (Cung Đình) và mọi tên khu vẫn nằm gọn bên trong
    const f = this.minimap.frame, r = Math.max(f.radius + 1, ...pts.map((p) => Math.hypot(p.x - f.x, p.z - f.z) + MAP_VIEW.bigMargin)) * MAP_VIEW.bigRoom - MAP_VIEW.bigMargin;
    return bigMapView([{ x: f.x - r, z: f.z }, { x: f.x + r, z: f.z }], yaw, BIG_MAP.size);
  }

  /** Khung nhìn của minimap: Vực Đá giữ khung riêng theo ải, các map còn lại vừa toàn bộ phần đi được. */
  private radarView(me: Character) { return this.stage ? radarFrame(this.stage.area, me.pos, 96) : this.minimap.frame; }

  /** Ai có tam giác ánh nhìn: người đang xem và đồng đội còn sống. */
  private lookers(me: Character, chars: Character[]) { return [me, ...chars.filter((c) => c !== me && c.team === me.team)].filter((c) => c.alive); }

  /**
   * Vẽ bản đồ lớn xoay theo hướng nhìn `yaw` (hướng nhìn luôn ở phía trên, như radar): đồng đội, địch đã thấy,
   * người cầm bom, bom, ping, tên khu vực, con trỏ ảo (toạ độ thế giới `cursor`).
   */
  drawBigMap(me: Character, yaw: number, chars: Character[], spotted: (c: Character) => boolean, bomb: { x: number; z: number; planted: boolean } | null, pings: { pos: { x: number; z: number }; kind: string }[], cursor: { x: number; z: number; shown?: boolean },
    wheel: { dx: number; dy: number; side: 'attack' | 'defend' } | null = null, fakes: RadarFake[] = [], crates: readonly { x: number; z: number }[] = [], foes: readonly RadarFoe[] = []) {
    const g = this.bctx, B = BIG_MAP, W = B.size, v = this.bigMapView(yaw), density = this.bigMap.width / W;
    g.setTransform(density, 0, 0, density, 0, 0);
    g.clearRect(0, 0, W, W);   // chỗ không đi được để trong suốt, như minimap
    g.save();
    g.translate(W / 2, W / 2); g.rotate(yaw); g.scale(v.scale, v.scale); g.translate(-v.cx, -v.cz);
    if (this.stage) { const a = this.stage.shown; g.beginPath(); g.rect(a.minX, a.minZ, a.maxX - a.minX, a.maxZ - a.minZ); g.clip(); }   // không để ải kế bên lọt vào
    drawGround(g, this.minimap, this.lookers(me, chars), VISION_PX / this.radarView(me).scale);
    g.restore();
    // Chữ luôn đứng thẳng, có viền. Tên khu được dời (placeLabels) để không đè lên nhau hay lên chữ khu bom
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = B.siteFont;
    const siteAt = this.radarSites.map(({ k, x, z }) => ({ k, ...v.P(x, z) }));
    const reserved = siteAt.map((a) => ({ x: a.x, y: a.y, w: g.measureText(a.k).width, h: B.siteH }));
    g.strokeStyle = SITE_INK.outline; g.lineWidth = 3.5; g.fillStyle = SITE_INK.fill;
    for (const a of siteAt) { g.strokeText(a.k, a.x, a.y); g.fillText(a.k, a.x, a.y); }
    const text = (t: string, x: number, y: number) => { g.strokeStyle = B.outline; g.lineWidth = B.outlineW; g.strokeText(t, x, y); g.fillStyle = B.color; g.fillText(t, x, y); };
    g.font = B.font;
    const names = this.stage ? [] : this.map.callouts;   // một ải: tên đã có ở đầu màn hình
    const items = names.map((c) => { const p = c.label ?? c, at = v.P(p.x, p.z); return { x: at.x, y: at.y, w: g.measureText(c.name).width, h: B.h }; });
    placeLabels(items, reserved).forEach((at, i) => text(names[i].name, at.x, at.y));
    // Người: cùng hình với minimap, không ghi tên (người dùng 2027-01-02). Đồng đội luôn thấy, địch chỉ khi đội vừa thấy và không lộ hướng súng
    const allyColor = this.radarSolo ? SOLO_COLOR : sideDot(me);
    const icon = (x: number, y: number, draw: () => void) => { g.save(); g.translate(x, y); g.scale(B.icon, B.icon); draw(); g.restore(); };
    for (const c of chars) {
      const ally = c.team === me.team;
      if (!ally && !(c.alive && spotted(c))) continue;
      const { x, y } = v.P(c.pos.x, c.pos.z);
      if (!c.alive) {
        g.strokeStyle = allyColor; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); g.moveTo(x + 7, y - 7); g.lineTo(x - 7, y + 7); g.stroke();
        continue;
      }
      if (!ally) { icon(x, y, () => drawContact(g, 0, 0, sideDot(c))); continue; }
      icon(x, y, () => drawFriendly(g, c, me, 0, 0, yaw, c === me ? SELF_COLOR : allyColor, this.radarPortrait(c)));
    }
    g.textBaseline = 'alphabetic';
    // Chấm giả của lựu mồi địch: vẽ y như chấm địch thật
    for (const f of fakes) { const at = v.P(f.x, f.z); icon(at.x, at.y, () => drawContact(g, 0, 0, sideDot(f.c))); }
    for (const q of crates) { const at = v.P(q.x, q.z); drawCrateIcon(g, at.x, at.y, 8.5); }
    for (const o of foes) { const at = v.P(o.x, o.z); drawFoe(g, at.x, at.y, 1.4, o.kind, false); }
    if (bomb) {
      const at = v.P(bomb.x, bomb.z);
      const on = !bomb.planted || Math.floor(performance.now() / 300) % 2 === 0;
      if (bomb.planted) { g.fillStyle = on ? 'rgba(255,43,43,0.45)' : 'rgba(255,43,43,0.12)'; g.beginPath(); g.arc(at.x, at.y, 16, 0, Math.PI * 2); g.fill(); }
      drawBombIcon(g, at.x, at.y, 8.5, on ? 'lit' : 'dim', yaw);
    }
    for (const pg of pings) {
      const { x, y: z } = v.P(pg.pos.x, pg.pos.z), r = 11 + Math.sin(performance.now() / 120) * 2;
      drawPingIcon(g, x, z, r, pg.kind);
    }
    // Con trỏ ảo: chỉ hiện khi đã đẩy chuột khỏi chỗ mình đứng
    const { x: cx, y: cz } = v.P(cursor.x, cursor.z);
    if (cursor.shown || wheel) drawMapCursor(g, cx, cz);
    // Vòng ping (đang giữ chuột trái): toạ độ canvas, bề ngang canvas 800 ứng với cỡ hiện trên màn hình
    if (wheel) {
      const px = W / this.bigMap.getBoundingClientRect().width || 1;
      drawWheel(g, cx, cz, wheel.dx * px, wheel.dy * px, wheel.side);
    }
  }

  show(v: boolean) { this.root.classList.toggle('hidden', !v); if (!v) { this.tab(false); this.flash(0); } }

  /** Đang giữ Tab: cất những thứ bảng che mất. Màn hình trắng vì lựu chớp và ống ngắm vẫn còn, Tab không phải cách né. */
  tab(on: boolean) { document.body.classList.toggle('tab-on', on); }

  /** Giảm hiệu ứng (Cài đặt): bỏ hoạt ảnh của thẻ, huy hiệu và bảng Tab. */
  set calm(on: boolean) { this.board.calm = on; this.root.classList.toggle('calm', on); }

  private set(id: string, text: string) {
    if (this.last[id] === text) return;
    this.last[id] = text;
    $(id).textContent = text;
  }

  /** Đại Dịch và Vượt ải không dựng thanh chân dung. Xóa ảnh trận cũ dù trùng mã người chơi. */
  setRadarMode(ffa: boolean, slots?: ReadonlyMap<number, InfSlot>) {
    this.radarSolo = ffa;
    this.radarSlots = slots;
    this.radarPortraits.clear();
  }

  private radarPortrait(c: Character) {
    const slot = this.radarSlots?.get(c.id);
    const form = slot?.role === 'zombie' ? slot.cls : slot?.hero ?? null;
    const cached = this.radarPortraits.get(c.id);
    if (cached?.form === form) return cached.image;
    const image = new Image();
    const url = form ? creaturePortraitUrl(form) : portraitUrl(outfitOf(c.side), c.id);
    image.src = url ?? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSvg(c.name, c.team).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
    this.radarPortraits.set(c.id, { image, form });
    return image;
  }

  buildPortraits(chars: Character[], deathmatch = false) {
    this.portraits.clear();
    this.radarPortraits.clear();
    $('topbar').classList.toggle('ffa', deathmatch);
    for (const row of ['blue', 'orange', 'deathmatch']) $(`row-${row}`).replaceChildren();
    this.last.ffaOrder = '';
    const rows = deathmatch ? [{ id: 'deathmatch', list: chars }] : [
      { id: 'blue', list: chars.filter((c) => c.team === 'blue').reverse() },
      { id: 'orange', list: chars.filter((c) => c.team === 'orange') },
    ];
    for (const { id, list } of rows) {
      const row = $(`row-${id}`);
      for (const c of list) {
        const el = document.createElement('div');
        el.className = `portrait${deathmatch ? '' : ` ${nameClass(c)}`}${c.isPlayer ? ' me' : ''}`;
        el.title = c.name;
        const img = portraitUrl(outfitOf(c.side), c.id);
        el.innerHTML = `${img ? `<img class="ava" src="${img}" width="34" height="40" alt="">` : avatarSvg(c.name, c.team)}${deathmatch ? `<span class="pkills">${c.kills}</span>` : ''}<span class="pname"></span>`;
        el.querySelector('.pname')!.textContent = c.isPlayer ? 'Bạn' : c.name;
        row.appendChild(el);
        this.portraits.set(c.id, el);
        const portrait = el.querySelector<HTMLImageElement>('img.ava');
        if (portrait) this.radarPortraits.set(c.id, { image: portrait, form: null });
      }
    }
    this.lives.reset();
    this.banner.clear();
    this.banner.prewarm(); this.card.prewarm();
    this.prewarmDeadPortraits();
  }

  /**
   * Vẽ trước ảnh chân dung kiểu "đã chết" (filter grayscale + brightness) bằng bản sao gần trong suốt, 3 khung rồi xóa.
   * Lần đầu trình duyệt vẽ filter này ở tiến trình GPU mất ~100–150 ms → khựng ở lần giết đầu mỗi trận
   * (đo 2026-12-24, trace: RasterDecoderImpl::DoEndRasterCHROMIUM 150 ms; tô xám trước thì khung lớn nhất 37–58 ms).
   */
  private prewarmDeadPortraits() {
    const clones: HTMLElement[] = [];
    for (const el of this.portraits.values()) {
      const k = el.cloneNode(true) as HTMLElement;
      k.classList.add('dead');
      k.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
      k.style.setProperty('opacity', '0.01', 'important');
      el.parentElement?.appendChild(k);
      clones.push(k);
    }
    if (!clones.length) return;
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { for (const k of clones) k.remove(); })));
  }

  updateTop(match: Match, chars: Character[], myTeam: Team, view: Character) {
    this.set('score-blue', String(match.score.blue));
    this.set('score-orange', String(match.score.orange));
    for (const t of ['blue', 'orange'] as Team[]) {
      const cls = `score ${sideClass(match.sideOf[t])}`, el = $(`score-${t}`);
      if (el.className !== cls) el.className = cls;
    }
    const timer = $('timer');
    const planted = match.bombPlanted && match.phase === 'live';
    if (planted) {
      // Bom đã đặt: đồng hồ đổi thành biểu tượng bom nhấp nháy, càng gần nổ càng nhanh
      this.set('timer', '💣');
      const blink = Math.max(0.12, Math.min(1, match.bombTimeLeft / 20));
      const v = `${blink.toFixed(2)}s`;
      if (this.last.blink !== v) { this.last.blink = v; timer.style.setProperty('--blink', v); }
    } else {
      const tl = Math.max(0, Math.ceil(match.timeLeft));
      this.set('timer', match.practice || match.untimed ? '∞' : match.phase === 'over' ? '—' : `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`);
    }
    timer.classList.toggle('bomb', planted);
    timer.classList.toggle('warn', !match.practice && !match.untimed && !planted && (match.phase === 'live' && match.timeLeft < 15 || match.phase === 'freeze'));
    if (match.deathmatch) for (const c of chars) this.lives.of(c);
    this.card.update(view.id, this.lives.of(view, !match.deathmatch));
    $('kcards').classList.toggle('hidden', match.infection || match.coop || match.practice);   // Đại Dịch, Vượt ải, Khởi động không có thẻ (người dùng 2026-12-30)
    this.set('round-label', match.infection ? `Vòng ${match.round}` : match.teams ? 'Đấu đội' : match.deathmatch ? (document.body.classList.contains('gg') ? 'Vua súng' : 'Tử chiến') : match.practice ? 'Khởi động' : match.phase === 'freeze' ? `Vòng ${match.round} · Mua đồ` : planted ? 'Lõi đã đặt' : `Vòng ${match.round}`);
    for (const c of chars) {
      const el = this.portraits.get(c.id);
      if (!el) continue;
      el.classList.toggle('dead', !c.alive);
      el.classList.toggle('bomb', c.alive && c.hasBomb && c.team === myTeam);
    }
    if (match.ffa) {
      const order = deathmatchStandings(chars, match.tieSeed);
      const key = order.map(({ player }) => `${player.id}:${player.kills}`).join(',');
      if (key === this.last.ffaOrder) return;
      this.last.ffaOrder = key;
      const row = $('row-deathmatch');
      for (const { player, rank } of order) {
        // Máy khách online có thể vẽ trước khi nhận sự kiện đầu vòng (chân dung chưa dựng): bỏ qua, lần sau xếp lại
        const el = this.portraits.get(player.id);
        if (!el) { this.last.ffaOrder = ''; continue; }
        el.title = `Hạng ${rank} · ${player.name} · ${player.kills} mạng`;
        el.querySelector('.pkills')!.textContent = String(player.kills);
        row.appendChild(el);
      }
    }
  }

  moneyGain(amount: number) {
    if (amount <= 0) return;
    const el = $('money-gain');
    el.textContent = `+$${amount}`;
    el.classList.add('show');
    this.moneyGainTimer = 3;
  }

  progress(label: string | null, frac = 0) {
    $('progress').classList.toggle('hidden', !label);
    if (!label) return;
    this.set('progress-label', label);
    ($('progress-fill') as HTMLElement).style.width = `${Math.round(Math.min(1, frac) * 100)}%`;
  }

  hint(text: string) { this.set('hint', text); }
  /** Gợi ý phím dạng "B: mua đồ · Esc: đổi bài": phím vẽ thành ô. */
  buyHint(text: string) {
    if (this.last['buy-hint'] === text) return;
    this.last['buy-hint'] = text;
    $('buy-hint').innerHTML = !text ? '' : text.split(' · ').map((t) => {
      const i = t.indexOf(': '), say = t.slice(i + 2);
      return i > 0 ? `<span><kbd>${esc(t.slice(0, i))}</kbd>${esc(say.charAt(0).toUpperCase() + say.slice(1))}</span>` : `<span>${esc(t)}</span>`;
    }).join('');
  }

  /** Lóa mắt: lớp trắng che cả radar và bản đồ lớn, `white` 1 = kín hẳn, nhỏ dần thì mọi thứ hiện lại cùng lúc. */
  flash(white: number) {
    const v = white < 0.01 ? '0' : white.toFixed(2);
    if (this.last.flash === v) return;
    this.last.flash = v;
    this.flashWhite.style.opacity = v;
    this.root.classList.toggle('blinded', v !== '0');
  }
  /** Lớp phủ khi ngắm: ống ngắm (che đen ngoài vòng kính, có vạch chữ thập) hoặc kính điểm đỏ (dot). */
  scope(on: boolean, dot = false) {
    const el = $('scope');
    el.classList.toggle('on', on);
    el.classList.toggle('dot', on && dot);
  }

  /** Dải đáy và cột vũ khí của người đang nhìn. */
  updateVitals(c: Character, time: number, o: { label: string; hpMax: number; /** Lá chắn từ ấn (Vượt ải). */ shield: number; /** Tử chiến: đạn không giới hạn. */ infinite: boolean; /** Tử chiến, Vua súng: không dùng tiền. */ free: boolean; /** Dạng quái vật / Chiến Giáp đang mang (Đại Dịch). */ form: FormId | null }) {
    const emb = o.form ?? `${outfitOf(c.side)}:${c.id}`;
    if (this.last.emblem !== emb) {
      this.last.emblem = emb;
      const el = $('emblem'), u = o.form ? creaturePortraitUrl(o.form) : portraitUrl(outfitOf(c.side), c.id);
      el.style.backgroundImage = u ? `url("${u}")` : '';
      el.className = o.form ? `form ${isHeroForm(o.form) ? 'hero' : 'zombie'}` : c.side;
    }
    this.plates.update(c, time, o);
    $('money-box').classList.toggle('hidden', o.free);
    this.set('side-label', o.label);
    this.set('money', `$${c.money}`);
    // Bộ gỡ bom và chế độ súng đang bật (hình không nói được thì ghi chữ)
    const w = c.weapon;
    const inv = (c.kit ? '<span>Bộ gỡ lõi</span>' : '') + (w.def.burst && w.burstMode ? '<span>Bắn loạt</span>' : '') + (w.suppressorOff ? '<span>Đã tháo giảm thanh</span>' : '');
    if (this.last.inv !== inv) { this.last.inv = inv; $('inventory').innerHTML = inv; }
  }

  /** Tâm ngắm co giãn theo độ chính xác (inaccuracy tính bằng độ, fov dọc độ). */
  /** Cài đặt tâm ngắm: khoảng hở gốc (px) và có nở ra theo độ tản hay không. */
  chGap = 4;
  chDynamic = true;

  setCrosshair(inaccDeg: number, fovDeg: number, visible: boolean) {
    this.crosshair.style.display = visible ? '' : 'none';
    const px = (Math.tan((inaccDeg * Math.PI) / 180) / Math.tan((fovDeg * Math.PI) / 360)) * (window.innerHeight / 2);
    const gap = Math.round(this.chGap + (this.chDynamic ? Math.min(60, px) : 0));
    this.crosshair.style.setProperty('--gap', `${gap}px`);
  }

  /** Dấu trúng: to theo sát thương, đỏ khi trúng đầu; hạ gục thì thành dấu X đỏ to và viền màn hình chớp (hitFeel.ts). */
  hit(head: boolean, kill: boolean, dmg = 25) {
    const m = this.hitmarker;
    m.style.setProperty('--hs', String(markerScale(dmg)));
    m.classList.remove('pop', 'kill');
    void m.offsetWidth; // chạy lại hiệu ứng nảy
    m.classList.add('show', 'pop');
    m.classList.toggle('head', head || kill);
    m.classList.toggle('kill', kill);
    this.hitTimer = kill ? HIT_FEEL.killMarkerTime : HIT_FEEL.markerTime;
    if (kill) {
      const p = $('killpulse');
      p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
    }
  }

  hurt(fromX: number, fromZ: number, time: number) {
    this.flashRed.style.transition = 'none';
    this.flashRed.style.opacity = '1';
    requestAnimationFrame(() => { this.flashRed.style.transition = 'opacity 0.6s'; this.flashRed.style.opacity = '0'; });
    const el = document.createElement('div');
    el.className = 'dmgdir';
    this.dmgdirs.appendChild(el);
    this.dirs.push({ el, fromX, fromZ, time });
  }

  message(html: string, dur = 2.5) {
    this.centerMsg.innerHTML = html;
    this.centerMsg.classList.add('show');
    this.centerTimer = dur;
  }

  kill(killer: Character | null, victim: Character, weaponId: WeaponId, head: boolean, involvesPlayer: boolean, assister: Character | null = null, wallbang: Pierce = false, heroIcon = '') {
    const el = document.createElement('div');
    // Hình khẩu súng / lựu có màu giống menu mua (nòng quay sang phải, về phía người bị hạ); chưa có hình thì ghi tên
    const name = WEAPONS[weaponId]?.name ?? weaponId, icon = colorIconUrl(weaponId);
    const weapon = heroIcon || (icon ? `<img class="wi" src="${icon}" alt="${name}" title="${name}">` : `[${name}]`);
    // Dòng có mình: viền và nền theo màu phe của mình
    const mine = [killer, victim, assister].find((c) => c?.isPlayer);
    el.className = 'kf' + (involvesPlayer ? ` mine ${nameClass(mine ?? victim)}` : '');
    el.innerHTML = (killer ? `<span class="${nameClass(killer)}">${killer.name}</span>` : '') +
      (killer && assister ? `<span class="as"> + </span><span class="${nameClass(assister)}">${assister.name}</span>` : '') +
      `<span class="w">${weapon}</span>${wallbang === 'body' ? BODY_PIERCE_SVG : wallbang ? WALLBANG_SVG : ''}${head ? HEADSHOT_SVG : ''}<span class="${nameClass(victim)}">${victim.name}</span>`;
    this.killfeed.appendChild(el);
    while (this.killfeed.children.length > 6) this.killfeed.firstElementChild!.remove();
    setTimeout(() => el.remove(), 7000);
  }

  clearFeed() { this.killfeed.innerHTML = ''; $('radio').innerHTML = ''; }

  /**
   * Rời trận: tắt mọi thứ báo chuyện của trận đó. Bảng sát thương giữ tới khi hồi sinh, dòng chữ giữa màn hình và số tiền thưởng chỉ đếm giờ
   * trong trận, nên thoát lúc đang chết mà không tắt thì chúng theo sang trận sau, dù là chế độ khác.
   */
  leaveMatch() {
    this.damageReport(null, []);
    this.roundSummary('');
    this.banner.clear();
    this.clearFeed();
    clearTimeout(this.mvpTimer);
    this.centerTimer = this.moneyGainTimer = 0;
    for (const el of [this.centerMsg, $('mvp'), $('money-gain')]) el.classList.remove('show');
  }

  /** Bộ đàm: đồng đội AI báo vị trí địch, ném lựu, ập vào khu…; `side`: màu phe người nói; `film`: hiện cả trong phim Vượt ải, `quai` là boss nói, `phim` là người trong phim mở màn. */
  radio(name: string, text: string, mine = false, side: Team = 'blue', film: '' | 'quai' | 'phim' | 'bao' = '', /** Giữ trên màn hình bao lâu (giây). */ secs = 6) {
    const box = $('radio');
    const el = document.createElement('div');
    el.className = `rd ${side}${mine ? ' me' : ''}${film && ` ${film}`}`;
    el.innerHTML = `<b>${name}:</b> ${text}`;
    box.appendChild(el);
    while (box.children.length > 5) box.firstElementChild!.remove();
    setTimeout(() => el.remove(), secs * 1000);
  }

  setSpectate(text: string) { this.set('spectate', text); }

  /** Số đồng đội đã chết đang xem người trong khung hình (như Valorant). 0 = ẩn. */
  setViewers(n: number) {
    const key = String(n);
    if (this.last.viewers === key) return;
    this.last.viewers = key;
    const el = $('viewers');
    el.classList.toggle('hidden', n <= 0);
    el.innerHTML = n > 0 ? `\u{1F441} ${n}<span> đang xem</span>` : '';   // màn hẹp chỉ còn con mắt và số
  }

  private shieldEl: HTMLElement | null = null;
  /** Viền vàng quanh màn hình khi đang bất tử sau hồi sinh (góc nhìn thứ nhất). strength 0–1, 0 = tắt. */
  spawnShield(strength: number) {
    if (!this.shieldEl) {
      if (strength <= 0) return;
      const el = document.createElement('div');
      el.id = 'spawn-shield';
      (document.getElementById('hud') ?? document.body).appendChild(el);
      this.shieldEl = el;
    }
    this.shieldEl.style.opacity = String(Math.max(0, Math.min(1, strength)));
  }

  setZone(text: string) { this.set('zone-name', text); }

  /** Bảng giữ Tab của bốn chế độ bắn người (tabModes.ts). */
  scoreboard(show: boolean, chars: Character[], match: Match, myTeam: Team, info: BoardInfo) { this.board.draw(show, () => boardOf(chars, match, myTeam, info)); }

  /** MVP của vòng (hiện dưới thông báo thắng vòng). */
  mvp(name: string, kills: number, team: Team) {
    const el = $('mvp');
    el.innerHTML = `★ MVP vòng: <b class="${team}">${name}</b> · ${kills} hạ`;
    el.classList.add('show');
    clearTimeout(this.mvpTimer);
    this.mvpTimer = window.setTimeout(() => el.classList.remove('show'), 4200);
  }
  private mvpTimer = 0;

  clearRoundStreak() { this.card.clear(); this.banner.clear(); }

  /** Thẻ và huy hiệu đếm cùng cách. Đặt lõi hạ đủ 5 trong vòng là ACE. */
  killBanner(att: Character, head: boolean, bombMode: boolean) { this.banner.show(Math.max(1, this.lives.of(att, bombMode)), head, bombMode, att.roundKills); }

  /** Tóm tắt cuối vòng: ai đặt / gỡ bom, tiền thưởng, chuỗi thua. */
  roundSummary(html: string, dur = 5.5) {
    const el = $('round-summary');
    el.innerHTML = html;
    el.classList.toggle('show', !!html);
    clearTimeout(this.sumTimer);
    if (html) this.sumTimer = window.setTimeout(() => el.classList.remove('show'), dur * 1000);
  }
  private sumTimer = 0;

  /** Bảng sát thương trong vòng (hiện khi chết / cuối vòng); p = null để ẩn; dur = 0: giữ tới khi ẩn. */
  damageReport(p: Character | null, chars: Character[], dur = 8) {
    const el = $('dmgreport');
    clearTimeout(this.dmgTimer);
    if (!p) { el.classList.remove('show'); return; }
    const rows = chars.filter((c) => c !== p && (p.dmgGiven.has(c.id) || p.dmgTaken.has(c.id))).map((c) => {
      const g = p.dmgGiven.get(c.id), t = p.dmgTaken.get(c.id);
      const cell = (x: { dmg: number; hits: number } | undefined, cls: string, label: string) =>
        `<td class="${cls}">${x ? `${label} <b>${x.dmg}</b> <small>(${x.hits} phát)</small>` : '<small>—</small>'}</td>`;
      return `<tr><td class="${nameClass(c)}${c.alive ? '' : ' dead'}">${c.isPlayer ? 'Bạn' : c.name}</td>${cell(g, 'given', 'Gây')}${cell(t, 'taken', 'Nhận')}</tr>`;
    });
    if (!rows.length) { el.classList.remove('show'); return; }
    el.innerHTML = `<h4>SÁT THƯƠNG TRONG VÒNG</h4><table>${rows.join('')}</table>`;
    el.classList.add('show');
    if (dur > 0) this.dmgTimer = window.setTimeout(() => el.classList.remove('show'), dur * 1000);
  }
  private dmgTimer = 0;

  /** Bảng thống kê cuối trận. */
  statsTable(chars: Character[], match: Match, rounds: number) {
    if (match.teams) return `<tbody><tr><td>${this.tdmBoards(chars, match, chars.find((c) => c.isPlayer)?.team ?? 'blue')}</td></tr></tbody>`;
    if (match.deathmatch) return this.deathmatchTable(chars, match);
    const n = Math.max(1, rounds);
    let html = '<thead><tr><th>Người chơi</th><th>Hạ</th><th>Chết</th><th>Hỗ trợ</th><th title="Sát thương trung bình mỗi vòng">ST/vòng</th><th title="Tỉ lệ hạ bằng phát vào đầu">% đầu</th><th>MVP</th></tr></thead><tbody>';
    const best = [...chars].sort((a, b) => b.kills * 2 + b.damageDealt / 50 + b.mvps * 3 - (a.kills * 2 + a.damageDealt / 50 + a.mvps * 3))[0];
    for (const team of ['blue', 'orange'] as Team[]) {
      html += `<tr class="sep"><td colspan="7" style="color:#aaa;font-size:12px">${SIDE_NAME[match.sideOf[team]]}${team === chars.find((c) => c.isPlayer)?.team ? ' (đội bạn)' : ''} · ${match.score[team]}</td></tr>`;
      for (const c of chars.filter((x) => x.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)) {
        const hs = c.kills ? Math.round((c.headshots / c.kills) * 100) : 0;
        html += `<tr class="${sideClass(match.sideOf[team])}${c.isPlayer ? ' me' : ''}"><td>${c.name}${c === best ? ' <span class="star" title="Xuất sắc nhất trận">★</span>' : ''}</td><td>${c.kills}</td><td>${c.deaths}</td><td>${c.assists}</td><td>${Math.round(c.damageDealt / n)}</td><td>${hs}%</td><td>${c.mvps || ''}</td></tr>`;
      }
    }
    return html + '</tbody>';
  }

  /** Đấu đội: hai bảng cạnh nhau (đội mình trước), điểm đội và mạng / chết / hỗ trợ từng người. */
  private tdmBoards(chars: Character[], match: Match, myTeam: Team) {
    const board = (team: Team) => {
      const side = match.sideOf[team];
      const rows = deathmatchStandings(chars.filter((c) => c.team === team), match.tieSeed)
        .map(({ player: c, rank }) => `<tr class="${c.isPlayer ? 'me' : ''}${c.alive ? '' : ' dead'}"><td>${rank}</td><td>${c.isPlayer ? 'Bạn' : c.name}</td><td>${c.kills}</td><td>${c.deaths}</td><td>${c.assists}</td><td>${Math.round(c.damageDealt)}</td></tr>`).join('');
      return `<table class="tdm-board ${side}"><caption>${SIDE_NAME[side]}${team === myTeam ? ' (đội bạn)' : ''}<b>${match.score[team]}</b></caption>`
        + `<thead><tr><th>Hạng</th><th>Người chơi</th><th>Hạ</th><th>Chết</th><th>Hỗ trợ</th><th>Sát thương</th></tr></thead><tbody>${rows}</tbody></table>`;
    };
    return `<div class="tdm-boards">${board(myTeam)}${board(myTeam === 'blue' ? 'orange' : 'blue')}</div>`;
  }

  private deathmatchTable(chars: Character[], match: Match) {
    const rows = deathmatchStandings(chars, match.tieSeed).map(({ player: c, rank }) =>
      `<tr${c.isPlayer ? ' class="me"' : ''}><td>${rank}</td><td>${c.name}</td><td>${c.kills}</td><td>${c.deaths}</td><td>${Math.round(c.damageDealt)}</td></tr>`);
    return `<thead><tr><th>Hạng</th><th>Người chơi</th><th>Hạ</th><th>Chết</th><th>Sát thương</th></tr></thead><tbody>${rows.join('')}</tbody>`;
  }

  /** Dòng lịch sử từng vòng: màu đội thắng + biểu tượng cách thắng. */
  roundHistory(log: { winner: Team; reason: string; winnerSide: Side }[]) {
    const icon: Record<string, string> = { elimination: '☠', bomb: '💥', defuse: '✂', time: '⏱' };
    const title: Record<string, string> = { elimination: 'Hạ hết đối thủ', bomb: 'Lõi nổ', defuse: 'Gỡ lõi', time: 'Hết giờ' };
    return log.map((r, i) => `<span class="rh ${sideClass(r.winnerSide)}" title="Vòng ${i + 1}: ${SIDE_NAME[r.winnerSide]} · ${title[r.reason]}">${icon[r.reason]}</span>${i + 1 === RULES.halfRounds || (i + 1 >= RULES.halfRounds * 2 && (i + 1 - RULES.halfRounds * 2) % RULES.otHalfRounds === 0) ? '<span class="rh-sep"></span>' : ''}`).join('');
  }

  /** Vật che đặt thêm vào map từ file (maps/mapProps.ts): cố ý đặt để chơi nên luôn hiện trên radar, dù thấp hay nhỏ. */
  private addedCover() { return new Set(this.map.props?.length ? this.map.shapes.slice(this.map.glbShapes) : []); }

  /** Dời chữ khỏi vật che (như cột giữa khu C Sài Gòn), chỉ tính lại khi đổi bản đồ. */
  private siteLabels() {
    if (this.map.bombless) return [];
    const m = 28 * this.map.size / 400, added = this.addedCover();
    const blockers = this.map.shapes.filter((b) => b.maxY > 0.5 && b.minY < RAISED_BASE && (b.kind !== 'wall' || (b.maxY - b.minY > 2.1 && (b.maxY > 3 || added.has(b)))));
    return this.map.sites.map(k => ({ k, ...siteLetterSpot(this.map.siteCenters[k], blockers, m * 0.35, m * 0.5) }));
  }

  /** Radar xoay theo hướng nhìn: hiện đồng đội và địch vừa bị phát hiện. */
  drawRadar(me: Character, viewYaw: number, chars: Character[], spotted: (c: Character) => boolean, bomb: { x: number; z: number; planted: boolean } | null = null, pings: { pos: { x: number; z: number }; kind: string }[] = [], fakes: RadarFake[] = [], crates: readonly { x: number; z: number }[] = [], foes: readonly RadarFoe[] = []) {
    const g = this.rctx;
    const W = this.stage ? 200 : MINIMAP_SIZE, R = W / 2;
    const density = this.radar.width / W;
    g.setTransform(density, 0, 0, density, 0, 0);
    const { x: ox, z: oz, scale } = this.radarView(me);
    g.clearRect(0, 0, W, W);
    g.save();
    g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
    g.translate(R, R);
    g.rotate(viewYaw);
    g.scale(scale, scale);
    g.translate(-ox, -oz);
    // Ánh nhìn không chiếu từ chấm bị ghim ngoài mép
    const near = (c: Character) => c === me || Math.hypot(c.pos.x - ox, c.pos.z - oz) * scale <= R - FRIEND_MARGIN;
    drawGround(g, this.minimap, this.lookers(me, chars).filter(near), VISION_PX / scale);
    if (this.radarSites.length) {
      g.font = '900 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = SITE_INK.fill; g.strokeStyle = SITE_INK.outline; g.lineWidth = 1.5;
      for (const { k, x, z } of this.radarSites) {
        g.save(); g.translate(x, z); g.rotate(-viewYaw); g.scale(1 / scale, 1 / scale);
        g.strokeText(k, 0, 0); g.fillText(k, 0, 0); g.restore();
      }
    }
    g.restore();
    g.save();
    g.translate(R, R);
    // Dùng chung màu của phe đang xem, cập nhật ngay khi đổi bên hoặc bị lây.
    const allyColor = this.radarSolo ? SOLO_COLOR : sideDot(me);
    for (const c of chars) {
      if (c === me) continue;
      const isAlly = c.team === me.team;
      if (!isAlly && (!c.alive || !spotted(c))) continue;
      const dx = (c.pos.x - ox) * scale, dz = (c.pos.z - oz) * scale;
      const cs = Math.cos(viewYaw), sn = Math.sin(viewYaw);
      const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs;
      const d = Math.hypot(rx, rz);
      const limit = R - (isAlly && c.alive ? FRIEND_MARGIN : 8);
      const k = d > limit ? limit / d : 1;
      if (!c.alive) {
        g.strokeStyle = allyColor; g.lineWidth = 2;
        g.beginPath(); g.moveTo(rx * k - 4, rz * k - 4); g.lineTo(rx * k + 4, rz * k + 4); g.moveTo(rx * k + 4, rz * k - 4); g.lineTo(rx * k - 4, rz * k + 4); g.stroke();
        continue;
      }
      if (isAlly) drawFriendly(g, c, me, rx * k, rz * k, viewYaw, allyColor, this.radarPortrait(c));
      else drawContact(g, rx * k, rz * k, sideDot(c));
    }
    // Chấm giả của lựu mồi địch: y như chấm địch thật
    for (const f of fakes) {
      const dx = (f.x - ox) * scale, dz = (f.z - oz) * scale;
      const cs = Math.cos(viewYaw), sn = Math.sin(viewYaw);
      const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs;
      const d = Math.hypot(rx, rz), k = d > R - 8 ? (R - 8) / d : 1;
      drawContact(g, rx * k, rz * k, sideDot(f.c));
    }
    // Hòm đạn còn nhặt được; ngoài tầm radar thì mờ ở mép, chỉ hướng
    for (const q of crates) {
      const at = rotXZ((q.x - ox) * scale, (q.z - oz) * scale, viewYaw), d = Math.hypot(at.x, at.y), k = d > R - 8 ? (R - 8) / d : 1;
      drawCrateIcon(g, at.x * k, at.y * k, k < 1 ? 3.6 : 5.2, k < 1);
    }
    // Quái: ngoài tầm thì ghim ở mép để biết hướng
    for (const o of foes) {
      const at = rotXZ((o.x - ox) * scale, (o.z - oz) * scale, viewYaw), d = Math.hypot(at.x, at.y), k = d > R - 8 ? (R - 8) / d : 1;
      drawFoe(g, at.x * k, at.y * k, 1, o.kind, k < 1);
    }
    // Bom (rơi hoặc đã đặt)
    if (bomb) {
      const dx = (bomb.x - ox) * scale, dz = (bomb.z - oz) * scale;
      const cs = Math.cos(viewYaw), sn = Math.sin(viewYaw);
      let rx = dx * cs - dz * sn, rz = dx * sn + dz * cs;
      const d = Math.hypot(rx, rz);
      if (d > R - 8) { rx *= (R - 8) / d; rz *= (R - 8) / d; }
      const on = !bomb.planted || Math.floor(performance.now() / 300) % 2 === 0;
      if (bomb.planted) { g.fillStyle = on ? 'rgba(255,43,43,0.45)' : 'rgba(255,43,43,0.12)'; g.beginPath(); g.arc(rx, rz, 10, 0, Math.PI * 2); g.fill(); }
      drawBombIcon(g, rx, rz, 5, on ? 'lit' : 'dim', viewYaw);
    }
    // Dấu ping của đội: hình thoi nhấp nháy
    for (const pg of pings) {
      const dx = (pg.pos.x - ox) * scale, dz = (pg.pos.z - oz) * scale;
      const cs = Math.cos(viewYaw), sn = Math.sin(viewYaw);
      let rx = dx * cs - dz * sn, rz = dx * sn + dz * cs;
      const d = Math.hypot(rx, rz);
      if (d > R - 8) { rx *= (R - 8) / d; rz *= (R - 8) / d; }
      const s = 7 + Math.sin(performance.now() / 120) * 1.5;
      g.save(); g.translate(rx, rz); g.rotate(-viewYaw);   // biểu tượng đứng thẳng dù radar xoay
      drawPingIcon(g, 0, 0, s, pg.kind);
      g.restore();
    }
    const at = rotXZ((me.pos.x - ox) * scale, (me.pos.z - oz) * scale, viewYaw);
    drawFriendly(g, me, me, at.x, at.y, viewYaw, SELF_COLOR, this.radarPortrait(me));
    g.restore();
  }

  update(dt: number, me: Character | null, viewYaw: number) {
    if (this.hitTimer > 0) { this.hitTimer -= dt; if (this.hitTimer <= 0) this.hitmarker.classList.remove('show', 'kill'); }
    if (this.moneyGainTimer > 0) { this.moneyGainTimer -= dt; if (this.moneyGainTimer <= 0) $('money-gain').classList.remove('show'); }
    if (this.centerTimer > 0) { this.centerTimer -= dt; if (this.centerTimer <= 0) this.centerMsg.classList.remove('show'); }
    const now = performance.now() / 1000;
    this.dirs = this.dirs.filter((d) => {
      const age = now - d.time;
      if (age > 1.6 || !me) { d.el.remove(); return false; }
      const ang = Math.atan2(-(d.fromX - me.pos.x), -(d.fromZ - me.pos.z));
      const rel = wrapAngle(ang - viewYaw);
      d.el.style.transform = `rotate(${-rel}rad)`;
      d.el.style.opacity = String(1 - age / 1.6);
      return true;
    });
  }
}
