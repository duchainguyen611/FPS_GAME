import { watchUpdates } from './ui/updateNotice';
import { loadAssets, loadMapModel, mapReady } from './game/assets';
import { mountKeybindsPanel } from './ui/keybindsPanel';
import { AIM_MAPS, ALL_MAPS, INFECTION_MAPS, isAnyMapId, isMapId, MAPS, TDM_MAPS, VUC_DA_MAPS, type MapId } from './world/mapData';
import { claimRun, savedRuns } from './game/vucDa/save';
import { TIERS, tierOf } from './game/vucDa/config';
import { CREATURE_FILES } from './game/vucDa/lines';
import { nextFrame } from './core/nextFrame';
import { watchActivity } from './core/userActivity';
import { clickKind, UiClick } from './audio/uiClick';
import { openNavs } from './world/navStore';
import { navReady, warmNavs } from './world/navWarm';
import { isWeakGpu, probeGpu } from './game/frameLoad';
import { DEFAULT_SETTINGS, Game, type OnlineMode, type Settings } from './game/game';
import type { Difficulty } from './ai/types';
import { closeShots, openShots, warmWeaponIcons } from './game/weaponIcons';
import { warmPortraits } from './game/portraits';
import { WEAPONS, type WeaponId } from './game/weapons';
import type { Side, Team } from './game/character';
import { portraitUrl } from './game/portraits';
import { ROSTER_PER_OUTFIT } from './game/roster';
import { photosReady } from './world/kheVong/skins';
import { ACCENT, CREW_WEAPONS, DIFF_INFO, FUN_MODES, MAP_BLURB, ONLINE_RULE, SLOGAN } from './ui/hubData';
import { LobbyArt } from './ui/lobbyArt';
import { GunGallery } from './ui/gunGallery';
import { AimPanel } from './ui/aimPanel';
import { AIM_DRILLS } from './game/aim/config';
import { loadAim, saveAim } from './game/aim/store';
import { LOBBY_QUIET } from './game/lobbyViews';
import { DIFFICULTIES, hostRoom, joinRoom, maxHumans, teamSize, type BotCounts, type ClientSession, type HostSession } from './net/session';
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
const PART = { models: 0.09, faces: 0.13, town: 0.32, maps: 0.73, rehearse: 0.99 };
let shown = 0, movedAt = performance.now();
/** Màn hình chờ: đang làm gì, và thanh tiến độ của cả lượt tải (0–1, không bao giờ lùi). */
function progress(text: string, k: number) {
  if (k > shown) { shown = k; movedAt = performance.now(); }
  $('loading-text').textContent = `${text}… ${Math.round(shown * 100)}%`;
  $('loading').style.setProperty('--k', shown.toFixed(3));
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Thứ tự dựng sẵn các bản đồ còn lại: map riêng của từng chế độ giải trí trước. */
const otherMaps = [...new Set<MapId>(['da_nang', 'sai_gon', 'co_lang', 'sa_pa', 'khe_vong', ...ALL_MAPS.map((m) => m.id)])].filter((id) => id !== settings.map);
// Lưới đường đi của bot: lấy bản cất từ lần mở trước, thiếu thì tính ở luồng phụ, song song với mọi việc bên dưới
const navs = openNavs().then(() => warmNavs([settings.map, ...otherMaps]));
// Tải mô hình nhân vật, tay súng, súng, map (.glb) trước khi dựng cảnh
await loadAssets((done, total) => progress('Đang tải mô hình', (done / total) * PART.models), settings.map);
/** Mọi ảnh nền sảnh; tải và giải mã song song với việc chuẩn bị bên dưới. */
const ART_IDS = [...FUN_MODES.map((m) => m.id), ...MAPS.map((m) => m.id), 'online', 'aim'];
for (const id of ART_IDS) void art.load(id).catch(() => { /* lỗi mạng: lúc bấm tới tải lại */ });
// Nơi game đang chạy: launcher .exe (Electron), ứng dụng Điểm Nóng (/app/g/…, game đã tải về máy)
// hay trang web thường (/play/).
const inLauncher = navigator.userAgent.includes('Electron/');
const inApp = location.pathname.includes('/app/g/');

/** Hình trên tường, ảnh nền sảnh và giọng đọc game chỉ lấy khi cần tới: tải trước vào bộ nhớ đệm trình duyệt. Lỗi thì thôi, lúc cần sẽ tải lại. */
async function fetchExtras() {
  const m = (await (await fetch(new URL('../manifest.json', location.href))).json()) as { files: { path: string }[] };
  const want = m.files.filter((f) => /^assets\/(tex|lobby|audio\/announcer_v2)\//.test(f.path));
  await Promise.all(want.map(async (f) => { await (await fetch(new URL(`../${f.path}`, location.href))).arrayBuffer(); }));
}
/**
 * Trang web: tải hết dữ liệu ngay ở màn hình chờ (người dùng 2026-12-26), chạy song song với lúc chụp chân dung, dựng khu phố.
 * Launcher / ứng dụng đã có sẵn file trên máy nên không phải chờ.
 */
const mapFrac = new Map<MapId, number>();
const allData = inLauncher || inApp ? null : Promise.all([
  ...otherMaps.map((id) => loadMapModel(id, (f) => mapFrac.set(id, f)).catch(() => { /* lỗi mạng: lúc chọn bản đồ sẽ tải lại */ }).then(() => { mapFrac.set(id, 1); })),
  fetchExtras().catch(() => { /* chạy dev không có manifest.json */ }),
]);
progress('Đang chuẩn bị chân dung', PART.models);
await openShots();   // bản đã cài: ảnh chụp từ lần mở trước, khỏi chụp lại
await warmPortraits();
progress('Đang dựng khu phố', PART.faces);
await nextFrame();
// Vẽ sẵn hình súng (bảng hạ gục, menu mua) để không giật khung hình ở lần hạ gục đầu tiên
const ALL_IDS = Object.keys(WEAPONS) as WeaponId[];
warmWeaponIcons(ALL_IDS, ALL_IDS);   // bản có màu dùng cho menu mua, thông báo hạ, bảng điểm Tab
void closeShots();
await navs;
await navReady(settings.map);
const game = new Game($('game'), settings);
game.lobbyCovered = true;
const idleMs = watchActivity();
let waiting = true;   // còn màn hình chờ: chưa có gì để bấm
// Vào sảnh rồi thì không dựng gì ngầm nữa, bấm nút không bao giờ vướng (người dùng 2026-12-29); cửa sổ đang ẩn thì cứ làm nốt
game.lobbyIdleMs = () => (waiting || document.hidden ? { press: Infinity, any: Infinity } : { press: 0, any: 0 });
// Chỉ khi chạy dev: cho công cụ kiểm thử (Playwright) điều khiển trận không cần vẽ hình
if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;

const mapName = (id: MapId) => ALL_MAPS.find((m) => m.id === id)?.name ?? id;
/** Chờ người chơi yên tay một chút rồi sang khung hình kế. */
const calm = async () => { while (idleMs().any < LOBBY_QUIET.light) await sleep(40); await nextFrame(); };
/** Đã bấm VÀO TRẬN: dựng bản đồ này ngay, liền một mạch, chờ tới khi xong. */
async function buildNow(id: MapId) {
  if (game.mapBuilt(id)) return;
  await nextFrame();   // cho dòng "Đang dựng bản đồ…" hiện ra trước
  await game.wantMap(id, (m) => loadMapModel(m));
}
/**
 * Làm hết mọi thứ ngay ở màn hình chờ, cả trang web lẫn launcher / ứng dụng (người dùng 2026-12-29: "lúc chờ vào game tải hết đi"):
 * dựng mọi bản đồ rồi chạy nháp từng chế độ, vào sảnh xong bấm trận nào cũng vào ngay. Máy chậm thì chờ lâu hơn chứ không vào
 * sớm; chỉ khi kẹt thật (`STUCK` ms không nhích, thường do mất mạng) mới cho vào sảnh, bản đồ thiếu sẽ dựng lúc bấm VÀO TRẬN.
 */
const STUCK = 90_000;
const stuck = async () => { while (performance.now() - movedAt < STUCK) await sleep(1000); };
/** Công cụ kiểm thử lúc chạy dev mở trang cả trăm lần: khỏi chờ, bấm trận nào mới dựng bản đồ đó. Muốn thử đúng màn hình chờ thật thì mở `/play/?taihet`. */
const quick = import.meta.env.DEV && navigator.webdriver && !new URLSearchParams(location.search).has('taihet');
async function prepareAll() {
  const n = otherMaps.length;
  let at: MapId = otherMaps[0], done = 0;
  const show = () => {
    const f = allData ? mapFrac.get(at) ?? 0 : 1;   // bản đã cài: file có sẵn trên máy
    progress(`${f < 1 ? 'Đang tải' : 'Đang dựng'} bản đồ ${mapName(at)}`, PART.town + ((PART.maps - PART.town) * (done + f / 2)) / n);
  };
  show();
  const built = game.prebuildMaps(otherMaps, (id) => Promise.all([loadMapModel(id), navReady(id)]), (id, k) => { at = id; done = k; show(); });
  const cries = game.audio.preloadCries(CREATURE_FILES);   // tiếng quái con và giọng gầm của boss; câu thoại thì tải lúc vào từng ải
  const guns = game.audio.preloadGuns();
  if (quick) { await allData; return; }
  const timer = setInterval(show, 200);
  // Ảnh đất, đá của Vượt ải: không có mạng thì thôi, không chờ quá 6 giây
  await Promise.race([Promise.all([allData, cries, guns, built.then(() => Promise.race([photosReady(), sleep(6000)]))]), stuck()]);
  clearInterval(timer);
  const fun = (id: string) => FUN_MODES.find((m) => m.id === id)?.name ?? id;
  const normal = (id: MapId) => { const keep = settings.map; settings.map = id; try { game.startMatch(); } finally { settings.map = keep; } };
  // Nặng nhất làm trước: lỡ có trận hỏng thì trận còn lại cũng vào nhanh
  const runs: [string, () => void][] = [
    [fun('vucda'), () => game.startVucDa(tierOf(settings.difficulty))],
    [fun('infection'), () => game.startInfection()],
    [fun('teamdeathmatch'), () => game.startTeamDeathmatch()],
    [fun('gungame'), () => game.startGunGame(settings.map)],
    ['Luyện aim', () => game.startAim(loadAim())],
    ...MAPS.map((m): [string, () => void] => [`bản đồ ${m.name}`, () => normal(m.id)]),
  ];
  await game.rehearse(runs.map(([, go]) => go), async (i) => {
    if (!otherMaps.every((id) => game.mapBuilt(id))) return false;
    progress(`Đang chuẩn bị ${runs[i][0]}`, PART.maps + (PART.rehearse - PART.maps) * (i ? 0.6 + (0.4 * i) / runs.length : 0));   // riêng lượt đầu (Vượt ải) đã hơn nửa thời gian
    await nextFrame();
    return true;
  });
  progress('Sắp xong', PART.rehearse);
}
await prepareAll().catch((e) => console.warn('Chưa chuẩn bị xong ở màn hình chờ', e));   // lỗi gì cũng phải vào được sảnh, thiếu đâu thì lúc cần làm tiếp
// Card nhận sẵn ảnh nền các màn (mạng chậm thì không chờ quá 3 giây) → bỏ màn hình chờ
void Promise.race([art.warm(ART_IDS, nextFrame).then(nextFrame), sleep(3000)]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { waiting = false; $('loading').classList.add('hidden'); })));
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
/** Bản đồ sẽ chơi nếu bấm vào trận ở màn đang mở (null = bốc lúc vào trận): dựng ngầm trước các bản đồ khác. */
function nextMap(): MapId | null {
  if (screen === 'aim' || screen === 'guns') return AIM_MAPS[0].id;   // Bộ sưu tập có nút Bắn thử
  if (screen === 'fun') return { teamdeathmatch: TDM_MAPS[0].id, infection: INFECTION_MAPS[0].id, vucda: VUC_DA_MAPS[0].id }[funSel.mode.id] ?? null;
  return screen === 'online' ? null : settings.map;
}
/** Đổi ảnh nền + dòng chữ đè lên ảnh cho khớp màn đang mở. Cảnh 3D phía sau không vẽ (Game.lobbyCovered) nên bấm gì cũng hiện ngay. */
function updateLobby() {
  if (game.running) return;
  void art.show(artId());
  $('hub-slogan').textContent = screen === 'fun' ? funSel.mode.slogan : screen === 'aim' ? SLOGAN.aim : screen === 'online' && !(host || client) ? SLOGAN.online : '';
  const map = nextMap();
  if (map) void game.wantMap(map);   // bản đồ sắp chơi: dựng ngầm trước các bản đồ khác, lúc người chơi yên tay
  updatePreviewRect();
}

