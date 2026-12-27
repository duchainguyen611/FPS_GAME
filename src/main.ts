import { watchUpdates } from './ui/updateNotice';
import { loadAssets, loadMapModel, mapReady } from './game/assets';
import { mountKeybindsPanel } from './ui/keybindsPanel';
import { ALL_MAPS, INFECTION_MAPS, isAnyMapId, isMapId, MAPS, TDM_MAPS, VUC_DA_MAPS, type MapId } from './world/mapData';
import { claimRun, savedRuns } from './game/vucDa/save';
import { TIERS, tierOf } from './game/vucDa/config';
import { nextFrame, whenHidden } from './core/nextFrame';
import { clickKind, UiClick } from './audio/uiClick';
import { openNavs } from './world/navStore';
import { DEFAULT_SETTINGS, Game, type OnlineMode, type Settings } from './game/game';
import type { Difficulty } from './ai/types';
import { closeShots, openShots, warmWeaponIcons } from './game/weaponIcons';
import { warmPortraits } from './game/portraits';
import { WEAPONS, type WeaponId } from './game/weapons';
import type { Side, Team } from './game/character';
import { colorIconUrl, weaponIconUrl } from './game/weaponIcons';
import { portraitUrl } from './game/portraits';
import { LEVELS } from './game/gunGame';
import { ROSTER_PER_OUTFIT, teamLineup } from './game/roster';
import { LOBBY_FUN_VIEWS, LOBBY_ONLINE_VIEW, LOBBY_VIEWS, LOBBY_HORDE, type LobbyLayout, type LobbyPerson, type LobbyView } from './game/lobbyViews';
import { ACCENT, CREW_WEAPONS, DIFF_INFO, FUN_MODES, MAP_BLURB, ONLINE_RULE, PRACTICE_DISTANCE } from './ui/hubData';
import { DIFFICULTIES, hostRoom, joinRoom, maxHumans, teamSize, type BotCounts, type ClientSession, type HostSession } from './net/session';

const KEY = 'diem-nong-settings';
const defaults: Settings = DEFAULT_SETTINGS;

function load(): Settings {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...defaults }; }
}
const settings = load();
if (!isMapId(settings.map)) settings.map = DEFAULT_SETTINGS.map;
const save = () => localStorage.setItem(KEY, JSON.stringify(settings));

const $ = (id: string) => document.getElementById(id)!;
// Kiểm tra trình duyệt: cần WebGL 2 để vẽ 3D
const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (!gl2) {
  $('loading-text').innerHTML = 'Trình duyệt này không hỗ trợ WebGL 2.<br>Hãy dùng Chrome, Edge hoặc Firefox bản mới và bật tăng tốc phần cứng.';
  throw new Error('WebGL 2 không khả dụng');
}
// Tải mô hình nhân vật, tay súng, súng, map (.glb) trước khi dựng cảnh
await loadAssets((done, total) => { $('loading-text').textContent = `Đang tải mô hình… ${Math.round((done / total) * 100)}%`; }, settings.map);
// Nơi game đang chạy: launcher .exe (Electron), ứng dụng Điểm Nóng (/app/g/…, game đã tải về máy)
// hay trang web thường (/play/).
const inLauncher = navigator.userAgent.includes('Electron/');
const inApp = location.pathname.includes('/app/g/');

