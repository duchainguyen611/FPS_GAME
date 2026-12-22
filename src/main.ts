import { loadAssets, loadMapModel, mapReady } from './game/assets';
import { isMapId, MAPS, type MapId } from './world/mapData';
import { DEFAULT_SETTINGS, Game, type Settings } from './game/game';
import { warmWeaponIcons } from './game/weaponIcons';
import { warmPortraits } from './game/portraits';
import { WEAPONS, type WeaponId } from './game/weapons';
import type { Team } from './game/character';
import { hostRoom, joinRoom, type BotCounts, type ClientSession, type HostSession } from './net/session';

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
$('loading-text').textContent = 'Đang chuẩn bị chân dung…';
await warmPortraits();
$('loading-text').textContent = 'Đang dựng khu phố…';
// Vẽ sẵn hình súng (bảng hạ gục, menu mua) để không giật khung hình ở lần hạ gục đầu tiên
const ALL_IDS = Object.keys(WEAPONS) as WeaponId[];
warmWeaponIcons(ALL_IDS, ALL_IDS);   // bản có màu dùng cho menu mua, thông báo hạ, bảng điểm Tab
const game = new Game($('game'), settings);
// Chỉ khi chạy dev: cho công cụ kiểm thử (Playwright) điều khiển trận không cần vẽ hình
if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;

// Nơi game đang chạy: launcher .exe (Electron), ứng dụng Điểm Nóng (/app/g/…, game đã tải về máy)
// hay trang web thường (/play/).
const inLauncher = navigator.userAgent.includes('Electron/');
const inApp = location.pathname.includes('/app/g/');

/**
 * Chuẩn bị sẵn các bản đồ còn lại (tải hình, dựng, biên dịch shader) để đổi bản đồ ở menu là đổi ngay.
 * Launcher / ứng dụng: file có sẵn trên máy → làm luôn lúc màn hình chờ. Trang web: làm ngầm sau khi menu hiện
 * (khỏi bắt người chơi chờ tải thêm ~25 MB lúc mở game).
 */
const otherMaps = MAPS.map((m) => m.id).filter((id) => id !== settings.map);
async function prebuildOtherMaps(show?: (done: number, total: number) => void) {
  await Promise.all(otherMaps.map((id) => loadMapModel(id)));
  await game.prebuildMaps(otherMaps, show);
}
if (inLauncher || inApp) {
  $('loading-text').textContent = 'Đang chuẩn bị các bản đồ…';
  await prebuildOtherMaps((d, t) => { $('loading-text').textContent = `Đang chuẩn bị các bản đồ… ${d}/${t}`; });
}
// Đã dựng xong cảnh và biên dịch shader → bỏ màn hình chờ
requestAnimationFrame(() => requestAnimationFrame(() => $('loading').classList.add('hidden')));
if (!inLauncher && !inApp) setTimeout(() => void prebuildOtherMaps(), 2000);
// Máy cảm ứng không có chuột: báo trước
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) {
  $('play').insertAdjacentHTML('beforebegin', '<p class="note" style="color:#ffb37a">Game cần chuột và bàn phím — hãy chơi trên máy tính.</p>');
}

// Nút chọn bản đồ (màn hình chính, phòng online): dựng theo danh sách MAPS — thêm bản đồ mới là có nút, không phải
// sửa tay play/index.html
document.querySelectorAll<HTMLElement>('.seg[data-key="map"]').forEach((seg) => {
  seg.replaceChildren(...MAPS.map((m) => {
    const b = document.createElement('button');
    b.dataset.v = m.id;
    b.textContent = m.name;
    return b;
  }));
});

// Nút chọn kiểu "segmented"
// (cùng một cài đặt có thể có nút ở nhiều nơi, ví dụ bản đồ ở màn hình chính và phòng online)
const refreshSeg = (key: keyof Settings) => document.querySelectorAll<HTMLElement>(`.seg[data-key="${key}"]`).forEach((seg) =>
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings[key])));
document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
  const key = seg.dataset.key as keyof Settings;
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
    (settings as any)[key] = b.dataset.v;
    save();
    refreshSeg(key);
    game.applySettings(key === 'quality');
    if (key === 'map') onMapPicked();
  }));
  refreshSeg(key);
});

