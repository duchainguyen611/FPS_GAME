import { restNote } from './ui/restNote';
import { watchUpdates } from './ui/updateNotice';
import { loadCreatures, loadLobbyAssets, loadMapModel, loadMatchAssets } from './game/assets';
import { mountKeybindsPanel } from './ui/keybindsPanel';
import { AIM_MAPS, ALL_MAPS, INFECTION_MAPS, isAnyMapId, isMapId, MAPS, TDM_MAPS, VUC_DA_MAPS, type MapId } from './world/mapData';
import { claimRun, savedRuns } from './game/vucDa/save';
import { TIERS } from './game/vucDa/config';
import { KIND_OF, prepareMatch, startSolo, watchAhead, type MatchKind, type Wish } from './game/matchLoad';
import { nextFrame } from './core/nextFrame';
import { watchActivity } from './core/userActivity';
import { clickKind, UiClick } from './audio/uiClick';
import { openNavs } from './world/navStore';
import { isWeakGpu, probeGpu } from './game/frameLoad';
import { DEFAULT_SETTINGS, Game, type OnlineMode, type Settings } from './game/game';
import type { Difficulty } from './ai/types';
import { closeShots, openShots, warmWeaponIcons } from './game/weaponIcons';
import { warmPortraits } from './game/portraits';
import { WEAPONS, type WeaponId } from './game/weapons';
import type { Side, Team } from './game/character';
import { portraitUrl } from './game/portraits';
import { ROSTER_PER_OUTFIT } from './game/roster';
import { ACCENT, CREW_WEAPONS, DIFF_INFO, FUN_MODES, LOAD_TIPS, MAP_BLURB, NO_FOE_RULE, ONLINE_RULE, SLOGAN } from './ui/hubData';
import { LobbyArt } from './ui/lobbyArt';
import { openGrips } from './game/gripStore';
import { MatchLoading } from './ui/matchLoading';
import { GunGallery } from './ui/gunGallery';
import { AimPanel } from './ui/aimPanel';
import { AIM_DRILLS } from './game/aim/config';
import { loadAim, saveAim } from './game/aim/store';
import { LOBBY_QUIET, type LobbyPerson } from './game/lobbyViews';
import { BOTLESS, DIFFICULTIES, hostRoom, joinRoom, maxHumans, teamSize, type BotCounts, type ClientSession, type HostSession } from './net/session';
import './ui/hudSkin.css';   // sau cùng: đè lên CSS riêng của từng chế độ

const KEY = 'diem-nong-settings';
const defaults: Settings = DEFAULT_SETTINGS;

/** Chưa chọn đồ họa bao giờ: card yếu bắt đầu ở mức Thấp, còn lại mức Trung bình. Đã chọn rồi thì giữ đúng lựa chọn đó. */
const firstQuality = (): Settings['quality'] => (isWeakGpu(probeGpu()) ? 'low' : defaults.quality);
function load(): Settings {
  let saved: Partial<Settings> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* cài đặt hỏng: dùng mặc định */ }
  return { ...defaults, ...saved, quality: saved.quality ?? firstQuality() };
}
const settings = load();
if (!isMapId(settings.map)) settings.map = DEFAULT_SETTINGS.map;
/** Launcher (/app/) mở game kèm ?chon=<bản đồ hoặc chế độ đang xem>: sảnh mở đúng chỗ đó. Đọc xong thì xoá khỏi địa chỉ, tải lại trang không chọn đè nữa. */
const picked = new URLSearchParams(location.search).get('chon');
if (picked !== null) {
  const url = new URL(location.href);
  url.searchParams.delete('chon');
  history.replaceState(history.state, '', url);
  if (isMapId(picked)) { settings.map = picked; localStorage.setItem(KEY, JSON.stringify(settings)); }
}
const save = () => localStorage.setItem(KEY, JSON.stringify(settings));

const $ = (id: string) => document.getElementById(id)!;
// Kiểm tra trình duyệt: cần WebGL 2 để vẽ 3D
const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (!gl2) {
  $('loading-text').innerHTML = 'Trình duyệt này không hỗ trợ WebGL 2.<br>Hãy dùng Chrome, Edge hoặc Firefox bản mới và bật tăng tốc phần cứng.';
  throw new Error('WebGL 2 không khả dụng');
}
const art = new LobbyArt($('hub-art'));
void art.load(settings.map).catch(() => {});   // nền của màn mở đầu: tải ngay từ màn hình chờ
/** Mỗi phần việc của màn hình chờ xong thì thanh tiến độ tới đâu (theo thời gian đo được lúc mở lần đầu). */
const PART = { models: 0.6, faces: 0.75, game: 0.85, guns: 0.95 };
let shown = 0;
/** Màn hình chờ: đang làm gì, và thanh tiến độ của cả lượt tải (0–1, không bao giờ lùi). */
function progress(text: string, k: number) {
  shown = Math.max(shown, k);
  $('loading-text').textContent = `${text}… ${Math.round(shown * 100)}%`;
  $('loading').style.setProperty('--k', shown.toFixed(3));
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
// Vào game chỉ tải sảnh; chế độ nào chơi mới tải chế độ đó, ở màn hình tải trận (người dùng 2026-12-31)
const navs = openNavs();   // lưới đường đi đã cất từ lần chơi trước
const models = openGrips().then(() => loadLobbyAssets((k) => progress('Đang tải sảnh', k * PART.models)));
/** Mọi ảnh nền sảnh; tải và giải mã song song với việc chuẩn bị bên dưới. */
const ART_IDS = [...FUN_MODES.map((m) => m.id), ...MAPS.map((m) => m.id), 'online', 'aim'];
for (const id of ART_IDS) void art.load(id).catch(() => { /* lỗi mạng: lúc bấm tới tải lại */ });
// Nơi game đang chạy: launcher .exe (Electron), ứng dụng Điểm Nóng (/app/g/…, game đã tải về máy)
// hay trang web thường (/play/).
const inLauncher = navigator.userAgent.includes('Electron/');
const inApp = location.pathname.includes('/app/g/');

await models;
progress('Đang chuẩn bị chân dung', PART.models);
await openShots();   // bản đã cài: ảnh chụp từ lần mở trước, khỏi chụp lại
await warmPortraits();
progress('Đang chuẩn bị sảnh', PART.faces);
await nextFrame();
// Vẽ sẵn hình súng (bảng hạ gục, menu mua) để không giật khung hình ở lần hạ gục đầu tiên
const ALL_IDS = Object.keys(WEAPONS) as WeaponId[];
await warmWeaponIcons(ALL_IDS, ALL_IDS);   // bản có màu dùng cho menu mua, thông báo hạ, bảng điểm Tab
void closeShots();
await navs;
/**
 * Công cụ kiểm thử lúc chạy dev mở trang cả trăm lần và tự gọi hàm vào trận: tải sẵn mọi mô hình, không qua màn hình tải trận.
 * Muốn đi đúng đường của người chơi thật thì mở `/play/?taihet`.
 */
const quick = import.meta.env.DEV && navigator.webdriver && !new URLSearchParams(location.search).has('taihet');
if (quick) await Promise.all([loadMatchAssets(), loadCreatures(), ...ALL_MAPS.map((m) => loadMapModel(m.id))]).catch((e) => console.warn(e));
progress('Đang chuẩn bị sảnh', PART.game);
await nextFrame();
const game = new Game($('game'), settings, quick ? settings.map : undefined);
game.lobbyCovered = true;
const idleMs = watchActivity();
// Chỉ khi chạy dev: cho công cụ kiểm thử (Playwright) điều khiển trận không cần vẽ hình
if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;

const mapName = (id: MapId) => ALL_MAPS.find((m) => m.id === id)?.name ?? id;
/** Chờ người chơi yên tay một chút rồi sang khung hình kế. */
const calm = async () => { while (idleMs().any < LOBBY_QUIET) await sleep(40); await nextFrame(); };
// ───────────── Sảnh game (SANH_GAME.md) ─────────────
const menu = $('menu'), pause = $('pause'), end = $('end');
const settingsEl = $('settings');
type Screen = 'normal' | 'fun' | 'online' | 'guns' | 'aim' | 'settings';
let screen: Screen = 'normal';

// Máy cảm ứng không có chuột: báo trước
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) $('touch-note').classList.remove('hidden');

