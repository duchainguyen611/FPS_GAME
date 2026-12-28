import { wrapAngle } from '../core/math';
import { HIT_FEEL, markerScale } from '../game/hitFeel';
import type { Pierce } from '../game/damage';
import type { Character, Side, Team } from '../game/character';
import { SIDE_NAME } from '../game/character';
import { outfitOf } from '../game/assets';
import { isHeroForm, type FormId } from '../game/infection/creature';
import { creaturePortraitUrl, portraitUrl } from '../game/portraits';
import { GEAR_SVG, colorIconUrl, weaponIconUrl } from '../game/weaponIcons';
import { deathmatchStandings, RULES, type Match, type RoundEnd } from '../game/match';
import { GRENADES, WEAPONS, type Slot, type WeaponId } from '../game/weapons';
import { MAP_SIZE, ORIGIN, type MapData, type SiteId } from '../world/mapData';
import { avatarSvg } from '../game/appearance';
import { drawPingIcon, drawWheel } from './pingWheel';
import { radarFrame, type StageMap } from './stageMap';
import { bigMapView, drawBombIcon, drawCrateIcon, forwardXZ, placeLabels, rotXZ, showBombCarrier, siteLetterSpot } from './mapView';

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
/** Chữ trên bản đồ lớn (giữ M): tên khu và chữ khu bom (đỏ, không khung), đều có viền tối; h = chiều cao chữ (px). */
export const BIG_MAP_LABEL = {
  font: '700 16px system-ui, sans-serif', color: '#fff', outline: 'rgba(0,0,0,0.85)', outlineW: 4, h: 16,
  siteFont: '900 30px system-ui, sans-serif', site: '#ff4a36', siteH: 30,
};

/** Radar map từ file: vật cản nhỏ hơn `area` (m² mặt bằng) cách tường nhà dưới `gap` (m) thì không vẽ. */
export const RADAR_SMALL_PROP = { area: 8, gap: 0.6, /** Khối cao có đáy dưới mức này (m) thì vẽ như nhà (đứng trên bệ / bục thấp). */ raisedBase: 2.5 };

/** Số thẻ bài tối đa hiện sau huy hiệu (mỗi mạng hạ trong vòng một thẻ). */
export const HUD_KILL_CARDS = 5;