/** Cài đặt: gắn canvas trong khung xem trước để game vẽ ảnh nhân vật (vẽ lại khi đổi nhân vật / cửa sổ); màn khác thì tắt. */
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
    const side: Side = settings.side === 'attack' ? 'attack' : 'defend';
    game.setLobbyCrew(on ? [{ side, weapon: CREW_WEAPONS[side][0], variant: 3 }] : null, 'right');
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

/** Chọn bản đồ: đổi ảnh nền ngay, tải hình bản đồ ngầm, báo phòng online. */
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

/** Tải hình bản đồ trước khi vào trận (thường đã tải sẵn từ lúc chọn nên xong ngay). */
async function ensureMap(id: MapId, show: (t: string) => void) {
  let shown = false;
  const t = setTimeout(() => { shown = true; show(`Đang tải bản đồ ${mapName(id)}…`); }, 150);
  await loadMapModel(id, (f) => { if (shown) show(`Đang tải bản đồ ${mapName(id)}… ${Math.round(f * 100)}%`); });
  clearTimeout(t);
  if (shown) show('');
}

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

// ── Luyện aim: bài tập và lựa chọn, cùng một bảng ở sảnh và lúc tạm dừng ──
const aimCfg = loadAim();
const aimPanel = new AimPanel($('aim'), aimCfg, () => saveAim(aimCfg));
aimPanel.onStart = () => void startLocal({ aim: true });
const aimTools = new AimPanel($('aim-tools'), aimCfg, () => { saveAim(aimCfg); game.aim?.configure(aimCfg); }, true);
aimTools.onStart = () => { game.aim?.restart(); game.input.lock(); };
// ── Bộ sưu tập: Bắn thử thì vào thẳng Luyện aim với khẩu đang xem ──
const gallery = new GunGallery($('guns'), game, (id) => { aimCfg.gun = id; saveAim(aimCfg); void startLocal({ aim: true }); });