/** Chọn bản đồ: tải sẵn hình bản đồ ngay (vào trận khỏi chờ), báo cho người trong phòng online. */
function onMapPicked() {
  const id = settings.map;
  // Đổi cảnh nền sau khi trình duyệt kịp vẽ nút vừa bấm + dòng "Đang chuyển…" (dựng bản đồ chặn luồng chính ~1 giây lần đầu)
  const sub = $('menu-sub');
  if (!game.running) { sub.textContent = `Đang chuyển sang bản đồ ${mapName(id)}…`; sub.classList.add('busy'); }
  void loadMapModel(id)
    .then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))))
    .then(() => { if (!game.running && settings.map === id) game.useMap(id); })
    .finally(() => { if (settings.map === id) { sub.classList.remove('busy'); updateMapLabels(); } });
  host?.setMap(id);
}
const mapName = (id: MapId) => MAPS.find((m) => m.id === id)?.name ?? id;
function updateMapLabels() {
  $('menu-sub').textContent = `FPS chiến thuật 5v5 · Bản đồ ${mapName(settings.map)} · Phiên bản 1.0 · Đặt bom / Gỡ bom`;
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
  document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
    const key = seg.dataset.key as keyof Settings;
    seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings[key]));
  });
};

// Bảng cài đặt: mở từ màn hình chính hoặc khi tạm dừng
const settingsEl = $('settings');
let settingsFrom: HTMLElement | null = null;
const openSettings = (from: HTMLElement) => { settingsFrom = from; from.classList.add('hidden'); settingsEl.classList.remove('hidden'); };
$('open-settings').addEventListener('click', () => openSettings($('menu')));
$('pause-settings').addEventListener('click', () => openSettings($('pause')));

// Thoát game: trong launcher .exe đóng cửa sổ game (launcher hiện lại); trong ứng dụng thì quay về
// màn hình launcher. Trang web thường không có nút này (trình duyệt không cho trang tự đóng tab).
if (inLauncher || inApp) {
  const exit = $('exit-game');
  exit.classList.remove('hidden');
  exit.addEventListener('click', () => {
    if (inApp) location.href = new URL('../../', location.href).href;
    else window.close();
  });
}

// Trang web thường: mời cài ứng dụng Điểm Nóng (/app/) để có launcher và chơi khi mất mạng
if (!inLauncher && !inApp && location.protocol.startsWith('http')) {
  const installBtn = $('install-app');
  installBtn.classList.remove('hidden');
  installBtn.addEventListener('click', () => { location.href = new URL('../app/', location.href).href; });
  // Bản thử trước lưu service worker ngay ở /play/: gỡ đi để trang web luôn là bản mới nhất
  navigator.serviceWorker?.getRegistrations().then((regs) => {
    for (const r of regs) if (new URL(r.scope).pathname.endsWith('/play/')) r.unregister();
  }).catch(() => {});
}
$('close-settings').addEventListener('click', () => {
  settingsEl.classList.add('hidden');
  settingsFrom?.classList.remove('hidden');
  settingsFrom = null;
});

const menu = $('menu'), pause = $('pause'), end = $('end');
const practiceSetup = $('practice-setup');
const practiceMap = $('practice-map') as HTMLSelectElement;
const practiceSide = $('practice-side') as HTMLSelectElement;
const practiceDistance = $('practice-distance') as HTMLSelectElement;
const practiceStart = $('practice-start') as HTMLButtonElement;
const practiceBack = $('practice-back') as HTMLButtonElement;
const practiceAmmo = $('practice-ammo') as HTMLInputElement;
const practiceRespawn = $('practice-respawn') as HTMLInputElement;
practiceMap.replaceChildren(...MAPS.map((map) => new Option(map.name, map.id)));
practiceMap.value = settings.map;

