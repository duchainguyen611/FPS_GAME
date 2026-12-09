// Kiểm tra: người chơi không nhảy vào được hào cá (Đường hào, lối sang A). Đứng sát lan can, quay về phía hào,
// giữ đi tới + nhảy liên tục 4 giây ở nhiều chỗ dọc lan can; in vị trí xa nhất về phía hào.
// Chạy: node scripts/hue-moat-check.mjs [--shot] (--shot: chụp ảnh lan can → production/qa/evidence/hue-fix/hao/)
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const shot = process.argv.includes('--shot');
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game, inp = g.input;
    g.bots.forEach((b) => { b.update = () => {}; });
    g.chars.filter((c) => c !== g.player).forEach((c) => c.pos.set(0, -50, 0));
    Object.defineProperty(inp, 'locked', { get: () => true, configurable: true });
    const down = inp.isDown.bind(inp);
    window.__keys = new Set();
    inp.isDown = (k) => window.__keys.has(k) || down(k);
  });
  // Hết giờ mua đồ (đầu vòng không đi được)
  await page.waitForFunction(() => window.__game.match.phase === 'live', null, { timeout: 60000 });
  // Lan can đông (x −57…−56,6, dọc z), hai đầu (z −16 và z 36): [đứng, hướng nhìn]
  const tries = [
    { name: 'dong_z0', at: [-55.6, 0], yaw: Math.PI / 2 }, { name: 'dong_z20', at: [-55.6, 20], yaw: Math.PI / 2 },
    { name: 'dong_cheo', at: [-55.6, 8], yaw: Math.PI / 2 - 0.5 },
    { name: 'dau_nam', at: [-60, 37.4], yaw: 0 }, { name: 'dau_bac', at: [-60, -17.4], yaw: Math.PI },
    // Nhảy ngồi (bấm ngồi giữa lúc nhảy: co chân lên cao hơn)
    { name: 'nhay_ngoi_dong', at: [-55.6, 4], yaw: Math.PI / 2, crouch: true },
    { name: 'nhay_ngoi_dau_nam', at: [-60, 37.4], yaw: 0, crouch: true },
    // Lấy đà trên thùng gỗ cao 1,3 m sát Đường hào (x −54…−51, z 24…26)
    { name: 'tu_thung', at: [-51.5, 25], y: 1.3, yaw: Math.PI / 2 },
    { name: 'tu_thung_ngoi', at: [-51.5, 25], y: 1.3, yaw: Math.PI / 2, crouch: true },
    // Từ cọc gỗ cao 2,16 m sát lan can (x −55,55…−55,05, z 16,75…17,25)
    { name: 'tu_coc_go', at: [-55.3, 17], y: 2.16, yaw: Math.PI / 2 },
    { name: 'tu_coc_go_ngoi', at: [-55.3, 17], y: 2.16, yaw: Math.PI / 2, crouch: true },
    // Từ sân Điện (A, nền cao 2 m, mép nam z −20) chạy nhảy về phía nam: rơi qua lan can bắc vào hào
    { name: 'tu_san_A', at: [-58.5, -21], y: 2, yaw: Math.PI },
    { name: 'tu_san_A_ngoi', at: [-60.5, -21], y: 2, yaw: Math.PI, crouch: true },
    { name: 'tu_san_A_lay_da', at: [-58.5, -26], y: 2, yaw: Math.PI },
    { name: 'tu_san_A_cheo', at: [-56, -24], y: 2, yaw: Math.PI + 0.35 },
    // Hồ sen giữa bản đồ (cũng có cá koi): nhảy từ cầu đá (cao 1,5–1,8 m) ra hai bên, nhảy qua lan can
    { name: 'ho_sen_cau_tay', at: [-1.5, -10], y: 2, yaw: Math.PI / 2, pond: 'sen' },
    { name: 'ho_sen_cau_dong', at: [1.5, -10], y: 2, yaw: -Math.PI / 2, pond: 'sen' },
    { name: 'ho_sen_cau_dong_ngoi', at: [1.5, -7], y: 2, yaw: -Math.PI / 2, pond: 'sen', crouch: true },
    { name: 'ho_sen_lan_can_bac', at: [-7, -2.8], yaw: 0, pond: 'sen' },
  ];
  if (shot) mkdirSync('production/qa/evidence/hue-fix/hao', { recursive: true });
  for (const t of tries) {
    const r = await page.evaluate(async (t) => {
      const g = window.__game, p = g.player;
      p.pos.set(t.at[0], t.y ?? 0, t.at[1]); p.vel?.set?.(0, 0, 0); p.yaw = t.yaw; p.pitch = 0;
      g.match.timeLeft = Math.max(g.match.timeLeft, 30);
      await new Promise((r) => setTimeout(r, 200));
      window.__keys = new Set(['KeyW', 'Space']);
      // Nhảy ngồi: nhả Space, giữ ngồi khi đang bay, rồi nhảy lại
      let cj = null;
      if (t.crouch) cj = setInterval(() => { window.__keys = p.onGround ? new Set(['KeyW', 'Space']) : new Set(['KeyW', 'ControlLeft']); }, 16);
      let deep = 0; const start = { x: p.pos.x, z: p.pos.z };
      // Rơi xuống mặt nước (thấp hơn mặt cầu / lan can) trong lòng hào / hồ
      const inMoat = () => t.pond === 'sen'
        ? p.pos.x > -12 && p.pos.x < 12 && p.pos.z > -16 && p.pos.z < -4 && Math.abs(p.pos.x) > 3.2 && p.pos.y < 0.6
        : p.pos.x > -64 && p.pos.x < -57 && p.pos.z > -16 && p.pos.z < 36;
      let entered = false;
      for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 50)); if (inMoat()) entered = true; deep = Math.max(deep, Math.hypot(p.pos.x - start.x, p.pos.z - start.z)); }
      if (cj) clearInterval(cj);
      window.__keys = new Set();
      return { entered, x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), moved: +deep.toFixed(2) };
    }, t);
    console.log(t.name, JSON.stringify(r));
    if (shot) await page.screenshot({ path: `production/qa/evidence/hue-fix/hao/${t.name}.png` });
  }
} finally { await browser.close(); await server.close(); }