// Nút chọn bản đồ (Đặt bom, phòng online): dựng theo danh sách MAPS — thêm bản đồ mới là có nút
document.querySelectorAll<HTMLElement>('.seg[data-key="map"]').forEach((seg) => {
  seg.replaceChildren(...MAPS.map((m) => {
    const b = document.createElement('button');
    b.dataset.v = m.id;
    b.textContent = m.name;
    return b;
  }));
});

/** Dòng mô tả dưới ô độ khó (theo độ khó đang chọn). */
const refreshDiffDesc = () => document.querySelectorAll('.diff-desc').forEach((p) => { p.textContent = DIFF_INFO[settings.difficulty]?.desc ?? ''; });
// Nút chọn kiểu "segmented" gắn với cài đặt (cùng một cài đặt có thể có nút ở nhiều nơi)
const refreshSeg = (key: keyof Settings) => document.querySelectorAll<HTMLElement>(`.seg[data-key="${key}"]`).forEach((seg) =>
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings[key])));
document.querySelectorAll<HTMLElement>('.seg[data-key]').forEach((seg) => {
  const key = seg.dataset.key as keyof Settings;
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
    (settings as any)[key] = b.dataset.v;
    save();
    refreshSeg(key);
    game.applySettings(key === 'quality');
    if (key === 'map') onMapPicked();
    if (key === 'difficulty') refreshDiffDesc();
  }));
  refreshSeg(key);
});
refreshDiffDesc();

/** Nhóm nút không gắn với cài đặt: bấm thì đánh dấu nút đó, gọi `on`. Trả hàm đánh dấu lại. */
function pseg(el: HTMLElement, value: string, on: (v: string) => void) {
  const mark = (v: string) => el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  mark(value);
  el.addEventListener('click', (e) => {
    const v = (e.target as HTMLElement).closest('button')?.dataset.v;
    if (!v) return;
    mark(v);
    on(v);
  });
  return mark;
}

// ── Nền sảnh: ảnh tĩnh theo màn, bản đồ, chế độ ──
const funSel = { mode: FUN_MODES[0] };
/**
 * Nhân vật: chỉ Đặt bom chọn phe. Mọi chế độ giải trí game bốc 1 trong 16 mẫu (Tử chiến bỏ chọn phe từ 2026-12-29, người dùng);
 * Đấu đội thì đồng đội cùng phe với mẫu bốc được. Bốc lại mỗi lần đổi chế độ hoặc vào trận.
 */
let funRoll: { side: Side; variant: number };
function rollFunSide() { funRoll = { side: Math.random() < 0.5 ? 'attack' : 'defend', variant: Math.floor(Math.random() * ROSTER_PER_OUTFIT) }; }
rollFunSide();
/** Đặt bom: hạt giống đội hình 5 người (cả người chơi lẫn đồng đội), bốc lại mỗi lần mở màn. */
let normalSeed = 0;
function rollNormalTeam() { normalSeed = Math.floor(Math.random() * 0x7fffffff); }
rollNormalTeam();
/** Ảnh nền của màn đang mở (public/assets/lobby/): Đặt bom theo bản đồ, Đấu giải trí và phòng chờ online theo chế độ. */
function artId(): string {
  if (screen === 'fun') return funSel.mode.id;
  if (screen === 'aim' || screen === 'guns') return 'aim';   // Bộ sưu tập có nền riêng phủ kín (gunGallery.css)
  if (screen !== 'online') return settings.map;
  if (!(host || client)) return 'online';
  const mode = host ? host.mode : clientMode;
  return { bomb: host ? settings.map : clientMap, dm: 'deathmatch', gg: 'gungame', tdm: 'teamdeathmatch', inf: 'infection', vd: 'vucda' }[mode];
}
/** Đổi ảnh nền + dòng chữ đè lên ảnh cho khớp màn đang mở. Cảnh 3D phía sau không vẽ (Game.lobbyCovered) nên bấm gì cũng hiện ngay. */
function updateLobby() {
  if (game.running) return;
  void art.show(artId());
  $('hub-slogan').textContent = screen === 'fun' ? funSel.mode.slogan : screen === 'aim' ? SLOGAN.aim : screen === 'online' && !(host || client) ? SLOGAN.online : '';
  updatePreviewRect();
}

/** Cài đặt: gắn canvas trong khung xem trước để game vẽ ảnh nhân vật (vẽ lại khi đổi nhân vật / cửa sổ); màn khác thì tắt. */
const PREVIEW_CREW: Record<Side, LobbyPerson> = { attack: { side: 'attack', weapon: CREW_WEAPONS.attack[0], variant: 3 }, defend: { side: 'defend', weapon: CREW_WEAPONS.defend[0], variant: 3 } };
const previewSide = (): Side => (settings.side === 'attack' ? 'attack' : 'defend');
const previewCanvas = document.createElement('canvas');
previewCanvas.className = 'set-preview-cv';
document.querySelector('#set-preview .set-preview-box')?.prepend(previewCanvas);
function updatePreviewRect(force = false) {
  // Chỉ vẽ nhân vật khi đang mở nhóm Tâm ngắm (người dùng 2026-12-24); nhóm khác không có khung xem trước, không tốn vẽ.
  // Ảnh tĩnh (người dùng 2026-12-24: "chỉ là hình ảnh, không cần cử động"): đã gắn rồi thì không vẽ lại khi đổi
  // tuỳ chọn tâm — chỉ vẽ lại khi mới mở khung hoặc đổi cỡ cửa sổ.
  const on = settingsGroup === 'crosshair' && !game.running && !settingsEl.classList.contains('hidden');
  if (on && game.settingsPreviewCanvas === previewCanvas && !force) return;
  if (on && game.settingsPreviewCanvas !== previewCanvas) previewCanvas.getContext('2d')?.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  // Sảnh không có nhân vật 3D: chỉ dựng một người khi cần chụp khung xem trước, đóng khung thì dọn
  if (!game.running) {
    game.setLobbyCrew(on ? [PREVIEW_CREW[previewSide()]] : null, 'right');
  }
  game.settingsPreviewCanvas = on ? previewCanvas : null;
}
addEventListener('resize', () => requestAnimationFrame(() => updatePreviewRect(true)));