let starting = false;
async function startLocal(practice?: { map: MapId; targets: number; side: Settings['side'] }, deathmatch = false, gunGame = false) {
  if (starting) return;
  starting = true;
  const map = deathmatch ? MAPS[Math.floor(Math.random() * MAPS.length)].id : practice?.map ?? settings.map;
  const loading = $(practice ? 'practice-load' : deathmatch ? 'dm-load' : 'menu-load');
  practiceStart.disabled = practiceBack.disabled = true;
  leaveOnline();
  game.input.enterFullscreen();
  try {
    // Bản đồ đã tải sẵn thì vào ngay để giữ thao tác bấm dùng cho khóa chuột.
    if (!mapReady(map)) await ensureMap(map, (text) => { loading.textContent = text; });
    if (practice) {
      loading.textContent = 'Đang chuẩn bị bia tập…';
      await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      game.startPractice(map, practice.targets, practice.side);
      game.warmPracticeTargets();
      practiceAmmo.checked = game.practiceInfiniteMagazine;
      practiceRespawn.checked = game.practiceAutoRespawn;
    } else if (deathmatch) {
      loading.textContent = 'Đang chuẩn bị hình ảnh trận Tử chiến…';
      await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      if (gunGame) game.startGunGame(map); else game.startDeathmatch(map);
      // Giữ màn hình chờ qua khung đầu dựng đội hình và hậu kỳ.
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    } else game.startMatch();
    menu.classList.add('hidden');
    practiceSetup.classList.add('hidden');
    dmSetup.classList.add('hidden');
    game.input.lock();
    if (!game.input.locked) game.hud.message('<small>Click vào màn hình để điều khiển</small>', 3);
  } finally {
    starting = false;
    practiceStart.disabled = practiceBack.disabled = false;
    loading.textContent = '';
  }
}
$('play').addEventListener('click', () => void startLocal());
// Tử chiến: hiện bảng chọn độ khó bot trước khi vào trận
const dmSetup = $('dm-setup');
const dmStart = $('dm-start') as HTMLButtonElement;
const dmBack = $('dm-back') as HTMLButtonElement;
let dmGunGame = false;
const dmTitle = $('dm-title'), dmRules = $('dm-rules');
const dmRulesText = dmRules.textContent ?? '';
function openDmSetup(gunGame: boolean) {
  if (starting) return;
  dmGunGame = gunGame;
  dmTitle.textContent = gunGame ? 'Vua súng' : 'Tử chiến tự do';
  dmRules.textContent = gunGame
    ? '15 người, ai cũng là địch · 8 cấp vũ khí, mỗi cấp 5 mạng · đủ 5 mạng ở cấp Dao trước thì thắng · 10 phút'
    : dmRulesText;
  menu.classList.add('hidden');
  dmSetup.classList.remove('hidden');
}
$('deathmatch').addEventListener('click', () => openDmSetup(false));
$('gungame').addEventListener('click', () => openDmSetup(true));
dmStart.addEventListener('click', async () => {
  dmStart.disabled = dmBack.disabled = true;
  try { await startLocal(undefined, true, dmGunGame); } finally { dmStart.disabled = dmBack.disabled = false; }
});
dmBack.addEventListener('click', () => {
  dmSetup.classList.add('hidden');
  menu.classList.remove('hidden');
});
$('practice').addEventListener('click', () => {
  if (starting) return;
  menu.classList.add('hidden');
  practiceSetup.classList.remove('hidden');
});
practiceStart.addEventListener('click', () => {
  const map = practiceMap.value;
  const choice = practiceSide.value;
  const side = choice === 'attack' || choice === 'defend' || choice === 'random' ? choice : settings.side;
  if (isMapId(map)) void startLocal({ map, targets: 0, side });
});
practiceBack.addEventListener('click', () => {
  practiceSetup.classList.add('hidden');
  menu.classList.remove('hidden');
});

function practiceStatus(message = '') {
  $('practice-status').textContent = [message, `${game.practiceTargetCount} bia hiện có`].filter(Boolean).join(' · ');
}
practiceDistance.addEventListener('change', () => { game.practiceTargetDistance = Number(practiceDistance.value); });
$('practice-add').addEventListener('click', () => practiceStatus(game.addPracticeTarget(game.practiceTargetDistance)));
$('practice-add-ally').addEventListener('click', () => practiceStatus(game.addPracticeTarget(game.practiceTargetDistance, true)));
$('practice-switch-side').addEventListener('click', () => {
  const side = game.switchPracticeSide();
  if (!side) return;
  practiceSide.value = side;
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
  practiceSetup.classList.remove('hidden');
});