// Tiếng bấm nút ở sảnh, cài đặt, tạm dừng, kết quả
const clicks = new UiClick();
clicks.warm();
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest?.<HTMLElement>('#menu button, #settings button, #pause button, #end button');
  if (b) clicks.play(clickKind(b), settings.volume);
}, true);

let starting = false;
async function startLocal(practice?: { aim: true }, deathmatch = false, fun: string = 'deathmatch', resume = false) {
  const gunGame = fun === 'gungame', teams = fun === 'teamdeathmatch', infection = fun === 'infection', vucda = fun === 'vucda';
  if (starting) return;
  starting = true;
  const map = vucda ? VUC_DA_MAPS[0].id : infection ? INFECTION_MAPS[0].id : teams ? TDM_MAPS[0].id : deathmatch ? MAPS[Math.floor(Math.random() * MAPS.length)].id : practice ? AIM_MAPS[0].id : settings.map;
  const loading = practice ? aimPanel.note : $(deathmatch ? 'dm-load' : 'menu-load');
  const goBtns = [...['play', 'dm-start', 'vd-continue'].map((id) => $(id) as HTMLButtonElement), aimPanel.go];
  goBtns.forEach((b) => { b.disabled = true; });
  leaveOnline();
  game.input.enterFullscreen();
  try {
    if (!mapReady(map)) await ensureMap(map, (text) => { loading.textContent = text; });
    if (!game.mapBuilt(map)) { loading.textContent = `Đang dựng bản đồ ${mapName(map)}…`; await buildNow(map); }
    // Vượt ải: chờ ảnh đất, đá tải xong kẻo vào trận thấy vách trơn rồi mới hiện vân; mạng chậm thì thôi chờ sau 6 giây
    if (vucda) { loading.textContent = 'Đang tải hình bề mặt…'; await Promise.race([photosReady(), new Promise((r) => setTimeout(r, 6000))]); }
    if (practice) {
      loading.textContent = 'Đang chuẩn bị trường bắn…';
      await nextFrame();
      game.startAim(aimCfg);
    } else if (deathmatch) {
      loading.textContent = 'Đang chuẩn bị hình ảnh trận…';
      await nextFrame();
      if (vucda && resume && !await takeSaved('vd-saves')) return;
      settings.dmSide = funRoll.side;
      game.playerVariant = funRoll.variant;
      if (gunGame) game.startGunGame(map); else if (teams) game.startTeamDeathmatch(map); else if (infection) game.startInfection(map); else if (vucda) game.startVucDa(tierOf(settings.difficulty), map); else game.startDeathmatch(map);
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (vucda) for (let i = 0; i < 4; i++) await nextFrame();   // Vượt ải vẽ nháp boss, quái và bóng trong vài khung đầu (visuals.ts): che cho hết
    } else {
      game.playerVariant = null;   // Đặt bom: cả đội theo hạt giống đã bốc ở sảnh
      game.nextLookSeed = normalSeed;
      game.startMatch();
    }
    menu.classList.add('hidden');
    gallery.show(false);
    art.sleep();
    settingsEl.classList.add('hidden');
      game.input.lock();
    if (!game.input.locked) game.hud.message('<small>Bấm phím bất kỳ hoặc click để điều khiển</small>', 3);
  } finally {
    starting = false;
    goBtns.forEach((b) => { b.disabled = false; });
    loading.textContent = '';
  }
}
$('play').addEventListener('click', () => void startLocal());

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
$('vd-continue').addEventListener('click', () => void startLocal(undefined, true, 'vucda', true));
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
dmStart.addEventListener('click', async () => {
  dmStart.disabled = true;
  try { await startLocal(undefined, true, funSel.mode.id); } finally { dmStart.disabled = false; }
});