const ACCENTS: Record<Screen, string> = { normal: ACCENT.normal, fun: FUN_MODES[0].accent, online: ACCENT.online, guns: ACCENT.guns, aim: ACCENT.aim, settings: ACCENT.settings };
/** Mở một màn của sảnh (thanh đầu giữ nguyên). */
function showScreen(s: Screen) {
  if (s === 'fun') showSaved('vd-saves', funSel.mode.id === 'vucda');
  screen = s;
  menu.dataset.screen = s;
  menu.classList.remove('hidden');
  document.documentElement.style.setProperty('--accent', s === 'fun' ? funSel.mode.accent : ACCENTS[s]);
  document.querySelectorAll<HTMLElement>('.hub-tab[data-screen]').forEach((t) => t.classList.toggle('on', t.dataset.screen === s));
  // Cài đặt là cửa sổ nổi riêng (openSettings), đổi màn thì đóng
  if (!settingsEl.classList.contains('hidden') && !settingsFrom) closeSettings();
  if (s === 'online') { status(''); renderLobby(); }
  if (s === 'aim') aimPanel.refresh();
  gallery.show(s === 'guns');
  if (s === 'normal') rollNormalTeam();
  if (s === 'fun') rollFunSide();
  updateLobby();
}
document.querySelectorAll<HTMLElement>('.hub-tab[data-screen]').forEach((t) => t.addEventListener('click', () => {
  if (starting) return;
  if (t.dataset.screen === 'settings') { openSettings(null); return; }   // cửa sổ nổi đè lên màn đang mở, không đổi màn
  showScreen(t.dataset.screen as Screen);
}));
// Phím: nằm trong Cài đặt › Phím (src/ui/keybindsPanel.ts), không còn ở thanh đầu
mountKeybindsPanel($('keys-list'), $('keys-msg'), $('keys-reset-all') as HTMLButtonElement);

/** Chọn bản đồ: đổi ảnh nền ngay, báo phòng online. Bản đồ chỉ tải khi vào trận. */
function onMapPicked() {
  const id = settings.map;
  updateMapLabels();
  updateLobby();
  host?.setMap(id);
}
function updateMapLabels() {
  $('hub-mapname').textContent = mapName(settings.map).toUpperCase();
  $('menu-sub').textContent = MAP_BLURB[settings.map] ?? '';
}
updateMapLabels();

// ── Cài đặt: 6 nhóm, cùng khóa localStorage như trước ──
const slider = (id: string, key: 'sensitivity' | 'volume' | 'fov', fmt: (v: number) => string) => {
  const el = $(id) as HTMLInputElement;
  const label = $(`${id}-v`);
  el.value = String(settings[key]);
  label.textContent = fmt(settings[key]);
  el.addEventListener('input', () => {
    settings[key] = parseFloat(el.value);
    label.textContent = fmt(settings[key]);
    save();
    game.applySettings(false);
  });
};
slider('sens', 'sensitivity', (v) => v.toFixed(2));
slider('vol', 'volume', (v) => `${Math.round(v * 100)}%`);
slider('fov', 'fov', (v) => `${Math.round(v)}°`);
game.applySettings();
// Game tự hạ đồ họa (màn hình đen) → lưu lại và cập nhật nút chọn
game.onSettingsChanged = () => {
  save();
  document.querySelectorAll<HTMLElement>('.seg[data-key]').forEach((seg) => refreshSeg(seg.dataset.key as keyof Settings));
};
const setNav = $('set-nav');
let settingsGroup = 'controls';
function showGroup(g: string) {
  settingsGroup = g;
  setNav.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.group === g));
  settingsEl.querySelectorAll<HTMLElement>('.set-group').forEach((el) => el.classList.toggle('hidden', el.dataset.group !== g));
  // Khung bên phải nhìn xuyên ra cảnh sảnh (nhân vật đứng trong khung); nhóm Tâm ngắm vẽ thêm tâm lên trên
  $('set-preview').classList.toggle('xh', g === 'crosshair');
  $('set-preview').classList.toggle('hidden', g !== 'crosshair');
  $('set-preview').querySelector('p')!.textContent = 'Xem trước, phóng to gấp đôi';
  updatePreviewRect();
}
setNav.addEventListener('click', (e) => { const g = (e.target as HTMLElement).closest('button')?.dataset.group; if (g) showGroup(g); });
showGroup('controls');

// Cài đặt mở khi tạm dừng: bảng phủ cả màn hình, XONG quay về bảng tạm dừng
let settingsFrom: HTMLElement | null = null;
/** Mở Cài đặt: cửa sổ nổi đè lên màn sảnh đang mở (from = null) hoặc bảng tạm dừng (from = pause). Màn phía dưới giữ nguyên. */
function openSettings(from: HTMLElement | null) {
  settingsFrom = from;
  from?.classList.add('hidden');
  settingsEl.classList.remove('in-hub');
  settingsEl.classList.toggle('in-match', game.running);
  settingsEl.classList.remove('hidden');
  updatePreviewRect();
}
/** Đóng Cài đặt, quay về đúng chỗ đã mở (màn sảnh không đổi camera / nhân vật). */
function closeSettings() {
  settingsEl.classList.add('hidden');
  if (settingsFrom) settingsFrom.classList.remove('hidden');
  settingsFrom = null;
  updatePreviewRect();
}
$('pause-settings').addEventListener('click', () => openSettings(pause));
$('close-settings').addEventListener('click', closeSettings);
// Bấm ra ngoài cửa sổ (nền mờ) hoặc Esc: đóng. Esc khi đang chờ phím mới thì bảng Phím bắt trước (hủy chờ).
settingsEl.addEventListener('mousedown', (e) => { if (e.target === settingsEl) closeSettings(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !settingsEl.classList.contains('hidden')) { e.preventDefault(); closeSettings(); }
});