game.onPauseChange = (p) => {
  if (!p) settingsEl.classList.add('hidden');
  $('practice-tools').classList.toggle('hidden', !game.practicing);
  if (p && game.practicing) practiceStatus();
  pause.classList.toggle('hidden', !p || !settingsEl.classList.contains('hidden'));
};
// Chỉ tiếp tục khi khóa chuột thành công (trình duyệt chặn khóa lại ngay sau khi bấm Esc)
$('resume').addEventListener('click', () => game.input.lock());
$('quit').addEventListener('click', () => {
  pause.classList.add('hidden');
  if (host || client) { leaveOnline(); return; }
  const wasPractice = game.practicing;
  game.quit();
  if (wasPractice) game.useMap(settings.map);
  menu.classList.remove('hidden');
});
// Click vào màn hình khi đang chơi mà mất khóa chuột → khóa lại
$('game').addEventListener('click', () => {
  if (game.running && !game.paused && !game.input.locked) game.input.lock();
});

game.onMatchEnd = () => end.classList.remove('hidden');
$('again').addEventListener('click', () => {
  end.classList.add('hidden');
  // Chơi online: về phòng chờ, chủ phòng bắt đầu trận mới được
  if (host || client) { onlineEl.classList.remove('hidden'); renderLobby(); return; }
  // Dọn trận vừa xong (nhân vật, súng rơi, lựu…) và đưa camera về góc nhìn toàn cảnh như lúc mới mở game
  game.quit();
  menu.classList.remove('hidden');
});

// ───────────── Chơi online với bạn bè ─────────────
const onlineEl = $('online');
const nameEl = $('on-name') as HTMLInputElement;
const codeEl = $('on-code') as HTMLInputElement;
const NAME_KEY = 'diem-nong-name';
nameEl.value = localStorage.getItem(NAME_KEY) ?? '';
let host: HostSession | null = null;
let client: ClientSession | null = null;
let clientPlayers: { name: string; team: Team; host?: boolean }[] = [];
let clientBots: BotCounts | undefined;
let clientMap: MapId = 'hue';
let busy = false;
const status = (t: string) => { $('on-status').textContent = t; };
const myName = () => {
  const n = nameEl.value.trim().slice(0, 16);
  if (n) localStorage.setItem(NAME_KEY, n);
  return n || 'Người chơi';
};
const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));

function renderLobby() {
  const inRoom = !!(host || client);
  $('on-home').classList.toggle('hidden', inRoom);
  $('on-lobby').classList.toggle('hidden', !inRoom);
  if (!inRoom) return;
  const players = host ? host.players() : clientPlayers;
  const botCounts = host ? host.bots() : clientBots;
  for (const team of ['blue', 'orange'] as Team[]) {
    const list = players.filter((p) => p.team === team);
    const free = Math.max(0, 5 - list.length);
    const bots = Math.min(free, botCounts?.[team] ?? free);
    // Chủ phòng: mỗi bot có nút kích, chỗ trống có nút thêm lại bot
    const kick = host ? `<button class="on-kick" data-kick="${team}" title="Kích bot này">Kích</button>` : '';
    const add = host ? `<button class="on-add" data-add="${team}">+ Thêm bot</button>` : '';
    $(`on-${team}`).innerHTML = list.map((p) => `<li>${esc(p.name)}${p.host ? '<small>chủ phòng</small>' : ''}</li>`).join('')
      + Array.from({ length: bots }, () => `<li class="bot">bot${kick}</li>`).join('')
      + Array.from({ length: free - bots }, () => `<li class="empty">trống${add}</li>`).join('');
  }
  $('on-go').classList.toggle('hidden', !host);
  $('on-wait').classList.toggle('hidden', !!host);
  // Bản đồ: chủ phòng chọn, người vào phòng chỉ xem
  $('on-mapseg').classList.toggle('hidden', !host);
  $('on-mapname').classList.toggle('hidden', !!host);
  $('on-mapname').textContent = mapName(host ? settings.map : clientMap);
  if (host) $('on-code-v').textContent = host.code;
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
  if (was && game.mode !== 'solo') { game.quit(); pause.classList.add('hidden'); end.classList.add('hidden'); }
  renderLobby();
  status(msg);
  if (was && msg) { menu.classList.add('hidden'); onlineEl.classList.remove('hidden'); }
  else if (was) { onlineEl.classList.add('hidden'); menu.classList.remove('hidden'); }
}