// ── Trong trận: bảng tạm dừng ──
/** Dòng phụ ở bảng tạm dừng / kết thúc: chế độ · bản đồ, đổi màu nhấn theo chế độ đang chơi (SANH_GAME.md mục 5). */
function matchModeLine(): string {
  const fun = game.vuc ? FUN_MODES.find((m) => m.id === 'vucda') : game.inf ? FUN_MODES.find((m) => m.id === 'infection') : game.teamDm ? FUN_MODES.find((m) => m.id === 'teamdeathmatch') : game.gunGame ? FUN_MODES.find((m) => m.id === 'gungame') : game.deathmatch ? FUN_MODES.find((m) => m.id === 'deathmatch') : undefined;
  const online = !!(host || client);
  const accent = fun?.accent ?? (game.practicing ? ACCENT.aim : online ? ACCENT.online : ACCENT.normal);
  document.documentElement.style.setProperty('--accent', accent);
  const mode = fun?.name ?? (game.practicing ? 'Luyện aim' : 'Đặt lõi');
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
  if (game.running && !game.paused && !game.input.locked && game.match.phase !== 'over') game.input.lock();
});

game.onMatchEnd = () => { $('end-mode').textContent = matchModeLine(); end.classList.remove('hidden'); };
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
const markOnDiff = pseg($('on-diffseg'), 'hard', (v) => { if (host && (DIFFICULTIES as string[]).includes(v)) { host.setDifficulty(v as Difficulty); renderLobby(); } });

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
  markOnDiff(diff);
  $('on-modename').textContent = MODE_NAME[mode];
  $('on-diffname').textContent = DIFF_INFO[diff].name;
  // Đại Dịch không chia độ khó
  if (mode === 'inf') for (const id of ['on-diffseg', 'on-diffname']) $(id).classList.add('hidden');
  $('on-difflabel').classList.toggle('hidden', mode === 'inf');
  $('on-mapname').textContent = mapName(mode === 'vd' ? VUC_DA_MAPS[0].id : mode === 'inf' ? INFECTION_MAPS[0].id : mode === 'tdm' ? TDM_MAPS[0].id : host ? settings.map : clientMap);
  $('on-moderule').textContent = ONLINE_RULE[mode];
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
    const bots = Math.max(0, seats - players.length);
    $('on-ffa-n').textContent = `${players.length}/${seats}`;
    $('on-ffa-c').textContent = bots ? `${bots} bot lấp chỗ trống` : 'Phòng đã đầy';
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