/** Thứ tự dựng sẵn: nền của Đấu giải trí / online trước (bấm tab là cần tới), rồi các map còn lại. */
const otherMaps = [...new Set<MapId>(['da_nang', 'sai_gon', 'co_lang', 'sa_pa', 'khe_vong', ...ALL_MAPS.map((m) => m.id)])].filter((id) => id !== settings.map);
/** Hình trên tường và giọng đọc game chỉ lấy khi cần tới: tải trước vào bộ nhớ đệm trình duyệt. Lỗi thì thôi, lúc cần sẽ tải lại. */
async function fetchExtras() {
  const m = (await (await fetch(new URL('../manifest.json', location.href))).json()) as { files: { path: string }[] };
  const want = m.files.filter((f) => /^assets\/(tex|audio\/announcer_v2)\//.test(f.path));
  await Promise.all(want.map(async (f) => { await (await fetch(new URL(`../${f.path}`, location.href))).arrayBuffer(); }));
}
/**
 * Trang web: tải hết dữ liệu ngay ở màn hình chờ (người dùng 2026-12-26), chạy song song với lúc chụp chân dung, dựng khu phố.
 * Launcher / ứng dụng đã có sẵn file trên máy nên không phải chờ.
 */
const mapFrac = new Map<MapId, number>();
const allData = inLauncher || inApp ? null : Promise.all([
  ...otherMaps.map((id) => loadMapModel(id, (f) => mapFrac.set(id, f)).then(() => { mapFrac.set(id, 1); })),
  fetchExtras().catch(() => { /* chạy dev không có manifest.json */ }),
]);
$('loading-text').textContent = 'Đang chuẩn bị chân dung…';
await Promise.all([openShots(), openNavs()]);   // bản đã cài: ảnh chụp từ lần mở trước, khỏi chụp lại
await warmPortraits();
$('loading-text').textContent = 'Đang dựng khu phố…';
// Vẽ sẵn hình súng (bảng hạ gục, menu mua) để không giật khung hình ở lần hạ gục đầu tiên
const ALL_IDS = Object.keys(WEAPONS) as WeaponId[];
warmWeaponIcons(ALL_IDS, ALL_IDS);   // bản có màu dùng cho menu mua, thông báo hạ, bảng điểm Tab
void closeShots();
const game = new Game($('game'), settings);
// Chỉ khi chạy dev: cho công cụ kiểm thử (Playwright) điều khiển trận không cần vẽ hình
if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;

/**
 * Chuẩn bị sẵn các bản đồ còn lại (tải hình, dựng, biên dịch shader) để đổi bản đồ ở menu là đổi ngay.
 * Làm ngầm sau khi menu hiện, ở cả trang web lẫn launcher / ứng dụng: người chơi vào sảnh ngay khi bản đồ đang chọn xong.
 */
let prebuilding: Promise<void> | null = null;
const prebuildOtherMaps = () => (prebuilding ??= game.prebuildMaps(otherMaps, (id) => loadMapModel(id)));
/** Chờ bản đồ dựng xong (ưu tiên trước các bản đồ khác), sảnh vẫn chạy trong lúc chờ. Hàng đợi đã hết mà chưa có thì thôi, useMap tự dựng. */
async function buildAhead(id: MapId) {
  if (game.mapBuilt(id)) return;
  let over = false;
  void prebuildOtherMaps().then(() => { over = true; });
  await nextFrame();
  if (!over) await Promise.race([game.wantMap(id), prebuildOtherMaps()]);
}
if (allData) {
  const show = () => { $('loading-text').textContent = `Đang tải bản đồ và âm thanh… ${Math.round((otherMaps.reduce((s, id) => s + (mapFrac.get(id) ?? 0), 0) / otherMaps.length) * 100)}%`; };
  show();
  const timer = setInterval(show, 200);
  await allData;
  clearInterval(timer);
}
// Đã dựng xong cảnh và biên dịch shader → bỏ màn hình chờ
requestAnimationFrame(() => requestAnimationFrame(() => $('loading').classList.add('hidden')));
// Chờ 2 giây cho sảnh hiện mượt đã; người chơi chuyển sang trang khác thì làm luôn (hẹn giờ ở thẻ ẩn có thể trễ cả phút)
void Promise.race([new Promise((r) => setTimeout(r, 2000)), whenHidden()]).then(() => prebuildOtherMaps());
// ───────────── Sảnh game (SANH_GAME.md) ─────────────
const menu = $('menu'), pause = $('pause'), end = $('end');
const settingsEl = $('settings');
type Screen = 'normal' | 'fun' | 'online' | 'practice' | 'settings';
let screen: Screen = 'normal';
const mapName = (id: MapId) => ALL_MAPS.find((m) => m.id === id)?.name ?? id;

// Máy cảm ứng không có chuột: báo trước
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) $('touch-note').classList.remove('hidden');

// Nút chọn bản đồ (Đấu thường, phòng online): dựng theo danh sách MAPS — thêm bản đồ mới là có nút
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
    if (key === 'side' || key === 'dmSide') updateCrew();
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

