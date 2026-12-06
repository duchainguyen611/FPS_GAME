import { loadAssets } from './game/assets';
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
// Tải mô hình nhân vật, tay súng, súng, map (.glb) trước khi dựng cảnh
await loadAssets((done, total) => { $('loading-text').textContent = `Đang tải mô hình… ${Math.round((done / total) * 100)}%`; });
$('loading-text').textContent = 'Đang dựng khu phố…';
const game = new Game($('game'), settings);
// Chỉ khi chạy dev: cho công cụ kiểm thử (Playwright) điều khiển trận không cần vẽ hình
if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;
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

// Nơi game đang chạy: launcher .exe (Electron), ứng dụng Điểm Nóng (/app/g/…, game đã tải về máy)
// hay trang web thường (/play/).
const inLauncher = navigator.userAgent.includes('Electron/');
const inApp = location.pathname.includes('/app/g/');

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