/** Vào trận online: ẩn sảnh, khóa chuột (trình duyệt chặn thì click vào màn hình để chơi). */
function enterMatch() {
  menu.classList.add('hidden');
  art.sleep();
  end.classList.add('hidden');
  pause.classList.add('hidden');
  settingsEl.classList.add('hidden');
  game.input.lock();
  if (!game.input.locked) game.hud.message('<small>Bấm phím bất kỳ hoặc click để điều khiển</small>', 3);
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
      if (map && isAnyMapId(map)) { clientMap = map; void loadMapModel(map); }
      renderLobby();
    };
    c.onLoading = (t) => status(t);
    c.onError = (m) => leaveOnline(m);
    c.onClosed = () => leaveOnline('Chủ phòng đã đóng phòng hoặc mất kết nối.');
    c.onStart = enterMatch;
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
  const bots = host.bots(), players = host.players();
  const empty = host.mode === 'dm' || host.mode === 'gg' || host.mode === 'inf' || host.mode === 'vd' ? undefined : (['blue', 'orange'] as Team[]).find((t) => players.filter((p) => p.team === t).length + bots[t] === 0);
  if (empty) { status(`Đội ${empty === 'blue' ? 'Xanh' : 'Cam'} chưa có ai — thêm bot hoặc người vào đội đó trước.`); return; }
  game.input.enterFullscreen();
  const h = host;
  // Tử chiến / Vua súng: bản đồ ngẫu nhiên như chơi đơn; trận dựng xong thì trả lựa chọn bản đồ của phòng
  const map = h.mode === 'vd' ? VUC_DA_MAPS[0].id : h.mode === 'inf' ? INFECTION_MAPS[0].id : h.mode === 'tdm' ? TDM_MAPS[0].id : h.mode === 'bomb' ? settings.map : MAPS[Math.floor(Math.random() * MAPS.length)].id;
  const go = async () => {
    if (resume && (h.mode !== 'vd' || !await takeSaved('on-vd-saves'))) return;
    h.map = map; h.start(); h.map = settings.map; enterMatch(); };
  void (async () => {
    if (!mapReady(map)) await ensureMap(map, status);
    if (!game.mapBuilt(map)) { status(`Đang dựng bản đồ ${mapName(map)}…`); await buildNow(map); status(''); }
    if (host === h) await go();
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