// ── Nhân vật 3D ở sảnh: đổi theo màn, bản đồ, phe, chế độ ──
const funSel = { mode: FUN_MODES[0], tier: -1 };
let practiceSideV: Settings['side'] = settings.side;
function mixed(n: number): Side[] { return Array.from({ length: n }, (_, i) => (i % 2 ? 'attack' : 'defend')); }
/**
 * Nhân vật (người dùng 2026-12-24): Đấu thường và Tử chiến chọn phe, game bốc 1 trong 8 mẫu của phe đó. Đấu đội và Vua súng
 * không chọn, game bốc 1 trong 16 mẫu; Đấu đội thì đồng đội cùng phe với mẫu bốc được. Bốc lại mỗi lần mở màn, đổi chế độ,
 * bấm nút hoặc vào trận; nhân vật đứng ở sảnh là nhân vật sẽ mặc trong trận.
 */
const FUN_RANDOM_KEY = 'diem-nong-fun-random';
const funSide = { random: localStorage.getItem(FUN_RANDOM_KEY) === '1', roll: { side: 'defend' as Side, variant: 0 } };
/** Chế độ bốc cả 16 mẫu, không cho chọn phe. */
const rollsAll = () => !!funSel.mode.tiers || funSel.mode.id === 'teamdeathmatch' || funSel.mode.id === 'infection' || funSel.mode.id === 'vucda';
function rollFunSide() { funSide.roll = { side: Math.random() < 0.5 ? 'attack' : 'defend', variant: Math.floor(Math.random() * ROSTER_PER_OUTFIT) }; }
rollFunSide();
/** Đấu thường: hạt giống đội hình 5 người (cả người chơi lẫn đồng đội), bốc lại mỗi lần mở màn; vào trận đúng 5 mẫu đang đứng ở sảnh. */
let normalSeed = 0;
function rollNormalTeam() { normalSeed = Math.floor(Math.random() * 0x7fffffff); }
rollNormalTeam();
/** Bản đồ làm nền cho màn đang mở: Đấu giải trí theo chế độ (lobbyViews.ts), Phòng tập theo bản đồ tập, còn lại theo Đấu thường. */
function sceneMap(): MapId {
  if (screen === 'fun') return LOBBY_FUN_VIEWS[funSel.mode.id]?.map ?? settings.map;
  if (screen === 'practice') return practicePick.map;
  if (screen === 'online') return roomScene()?.map ?? LOBBY_ONLINE_VIEW.map;
  return settings.map;
}
/** Trong phòng chờ online: nền theo chế độ đang chọn (Đặt bom: bản đồ đang chọn). null = chưa vào phòng. */
function roomScene(): { map: MapId; view: LobbyView } | null {
  if (!(host || client)) return null;
  const mode = host ? host.mode : clientMode, fun = { bomb: '', dm: 'deathmatch', gg: 'gungame', tdm: 'teamdeathmatch', inf: 'infection', vd: 'vucda' }[mode];
  const map = host ? settings.map : clientMap;
  return LOBBY_FUN_VIEWS[fun] ?? { map, view: LOBBY_VIEWS[map] };
}
/** Bản đồ đã chờ dựng trước một lần (chờ rồi mà vẫn chưa có thì dựng ngay, không chờ mãi). */
const triedAhead = new Set<MapId>();
function updateCrew() {
  if (game.running) return;
  let spec: LobbyPerson[] | null = null;
  let layout: LobbyLayout = 'line';
  let view: LobbyView | null = null;
  if (screen === 'normal') {
    const sides: Side[] = settings.side === 'random' ? mixed(5) : Array(5).fill(settings.side);
    const looks = teamLineup(normalSeed, 'blue', sides.length);   // chơi đơn: người chơi luôn ở đội blue
    spec = sides.map((side, i) => ({ side, weapon: CREW_WEAPONS[side][i], variant: looks[i] }));
  } else if (screen === 'fun') {
    const rnd = funSide.random || rollsAll();
    const side: Side = rnd ? funSide.roll.side : settings.dmSide === 'attack' ? 'attack' : 'defend';
    const weapon = funSel.mode.tiers && funSel.tier >= 0 ? LEVELS[funSel.tier].weapons[0] : funSel.mode.weapon;
    spec = [{ side, weapon, variant: funSide.roll.variant }];
    // Vua súng: thêm một khủng bố; hai người chĩa súng ra hai phía khác nhau (tạo dáng, không chĩa vào nhau), cùng cầm vũ khí của cấp đang xem
    if (funSel.mode.tiers) { spec[0].turn = 0.6; spec.push(side === 'attack' ? { side: 'defend', weapon, variant: 1, turn: -0.6 } : { side: 'attack', weapon, variant: (spec[0].variant! + 2) % 5, turn: -0.6 }); }   // người còn lại luôn khác phe; đặc nhiệm đi kèm luôn mẫu rằn ri xanh (mẫu 1)
    // Tử chiến: đám đông hai phe đứng sau (ai cũng là địch); Vua súng: một người cầm vũ khí của cấp đang xem
    const horde = funSel.mode.id === 'infection', squad = funSel.mode.id === 'vucda';
    if (squad) for (let i = 0; i < 4; i++) spec.push({ side: i % 2 ? 'attack' : 'defend', weapon: CREW_WEAPONS[i % 2 ? 'attack' : 'defend'][i], variant: (funSide.roll.variant + 1 + i) % ROSTER_PER_OUTFIT });   // Vực Đá: cả đội năm người
    if (horde) spec.push(...LOBBY_HORDE.map((creature) => ({ side: 'attack' as Side, variant: 0, creature })));   // Đại Dịch: một người đứng trước bầy quái vật
    else if (!funSel.mode.tiers && !squad) for (let i = 0; i < 6; i++) { const sd: Side = i === 1 || i === 4 ? 'defend' : 'attack';   // ảnh mẫu: phần đông khủng bố, xen 2 đặc nhiệm
      // Đấu đội: đứng sau là đồng đội, cùng phe và khác mẫu với người chơi
      const mate = funSel.mode.id === 'teamdeathmatch', who = mate ? side : sd;
      spec.push({ side: who, weapon: CREW_WEAPONS[who][i % 5], variant: mate ? (funSide.roll.variant + 1 + i) % ROSTER_PER_OUTFIT : i + 2 }); }
    layout = funSel.mode.tiers ? 'duel' : horde ? 'horde' : squad ? 'line' : 'hero';
    view = LOBBY_FUN_VIEWS[funSel.mode.id]?.view ?? null;
  } else if (screen === 'online' && !(host || client)) {
    spec = (['attack', 'attack', 'defend', 'defend'] as Side[])   // ô đầu đứng bên phải màn hình → mẫu: đặc nhiệm trái, khủng bố phải
      .map((side, i) => ({ side, weapon: CREW_WEAPONS[side][i], variant: i }));
    layout = 'group';
    view = LOBBY_ONLINE_VIEW.view;
  } else if (screen === 'online') {
    layout = 'hero';
    view = roomScene()?.view ?? null;
  } else if (screen === 'practice') {
    // Người dùng chốt 2026-12-24: nền là cảnh toàn bản đồ chụp từ trên cao như sảnh cũ, không nhân vật / bia
    spec = null;
  } else if (screen === 'settings') {
    const side: Side = settings.side === 'attack' ? 'attack' : 'defend';
    spec = [{ side, weapon: CREW_WEAPONS[side][0], variant: 3 }];
    layout = 'right';
  }
  const want = sceneMap();
  // Bối cảnh chưa dựng xong: giữ cảnh cũ, nút vẫn bấm được, xong thì đổi (trước đây dựng ngay tại đây, đứng hình nhiều giây)
  const wait = !game.mapBuilt(want) && !triedAhead.has(want);
  menu.classList.toggle('scene-busy', wait);
  if (wait) {
    void loadMapModel(want).then(() => buildAhead(want)).catch(() => { /* lỗi tải: useMap dựng bản thay thế */ })
      .then(() => { triedAhead.add(want); if (!game.running && sceneMap() === want) updateCrew(); });
    return;
  }
  if (game.map.id !== want) {
    game.setLobbyCrew(null);
    game.useMap(want);
  }
  game.setLobbyAerial(screen === 'practice');
  game.setLobbyCrew(spec, layout, view);
  updateBlur();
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
  game.settingsPreviewCanvas = on ? previewCanvas : null;
}
addEventListener('resize', () => requestAnimationFrame(() => updatePreviewRect(true)));

