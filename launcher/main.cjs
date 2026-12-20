// Launcher Điểm Nóng: người chơi chỉ tải launcher một lần. Mỗi lần mở, launcher đọc manifest.json
// trên máy chủ; có bản game mới thì hiện nút CẬP NHẬT, bấm vào mới tải những file đã đổi về máy.
// Game chạy từ bản trên máy (chơi được cả khi mất mạng).
// Bản cài bằng bộ cài còn tự cập nhật chính launcher từ mục Releases trên GitHub (ngay khi mở).
const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

/** Nơi đăng bản game (GitHub Pages của repo). Đặt biến môi trường DIEMNONG_FEED để thử với máy chủ khác. */
const FEED = (process.env.DIEMNONG_FEED || 'https://duchainguyen611.github.io/FPS_GAME/').replace(/\/?$/, '/');
const LOCAL_BUILD = !app.isPackaged && process.argv.includes('--local-build');
const LOCAL_DIST = path.join(__dirname, '..', 'dist');

const GAME_ROOT = path.join(app.getPath('userData'), 'game');
const CURRENT = path.join(GAME_ROOT, 'current');
const STAGING = path.join(GAME_ROOT, 'staging');
const OLD = path.join(GAME_ROOT, 'old');

// Hiệu năng game (FPS ngang bản chạy trên trình duyệt):
// - Máy có 2 card (laptop Intel + NVIDIA/AMD): driver chỉ cho Chrome/Edge chạy card rời, còn "Diem Nong.exe" là chương trình
//   lạ nên mặc định chạy card tích hợp yếu → FPS tụt. Bắt Chromium chọn card mạnh nhất.
// - Không để Chromium tắt tăng tốc phần cứng khi driver card nằm trong danh sách chặn của nó.
// - Không hãm nhịp khi cửa sổ game bị che / mất focus.
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
// KHÔNG tắt vsync / bỏ giới hạn khung (disable-gpu-vsync, disable-frame-rate-limit): đo 2026-12-20 trên RTX 3060,
// khi tắt, requestAnimationFrame gọi liên tục (trung vị 0,1 ms/lần) làm đầy hàng đợi GPU rồi khựng 100–120 ms
// định kỳ → giật dù FPS cao. Giữ nhịp theo tần số quét màn hình như trình duyệt. Muốn bỏ khóa để thử: DIEMNONG_NOVSYNC=1.
if (process.env.DIEMNONG_NOVSYNC === '1') {
  app.commandLine.appendSwitch('disable-frame-rate-limit');
  app.commandLine.appendSwitch('disable-gpu-vsync');
}

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();

let launcherWin = null;
let gameWin = null;
let busy = false;
/** Trạng thái gửi cho giao diện launcher. */
let state = { phase: 'checking', local: null, remote: null, done: 0, total: 0, error: '', selfVersion: '', localBuild: LOCAL_BUILD };

function setState(patch) {
  state = { ...state, ...patch };
  launcherWin?.webContents.send('state', state);
}

function readLocal() {
  try {
    const dir = LOCAL_BUILD ? LOCAL_DIST : CURRENT;
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    return validManifest(manifest) ? manifest : null;
  } catch { return null; }
}

/** Chỉ nhận đường dẫn tương đối gọn gàng (không "..", không tuyệt đối) để manifest không ghi ra ngoài thư mục game. */
function safePath(p) {
  if (typeof p !== 'string' || !/^[A-Za-z0-9._\-/]+$/.test(p)) return false;
  return !p.split('/').some((s) => s === '' || s === '.' || s === '..');
}

/** Trang mở game trong bản đã tải (bản cũ không ghi entry thì là index.html). */
const entryOf = (m) => (typeof m.entry === 'string' ? m.entry : 'index.html');

function validManifest(m) {
  return m && typeof m.build === 'string' && Array.isArray(m.files) && m.files.length > 0
    && m.files.every((f) => safePath(f.path) && Number.isInteger(f.size) && /^[0-9a-f]{64}$/.test(f.sha256))
    && safePath(entryOf(m)) && m.files.some((f) => f.path === entryOf(m));
}