// Thoát game: chỉ trong launcher .exe / ứng dụng (trang web không tự đóng tab được)
if (inLauncher || inApp) {
  const exit = $('exit-game');
  exit.classList.remove('hidden');
  // Trình duyệt chỉ cho đóng khi cửa sổ chưa đi qua trang nào khác → launcher và game đổi chỗ cho nhau bằng location.replace.
  // Không đóng được (mở launcher từ một thẻ trình duyệt đã xem trang khác) thì về launcher kèm dòng nhắc.
  exit.addEventListener('click', () => {
    window.close();
    if (inApp) setTimeout(() => location.replace(new URL('../../#da-thoat', location.href).href), 400);
  });
}
// Có bản mới trong lúc game đang mở: hiện nút ở sảnh
if (!inLauncher && !import.meta.env.DEV) void watchUpdates($('update-game'), inApp);
// Trang web thường: mời cài ứng dụng Điểm Nóng (/app/) để có launcher và chơi khi mất mạng
if (!inLauncher && !inApp && location.protocol.startsWith('http')) {
  const installBtn = $('install-app');
  installBtn.classList.remove('hidden');
  installBtn.addEventListener('click', () => { location.href = new URL('../app/', location.href).href; });
  navigator.serviceWorker?.getRegistrations().then((regs) => {
    for (const r of regs) if (new URL(r.scope).pathname.endsWith('/play/')) r.unregister();
  }).catch(() => {});
}

// ── Khởi động: bài tập và lựa chọn, cùng một bảng ở sảnh và lúc tạm dừng ──
const aimCfg = loadAim();
const aimPanel = new AimPanel($('aim'), aimCfg, () => saveAim(aimCfg));
aimPanel.onStart = () => void startLocal('aim');
const aimTools = new AimPanel($('aim-tools'), aimCfg, () => { saveAim(aimCfg); game.aim?.configure(aimCfg); }, true);
aimTools.onStart = () => { game.aim?.restart(); game.input.lock(); };
// ── Bộ sưu tập: Bắn thử thì vào thẳng Khởi động với khẩu đang xem ──
const gallery = new GunGallery($('guns'), game, (id) => { aimCfg.gun = id; saveAim(aimCfg); void startLocal('aim'); });

// Tiếng bấm nút ở sảnh, cài đặt, tạm dừng, kết quả
const clicks = new UiClick();
clicks.warm();
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest?.<HTMLElement>('#menu button, #settings button, #pause button, #end button');
  if (b) clicks.play(clickKind(b), settings.volume);
}, true);

// ── Vào trận: màn hình tải trận riêng cho từng chế độ (ui/matchLoading.ts), tải xong mới mở màn ──
const loading = new MatchLoading();
/** Chữ và ảnh trên màn hình tải của chế độ `kind` ở bản đồ `map`. */
function openLoading(kind: MatchKind, map: MapId) {
  const fun = FUN_MODES.find((m) => m.id === kind), tips = fun ? fun.rules.split(/(?<=\.) /) : LOAD_TIPS[kind as keyof typeof LOAD_TIPS];
  if (fun) loading.open({ art: fun.id, accent: fun.accent, kicker: fun.id === 'vucda' ? 'Đấu giải trí' : `Bản đồ ${mapName(map)}`, title: fun.name, sub: fun.slogan, tips });
  else if (kind === 'aim') loading.open({ art: 'aim', accent: ACCENT.aim, kicker: mapName(map), title: 'Khởi động', sub: SLOGAN.aim, tips });
  else loading.open({ art: map, accent: ACCENT.normal, kicker: 'Đặt lõi, 5 đấu 5', title: mapName(map), sub: MAP_BLURB[map], tips });
}
/** Tải và chuẩn bị một trận dưới màn hình tải. Trả false nếu người chơi về sảnh hoặc `alive()` báo thôi (phòng đã đóng). */
async function loadMatch(kind: MatchKind, map: MapId, alive: () => boolean = () => true): Promise<boolean> {
  openLoading(kind, map);
  await nextFrame();   // màn hình tải hiện ra trước, việc nặng làm sau
  for (;;) {
    try { await prepareMatch(game, kind, map, mapName(map), aimCfg, (t, k) => loading.step(t, k), alive); break; } catch (e) {
      console.warn('Chưa tải được trận', e);
      if (!alive()) break;
      const why = !navigator.onLine && !inApp ? 'Đang mất mạng. Có mạng lại thì bấm Thử lại.'
        : `${(e as Error).message}. Kiểm tra mạng rồi bấm Thử lại.`;
      if (!await loading.fail(why)) { void loading.close(true); return false; }
    }
  }
  if (!alive()) { void loading.close(true); return false; }
  loading.step('Đang vào trận', 0.99);
  return true;
}
/** Trận đã dựng xong phía dưới: cất sảnh, chờ hình lên đủ, mở màn, khóa chuột. */
async function reveal() {
  menu.classList.add('hidden');
  gallery.show(false);
  art.sleep();
  for (const el of [end, pause, settingsEl]) el.classList.add('hidden');
  await game.settleMatch();
  loading.step('Đang vào trận', 1);
  if (game.running) game.input.lock();
  // Màn hình tải mờ hết rồi trận mới chạy và đếm; trang bị ẩn thì hoạt ảnh không bao giờ xong nên có hạn chờ
  await Promise.race([loading.close(), new Promise((r) => setTimeout(r, 600))]);
  game.openMatch();
  if (!game.running) return;   // phòng đóng đúng lúc này
  if (!game.input.locked) game.hud.message('<small>Bấm phím bất kỳ hoặc click để điều khiển</small>', 3);
}

let starting = false;
async function startLocal(kind: MatchKind, resume = false) {
  if (starting) return;
  starting = true;
  const map = kind === 'bomb' ? settings.map : kind === 'aim' ? AIM_MAPS[0].id : funMap(kind);
  const goBtns = [...['play', 'dm-start', 'vd-continue'].map((id) => $(id) as HTMLButtonElement), aimPanel.go];
  goBtns.forEach((b) => { b.disabled = true; });
  leaveOnline();
  game.input.enterFullscreen();
  let again = false;
  try {
    if (!await loadMatch(kind, map)) return;
    if (resume && !await takeSaved('vd-saves')) { void loading.close(true); return; }
    game.hold = true;
    if (kind === 'bomb') { game.playerVariant = null; game.nextLookSeed = normalSeed; }   // cả đội theo hạt giống đã bốc ở sảnh
    else if (kind !== 'aim') { settings.dmSide = funRoll.side; game.playerVariant = funRoll.variant; }
    startSolo(game, kind, map, aimCfg);
    await reveal();
    if (kind === 'aim') screen = 'aim';   // Bắn thử từ Bộ sưu tập: thoát ra cũng về màn Khởi động, đúng chế độ vừa chơi
    delete nextFunMap[kind];
  } catch (e) {
    console.error('Không vào được trận', e);
    if (game.running) game.quit();
    backToHub();
    again = await loading.fail('Không dựng được trận này.');
    void loading.close(true);
  } finally {
    game.hold = false;
    starting = false;
    goBtns.forEach((b) => { b.disabled = false; });
  }
  if (again) await startLocal(kind, resume);
}
/** Bản đồ đã bốc cho lần chơi tới của Tử chiến, Vua súng. */
const nextFunMap: Partial<Record<MatchKind, MapId>> = {};
/** Bản đồ của chế độ giải trí: Đấu đội, Đại Dịch, Vượt ải có bản đồ riêng; Tử chiến, Vua súng bốc ngẫu nhiên. */
function funMap(kind: MatchKind): MapId {
  const own = { teamdeathmatch: TDM_MAPS, infection: INFECTION_MAPS, vucda: VUC_DA_MAPS }[kind as string];
  if (own) return own[0].id;
  // Bốc sẵn bản đồ cho trận tới từ lúc còn ở sảnh, để chuẩn bị trước đúng bản đồ đó; vào trận rồi thì bốc bản đồ khác
  return nextFunMap[kind] ??= MAPS[Math.floor(Math.random() * MAPS.length)].id;
}
$('play').addEventListener('click', () => void startLocal('bomb'));