/** Lớp mờ nền ở Đấu thường: khoét lỗ (mờ dần ở mép) đúng khung từng nhân vật để nhân vật nét, bản đồ phía sau mờ. */
function updateBlur() {
  const el = $('hub-blur');
  const boxes = screen === 'normal' ? game.lobbyScreenBoxes() : [];
  if (!boxes.length) { el.style.display = 'none'; return; }
  el.style.display = '';
  const W = innerWidth, H = innerHeight;
  // Lỗ hình chữ nhật nới rộng 12% quanh từng nhân vật: nhân vật hoàn toàn không bị làm mờ
  const px = boxes.map((b) => {
    const pw = b.w * 0.12, ph = b.h * 0.06;
    return `linear-gradient(#000, #000) ${Math.round((b.x - pw) * W)}px ${Math.round((b.y - ph) * H)}px / ${Math.round((b.w + 2 * pw) * W)}px ${Math.round((b.h + 2 * ph) * H)}px no-repeat`;
  });
  const mask = ['linear-gradient(#000, #000) 0 0 / 100% 100% no-repeat', ...px].join(', ');
  // Dùng thuộc tính gộp `mask` (mỗi lớp có vị trí / cỡ riêng); mask-image không nhận vị trí
  el.style.mask = mask;
  el.style.setProperty('-webkit-mask', mask);
  el.style.maskComposite = ['subtract', ...px.map(() => 'add')].join(', ');   // lớp trên cùng (cả màn) trừ đi các lỗ
  (el.style as CSSStyleDeclaration & { webkitMaskComposite: string }).webkitMaskComposite = ['source-out', ...px.map(() => 'source-over')].join(', ');
}
addEventListener('resize', () => requestAnimationFrame(updateBlur));

