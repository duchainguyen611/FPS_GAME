// Launcher Điểm Nóng: người chơi chỉ tải launcher một lần. Mỗi lần mở, launcher đọc manifest.json
// trên máy chủ, tải những file game đã đổi về máy, rồi mở game từ bản trên máy (chơi được cả khi mất mạng).
const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

/** Nơi đăng bản game (GitHub Pages của repo). Đặt biến môi trường DIEMNONG_FEED để thử với máy chủ khác. */
const FEED = (process.env.DIEMNONG_FEED || 'https://duchainguyen611.github.io/FPS_GAME/').replace(/\/?$/, '/');

const GAME_ROOT = path.join(app.getPath('userData'), 'game');
const CURRENT = path.join(GAME_ROOT, 'current');
const STAGING = path.join(GAME_ROOT, 'staging');
const OLD = path.join(GAME_ROOT, 'old');

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();

let launcherWin = null;
let gameWin = null;
let busy = false;
/** Trạng thái gửi cho giao diện launcher. */
let state = { phase: 'checking', local: null, remote: null, done: 0, total: 0, error: '' };

function setState(patch) {
  state = { ...state, ...patch };
  launcherWin?.webContents.send('state', state);
}

function readLocal() {
  try { return JSON.parse(fs.readFileSync(path.join(CURRENT, 'manifest.json'), 'utf8')); } catch { return null; }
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

/** Tải bản mới vào thư mục tạm; file nào giống bản đang có thì chép lại, không tải. Xong hết mới đổi sang bản mới. */
async function install(remote) {
  await fsp.rm(STAGING, { recursive: true, force: true });
  await fsp.mkdir(STAGING, { recursive: true });
  const need = [];
  for (const f of remote.files) {
    const cur = path.join(CURRENT, ...f.path.split('/'));
    const dst = path.join(STAGING, ...f.path.split('/'));
    await fsp.mkdir(path.dirname(dst), { recursive: true });
    if (await fileMatches(cur, f)) await fsp.copyFile(cur, dst);
    else need.push(f);
  }
  const total = need.reduce((s, f) => s + f.size, 0);
  let done = 0;
  setState({ phase: 'downloading', done, total });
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

async function checkAndUpdate() {
  if (busy) return;
  busy = true;
  const local = readLocal();
  setState({ phase: 'checking', local, error: '', done: 0, total: 0 });
  try {
    const remote = await fetchManifest();
    setState({ remote });
    if (!local || local.build !== remote.build) {
      await install(remote);
      setState({ local: readLocal() });
    }
    setState({ phase: 'ready' });
  } catch (e) {
    await fsp.rm(STAGING, { recursive: true, force: true }).catch(() => {});
    const msg = e?.name === 'TimeoutError' ? 'Hết thời gian chờ máy chủ'
      : e?.message === 'fetch failed' ? 'Không kết nối được máy chủ cập nhật'
      : (e?.message || String(e));
    // Có sẵn bản trên máy thì vẫn cho chơi
    setState({ phase: readLocal() ? 'offline' : 'error', local: readLocal(), error: msg });
  } finally {
    busy = false;
  }
}

function playGame() {
  if (gameWin) { gameWin.focus(); return; }
  if (busy || !readLocal()) return;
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
    if (launcherWin) { launcherWin.show(); launcherWin.focus(); setState({ phase: state.phase === 'playing' ? 'ready' : state.phase }); }
    checkAndUpdate(); // quay lại launcher: xem có bản mới trong lúc chơi không
  });
  setState({ phase: 'playing' });
  gameWin.loadFile(path.join(CURRENT, ...entryOf(readLocal()).split('/')));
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
ipcMain.on('retry', () => checkAndUpdate());
ipcMain.on('minimize', () => launcherWin?.minimize());
ipcMain.on('close', () => launcherWin?.close());

app.on('second-instance', () => {
  const w = gameWin || launcherWin;
  if (w) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); }
});
app.whenReady().then(() => {
  createLauncher();
  checkAndUpdate();
});
app.on('window-all-closed', () => app.quit());