/** Vào trận online: ẩn các bảng, khóa chuột (trình duyệt chặn thì click vào màn hình để chơi). */
function enterMatch() {
  onlineEl.classList.add('hidden');
  menu.classList.add('hidden');
  end.classList.add('hidden');
  pause.classList.add('hidden');
  settingsEl.classList.add('hidden');
  game.input.lock();
  if (!game.input.locked) game.hud.message('<small>Click vào màn hình để điều khiển</small>', 3);
}

$('open-online').addEventListener('click', () => {
  menu.classList.add('hidden');
  onlineEl.classList.remove('hidden');
  status('');
  renderLobby();
});
$('on-back').addEventListener('click', () => {
  if (host || client) { leaveOnline(); return; }
  onlineEl.classList.add('hidden');
  menu.classList.remove('hidden');
});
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
    const c = await joinRoom(game, code, myName());
    client = c;
    c.onLobby = (players, bots, map) => {
      clientPlayers = players; clientBots = bots;
      // Tải sẵn bản đồ chủ phòng chọn, lúc vào trận khỏi phải chờ
      if (map && isMapId(map)) { clientMap = map; void loadMapModel(map); }
      renderLobby();
    };
    c.onLoading = (t) => status(t);
    c.onError = (m) => leaveOnline(m);
    c.onClosed = () => leaveOnline('Chủ phòng đã đóng phòng hoặc mất kết nối.');
    c.onStart = enterMatch;
    status('Đã vào phòng.');
    renderLobby();
  } catch (e) {
    status((e as Error).message);
  } finally { busy = false; }
};
$('on-join').addEventListener('click', join);
// Đóng tab / tải lại trang: báo cho mọi người trong phòng ngay
window.addEventListener('pagehide', () => { host?.close(); client?.close(); });
codeEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
document.querySelectorAll<HTMLButtonElement>('.on-team button').forEach((b) => b.addEventListener('click', () => {
  const team = b.dataset.team as Team;
  if (host) {
    if (host.me.team !== team && host.players().filter((p) => p.team === team).length >= 5) { status('Đội đó đã đủ 5 người.'); return; }
    host.setMyTeam(team);
  } else client?.setTeam(team);
}));
$('on-copy').addEventListener('click', () => {
  if (host) navigator.clipboard?.writeText(host.code).then(() => status('Đã sao chép mã phòng.'), () => {});
});
// Chủ phòng kích bot / thêm lại bot
for (const team of ['blue', 'orange'] as Team[]) $(`on-${team}`).addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!host || !b) return;
  if (b.dataset.kick) host.kickBot(b.dataset.kick as Team);
  else if (b.dataset.add) host.addBot(b.dataset.add as Team);
});
$('on-go').addEventListener('click', () => {
  if (!host) return;
  const bots = host.bots(), players = host.players();
  const empty = (['blue', 'orange'] as Team[]).find((t) => players.filter((p) => p.team === t).length + bots[t] === 0);
  if (empty) { status(`Đội ${empty === 'blue' ? 'Xanh' : 'Cam'} chưa có ai — thêm bot hoặc người vào đội đó trước.`); return; }
  game.input.enterFullscreen();
  if (mapReady(settings.map)) { host.start(); enterMatch(); return; }
  const h = host;
  void ensureMap(settings.map, status).then(() => {
    if (host !== h) return; // đã rời phòng trong lúc chờ tải
    h.start();
    enterMatch();
  });
});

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
    settings.showFps = settings.showFps === 'on' ? 'off' : 'on';
    save();
    game.applySettings(false);
    document.querySelectorAll<HTMLElement>('.seg[data-key="showFps"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings.showFps));
  }
});