const ACCENTS: Record<Screen, string> = { normal: ACCENT.normal, fun: FUN_MODES[0].accent, online: ACCENT.online, practice: ACCENT.practice, settings: ACCENT.settings };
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
  if (s === 'practice') markPracticeMap(practicePick.map);
  if (s === 'normal') rollNormalTeam();
  if (s === 'fun') { rollFunSide(); fillImages(); }
  updateCrew();
}
document.querySelectorAll<HTMLElement>('.hub-tab[data-screen]').forEach((t) => t.addEventListener('click', () => {
  if (starting) return;
  if (t.dataset.screen === 'settings') { openSettings(null); return; }   // cửa sổ nổi đè lên màn đang mở, không đổi màn
  showScreen(t.dataset.screen as Screen);
}));
// Phím: nằm trong Cài đặt › Phím (src/ui/keybindsPanel.ts), không còn ở thanh đầu
mountKeybindsPanel($('keys-list'), $('keys-msg'), $('keys-reset-all') as HTMLButtonElement);

/** Chọn bản đồ: tải hình bản đồ, đổi cảnh nền (nhân vật sảnh dựng lại ở góc máy bản đồ mới), báo phòng online. */
function onMapPicked() {
  const id = settings.map;
  const sub = $('menu-sub');
  if (!game.running) { sub.textContent = `Đang chuyển sang bản đồ ${mapName(id)}…`; sub.classList.add('busy'); }
  void loadMapModel(id)
    .then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))))
    .then(() => { if (!game.running && settings.map === id) updateCrew(); })
    .finally(() => { if (settings.map === id) { sub.classList.remove('busy'); updateMapLabels(); } });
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
  exit.addEventListener('click', () => {
    if (inApp) location.href = new URL('../../', location.href).href;
    else window.close();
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

// ── Phòng tập ──
const practiceStart = $('practice-start') as HTMLButtonElement;
const practiceAmmo = $('practice-ammo') as HTMLInputElement;
const practiceRespawn = $('practice-respawn') as HTMLInputElement;
const practicePick = { map: settings.map as MapId, ammo: false, respawn: true };
const practiceMapEl = $('practice-map');
practiceMapEl.innerHTML = MAPS.map((m) => `<button data-v="${m.id}">${m.name}</button>`).join('');
const markPracticeMapRaw = pseg(practiceMapEl, practicePick.map, (v) => {
  if (!isMapId(v)) return;
  practicePick.map = v;
  // Nền đổi theo bản đồ tập (chỉ ở sảnh)
  if (screen === 'practice') updateCrew();
});
function markPracticeMap(id: MapId) { practicePick.map = id; markPracticeMapRaw(id); }
pseg($('practice-side'), practiceSideV, (v) => { practiceSideV = v as Settings['side']; updateCrew(); });
pseg($('practice-ammo-seg'), 'off', (v) => { practicePick.ammo = v === 'on'; });
pseg($('practice-respawn-seg'), 'on', (v) => { practicePick.respawn = v === 'on'; });

// Tiếng bấm nút ở sảnh, cài đặt, tạm dừng, kết quả
const clicks = new UiClick();
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest?.<HTMLElement>('#menu button, #settings button, #pause button, #end button');
  if (b) clicks.play(clickKind(b), settings.volume);
}, true);