// ── Đấu giải trí: thẻ chế độ dựng từ FUN_MODES ──
const funList = $('fun-list');
funList.innerHTML = FUN_MODES.map((m, i) => `<button id="${m.id}" class="fun-card" data-i="${i}" style="--card:${m.accent}"><b>${esc(m.name)}</b><span>${esc(m.tagline)}</span></button>`).join('')
  + '<div class="fun-card soon">Chế độ mới, sắp ra mắt</div>';
const dmStart = $('dm-start') as HTMLButtonElement;
// Ảnh nền thẻ chế độ: cắt từ ảnh nền sảnh (scripts/lobby-art.mjs)
FUN_MODES.forEach((m, i) => {
  funList.querySelector<HTMLElement>(`.fun-card[data-i="${i}"]`)?.style.setProperty('--shot', `url(${new URL(`../assets/cards/${m.id}.jpg`, location.href).href})`);
});
/** Bản lưu thuộc trình duyệt của chủ phòng. Chỉ lấy quyền chơi tiếp sau khi đã nạp bản đồ. */
function showSaved(id: string, on: boolean) {
  const box = $(id), select = box.querySelector('select')!;
  const list = on ? savedRuns() : [];
  box.classList.toggle('hidden', !list.length);
  const prev = select.value;
  select.replaceChildren(...list.map(({ run, snap, at }) => {
    const opt = new Option(`Ải ${snap.floor} · ${TIERS[snap.tier].name} · ${new Date(at).toLocaleString('vi-VN')}`, run.id);
    opt.dataset.rev = String(run.revision);
    return opt;
  }));
  if (list.some((v) => v.run.id === prev)) select.value = prev;
}
async function takeSaved(id: string) {
  const opt = $(id).querySelector('select')!.selectedOptions[0];
  const snap = opt && await claimRun(opt.value, Number(opt.dataset.rev));
  if (!snap) {
    showSaved(id, true);
    window.alert('Không thể tiếp tục. Lượt đã được mở ở phiên khác hoặc trình duyệt không ghi được dữ liệu.');
    return false;
  }
  game.vucResume = snap;
  return true;
}
$('vd-continue').addEventListener('click', () => void startLocal('vucda', true));
function selectFunMode(i: number) {
  funSel.mode = FUN_MODES[i];
  $('fun-diff').classList.toggle('vuc', FUN_MODES[i].id === 'vucda');
  const climbing = funSel.mode.id === 'vucda';
  showSaved('vd-saves', climbing);
  dmStart.textContent = climbing ? 'LEO MỚI' : 'VÀO TRẬN';
  $('vuc-diff').textContent = Object.values(TIERS).map((t) => `${t.name}: ${t.note}`).join('. ');
  $('fun-diff').classList.toggle('hidden', FUN_MODES[i].id === 'infection');   // Đại Dịch: bot luôn mức Khó
  funList.querySelectorAll<HTMLElement>('.fun-card[data-i]').forEach((c) => c.classList.toggle('on', Number(c.dataset.i) === i));
  $('dm-title').textContent = funSel.mode.name.toUpperCase();
  $('dm-rules').innerHTML = funSel.mode.rules.split(/(?<=\.) /).map((s) => `<span>${esc(s)}</span>`).join(' ');   // mỗi ý một dòng
  rollFunSide();
  if (screen === 'fun') { document.documentElement.style.setProperty('--accent', funSel.mode.accent); updateLobby(); }
}
funList.addEventListener('click', (e) => {
  const c = (e.target as HTMLElement).closest<HTMLElement>('.fun-card[data-i]');
  if (!c || starting) return;
  if (screen !== 'fun') showScreen('fun');
  selectFunMode(Number(c.dataset.i));
});
selectFunMode(0);
dmStart.addEventListener('click', () => void startLocal(funSel.mode.id as MatchKind));

// ── Trong trận: bảng tạm dừng ──
/** Dòng phụ ở bảng tạm dừng / kết thúc: chế độ · bản đồ, đổi màu nhấn theo chế độ đang chơi (SANH_GAME.md mục 5). */
function matchModeLine(): string {
  const fun = game.vuc ? FUN_MODES.find((m) => m.id === 'vucda') : game.inf ? FUN_MODES.find((m) => m.id === 'infection') : game.teamDm ? FUN_MODES.find((m) => m.id === 'teamdeathmatch') : game.gunGame ? FUN_MODES.find((m) => m.id === 'gungame') : game.deathmatch ? FUN_MODES.find((m) => m.id === 'deathmatch') : undefined;
  const online = !!(host || client);
  const accent = fun?.accent ?? (game.practicing ? ACCENT.aim : online ? ACCENT.online : ACCENT.normal);
  document.documentElement.style.setProperty('--accent', accent);
  const mode = fun?.name ?? (game.practicing ? 'Khởi động' : 'Đặt lõi');
  if (game.aim) return `${mode} · ${AIM_DRILLS[game.aim.cfg.drill].name}`;
  return `${mode}${online ? ' · Online' : ''} · ${mapName(game.map.id)}`;
}
game.onPauseChange = (p) => {
  if (p) $('pause-mode').textContent = matchModeLine();
  if (!p) settingsEl.classList.add('hidden');
  $('aim-tools').classList.toggle('hidden', !game.aim);
  pause.classList.toggle('aim-open', !!game.aim);
  if (p && game.aim) aimTools.refresh();
  pause.classList.toggle('hidden', !p || !settingsEl.classList.contains('hidden'));
};
$('resume').addEventListener('click', () => game.input.lock());
/** Thoát trận về sảnh: dọn trận, camera và nhân vật sảnh đúng bản đồ đang chọn. */
function backToHub(s: Screen = screen) {
  showScreen(s);   // updateLobby() đưa nền về đúng ảnh của màn
  void art.warm(ART_IDS, calm);   // xếp lại các ảnh nền đã bỏ lúc vào trận, từng ảnh lúc người chơi yên tay
}
$('quit').addEventListener('click', () => {
  pause.classList.add('hidden');
  if (host || client) { leaveOnline(); return; }
  game.quit();
  backToHub();
});
$('game').addEventListener('click', () => {
  if (game.running && !game.paused && !game.input.locked) game.input.lock();
});
// Vào trận mà trình duyệt chưa cho khóa chuột (tải lâu quá nên lượt bấm hết hạn): phím nào cũng khóa lại, không bắt phải click
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.metaKey || /^(Escape|Tab|F\d+|Alt|Meta)/.test(e.code) || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
  if (game.running && !loading.shown && !game.paused && !game.input.locked && game.match.phase !== 'over') game.input.lock();
});