async function fetchManifest() {
  const res = await fetch(`${FEED}manifest.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Máy chủ trả về lỗi ${res.status}`);
  const m = await res.json();
  if (!validManifest(m)) throw new Error('Thông tin bản cập nhật không hợp lệ');
  return m;
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function fileMatches(p, f) {
  try {
    const buf = await fsp.readFile(p);
    return buf.length === f.size && sha256(buf) === f.sha256;
  } catch { return false; }
}

/** So bản trên máy với bản trên máy chủ: những file phải tải và tổng dung lượng. */
async function planUpdate(remote) {
  const need = [];
  for (const f of remote.files) {
    if (!(await fileMatches(path.join(CURRENT, ...f.path.split('/')), f))) need.push(f);
  }
  return { need, bytes: need.reduce((sum, f) => sum + f.size, 0) };
}

/** Tải bản mới vào thư mục tạm; file không đổi thì chép từ bản đang có. Xong hết mới đổi sang bản mới. */
async function install(remote, need) {
  await fsp.rm(STAGING, { recursive: true, force: true });
  await fsp.mkdir(STAGING, { recursive: true });
  const needSet = new Set(need.map((f) => f.path));
  for (const f of remote.files) {
    const dst = path.join(STAGING, ...f.path.split('/'));
    await fsp.mkdir(path.dirname(dst), { recursive: true });
    if (!needSet.has(f.path)) await fsp.copyFile(path.join(CURRENT, ...f.path.split('/')), dst);
  }
  const total = need.reduce((sum, f) => sum + f.size, 0);
  let done = 0;
  setState({ phase: 'downloading', done, total, error: '' });
  for (const f of need) {
    const res = await fetch(FEED + f.path.split('/').map(encodeURIComponent).join('/'), { cache: 'no-store', signal: AbortSignal.timeout(120000) });
    if (!res.ok || !res.body) throw new Error(`Không tải được ${f.path} (lỗi ${res.status})`);
    const chunks = [];
    let got = 0;
    for await (const chunk of res.body) {
      chunks.push(chunk);
      got += chunk.length;
      setState({ done: done + Math.min(got, f.size) });
    }
    const buf = Buffer.concat(chunks);
    if (buf.length !== f.size || sha256(buf) !== f.sha256) throw new Error(`File ${f.path} bị lỗi khi tải, hãy thử lại`);
    await fsp.writeFile(path.join(STAGING, ...f.path.split('/')), buf);
    done += f.size;
    setState({ done });
  }
  await fsp.writeFile(path.join(STAGING, 'manifest.json'), JSON.stringify(remote, null, 2));
  // Đổi bản: current → old, staging → current
  await fsp.rm(OLD, { recursive: true, force: true });
  if (fs.existsSync(CURRENT)) await fsp.rename(CURRENT, OLD);
  await fsp.rename(STAGING, CURRENT);
  await fsp.rm(OLD, { recursive: true, force: true });
}

const errText = (e) => (e?.name === 'TimeoutError' ? 'Hết thời gian chờ máy chủ'
  : e?.message === 'fetch failed' ? 'Không kết nối được máy chủ cập nhật'
  : (e?.message || String(e)));

/** Bản game đang chờ người chơi bấm "Cập nhật". */
let pending = null;

/** Kiểm tra bản game mới. Không tự tải: có bản mới thì hiện nút CẬP NHẬT (chưa có game: CÀI ĐẶT). */
async function checkGame() {
  if (busy) return;
  busy = true;
  pending = null;
  const local = readLocal();
  if (LOCAL_BUILD) {
    setState({
      phase: local ? 'ready' : 'error', local,
      error: local ? '' : 'Chưa có bản build hợp lệ trong dist. Hãy chạy npm run build.',
    });
    busy = false;
    return;
  }
  setState({ phase: 'checking', local, error: '', done: 0, total: 0 });
  try {
    const remote = await fetchManifest();
    if (local && local.build === remote.build) {
      setState({ phase: 'ready', remote });
    } else {
      const plan = await planUpdate(remote);
      pending = { remote, need: plan.need };
      setState({ phase: 'update-available', remote, total: plan.bytes });
    }
  } catch (e) {
    // Có sẵn bản trên máy thì vẫn cho chơi
    setState({ phase: readLocal() ? 'offline' : 'error', local: readLocal(), error: errText(e) });
  } finally {
    busy = false;
  }
}

/** Người chơi bấm CẬP NHẬT / CÀI ĐẶT. */
async function updateGame() {
  if (busy || !pending) return;
  busy = true;
  const { remote, need } = pending;
  try {
    await install(remote, need);
    pending = null;
    setState({ phase: 'ready', local: readLocal() });
  } catch (e) {
    await fsp.rm(STAGING, { recursive: true, force: true }).catch(() => {});
    // Lỗi giữa chừng: bản cũ vẫn nguyên, cho bấm cập nhật lại
    setState({ phase: 'update-available', total: need.reduce((sum, f) => sum + f.size, 0), error: errText(e) });
  } finally {
    busy = false;
  }
}

function playGame() {
  if (gameWin) { gameWin.focus(); return; }
  if (busy || (state.phase !== 'ready' && state.phase !== 'offline')) return;
  const local = readLocal();
  if (!local) { void checkGame(); return; }
  gameWin = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: '#0b0d12',
    title: 'Điểm Nóng',
    icon: path.join(__dirname, 'icon.png'),
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  gameWin.maximize();
  gameWin.once('ready-to-show', () => { gameWin.show(); launcherWin?.hide(); });
  gameWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  gameWin.webContents.on('will-navigate', (e) => e.preventDefault());
  gameWin.on('closed', () => {
    gameWin = null;
    if (launcherWin) { launcherWin.show(); launcherWin.focus(); }
    checkGame(); // quay lại launcher: xem có bản game mới trong lúc chơi không
  });
  setState({ phase: 'playing' });
  gameWin.loadFile(path.join(LOCAL_BUILD ? LOCAL_DIST : CURRENT, ...entryOf(local).split('/')));
}

// ───────── Tự cập nhật launcher (như Riot Client) ─────────
// Mở launcher → kiểm tra bản launcher mới trước tiên; có thì tải, cài đè rồi tự mở lại, xong mới tới phần game.
// Chỉ bản cài bằng bộ cài (có file gỡ cài đặt cạnh exe) mới tự cài đè được; bản giải nén từ zip thì bỏ qua.
function loadUpdater() {
  if (!app.isPackaged) return null;
  try {
    if (!fs.readdirSync(path.dirname(process.execPath)).some((f) => /^Uninstall .*\.exe$/i.test(f))) return null;
    const u = require('electron-updater').autoUpdater;
    u.autoDownload = false;
    u.autoInstallOnAppQuit = false;
    u.disableDifferentialDownload = true; // tên file cố định giữa các bản → luôn tải nguyên bộ cài
    return u;
  } catch { return null; }
}

/** true = đang cập nhật launcher (sắp khởi động lại), false = không có bản mới / lỗi → vào launcher như thường. */
async function selfUpdateFirst() {
  const u = loadUpdater();
  if (!u) return false;
  setState({ phase: 'self-checking' });
  try {
    const r = await Promise.race([u.checkForUpdates(), new Promise((res) => setTimeout(() => res(null), 10000))]);
    if (!r || !r.isUpdateAvailable) return false;
    setState({ phase: 'self-updating', selfVersion: r.updateInfo.version, done: 0, total: 0 });
    u.on('download-progress', (p) => setState({ done: p.transferred, total: p.total }));
    await u.downloadUpdate();
    setState({ phase: 'self-restarting' });
    setTimeout(() => u.quitAndInstall(true, true), 800);
    return true;
  } catch {
    return false;
  }
}

function createLauncher() {
  launcherWin = new BrowserWindow({
    width: 960,
    height: 560,
    resizable: false,
    maximizable: false,
    frame: false,
    backgroundColor: '#0e0b08',
    title: 'Điểm Nóng — Launcher',
    icon: path.join(__dirname, 'icon.png'),
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  });
  launcherWin.once('ready-to-show', () => launcherWin.show());
  launcherWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  launcherWin.webContents.on('will-navigate', (e) => e.preventDefault());
  launcherWin.webContents.on('did-finish-load', () => launcherWin.webContents.send('state', state));
  launcherWin.on('closed', () => { launcherWin = null; if (!gameWin) app.quit(); });
  launcherWin.loadFile(path.join(__dirname, 'index.html'));
}

ipcMain.on('play', () => playGame());
ipcMain.on('update', () => updateGame());
ipcMain.on('retry', () => checkGame());
ipcMain.on('minimize', () => launcherWin?.minimize());
ipcMain.on('close', () => launcherWin?.close());

app.on('second-instance', () => {
  const w = gameWin || launcherWin;
  if (w) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); }
});
app.whenReady().then(async () => {
  createLauncher();
  if (await selfUpdateFirst()) return;
  checkGame();
});
app.on('window-all-closed', () => app.quit());