let starting = false;
async function startLocal(practice?: { map: MapId; side: Settings['side'] }, deathmatch = false, fun: string = 'deathmatch', resume = false) {
  const gunGame = fun === 'gungame', teams = fun === 'teamdeathmatch', infection = fun === 'infection', vucda = fun === 'vucda';
  if (starting) return;
  starting = true;
  const map = vucda ? VUC_DA_MAPS[0].id : infection ? INFECTION_MAPS[0].id : teams ? TDM_MAPS[0].id : deathmatch ? MAPS[Math.floor(Math.random() * MAPS.length)].id : practice?.map ?? settings.map;
  const loading = $(practice ? 'practice-load' : deathmatch ? 'dm-load' : 'menu-load');
  const goBtns = ['play', 'dm-start', 'vd-continue', 'practice-start'].map((id) => $(id) as HTMLButtonElement);
  goBtns.forEach((b) => { b.disabled = true; });
  leaveOnline();
  game.input.enterFullscreen();
  try {
    if (!mapReady(map)) await ensureMap(map, (text) => { loading.textContent = text; });
    if (!game.mapBuilt(map)) { loading.textContent = `Đang dựng bản đồ ${mapName(map)}…`; await buildAhead(map); }
    if (practice) {
      loading.textContent = 'Đang chuẩn bị bia tập…';
      await nextFrame();
      game.startPractice(map, 0, practice.side);
      // startPractice đặt lại băng đạn / bia tự hồi sinh → áp lựa chọn ở sảnh SAU khi trận bắt đầu (SANH_GAME.md 3.4)
      game.practiceInfiniteMagazine = practicePick.ammo;
      game.practiceAutoRespawn = practicePick.respawn;
      game.practiceTargetDistance = PRACTICE_DISTANCE;
      game.warmPracticeTargets();
      practiceAmmo.checked = game.practiceInfiniteMagazine;
      practiceRespawn.checked = game.practiceAutoRespawn;
    } else if (deathmatch) {
      loading.textContent = 'Đang chuẩn bị hình ảnh trận…';
      await nextFrame();
      if (vucda && resume && !await takeSaved('vd-saves')) return;
      // Ngẫu nhiên: vào trận bằng phe vừa bốc (ghi vào dmSide như chọn tay)
      if (funSide.random && !gunGame && !teams && !infection && !vucda) { settings.dmSide = funSide.roll.side; save(); }
      // Vua súng, Đấu đội: không ghi đè lựa chọn phe của Tử chiến, chỉ mượn phe vừa bốc cho trận này
      const keepSide = settings.dmSide;
      if (gunGame || teams || infection || vucda) settings.dmSide = funSide.roll.side;
      game.playerVariant = funSide.roll.variant;
      if (gunGame) game.startGunGame(map); else if (teams) game.startTeamDeathmatch(map); else if (infection) game.startInfection(map); else if (vucda) game.startVucDa(tierOf(settings.difficulty), map); else game.startDeathmatch(map);
      settings.dmSide = keepSide;
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    } else {
      game.playerVariant = null;   // Đấu thường: cả đội theo hạt giống đã bốc ở sảnh
      game.nextLookSeed = normalSeed;
      game.startMatch();
    }
    menu.classList.add('hidden');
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
practiceStart.addEventListener('click', () => void startLocal({ map: practicePick.map, side: practiceSideV }));

// ── Đấu giải trí: thẻ chế độ dựng từ FUN_MODES ──
const funList = $('fun-list');
funList.innerHTML = FUN_MODES.map((m, i) => `<button id="${m.id}" class="fun-card" data-i="${i}" style="--card:${m.accent}"><img alt="" data-variant="${i}"><b>${esc(m.name)}</b><span>${esc(m.tagline)}</span></button>`).join('')
  + '<div class="fun-card soon">Chế độ mới, sắp ra mắt</div>';
const dmStart = $('dm-start') as HTMLButtonElement;
pseg($('fun-side'), funSide.random ? 'random' : settings.dmSide, (v) => {
  funSide.random = v === 'random';
  localStorage.setItem(FUN_RANDOM_KEY, funSide.random ? '1' : '0');
  rollFunSide();
  if (!funSide.random) { settings.dmSide = v as Side; save(); }
  updateCrew();
});
const tierRow = $('gg-tier-row');
tierRow.innerHTML = LEVELS.map((l, i) => `<button data-i="${i}"><small>Cấp ${i + 1}</small><img alt="" data-w="${l.weapons[0]}"><span>${esc(l.name)}</span></button>`).join('');
/** Ảnh trên thẻ / hàng cấp: chụp từ mô hình thật (có thể chưa sẵn ngay lúc mở game → thử lại khi mở màn). */
function fillImages() {
  funList.querySelectorAll<HTMLImageElement>('img[data-variant]').forEach((img) => {
    if (img.getAttribute('src')) return;
    const v = Number(img.dataset.variant);
    const url = portraitUrl(v % 2 ? 'police' : 'thief', v);
    if (url) img.src = url;
  });
  tierRow.querySelectorAll<HTMLImageElement>('img[data-w]').forEach((img) => {
    if (img.getAttribute('src')) return;
    const url = colorIconUrl(img.dataset.w as WeaponId) ?? weaponIconUrl(img.dataset.w as WeaponId);
    if (url) img.src = url;
  });
}
// Ảnh nền thẻ chế độ: chụp sẵn bằng scripts/fun-cards.mjs (trước đây chụp lúc mở tab, phải dựng cả 5 bản đồ → đứng hình)
FUN_MODES.forEach((m, i) => {
  if (LOBBY_FUN_VIEWS[m.id]) funList.querySelector<HTMLElement>(`.fun-card[data-i="${i}"]`)?.style.setProperty('--shot', `url(${new URL(`../assets/cards/${m.id}.jpg`, location.href).href})`);
});
function renderTier() {
  const t = Math.max(0, funSel.tier);
  tierRow.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === t));
  const l = LEVELS[t];
  $('gg-tier-name').textContent = `Cấp ${t + 1}: ${l.name}`;
  const names = l.weapons.map((w) => WEAPONS[w].name);
  $('gg-tier-list').textContent = names.length > 3 ? `${names.slice(0, 3).join(', ')} và ${names.length - 3} khẩu khác` : names.join(', ');
}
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
  funSel.tier = funSel.mode.tiers ? 0 : -1;
  $('fun-diff').classList.toggle('vuc', FUN_MODES[i].id === 'vucda');
  const climbing = funSel.mode.id === 'vucda';
  showSaved('vd-saves', climbing);
  dmStart.textContent = climbing ? 'LEO MỚI' : 'VÀO TRẬN';
  $('vuc-diff').textContent = Object.values(TIERS).map((t) => `${t.name}: ${t.note}`).join('. ');
  $('fun-diff').classList.toggle('hidden', FUN_MODES[i].id === 'infection');   // Đại Dịch: bot luôn mức Khó
  funList.querySelectorAll<HTMLElement>('.fun-card[data-i]').forEach((c) => c.classList.toggle('on', Number(c.dataset.i) === i));
  $('dm-title').textContent = funSel.mode.name.toUpperCase();
  $('dm-rules').textContent = funSel.mode.rules;
  $('gg-tiers').classList.toggle('hidden', !funSel.mode.tiers);
  menu.classList.toggle('has-tiers', !!funSel.mode.tiers);
  menu.classList.toggle('no-side', rollsAll());
  renderTier();
  rollFunSide();
  if (screen === 'fun') { document.documentElement.style.setProperty('--accent', funSel.mode.accent); fillImages(); updateCrew(); }
}
funList.addEventListener('click', (e) => {
  const c = (e.target as HTMLElement).closest<HTMLElement>('.fun-card[data-i]');
  if (!c || starting) return;
  if (screen !== 'fun') showScreen('fun');
  selectFunMode(Number(c.dataset.i));
});
tierRow.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!b) return;
  funSel.tier = Number(b.dataset.i);
  renderTier();
  updateCrew();   // nhân vật cầm vũ khí của cấp đó (chỉ để xem)
});
selectFunMode(0);
dmStart.addEventListener('click', async () => {
  dmStart.disabled = true;
  try { await startLocal(undefined, true, funSel.mode.id); } finally { dmStart.disabled = false; }
});

