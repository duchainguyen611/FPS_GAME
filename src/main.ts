import { DEFAULT_SETTINGS, Game, type Settings } from './game/game';

const KEY = 'diem-nong-settings';
const defaults: Settings = DEFAULT_SETTINGS;

function load(): Settings {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...defaults }; }
}
const settings = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(settings));

const $ = (id: string) => document.getElementById(id)!;
// Kiểm tra trình duyệt: cần WebGL 2 để vẽ 3D
const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (!gl2) {
  $('loading-text').innerHTML = 'Trình duyệt này không hỗ trợ WebGL 2.<br>Hãy dùng Chrome, Edge hoặc Firefox bản mới và bật tăng tốc phần cứng.';
  throw new Error('WebGL 2 không khả dụng');
}
const game = new Game($('game'), settings);
// Đã dựng xong cảnh và biên dịch shader → bỏ màn hình chờ
requestAnimationFrame(() => requestAnimationFrame(() => $('loading').classList.add('hidden')));
// Máy cảm ứng không có chuột: báo trước
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) {
  $('play').insertAdjacentHTML('beforebegin', '<p class="note" style="color:#ffb37a">Game cần chuột và bàn phím — hãy chơi trên máy tính.</p>');
}

// Nút chọn kiểu "segmented"
document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
  const key = seg.dataset.key as keyof Settings;
  const refresh = () => seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings[key]));
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
    (settings as any)[key] = b.dataset.v;
    save();
    refresh();
    game.applySettings();
  }));
  refresh();
});

const slider = (id: string, key: 'sensitivity' | 'volume' | 'fov', fmt: (v: number) => string) => {
  const el = $(id) as HTMLInputElement;
  const label = $(`${id}-v`);
  el.value = String(settings[key]);
  label.textContent = fmt(settings[key]);
  el.addEventListener('input', () => {
    settings[key] = parseFloat(el.value);
    label.textContent = fmt(settings[key]);
    save();
    game.applySettings();
  });
};
slider('sens', 'sensitivity', (v) => v.toFixed(2));
slider('vol', 'volume', (v) => `${Math.round(v * 100)}%`);
slider('fov', 'fov', (v) => `${Math.round(v)}°`);
game.applySettings();

// Bảng cài đặt: mở từ màn hình chính hoặc khi tạm dừng
const settingsEl = $('settings');
let settingsFrom: HTMLElement | null = null;
const openSettings = (from: HTMLElement) => { settingsFrom = from; from.classList.add('hidden'); settingsEl.classList.remove('hidden'); };
$('open-settings').addEventListener('click', () => openSettings($('menu')));
$('pause-settings').addEventListener('click', () => openSettings($('pause')));

// Thoát game: chỉ có khi chạy trong launcher hoặc bản đã cài như ứng dụng (PWA) — trình duyệt
// không cho trang tự đóng tab thường. Trong launcher, đóng cửa sổ game thì launcher hiện lại.
const inLauncher = navigator.userAgent.includes('Electron/');
const installedApp = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
if (inLauncher || installedApp) {
  const exit = $('exit-game');
  exit.classList.remove('hidden');
  exit.addEventListener('click', () => window.close());
}

// PWA: cài game như ứng dụng (icon riêng, cửa sổ riêng, chơi được khi mất mạng, không cần file .exe)
if (!inLauncher && location.protocol.startsWith('http') && !import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* không có service worker thì vẫn chơi online */ });
}
let installPrompt: (Event & { prompt(): Promise<unknown> }) | null = null;
const installBtn = $('install-app');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // tự hiện nút cài trong menu thay cho thanh gợi ý của trình duyệt
  installPrompt = e as typeof installPrompt;
  if (!inLauncher && !installedApp) installBtn.classList.remove('hidden');
});
installBtn.addEventListener('click', async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  installBtn.classList.add('hidden');
});
window.addEventListener('appinstalled', () => installBtn.classList.add('hidden'));
$('close-settings').addEventListener('click', () => {
  settingsEl.classList.add('hidden');
  settingsFrom?.classList.remove('hidden');
  settingsFrom = null;
});

const menu = $('menu'), pause = $('pause'), end = $('end');

$('play').addEventListener('click', () => {
  menu.classList.add('hidden');
  game.startMatch();
  game.input.lock();
  game.input.enterFullscreen();
});

game.onPauseChange = (p) => {
  if (!p) settingsEl.classList.add('hidden');
  pause.classList.toggle('hidden', !p || !settingsEl.classList.contains('hidden'));
};
// Chỉ tiếp tục khi khóa chuột thành công (trình duyệt chặn khóa lại ngay sau khi bấm Esc)
$('resume').addEventListener('click', () => game.input.lock());
$('quit').addEventListener('click', () => {
  pause.classList.add('hidden');
  game.quit();
  menu.classList.remove('hidden');
});
// Click vào màn hình khi đang chơi mà mất khóa chuột → khóa lại
$('game').addEventListener('click', () => {
  if (game.running && !game.paused && !game.input.locked) game.input.lock();
});

game.onMatchEnd = () => end.classList.remove('hidden');
$('again').addEventListener('click', () => {
  end.classList.add('hidden');
  menu.classList.remove('hidden');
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
    game.applySettings();
    document.querySelectorAll<HTMLElement>('.seg[data-key="showFps"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings.showFps));
  }
});