export const sideClass = (side: Side) => (side === 'attack' ? 'orange' : 'blue');
/** Màu tên / chân dung của một người: theo đội; Đấu đội không đổi phe nên theo phe, khớp ô điểm và radar. */
export const nameClass = (c: Character): Team => (document.body.classList.contains('tdm') ? sideClass(c.side) : c.team);
/** Đại Dịch: hai phe là người / zombie (theo đội), không theo bộ đồ. */
const infTeam = () => document.body.classList.contains('inf');
const sideDot = (c: Character) => ((infTeam() ? c.team === 'orange' : c.side === 'attack') ? '#ff7a1f' : '#3f7dff');
const sideDead = (c: Character) => ((infTeam() ? c.team === 'orange' : c.side === 'attack') ? '#ff9a4d' : '#6c9dff');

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
  private centerMsg = $('center-msg');
  private centerTimer = 0;
  private killfeed = $('killfeed');
  private radar = $('radar') as HTMLCanvasElement;
  private rctx = this.radar.getContext('2d')!;
  private radarBg: HTMLCanvasElement;
  /** Nền bản đồ lớn: như radarBg nhưng không có chữ khu bom (bản đồ lớn vẽ chữ đứng thẳng riêng). */
  private bigBg: HTMLCanvasElement;
  private dmgdirs = $('dmgdirs');
  private dirs: { el: HTMLElement; fromX: number; fromZ: number; time: number }[] = [];
  private portraits = new Map<number, HTMLElement>();
  private moneyGainTimer = 0;
  private flashWhite = $('flash-white');
  private last: Record<string, string> = {};

  /** Bản đồ lớn (giữ M): xem toàn bản đồ, click để ping. */
  private bigMap: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private bigMapHint: HTMLElement;

  constructor(private map: MapData) {
    this.radarBg = this.buildRadarBg();
    this.bigBg = this.buildRadarBg(false);
    const wrap = document.createElement('div');
    wrap.id = 'bigmap';
    wrap.className = 'hidden';
    this.bigMap = document.createElement('canvas');
    this.bigMap.width = this.bigMap.height = 800;
    this.bctx = this.bigMap.getContext('2d')!;
    this.bigMapHint = document.createElement('div');
    this.bigMapHint.className = 'bigmap-hint';
    wrap.append(this.bigMap, this.bigMapHint);
    this.root.appendChild(wrap);
  }

  /** Đổi bản đồ: vẽ lại nền radar / bản đồ lớn. */
  setMap(map: MapData) {
    this.map = map;
    this.radarBg = this.buildRadarBg();
    this.bigBg = this.buildRadarBg(false);
  }

  /** Hiện / ẩn bản đồ lớn; dòng hướng dẫn các loại ping theo phe đang chơi. */
  showBigMap(v: boolean, side?: 'attack' | 'defend') {
    this.bigMap.parentElement!.classList.toggle('hidden', !v);
    if (!v) return;
    const hint = side === 'attack'
      ? '<b>Giữ chuột trái + kéo</b>: ↑ Địch · → Hỗ trợ tôi · ↓ Site clear · ← Đặt bom (cả đội đánh khu đó) — click nhanh: Địch<br><b>Chuột phải</b>: đánh phía này — ping vào khu A / B hoặc đường vào khu: cả đội đánh khu đó cùng bạn'
      : '<b>Giữ chuột trái + kéo</b>: ↑ Địch (gần khu bom: cả đội về thủ) · → Hỗ trợ tôi · ↓ Site clear · ← Bom ở đây (cả đội về khu đó) — click nhanh: Địch<br><b>Chuột phải</b>: đi tới đây (2 đồng đội gần nhất tới cùng)';
    if (this.bigMapHint.innerHTML !== hint) this.bigMapHint.innerHTML = hint;
  }

  /** Vực Đá: bản đồ nhỏ và lớn chỉ hiện ải này, vẽ nét từ số liệu sân; null: bản đồ thường. */
  stage: StageMap | null = null;

  /** Khung nhìn bản đồ lớn xoay theo `yaw` (cũng dùng để đổi độ dời chuột thành độ dời con trỏ trong thế giới). */
  bigMapView(yaw: number) {
    if (this.stage) { const a = this.stage.full; return bigMapView([{ x: a.minX, z: a.minZ }, { x: a.maxX, z: a.maxZ }], yaw, this.bigMap.width, 2); }
    const m = this.map, pts: { x: number; z: number }[] = [...m.spawns.attack, ...m.spawns.defend, ...m.callouts];
    if (!m.bombless) for (const k of m.sites) { const r = m.bombsites[k]; pts.push({ x: r.minX, z: r.minZ }, { x: r.maxX, z: r.maxZ }); }
    return bigMapView(pts, yaw, this.bigMap.width);
  }

  /**
   * Vẽ bản đồ lớn xoay theo hướng nhìn `yaw` (hướng nhìn luôn ở phía trên, như radar): đồng đội, địch đã thấy,
   * người cầm bom, bom, ping, tên khu vực, con trỏ ảo (toạ độ thế giới `cursor`).
   */
  drawBigMap(me: Character, yaw: number, chars: Character[], spotted: (c: Character) => boolean, bomb: { x: number; z: number; planted: boolean } | null, pings: { pos: { x: number; z: number }; kind: string }[], cursor: { x: number; z: number },
    wheel: { dx: number; dy: number; side: 'attack' | 'defend' } | null = null, fakes: RadarFake[] = [], crates: readonly { x: number; z: number }[] = [], foes: readonly RadarFoe[] = []) {
    const g = this.bctx, W = this.bigMap.width, v = this.bigMapView(yaw), s = v.scale;
    g.clearRect(0, 0, W, W);
    // Phủ màu nền radar cả khung: nền xoay đi không để lộ góc vuông lệch
    g.fillStyle = 'rgba(70,70,70,0.9)'; g.fillRect(0, 0, W, W);
    // Nền + khung khu bom: vẽ trong hệ toạ độ đã xoay
    g.save();
    g.translate(W / 2, W / 2); g.rotate(yaw); g.scale(s, s); g.translate(-v.cx, -v.cz);
    if (this.stage) this.stage.draw(g); else g.drawImage(this.bigBg, ORIGIN, ORIGIN, MAP_SIZE, MAP_SIZE);
    g.strokeStyle = 'rgba(255,80,60,0.8)'; g.lineWidth = 2 / s;
    if (!this.map.bombless) for (const k of this.map.sites) { const r = this.map.bombsites[k]; g.strokeRect(r.minX, r.minZ, r.maxX - r.minX, r.maxZ - r.minZ); }
    g.restore();
    // Chữ luôn đứng thẳng, có viền tối (đọc được trên nền sáng lẫn tối). Chữ khu bom (A, B…) đỏ, không khung; tên
    // khu được dời (placeLabels) để không đè lên nhau hay lên chữ khu bom
    const B = BIG_MAP_LABEL;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = B.siteFont;
    const siteAt = (this.map.bombless ? [] : this.map.sites).map((k) => { const p = this.siteLetterAt(k); return { k, ...v.P(p.x, p.z) }; });
    const reserved = siteAt.map((a) => ({ x: a.x, y: a.y, w: g.measureText(a.k).width, h: B.siteH }));
    for (const a of siteAt) {
      g.strokeStyle = B.outline; g.lineWidth = B.outlineW + 1; g.strokeText(a.k, a.x, a.y);
      g.fillStyle = B.site; g.fillText(a.k, a.x, a.y);
    }
    g.font = B.font;
    const names = this.stage ? [] : this.map.callouts;   // một ải: tên đã có ở đầu màn hình
    const items = names.map((c) => { const p = c.label ?? c, at = v.P(p.x, p.z); return { x: at.x, y: at.y, w: g.measureText(c.name).width, h: B.h }; });
    placeLabels(items, reserved).forEach((at, i) => {
      const name = names[i].name;
      g.strokeStyle = B.outline; g.lineWidth = B.outlineW; g.strokeText(name, at.x, at.y);
      g.fillStyle = B.color; g.fillText(name, at.x, at.y);
    });
    g.textBaseline = 'alphabetic';
    // Người: đồng đội luôn thấy, địch chỉ khi đội vừa thấy
    const shown = chars.filter((c) => c.team === me.team || (c.alive && spotted(c)));
    for (const c of shown) {
      const ally = c.team === me.team, { x, y: z } = v.P(c.pos.x, c.pos.z);
      if (!c.alive) {
        g.strokeStyle = sideDead(c); g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 7, z - 7); g.lineTo(x + 7, z + 7); g.moveTo(x + 7, z - 7); g.lineTo(x - 7, z + 7); g.stroke();
        continue;
      }
      // Hướng nhìn (đã xoay theo bản đồ)
      const f = forwardXZ(c.yaw), d = rotXZ(f.x, f.z, yaw);
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, z); g.lineTo(x + d.x * 18, z + d.y * 18); g.stroke();
      // Người đang cầm bom: chấm đổi thành khối bom C4 (đặt / làm rơi bom thì về lại chấm)
      if (showBombCarrier(c, me)) drawBombIcon(g, x, z, 7.5, '#ff3b1f', yaw);
      else {
        g.fillStyle = sideDot(c);
        g.beginPath(); g.arc(x, z, c === me ? 9 : 8, 0, Math.PI * 2); g.fill();
        g.strokeStyle = c === me ? '#ffe14d' : ally ? '#fff' : '#ff3030'; g.lineWidth = c === me ? 3 : 2; g.stroke();
      }
      if (ally && c !== me) { g.font = '600 13px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(c.name, x, z - 13); }
    }
    // Chấm giả của lựu mồi địch: vẽ y như chấm địch thật
    for (const f of fakes) {
      const { x, y: z } = v.P(f.x, f.z), d = rotXZ(forwardXZ(f.c.yaw).x, forwardXZ(f.c.yaw).z, yaw);
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, z); g.lineTo(x + d.x * 18, z + d.y * 18); g.stroke();
      g.fillStyle = sideDot(f.c);
      g.beginPath(); g.arc(x, z, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ff3030'; g.lineWidth = 2; g.stroke();
    }
    for (const q of crates) { const at = v.P(q.x, q.z); drawCrateIcon(g, at.x, at.y, 8.5); }
    for (const o of foes) { const at = v.P(o.x, o.z); drawFoe(g, at.x, at.y, 1.4, o.kind, false); }
    if (bomb) {
      const at = v.P(bomb.x, bomb.z);
      const on = !bomb.planted || Math.floor(performance.now() / 300) % 2 === 0;
      if (bomb.planted) { g.fillStyle = on ? 'rgba(255,43,43,0.45)' : 'rgba(255,43,43,0.12)'; g.beginPath(); g.arc(at.x, at.y, 16, 0, Math.PI * 2); g.fill(); }
      drawBombIcon(g, at.x, at.y, 8.5, on ? '#ff2b2b' : '#4a0d0d', yaw);
    }
    for (const pg of pings) {
      const { x, y: z } = v.P(pg.pos.x, pg.pos.z), r = 11 + Math.sin(performance.now() / 120) * 2;
      drawPingIcon(g, x, z, r, pg.kind);
    }
    // Con trỏ ảo
    const { x: cx, y: cz } = v.P(cursor.x, cursor.z);
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cz, 10, 0, Math.PI * 2);
    g.moveTo(cx - 18, cz); g.lineTo(cx - 5, cz); g.moveTo(cx + 5, cz); g.lineTo(cx + 18, cz);
    g.moveTo(cx, cz - 18); g.lineTo(cx, cz - 5); g.moveTo(cx, cz + 5); g.lineTo(cx, cz + 18);
    g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cz, 2, 0, Math.PI * 2); g.fill();
    // Vòng ping (đang giữ chuột trái): toạ độ canvas, bề ngang canvas 800 ứng với cỡ hiện trên màn hình
    if (wheel) {
      const px = W / this.bigMap.getBoundingClientRect().width || 1;
      drawWheel(g, cx, cz, wheel.dx * px, wheel.dy * px, wheel.side);
    }
  }

  show(v: boolean) { this.root.classList.toggle('hidden', !v); }

  private set(id: string, text: string) {
    if (this.last[id] === text) return;
    this.last[id] = text;
    $(id).textContent = text;
  }

  buildPortraits(chars: Character[], deathmatch = false) {
    this.portraits.clear();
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
        el.innerHTML = `${img ? `<img class="ava" src="${img}" width="34" height="40" alt="">` : avatarSvg(c.name, c.team)}${deathmatch ? `<span class="pkills">${c.kills}</span>` : ''}<span class="pname"></span><div class="hpbar"></div>`;
        el.querySelector('.pname')!.textContent = c.isPlayer ? 'Bạn' : c.name;
        row.appendChild(el);
        this.portraits.set(c.id, el);
      }
    }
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

  updateTop(match: Match, chars: Character[], myTeam: Team) {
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
      this.set('timer', match.practice ? '∞' : match.phase === 'over' ? '—' : `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`);
    }
    timer.classList.toggle('bomb', planted);
    timer.classList.toggle('warn', !match.practice && !planted && (match.phase === 'live' && match.timeLeft < 15 || match.phase === 'freeze'));
    $('kcards').classList.toggle('hidden', !!(match.infection || match.deathmatch));   // thẻ số mạng chỉ dùng ở Đặt bom (người dùng 2026-12-25)
    this.set('round-label', match.infection ? `Vòng ${match.round}` : match.teams ? 'Đấu đội' : match.deathmatch ? (document.body.classList.contains('gg') ? 'Vua súng' : 'Tử chiến') : match.practice ? 'Phòng tập' : match.phase === 'freeze' ? `Vòng ${match.round} · Mua đồ` : planted ? 'Bom đã đặt' : `Vòng ${match.round}`);
    for (const c of chars) {
      const el = this.portraits.get(c.id);
      if (!el) continue;
      el.classList.toggle('dead', !c.alive);
      el.classList.toggle('bomb', c.alive && c.hasBomb && c.team === myTeam);
      (el.lastElementChild as HTMLElement).style.width = `${c.alive && (!match.ffa || c.isPlayer) ? c.health : 0}%`;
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
  buyHint(text: string) { this.set('buy-hint', text); }

  /** Lóa mắt (0..1) và ống ngắm. */
  flash(opacity: number) {
    const v = opacity < 0.01 ? '0' : opacity.toFixed(2);
    if (this.last.flash !== v) { this.last.flash = v; this.flashWhite.style.opacity = v; }
  }
  /** Lớp phủ khi ngắm: ống ngắm (che đen ngoài vòng kính, có vạch chữ thập) hoặc kính điểm đỏ (dot). */
  scope(on: boolean, dot = false) {
    const el = $('scope');
    el.classList.toggle('on', on);
    el.classList.toggle('dot', on && dot);
  }

  updateVitals(c: Character, time: number, sideLabel: string, infiniteAmmo = false, form: FormId | null = null) {
    this.set('hp', String(Math.max(0, Math.ceil(c.health))));
    $('hp').classList.toggle('low', c.health <= 25);
    this.set('ap', String(Math.ceil(c.armor)));
    $('ap').classList.toggle('none', c.armor <= 0);
    // Mua cả mũ: chiếc mũ úp lên đỉnh khiên giáp
    document.querySelector('#vitals .vital.ap')?.classList.toggle('helmet', c.armor > 0 && !!c.helmet);
    // Huy hiệu giữa dải đáy: chân dung nhân vật, viền theo phe
    const emb = form ?? `${outfitOf(c.side)}:${c.id}`;   // form: dạng zombie / Hero đang mang (Đại Dịch)
    if (this.last.emblem !== emb) {
      this.last.emblem = emb;
      const el = $('emblem'), u = form ? creaturePortraitUrl(form) : portraitUrl(outfitOf(c.side), c.id);
      el.style.backgroundImage = u ? `url("${u}")` : '';
      el.className = form ? `form ${isHeroForm(form) ? 'hero' : 'zombie'}` : c.side;
    }
    // Thẻ bài sau huy hiệu: bao nhiêu mạng hạ trong vòng thì bấy nhiêu thẻ (tối đa HUD_KILL_CARDS)
    const kc = String(Math.min(HUD_KILL_CARDS, c.roundKills));
    if (this.last.kcards !== kc) {
      const n = +kc, el = $('kcards'), had = el.children.length;
      if (n < had || n === 0) el.innerHTML = '';
      for (let k = el.children.length; k < n; k++) el.insertAdjacentHTML('beforeend', `<i style="--k:${k}"><s>☠</s><b>${k + 1}</b></i>`);
      el.style.setProperty('--n', kc);
      this.last.kcards = kc;
    }
    const w = c.weapon;
    const reloading = c.isReloading(time);
    this.set('wname', w.def.name + (reloading ? ' · đang nạp…' : ''));
    $('ammo').classList.toggle('reload', reloading);
    const gun = w.def.slot === 'primary' || w.def.slot === 'secondary';
    if (!gun) { this.set('mag', '—'); this.set('reserve', ''); }
    else { this.set('mag', infiniteAmmo ? '∞' : String(w.mag)); this.set('reserve', infiniteAmmo ? '' : String(w.reserve)); }
    $('mag').classList.toggle('low', gun && w.mag <= Math.ceil((w.cap ?? w.def.mag) * 0.2));
    this.set('side-label', sideLabel);
    this.set('money', infiniteAmmo ? '' : `$${c.money}`);
    // Lựu, bom, bộ gỡ bom đang mang
    const cur = c.current === 'grenade' ? c.slots.grenade?.def.id : null;
    let inv = '';
    for (const g of GRENADES) {
      const n = c.grenades.filter((x) => x === g).length;
      if (n) inv += `<span class="${cur === g ? 'on' : ''}">${WEAPONS[g].name}${n > 1 ? ' ×' + n : ''}</span>`;
    }
    if (c.kit) inv += '<span>Bộ gỡ bom</span>';
    if (c.hasBomb) inv += `<span class="bomb">Bom${c.current === 'bomb' ? ' ◀' : ''}</span>`;
    if (w.def.burst && w.burstMode) inv += '<span class="on">Bắn loạt</span>';
    if (w.suppressorOff) inv += '<span class="on">Đã tháo giảm thanh</span>';
    if (this.last.inv !== inv) { this.last.inv = inv; $('inventory').innerHTML = inv; }
    // Cột hình vũ khí đang mang (góc phải, trên hộp đạn): món đang cầm sáng lên
    const order: [Slot, string][] = [['primary', '1'], ['secondary', '2'], ['knife', '3'], ['grenade', '4'], ['bomb', '5']];
    let ws = '';
    for (const [s, key] of order) {
      const st = c.slots[s];
      if (!st) continue;
      const u = st.def.id === 'bom' ? weaponIconUrl(st.def.id) : colorIconUrl(st.def.id);   // bom giữ hình tô cam riêng
      const pic = u ? `<img src="${u}" alt="">` : `<b>${st.def.name}</b>`;
      ws += `<div class="ws${c.current === s ? ' on' : ''}${s === 'bomb' ? ' bomb' : ''}"><kbd>${key}</kbd>${pic}</div>`;
    }
    if (this.last.ws !== ws) { this.last.ws = ws; $('wslots').innerHTML = ws; }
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
    el.className = 'kf' + (involvesPlayer ? ' mine' : '');
    el.innerHTML = (killer ? `<span class="${nameClass(killer)}">${killer.name}</span>` : '') +
      (killer && assister ? `<span class="as"> + </span><span class="${nameClass(assister)}">${assister.name}</span>` : '') +
      `<span class="w">${weapon}</span>${wallbang === 'body' ? BODY_PIERCE_SVG : wallbang ? WALLBANG_SVG : ''}${head ? HEADSHOT_SVG : ''}<span class="${nameClass(victim)}">${victim.name}</span>`;
    this.killfeed.appendChild(el);
    while (this.killfeed.children.length > 6) this.killfeed.firstElementChild!.remove();
    setTimeout(() => el.remove(), 7000);
  }

  clearFeed() { this.killfeed.innerHTML = ''; $('radio').innerHTML = ''; }

  /** Bộ đàm: đồng đội AI báo vị trí địch, ném lựu, ập vào khu… */
  radio(name: string, text: string, mine = false) {
    const box = $('radio');
    const el = document.createElement('div');
    el.className = mine ? 'rd me' : 'rd';
    el.innerHTML = `<b>${name}:</b> ${text}`;
    box.appendChild(el);
    while (box.children.length > 5) box.firstElementChild!.remove();
    setTimeout(() => el.remove(), 6000);
  }

  setSpectate(text: string) { this.set('spectate', text); }

  /** Số đồng đội đã chết đang xem người trong khung hình (như Valorant). 0 = ẩn. */
  setViewers(n: number) {
    const key = String(n);
    if (this.last.viewers === key) return;
    this.last.viewers = key;
    const el = $('viewers');
    el.classList.toggle('hidden', n <= 0);
    el.textContent = n > 0 ? `\u{1F441} ${n} đang xem` : '';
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

  /**
   * Bảng Tab: tiêu đề (chế độ · bản đồ · đồng hồ), hai khối đội (điểm to, phe, số người còn sống + danh sách),
   * giữa là tỉ số từng hiệp, dòng lịch sử các vòng và bậc tiền thua.
   * Đội mình thấy tiền hiện tại + súng/giáp của nhau; đội địch chỉ thấy tiền lúc vào vòng.
   */
  scoreboard(show: boolean, chars: Character[], match: Match, myTeam: Team, info: { mode: string; map: string } = { mode: '', map: '' }) {
    const el = $('scoreboard');
    el.classList.toggle('hidden', !show);
    if (!show) return;
    const other: Team = myTeam === 'blue' ? 'orange' : 'blue';
    const t = Math.max(0, Math.ceil(match.bombPlanted ? match.bombTimeLeft : match.timeLeft));
    const clock = match.practice ? '∞' : match.bombPlanted ? '💣' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    const phase = match.phase === 'freeze' ? ' · Mua đồ' : match.phase === 'end' ? ' · Hết vòng' : '';
    const html = `<div class="sbx-head"><span>${info.mode}${info.map ? ` | ${info.map}` : ''}</span><span class="sbx-clock${match.bombPlanted ? ' bomb' : ''}">${clock}</span></div>`
      + (match.teams ? this.tdmBoards(chars, match, myTeam) : match.deathmatch ? `<table class="ffa-table">${this.deathmatchTable(chars, match)}</table>`
        : `<div class="sbx-sub">Vòng ${match.round}${match.overtime ? ' (hiệp phụ)' : ''}${phase}</div>`
        + this.teamBlock(chars, match, myTeam, true) + this.middleStrip(match, myTeam, other) + this.teamBlock(chars, match, other, false));
    if (this.last.sb !== html) { this.last.sb = html; el.innerHTML = html; }
  }

  private teamBlock(chars: Character[], match: Match, team: Team, own: boolean) {
    const list = chars.filter((c) => c.team === team).sort((a, b) => b.kills - a.kills || b.damageDealt - a.damageDealt || a.deaths - b.deaths);
    const side = match.sideOf[team];
    const alive = list.filter((c) => c.alive).length;
    const head = own ? `<div class="sbx-row sbx-th"><span></span><span></span><span><b class="sb-gun-th">Vũ khí</b></span><span>Máu</span><span>Tiền</span><span>Hạ</span><span>Chết</span><span>Hỗ trợ</span><span>% đầu</span><span>Sát thương</span></div>` : '';
    let rows = '';
    for (const c of list) {
      const img = portraitUrl(outfitOf(c.side), c.id);
      const ava = img ? `<img src="${img}" alt="">` : avatarSvg(c.name, team);
      const hs = c.kills ? Math.round((c.headshots / c.kills) * 100) : 0;
      rows += `<div class="sbx-row ${sideClass(side)}${c.alive ? '' : ' dead'}${c.isPlayer ? ' me' : ''}">`
        + `<span class="sbx-ava">${ava}</span>`
        + `<span class="sbx-nm">${c.isPlayer ? 'Bạn' : c.name}${own && c.hasBomb ? '<i class="bomb-ico"></i>' : ''}${own && c.roleName ? ` <small>${c.roleName}</small>` : ''}${c.persona ? ` <small class="sb-persona">${c.persona}</small>` : ''}</span>`
        + `<span class="sb-gear">${own && c.alive ? this.loadout(c) : ''}</span>`
        + `<span>${c.alive ? Math.ceil(c.health) : '✖'}</span>`
        + `<span class="sb-money">$${own ? c.money : c.roundStartMoney}</span>`
        + `<span>${c.kills}</span><span>${c.deaths}</span><span>${c.assists}</span><span>${hs}</span><span>${Math.round(c.damageDealt)}</span></div>`;
    }
    return `<div class="sbx-team ${sideClass(side)}${own ? ' own' : ''}"><div class="sbx-side"><div class="sbx-score">${match.score[team]}</div>`
      + `<div class="sbx-name">${SIDE_NAME[side]}</div><div class="sbx-role">${side === 'attack' ? 'Tấn công' : 'Phòng thủ'}</div><div class="sbx-alive">Còn sống: ${alive}/${list.length}</div></div>`
      + `<div class="sbx-list">${head}${rows}</div></div>`;
  }

  /** Tỉ số từng hiệp · dòng lịch sử vòng (biểu tượng trên vạch: đội trên thắng, dưới vạch: đội dưới thắng) · bậc tiền thua. */
  private middleStrip(match: Match, top: Team, bottom: Team) {
    const H = RULES.halfRounds, hist = match.history;
    const halves: [string, RoundEnd[]][] = [['Hiệp 1', hist.slice(0, H)], ['Hiệp 2', hist.slice(H, H * 2)]];
    if (hist.length > H * 2) halves.push(['Phụ', hist.slice(H * 2)]);
    const cnt = (rs: RoundEnd[], t: Team) => rs.filter((r) => r.winner === t).length;
    const halvesHtml = halves.map(([label, rs]) => `<div><b>${cnt(rs, top)}</b><span>${label}</span><b>${cnt(rs, bottom)}</b></div>`).join('');

    const icon: Record<string, string> = { elimination: '☠', bomb: '💥', defuse: '✂', time: '⏱' };
    const title: Record<string, string> = { elimination: 'Hạ hết đối thủ', bomb: 'Bom nổ', defuse: 'Gỡ bom', time: 'Hết giờ' };
    const slots = Math.max(H * 2, hist.length + (match.matchWinner ? 0 : 1));
    const x = (i: number) => ((i + 0.5) / slots) * 100;
    let tl = '';
    for (let i = 0; i < slots; i++) {
      const r = hist[i];
      const n = i + 1;
      tl += `<i class="sbx-tick${i === hist.length && !match.matchWinner ? ' now' : ''}" style="left:${x(i)}%"></i>`;
      if (n % 5 === 0 && !r) tl += `<em style="left:${x(i)}%">${n}</em>`;
      if (r) tl += `<span class="sbx-rh ${sideClass(r.winnerSide)} ${r.winner === top ? 'up' : 'down'}" style="left:${x(i)}%" title="Vòng ${n}: ${SIDE_NAME[r.winnerSide]} · ${title[r.reason]}">${icon[r.reason]}</span>`;
      if (n === H || (n > H * 2 && (n - H * 2) % RULES.otHalfRounds === 0 && n < slots)) tl += `<b class="sbx-half" style="left:${(n / slots) * 100}%"></b>`;
    }
    const lvl = Math.max(0, Math.min(5, match.lossStreak[top]));
    const bars = Array.from({ length: 5 }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    return `<div class="sbx-mid"><div class="sbx-halves">${halvesHtml}</div><div class="sbx-tl"><div class="sbx-line"></div>${tl}</div>`
      + `<div class="sbx-loss" title="Thua liên tiếp càng nhiều, tiền thua càng cao">Bậc tiền thua<div class="sbx-bars">${bars}</div></div></div>`;
  }

  /** Súng chính · súng lục · giáp/mũ · bộ gỡ bom · số lựu. */
  /** Cột vũ khí trên bảng điểm: hình súng chính (không có thì súng lục) + giáp / giáp mũ + bộ gỡ bom + lựu. */
  private loadout(c: Character) {
    const img = (id: WeaponId, cls: string) => {
      const u = colorIconUrl(id), name = WEAPONS[id].name;      // ảnh có màu giống menu mua
      return u ? `<img class="${cls}" src="${u}" title="${name}" alt="${name}">` : `<span class="${cls}">${name}</span>`;
    };
    const svg = (k: string, title: string) => `<span class="sb-ico" title="${title}">${GEAR_SVG[k]}</span>`;
    const gun = (c.slots.primary ?? c.slots.secondary)?.def.id;
    let h = `<span class="sb-gun">${gun ? img(gun, 'sb-w') : ''}</span>`;
    h += `<span class="sb-armor">${c.armor > 0 ? (c.helmet ? svg('vestHelmet', 'Giáp + mũ') : svg('vest', 'Giáp thân')) : ''}</span>`;
    h += `<span class="sb-armor">${c.kit ? svg('kit', 'Bộ gỡ bom') : ''}</span>`;
    for (const g of c.grenades) h += img(g, 'sb-nade');
    return h;
  }

  /** MVP của vòng (hiện dưới thông báo thắng vòng). */
  mvp(name: string, kills: number, team: Team) {
    const el = $('mvp');
    el.innerHTML = `★ MVP vòng: <b class="${team}">${name}</b> · ${kills} hạ`;
    el.classList.add('show');
    clearTimeout(this.mvpTimer);
    this.mvpTimer = window.setTimeout(() => el.classList.remove('show'), 4200);
  }
  private mvpTimer = 0;

  /**
   * Biểu tượng hạ gục trước mặt (dưới tâm ngắm): n = số mạng trong vòng.
   * Càng nhiều mạng huy hiệu càng lớn, nhiều cánh và đổi màu bạc → xanh → vàng → cam → đỏ.
   */
  killBanner(n: number, head: boolean) {
    const el = $('killbanner');
    const k = Math.max(1, Math.min(5, n));
    const TITLE = ['', 'HẠ GỤC', 'HẠ ĐÔI', 'HẠ BA', 'HẠ BỐN', 'ACE'];
    const COLOR = ['', '#e8edf2', '#7fd4ff', '#ffd25a', '#ff9a3c', '#ff4a3a'];
    const c = COLOR[k];
    // Cánh hai bên: mỗi mạng thêm một cặp vạch chéo
    let wings = '';
    for (let i = 0; i < k; i++) {
      // Vạch chéo hình mũi tên chĩa ra ngoài, xa dần khỏi huy hiệu
      const x = 56 - i * 11, h = 28 - i * 3;
      wings += `<path d="M${x} ${60 - h} L${x - 9} 60 L${x} ${60 + h}" />`;
      wings += `<path d="M${200 - x} ${60 - h} L${209 - x} 60 L${200 - x} ${60 + h}" />`;
    }
    const pips = Array.from({ length: 5 }, (_, i) =>
      `<rect x="${71 + i * 12}" y="112" width="7" height="7" transform="rotate(45 ${74.5 + i * 12} 115.5)" fill="${i < k ? c : 'rgba(255,255,255,0.18)'}"/>`).join('');
    el.innerHTML = `
      <svg viewBox="0 0 200 130" width="200" height="130">
        <defs>
          <linearGradient id="kb-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="${c}" stop-opacity="0.55"/>
            <stop offset="1" stop-color="#101216" stop-opacity="0.85"/>
          </linearGradient>
        </defs>
        <g class="kb-wings" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="miter">${wings}</g>
        <polygon class="kb-hex" points="100,18 136,39 136,81 100,102 64,81 64,39" fill="url(#kb-g)" stroke="${c}" stroke-width="3.5"/>
        <polygon points="100,28 127,44 127,76 100,92 73,76 73,44" fill="none" stroke="${c}" stroke-opacity="0.35" stroke-width="1.5"/>
        ${head ? `<g stroke="#ff4a3a" stroke-width="2.5"><circle cx="100" cy="60" r="27" fill="none" stroke-dasharray="6 5"/></g>` : ''}
        <text x="100" y="74" text-anchor="middle" font-size="40" font-weight="900" fill="#fff">${k === 5 ? '★' : k}</text>
        ${pips}
      </svg>
      <div class="kb-title" style="color:${c}">${TITLE[k]}${head ? '<small>TRÚNG ĐẦU</small>' : ''}</div>`;
    el.classList.remove('show');
    void el.offsetWidth; // chạy lại hoạt ảnh
    el.classList.add('show');
    el.classList.toggle('big', k >= 4);
    clearTimeout(this.killTimer);
    this.killTimer = window.setTimeout(() => el.classList.remove('show'), k >= 5 ? 2600 : 1800);
  }
  private killTimer = 0;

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
    const title: Record<string, string> = { elimination: 'Hạ hết đối thủ', bomb: 'Bom nổ', defuse: 'Gỡ bom', time: 'Hết giờ' };
    return log.map((r, i) => `<span class="rh ${sideClass(r.winnerSide)}" title="Vòng ${i + 1}: ${SIDE_NAME[r.winnerSide]} · ${title[r.reason]}">${icon[r.reason]}</span>${i + 1 === RULES.halfRounds || (i + 1 >= RULES.halfRounds * 2 && (i + 1 - RULES.halfRounds * 2) % RULES.otHalfRounds === 0) ? '<span class="rh-sep"></span>' : ''}`).join('');
  }

  /** Nền radar / bản đồ lớn (400 × 400 px cho cả bản đồ). letters: vẽ chữ khu bom lên nền (radar nhỏ). */
  private buildRadarBg(letters = true) {
    const c = document.createElement('canvas');
    c.width = c.height = 400;
    const g = c.getContext('2d')!;
    const s = 400 / MAP_SIZE;
    g.fillStyle = 'rgba(70,70,70,0.9)';
    g.fillRect(0, 0, 400, 400);
    g.fillStyle = 'rgba(160,155,145,0.85)';
    const rect = (r: { minX: number; minZ: number; maxX: number; maxZ: number }) => g.fillRect((r.minX - ORIGIN) * s, (r.minZ - ORIGIN) * s, (r.maxX - r.minX) * s, (r.maxZ - r.minZ) * s);
    const plan = this.map.radar;
    if (plan?.full) {
      // Mặt bằng đủ (dựng từ lưới đi lại, ô 1 m): vẽ đặc lên lớp riêng rồi phủ một lần với độ trong — ô bán trong suốt
      // vẽ sát nhau trên điểm ảnh lẻ thì lộ vạch kẻ
      const l = document.createElement('canvas');
      l.width = l.height = 400;
      const lg = l.getContext('2d')!;
      const snap = (r: { minX: number; minZ: number; maxX: number; maxZ: number }) => {
        const x0 = Math.round((r.minX - ORIGIN) * s), z0 = Math.round((r.minZ - ORIGIN) * s);
        lg.fillRect(x0, z0, Math.round((r.maxX - ORIGIN) * s) - x0, Math.round((r.maxZ - ORIGIN) * s) - z0);
      };
      const paint = (rs: { minX: number; minZ: number; maxX: number; maxZ: number }[] | undefined, color: string) => { lg.fillStyle = color; for (const r of rs ?? []) snap(r); };
      paint(plan.floor, 'rgb(160,155,145)');
      paint(plan.raised, 'rgb(200,192,178)');
      paint(plan.covered, 'rgb(125,121,113)');
      paint(plan.water, 'rgb(70,110,140)');
      paint(plan.props, 'rgb(128,123,115)');
      g.globalAlpha = 0.9; g.drawImage(l, 0, 0); g.globalAlpha = 1;
    } else if (plan) {
      // Mặt bằng chính xác (map dựng bằng code): sàn, nền cao (sáng hơn), tường / nhà đứng trên sàn hoặc nền cao,
      // phần có trần (tối hơn), nước. Mái / nhà phía trên hầm không vẽ (đi bên dưới được).
      for (const r of plan.floor) rect(r);
      g.fillStyle = 'rgba(200,192,178,0.9)';
      for (const r of plan.raised ?? []) rect(r);
      // Mặt bằng đủ (dựng từ lưới đi lại): nền đã là nhà; hộp va chạm của nó không đứng trên y = 0 nên không vẽ theo hộp
      if (!plan.full) for (const b of this.map.shapes) if (b.kind === 'wall' && b.minY < 0.5 && b.maxY > 0.5 && b.maxY <= 2.1) rect(b);
      g.fillStyle = 'rgba(70,70,70,0.95)';
      if (!plan.full) for (const b of this.map.shapes) if (b.kind === 'wall' && b.minY <= 2.1 && b.maxY - b.minY > 2.1) rect(b);
      g.fillStyle = 'rgba(120,116,108,0.9)';
      for (const r of plan.covered) rect(r);
      g.fillStyle = 'rgba(70,110,140,0.9)';
      for (const r of plan.water) rect(r);
    } else {
      // Map từ file: sàn theo lưới ô. Vẽ đặc lên lớp riêng rồi phủ một lần với độ trong: ô bán trong suốt vẽ chồng
      // mép nhau thì lộ vạch caro. Mỗi hàng gộp các ô liền nhau thành một dải.
      const cell = 400 / this.map.grid.length;
      const layer = (want: (ch: string, r: number, c: number) => boolean, color: string, alpha: number) => {
        const l = document.createElement('canvas');
        l.width = l.height = 400;
        const lg = l.getContext('2d')!;
        lg.fillStyle = color;
        this.map.grid.forEach((row, r) => {
          for (let c0 = 0; c0 < row.length; c0++) {
            if (!want(row[c0], r, c0)) continue;
            let c1 = c0;
            while (c1 + 1 < row.length && want(row[c1 + 1], r, c1 + 1)) c1++;
            lg.fillRect(Math.floor(c0 * cell), Math.floor(r * cell), Math.ceil((c1 + 1) * cell) - Math.floor(c0 * cell), Math.ceil((r + 1) * cell) - Math.floor(r * cell));
            c0 = c1;
          }
        });
        g.globalAlpha = alpha; g.drawImage(l, 0, 0); g.globalAlpha = 1;
      };
      // Làm mịn: ô tường lẻ nhô vào lối đi (cột, ống dọc tường: sàn ở hai bên và phía trước, tường phía sau) vẽ
      // như sàn — trên radar chúng thành mép răng cưa đứt quãng
      const G = this.map.grid, open = (r: number, c: number) => { const ch = G[r]?.[c]; return ch !== undefined && ch !== '#'; };
      const bump = G.map((row, r) => row.map((ch, c) => ch === '#' && (
        (open(r, c - 1) && open(r, c + 1) && open(r - 1, c) !== open(r + 1, c)) ||
        (open(r - 1, c) && open(r + 1, c) && open(r, c - 1) !== open(r, c + 1)))));
      const floorAt = new Set<string>();
      G.forEach((row, r) => row.forEach((ch, c) => { if ((ch !== '#' && ch !== 'w') || bump[r][c]) floorAt.add(r + ',' + c); }));
      layer((_ch, r, c) => floorAt.has(r + ',' + c), 'rgb(160,155,145)', 0.85);
      layer((ch) => ch === 'w', 'rgb(70,110,140)', 0.9);
      // Nhà thật (hộp va chạm cao, đứng trên mặt đất) vẽ đè lên sàn theo lưới ô 4 m: đường trên radar hẹp đúng như
      // trong trận (lưới thô coi cả ô là đường dù nhà lấn vào một nửa). Kể cả khối cao đứng trên bệ / bục thấp
      // (cột giữa khu C trên bệ 1,2 m, tháp đồng hồ trên bục 1,8 m); mái, trần (đáy ≥ 3 m) không vẽ
      g.fillStyle = 'rgb(70,70,70)';
      for (const b of this.map.shapes) if (b.kind === 'wall' && b.minY < RADAR_SMALL_PROP.raisedBase && b.maxY - b.minY > 2.1 && b.maxY > 3) rect(b);
    }
    g.fillStyle = 'rgba(60,60,60,0.9)';
    // Vật cản (thùng, sạp, xe…). Map từ file: bỏ vật nhỏ dán sát tường nhà (gian hàng, ống, cột mặt tiền) — chúng
    // thành chuỗi răng cưa dọc mép đường, rối mắt mà không giúp đọc đường đi; vật giữa đường vẫn vẽ
    const houses = this.map.shapes.filter((h) => h.kind === 'wall' && h.minY < 0.5 && h.maxY - h.minY > 2.1);
    const g0 = RADAR_SMALL_PROP.gap;
    const nearWall = (b: { minX: number; minZ: number; maxX: number; maxZ: number }) => houses.some((h) =>
      b.minX - g0 < h.maxX && b.maxX + g0 > h.minX && b.minZ - g0 < h.maxZ && b.maxZ + g0 > h.minZ);
    for (const b of plan?.full ? [] : this.map.shapes) {
      if (b.kind === 'wall' || b.maxY <= 0.5 || (plan && b.minY >= 2.6)) continue;
      if (!plan && (b.maxX - b.minX) * (b.maxZ - b.minZ) < RADAR_SMALL_PROP.area && nearWall(b)) continue;
      rect(b);
    }
    if (!letters) return c;
    g.fillStyle = 'rgba(255,70,50,0.9)';
    g.font = 'bold 28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const k of this.map.bombless ? [] : this.map.sites) {
      const p = this.siteLetterAt(k);
      g.fillText(k, (p.x - ORIGIN) * s, (p.z - ORIGIN) * s);
    }
    return c;
  }

  /**
   * Chỗ vẽ chữ khu bom (m): tâm khu, dời sang chỗ trống nếu chữ đè lên nhà / vật cao (cột giữa khu C Sài Gòn bị
   * chữ C che mất). Chữ radar cao 28 px trên nền 400 px cho cả bản đồ.
   */
  private siteLetterAt(k: SiteId) {
    const c = this.map.siteCenters[k], m = 28 * MAP_SIZE / 400;
    const blockers = this.map.shapes.filter((b) => b.maxY > 0.5 && b.minY < RADAR_SMALL_PROP.raisedBase && (b.kind !== 'wall' || (b.maxY - b.minY > 2.1 && b.maxY > 3)));
    return siteLetterSpot(c, blockers, m * 0.35, m * 0.5);
  }

  /** Radar xoay theo hướng nhìn: hiện đồng đội và địch vừa bị phát hiện. */
  drawRadar(me: Character, viewYaw: number, chars: Character[], spotted: (c: Character) => boolean, bomb: { x: number; z: number; planted: boolean } | null = null, pings: { pos: { x: number; z: number }; kind: string }[] = [], fakes: RadarFake[] = [], crates: readonly { x: number; z: number }[] = [], foes: readonly RadarFoe[] = []) {
    const g = this.rctx;
    const W = this.radar.width, R = W / 2;
    // Vực Đá: khung hiện trọn ải; chế độ khác: người chơi ở tâm
    const frame = this.stage ? radarFrame(this.stage.area, me.pos, R - 4) : null, ox = frame?.x ?? me.pos.x, oz = frame?.z ?? me.pos.z;
    const scale = frame?.scale ?? this.map.radarZoom ?? 1.5; // px radar / m
    g.clearRect(0, 0, W, W);
    g.save();
    g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgba(70,70,70,0.9)'; g.fillRect(0, 0, W, W);
    g.translate(R, R);
    g.rotate(viewYaw);
    if (this.stage) { g.scale(scale, scale); g.translate(-ox, -oz); this.stage.draw(g); }
    else {
    const mx = (ox - ORIGIN) * (400 / MAP_SIZE), mz = (oz - ORIGIN) * (400 / MAP_SIZE);
    g.scale(scale / (400 / MAP_SIZE), scale / (400 / MAP_SIZE));
    g.drawImage(this.radarBg, -mx, -mz);
    }
    g.restore();
    g.save();
    g.translate(R, R);
    for (const c of chars) {
      if (c === me) continue;
      const isAlly = c.team === me.team;
      if (!isAlly && (!c.alive || !spotted(c))) continue;
      const dx = (c.pos.x - ox) * scale, dz = (c.pos.z - oz) * scale;
      const cs = Math.cos(viewYaw), sn = Math.sin(viewYaw);
      const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs;
      const d = Math.hypot(rx, rz);
      const k = d > R - 8 ? (R - 8) / d : 1;
      if (!c.alive) {
        g.strokeStyle = sideDead(c); g.lineWidth = 2;
        g.beginPath(); g.moveTo(rx * k - 4, rz * k - 4); g.lineTo(rx * k + 4, rz * k + 4); g.moveTo(rx * k + 4, rz * k - 4); g.lineTo(rx * k - 4, rz * k + 4); g.stroke();
        continue;
      }
      // Người đang cầm bom: chấm đổi thành khối bom C4 (xoay cùng radar)
      if (showBombCarrier(c, me)) { drawBombIcon(g, rx * k, rz * k, 4.6, '#ff3b1f', viewYaw); continue; }
      g.fillStyle = sideDot(c);
      g.beginPath(); g.arc(rx * k, rz * k, 5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = isAlly ? '#fff' : '#ff3030'; g.lineWidth = 1.5; g.stroke();
    }
    // Chấm giả của lựu mồi địch: y như chấm địch thật
    for (const f of fakes) {
      const dx = (f.x - ox) * scale, dz = (f.z - oz) * scale;
      const cs = Math.cos(viewYaw), sn = Math.sin(viewYaw);
      const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs;
      const d = Math.hypot(rx, rz), k = d > R - 8 ? (R - 8) / d : 1;
      g.fillStyle = sideDot(f.c);
      g.beginPath(); g.arc(rx * k, rz * k, 5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ff3030'; g.lineWidth = 1.5; g.stroke();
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
      drawBombIcon(g, rx, rz, 5, on ? '#ff2b2b' : '#4a0d0d', viewYaw);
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
    if (frame) { const at = rotXZ((me.pos.x - ox) * scale, (me.pos.z - oz) * scale, viewYaw); g.translate(at.x, at.y); }
    // Bản thân: mũi tên; đang cầm bom thì thành khối bom C4 (xoay cùng radar)
    if (showBombCarrier(me, me)) drawBombIcon(g, 0, 0, 5, '#ff3b1f', viewYaw);
    else {
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill();
    }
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