// ── Trong trận: bảng tạm dừng, công cụ phòng tập ──
function practiceStatus(message = '') {
  $('practice-status').textContent = [message, `${game.practiceTargetCount} bia hiện có`].filter(Boolean).join(' · ');
}
$('practice-add').addEventListener('click', () => practiceStatus(game.addPracticeTarget(game.practiceTargetDistance)));
$('practice-add-ally').addEventListener('click', () => practiceStatus(game.addPracticeTarget(game.practiceTargetDistance, true)));
$('practice-switch-side').addEventListener('click', () => {
  const side = game.switchPracticeSide();
  if (!side) return;
  practiceStatus(side === 'attack' ? 'Đã sang phe Tấn công.' : 'Đã sang phe Phòng thủ.');
});
$('practice-remove').addEventListener('click', () => practiceStatus(game.removePracticeTarget() ? 'Đã xóa bia cuối.' : 'Chưa có bia để xóa.'));
$('practice-reset-targets').addEventListener('click', () => { game.resetPracticeTargets(); practiceStatus(); });
$('practice-refill').addEventListener('click', () => { game.refillPracticePlayer(); practiceStatus('Đã hồi máu và nạp đạn.'); });
$('practice-nades').addEventListener('click', () => practiceStatus(game.supplyPracticeGrenades() ? 'Đã cấp bộ lựu.' : 'Hãy hồi sinh hoặc ném quả lựu đang cầm trước.'));
$('practice-clear').addEventListener('click', () => { game.clearPracticeRange(); practiceStatus('Đã dọn lựu và vết đạn.'); });
practiceAmmo.addEventListener('change', () => { game.practiceInfiniteMagazine = practiceAmmo.checked; });
practiceRespawn.addEventListener('change', () => { game.practiceAutoRespawn = practiceRespawn.checked; });
$('practice-change-map').addEventListener('click', () => {
  game.quit();
  pause.classList.add('hidden');
  showScreen('practice');
});