game.onMatchEnd = () => { $('end-mode').textContent = matchModeLine(); end.classList.remove('hidden'); };
/** Lưu game ở thang dây: về sảnh ngay (người dùng 2027-01-01). Chờ hết nhịp đang chạy, để máy chủ phòng gửi xong gói cuối cho mọi người. */
game.onRunSaved = (floor) => {
  setTimeout(() => {
    const online = !!(host || client);
    pause.classList.add('hidden');
    game.quit();
    backToHub(online ? 'online' : undefined);
    if (online) { renderLobby(); status(`Đã lưu game sau ải ${floor}. Chủ phòng bấm "Tiếp tục" để cả đội vào lại đúng chỗ này.`); }
    else showSaved('vd-saves', funSel.mode.id === 'vucda');
  }, 60);
};
$('again').addEventListener('click', () => {
  end.classList.add('hidden');
  // Chơi online: về phòng chờ, chủ phòng bắt đầu trận mới được
  if (host || client) { game.quit(); backToHub('online'); return; }
  game.quit();
  backToHub();
});

// ───────────── Chơi online với bạn bè ─────────────
const nameEl = $('on-name') as HTMLInputElement;
const codeEl = $('on-code') as HTMLInputElement;
const NAME_KEY = 'diem-nong-name';
nameEl.value = localStorage.getItem(NAME_KEY) ?? '';
let host: HostSession | null = null;
let client: ClientSession | null = null;
let clientPlayers: { name: string; team: Team; host?: boolean }[] = [];
let clientBots: BotCounts | undefined;
let clientMap: MapId = 'hue';
let clientMode: OnlineMode = 'bomb';
let clientDiff: Difficulty = 'hard';
let clientName = '';
let busy = false;
const MODE_NAME: Record<OnlineMode, string> = { bomb: 'Đặt lõi', dm: 'Tử chiến', gg: 'Vua súng', tdm: 'Đấu đội', inf: 'Đại Dịch', vd: 'Vượt ải' };
function status(t: string) {
  const el = $('on-status');
  el.textContent = t;
  // Báo lỗi kết nối: khung đỏ dễ thấy; báo đang tải: dòng màu nhấn có vạch chạy (hub.css)
  el.classList.toggle('err', /^(Không|Mất|Chủ phòng đã đóng|Lỗi)/.test(t) || /lỗi|mất kết nối|bị từ chối/i.test(t) && !/^Đang/.test(t));
  el.classList.toggle('busy', /^Đang/.test(t));
}
const myName = () => {
  const n = nameEl.value.trim().slice(0, 16);
  if (n) localStorage.setItem(NAME_KEY, n);
  return n || 'Người chơi';
};
function esc(t: string) { return t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!)); }
const markOnMode = pseg($('on-modeseg'), 'bomb', (v) => {
  if (!host) return;
  const m = v as OnlineMode;
  if (!host.setMode(m)) status(`${MODE_NAME[m]} online tối đa ${maxHumans(m)} người — phòng đang có ${host.players().length} người.`);
  else status('');
  renderLobby();
});
// Độ khó bot: chọn một lần cho cả phòng (SANH_GAME.md 3.3)
const markOnDiff = pseg($('on-diffseg'), 'hard', (v) => {
  if (!host) return;
  // Vượt ải: độ khó là của quái nên chọn riêng, nút không bot bấm lần nữa thì tắt. Chế độ khác: chọn độ khó là muốn có bot
  if (v === 'none') host.setNoBots(host.mode !== 'vd' || !host.noBots);
  else if ((DIFFICULTIES as string[]).includes(v)) {
    if (host.mode !== 'vd' && roomBotless()) host.setNoBots(false);
    host.setDifficulty(v as Difficulty);
  }
  renderLobby();
});
/** Phòng còn chỗ trống mà không có bot nào (chọn "Không có bot", hoặc đã bỏ từng con cho tới hết). */
function roomBotless() {
  const mode = host ? host.mode : clientMode, bots = host ? host.bots() : clientBots, n = (host ? host.players() : clientPlayers).length;
  return BOTLESS.includes(mode) && !!bots && bots.blue + bots.orange === 0 && n < maxHumans(mode);
}

/** Một ô người chơi trong phòng chờ: ảnh nhân vật, tên, dòng phụ, nút (nếu có). */
function slot(cls: string, outfit: 'police' | 'thief', variant: number, name: string, sub: string, btn = '') {
  const url = portraitUrl(outfit, variant);
  return `<li class="${cls}">${url ? `<img alt="" src="${url}">` : '<i class="ph"></i>'}<div><b>${name}</b><small>${sub}</small></div>${btn}</li>`;
}