/** Dòng phụ ở bảng tạm dừng / kết thúc: chế độ · bản đồ, đổi màu nhấn theo chế độ đang chơi (SANH_GAME.md mục 5). */
function matchModeLine(): string {
  const fun = game.vuc ? FUN_MODES.find((m) => m.id === 'vucda') : game.inf ? FUN_MODES.find((m) => m.id === 'infection') : game.teamDm ? FUN_MODES.find((m) => m.id === 'teamdeathmatch') : game.gunGame ? FUN_MODES.find((m) => m.id === 'gungame') : game.deathmatch ? FUN_MODES.find((m) => m.id === 'deathmatch') : undefined;
  const online = !!(host || client);
  const accent = fun?.accent ?? (game.practicing ? ACCENT.practice : online ? ACCENT.online : ACCENT.normal);
  document.documentElement.style.setProperty('--accent', accent);
  const mode = fun?.name ?? (game.practicing ? 'Phòng tập' : 'Đặt bom');
  return `${mode}${online ? ' · Online' : ''} · ${mapName(game.map.id)}`;
}
game.onPauseChange = (p) => {
  if (p) $('pause-mode').textContent = matchModeLine();
  if (!p) settingsEl.classList.add('hidden');
  $('practice-tools').classList.toggle('hidden', !game.practicing);
  pause.classList.toggle('practice-open', game.practicing);
  if (p && game.practicing) practiceStatus();
  pause.classList.toggle('hidden', !p || !settingsEl.classList.contains('hidden'));
};
$('resume').addEventListener('click', () => game.input.lock());
/** Thoát trận về sảnh: dọn trận, camera và nhân vật sảnh đúng bản đồ đang chọn. */
function backToHub(s: Screen = screen) {
  showScreen(s);   // updateCrew() đưa nền về đúng bản đồ của màn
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
const MODE_NAME: Record<OnlineMode, string> = { bomb: 'Đặt bom', dm: 'Tử chiến', gg: 'Vua súng', tdm: 'Đấu đội', inf: 'Đại Dịch', vd: 'Vượt ải' };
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
  if (screen === 'online' && !menu.classList.contains('hidden')) updateCrew();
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
  if (mapReady(map)) { go(); return; }
  void ensureMap(map, status).then(() => {
    if (host !== h) return;
    void go();
  });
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

showScreen('normal');