function renderLobby() {
  const inRoom = !!(host || client);
  $('on-home').classList.toggle('hidden', inRoom);
  $('on-lobby').classList.toggle('hidden', !inRoom);
  if (screen === 'online' && !menu.classList.contains('hidden')) updateLobby();
  if (!inRoom) return;
  const players = host ? host.players() : clientPlayers;
  const botCounts = host ? host.bots() : clientBots;
  const mode = host ? host.mode : clientMode, diff = host ? host.difficulty : clientDiff;
  const ffa = mode === 'dm' || mode === 'gg' || mode === 'inf' || mode === 'vd';   // Đại Dịch: chưa chia phe ở phòng chờ
  const seats = maxHumans(mode), perTeam = teamSize(mode);
  $('on-lobby').classList.toggle('big', seats > 10);
  const me = host ? host.me.name : clientName;
  const myTeam = host ? host.me.team : players.find((p) => p.name === me)?.team;
  // Chủ phòng chọn; người vào phòng chỉ xem
  for (const id of ['on-modeseg', 'on-mapseg', 'on-diffseg']) $(id).classList.toggle('hidden', !host);
  for (const id of ['on-modename', 'on-mapname', 'on-diffname']) $(id).classList.toggle('hidden', !!host);
  markOnMode(mode);
  const botless = roomBotless();
  markOnDiff(botless && mode !== 'vd' ? 'none' : diff);
  $('on-nobots').classList.toggle('on', botless);
  $('on-difflabel').textContent = mode === 'vd' ? 'Độ khó' : 'Độ khó bot';
  $('on-modename').textContent = MODE_NAME[mode];
  $('on-diffname').textContent = !botless ? DIFF_INFO[diff].name : mode === 'vd' ? `${DIFF_INFO[diff].name}, không có bot` : 'Không có bot';
  // Đại Dịch không chia độ khó
  if (mode === 'inf') for (const id of ['on-diffseg', 'on-diffname']) $(id).classList.add('hidden');
  $('on-difflabel').classList.toggle('hidden', mode === 'inf');
  $('on-mapname').textContent = mapName(mode === 'vd' ? VUC_DA_MAPS[0].id : mode === 'inf' ? INFECTION_MAPS[0].id : mode === 'tdm' ? TDM_MAPS[0].id : host ? settings.map : clientMap);
  const alone = botless && (ffa ? players.length === 1 : (['blue', 'orange'] as Team[]).some((t) => !players.some((p) => p.team === t)));
  $('on-moderule').textContent = alone ? NO_FOE_RULE[mode === 'bomb' || mode === 'vd' ? mode : 'other'] : ONLINE_RULE[mode];
  if (ffa && mode !== 'inf' && mode !== 'vd') $('on-mapname').textContent = 'Ngẫu nhiên khi vào trận';
  if (mode !== 'bomb') { $('on-mapseg').classList.add('hidden'); $('on-mapname').classList.remove('hidden'); }   // Đấu đội chỉ có Sa Pa; Tử chiến / Vua súng ngẫu nhiên
  $('on-ffa').classList.toggle('hidden', !ffa);
  document.querySelector<HTMLElement>('.on-teams')!.classList.toggle('hidden', ffa);
  const dn = mode === 'inf' ? 'Lấp chỗ trống' : DIFF_INFO[diff].name;
  const sub = (p: { name: string; host?: boolean }) => (p.name === me ? (p.host ? 'Bạn, chủ phòng' : 'Bạn') : p.host ? 'Chủ phòng' : 'Đã vào phòng');
  /** Người thật nổi bật hơn bot; ô của mình viền màu nhấn. */
  const kind = (p: { name: string; host?: boolean }) => `human${p.name === me ? ' me' : ''}${p.host ? ' owner' : ''}`;
  const count = (n: number, bots: number) => `${n} người${bots ? `, ${bots} bot` : ''}`;
  if (ffa) {
    const bots = botless ? 0 : Math.max(0, seats - players.length);
    $('on-ffa-n').textContent = `${players.length}/${seats}`;
    $('on-ffa-c').textContent = bots ? `${bots} bot lấp chỗ trống` : botless ? 'Không có bot' : 'Phòng đã đầy';
    $('on-ffa-bar').innerHTML = Array.from({ length: seats }, (_, i) => `<i class="${i < players.length ? 'on' : ''}"></i>`).join('');
    // Đủ 16 mẫu, mỗi ô một nhân vật khác nhau (lúc vào trận mới bốc nhân vật thật)
    const face = (i: number) => [i % 2 ? 'thief' : 'police', i >> 1] as const;
    $('on-ffa-list').innerHTML = players.map((p, i) => slot(kind(p), ...face(i), esc(p.name), sub(p))).join('')
      + Array.from({ length: bots }, (_, i) => slot('bot', ...face(players.length + i), 'Bot', `<span class="on-diff-v">${dn}</span>`)).join('');
  }
  for (const team of ['blue', 'orange'] as Team[]) {
    const list = players.filter((p) => p.team === team);
    const free = Math.max(0, perTeam - list.length);
    const bots = Math.min(free, botCounts?.[team] ?? free);
    const outfit = team === 'blue' ? 'police' : 'thief';
    const kick = host ? `<button class="on-kick" data-kick="${team}" title="Bỏ bot" aria-label="Bỏ bot">${seats > 10 ? '×' : 'Bỏ bot'}</button>` : '';
    const add = host ? `<button class="on-add" data-add="${team}">Thêm bot</button>` : '';
    $(`on-${team}-c`).textContent = count(list.length, bots);
    $(`on-${team}`).innerHTML = list.map((p, i) => slot(kind(p), outfit, i, esc(p.name), sub(p))).join('')
      + Array.from({ length: bots }, (_, i) => slot('bot', outfit, list.length + i, 'Bot', `<span class="on-diff-v">${dn}</span>`, kick)).join('')
      + Array.from({ length: free - bots }, () => `<li class="empty"><i class="ph"></i><div><b>Trống</b><small>Chờ người vào</small></div>${add}</li>`).join('');
    const joinBtn = document.querySelector<HTMLButtonElement>(`.on-team button[data-team="${team}"]`)!;
    const full = myTeam !== team && list.length >= perTeam;
    joinBtn.textContent = myTeam === team ? 'Đội của bạn' : full ? 'Đã đủ người' : 'Vào đội này';
    joinBtn.disabled = full;
    joinBtn.classList.toggle('on', myTeam === team);
  }
  $('on-go').classList.toggle('hidden', !host);
  showSaved('on-vd-saves', !!host && mode === 'vd');
  $('on-wait').classList.toggle('hidden', !!host);
  if (host) $('on-code-v').textContent = host.code;
  else if (client) $('on-code-v').textContent = codeEl.value.trim().toUpperCase();
}

/** Rời phòng (đóng phòng nếu là chủ phòng), dừng trận online nếu đang chơi. */
function leaveOnline(msg = '') {
  const was = !!(host || client);
  host?.close();
  client?.close();
  host = client = null;
  if (was) void loading.close(true);   // phòng đóng giữa lúc đang tải trận
  clientPlayers = [];
  clientBots = undefined;
  clientMap = 'hue';
  clientMode = 'bomb';
  clientDiff = 'hard';
  if (was && game.mode !== 'solo') { game.quit(); pause.classList.add('hidden'); end.classList.add('hidden'); }
  if (was && !starting) backToHub('online');
  renderLobby();
  if (was || msg) status(msg);
}

$('on-back').addEventListener('click', () => leaveOnline());
$('on-create').addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  status('Đang tạo phòng…');
  try {
    host = await hostRoom(game, { name: myName(), team: 'blue' }, settings.map);
    host.onLobby = renderLobby;
    host.room.onLostSignal = () => status('Mất kết nối máy chủ tìm phòng — người mới tạm thời chưa vào được (người đang trong phòng vẫn chơi bình thường).');
    status('Gửi mã phòng cho bạn bè để họ vào cùng.');
    renderLobby();
  } catch (e) {
    status(`Không tạo được phòng: ${(e as Error).message}`);
  } finally { busy = false; }
});
const join = async () => {
  if (busy) return;
  const code = codeEl.value.trim();
  if (!code) { status('Nhập mã phòng trước đã.'); codeEl.focus(); return; }
  busy = true;
  status('Đang vào phòng…');
  try {
    clientName = myName();
    const c = await joinRoom(game, code, clientName);
    client = c;
    c.onLobby = (players, bots, map, mode, diff) => {
      clientPlayers = players; clientBots = bots;
      if (mode) clientMode = mode;
      if (diff) clientDiff = diff;
      if (map && isAnyMapId(map)) { clientMap = map; }
      renderLobby();
    };
    let turn = 0;
    c.onLoad = async (mode, map) => {
      const mine = ++turn, here = () => client === c && mine === turn;
      starting = true;
      try {
        if (await loadMatch(KIND_OF[mode], map, here)) loading.step('Đang chờ cả phòng tải xong', 0.99);
        else if (here()) leaveOnline('Chưa tải được trận, hãy vào lại phòng.');
      } finally { starting = false; }
    };
    c.onUnload = () => { turn++; void loading.close(true); status('Chủ phòng chưa vào trận được, chờ bắt đầu lại.'); };
    c.onError = (m) => leaveOnline(m);
    c.onClosed = () => leaveOnline('Chủ phòng đã đóng phòng hoặc mất kết nối.');
    c.onStart = () => void reveal();
    status('Đã vào phòng. Chờ chủ phòng bắt đầu.');
    renderLobby();
  } catch (e) {
    status(`Không vào được phòng: ${(e as Error).message}`);
  } finally { busy = false; }
};
$('on-join').addEventListener('click', join);
window.addEventListener('pagehide', () => { host?.close(); client?.close(); });
codeEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
document.querySelectorAll<HTMLButtonElement>('.on-team button[data-team]').forEach((b) => b.addEventListener('click', () => {
  const team = b.dataset.team as Team;
  if (host) {
    if (host.me.team !== team && host.players().filter((p) => p.team === team).length >= teamSize(host.mode)) { status(`Đội đó đã đủ ${teamSize(host.mode)} người.`); return; }
    host.setMyTeam(team);
  } else client?.setTeam(team);
}));
$('on-copy').addEventListener('click', () => {
  const code = $('on-code-v').textContent ?? '';
  if (code) navigator.clipboard?.writeText(code).then(() => status('Đã sao chép mã phòng.'), () => status('Trình duyệt không cho sao chép, hãy chép tay mã phòng.'));
});
for (const team of ['blue', 'orange'] as Team[]) $(`on-${team}`).addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!host || !b) return;
  if (b.dataset.kick) host.kickBot(b.dataset.kick as Team);
  else if (b.dataset.add) host.addBot(b.dataset.add as Team);
});
$('on-go').addEventListener('click', () => startRoom(false));
$('on-vd-continue').addEventListener('click', () => startRoom(true));
function startRoom(resume: boolean) {
  if (!host) return;
  if (starting) return;
  game.input.enterFullscreen();
  const h = host, kind = KIND_OF[h.mode], here = () => host === h;
  // Tử chiến / Vua súng: bản đồ ngẫu nhiên như chơi đơn; trận dựng xong thì trả lựa chọn bản đồ của phòng
  const map = kind === 'bomb' ? settings.map : funMap(kind);
  starting = true;
  void (async () => {
    try {
      h.load(map);   // cả phòng cùng hiện màn hình tải
      if (!await loadMatch(kind, map, here)) { if (here()) h.cancelLoad(); return; }
      await h.everyoneReady((n) => loading.step(`Đang chờ ${n} người tải xong`, 0.99));
      if (!here()) { void loading.close(true); return; }
      if (resume && (kind !== 'vucda' || !await takeSaved('on-vd-saves'))) { h.cancelLoad(); void loading.close(true); return; }
      game.hold = true;
      h.map = map; h.start(); h.map = settings.map;
      await reveal();
      delete nextFunMap[kind];
    } catch (e) {
      console.error('Không vào được trận', e);
      void loading.close(true);
      leaveOnline('Lỗi khi vào trận, hãy tạo lại phòng.');
    } finally { game.hold = false; starting = false; }
  })();
}

// F3: bật/tắt bộ đếm FPS · F11: phóng to / thu nhỏ (toàn màn hình)
window.addEventListener('keydown', (e) => {
  if (e.code === 'F11') {
    e.preventDefault();
    const wasLocked = game.input.locked;
    game.input.toggleFullscreen().then(() => {
      if (wasLocked && !game.input.locked && game.running && !game.paused) game.input.lock();
    });
    return;
  }
  if (e.code === 'F3') {
    e.preventDefault();
    if (!game.running) return;   // chỉ có trong trận
    settings.showFps = settings.showFps === 'on' ? 'off' : 'on';
    save();
    game.applySettings(false);
    refreshSeg('showFps');
  }
});

const pickedFun = FUN_MODES.findIndex((m) => m.id === picked);
if (pickedFun >= 0) selectFunMode(pickedFun);
showScreen(pickedFun >= 0 ? 'fun' : 'normal');

// Sảnh đủ mọi thứ rồi mới bỏ màn hình chờ: Bộ sưu tập, ảnh nền các màn nằm sẵn trên card (mạng chậm thì không chờ quá 5 giây)
progress('Đang chuẩn bị Bộ sưu tập', PART.game);
await Promise.all([gallery.ready, quick ? null : game.warmPreview([PREVIEW_CREW[previewSide()]]).catch((e) => console.warn(e))]);
progress('Sắp xong', PART.guns);
await Promise.race([art.warm(ART_IDS, nextFrame).then(nextFrame), sleep(5000)]);
progress('Sắp xong', 1);
await nextFrame();
$('loading').classList.add('hidden');

// Sảnh đã hiện: trong lúc người chơi ngơi tay thì chuẩn bị trước trận đang chọn, rồi tải nốt file các chế độ khác (matchLoad.ts)
const wishNow = (): Wish | null => {
  if (starting || host || client || game.running) return null;
  const kind: MatchKind = screen === 'aim' ? 'aim' : screen === 'fun' ? funSel.mode.id as MatchKind : 'bomb';
  const map = kind === 'bomb' ? settings.map : kind === 'aim' ? AIM_MAPS[0].id : funMap(kind);
  return { kind, map, name: mapName(map), label: kind === 'bomb' ? mapName(map) : kind === 'aim' ? 'Khởi động' : funSel.mode.name };
};
if (!quick) watchAhead(game, wishNow, () => idleMs().any, inApp ? null : new URL('../', location.href), isWeakGpu(probeGpu()) || (navigator.hardwareConcurrency || 4) <= 4, inApp ? undefined : restNote($('rest-load')));
