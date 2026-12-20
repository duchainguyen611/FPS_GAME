// Trận thật (bot tự chơi): chụp logo vai đặc nhiệm theo tư thế × 4 góc (trước, sau, trái, phải) rồi ghép ảnh.
// Chạy: node scripts/swat-badge-live.mjs [giây=240] [nhãn=badge-v15] → production/qa/evidence/police-swat/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const secs = +(process.argv[2] ?? 240);
const dir = `production/qa/evidence/police-swat/${process.argv[3] ?? 'badge-v15'}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const errs = [];
const want = ['dung', 'di', 'chay', 'ngoi', 'nhay', 'ban', 'nap', 'sungtruong', 'sungluc', 'dao', 'chet'];
const got = new Set();
import { existsSync } from 'node:fs';
for (const w of want) if (existsSync(`${dir}/${w}_trai.png`) && !process.argv.includes('--lai')) got.add(w);
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, .hud, #minimap { visibility: hidden !important; }' });
  await page.evaluate(() => {
    const g = window.__game, p = g.player;
    for (const m of g.models.values()) if (m.setOutline) { m.setOutline(false); m.setOutline = () => {}; }
    window.__deaths = [];
    setInterval(() => {
      p.health = 1e9;
      for (const m of g.models.values()) if (m.setOutline && !m.__no) { m.setOutline(false); m.setOutline = () => {}; m.__no = true; }
      for (const c of g.chars) if (c.side === 'defend' && c !== p && !c.alive && !c.__dead) { c.__dead = true; window.__deaths.push([c.id, g.time]); }
      for (const c of g.chars) if (c.alive) c.__dead = false;
    }, 50);
  });
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000 && got.size < want.length) {
    await page.waitForTimeout(700);
    const pick = await page.evaluate((got) => {
      const g = window.__game, p = g?.player; if (!p || !g.running) return null;
      const st = (c) => {
        const sp = Math.hypot(c.vel.x, c.vel.z), h = c.weapon?.def?.slot ?? '', id = c.weapon?.def?.id ?? '';
        const out = [];
        if (!c.onGround) out.push('nhay'); else if (c.isReloading(g.time)) out.push('nap'); else if (g.time - c.lastShotTime < 0.25) out.push('ban');
        else if (c.crouchAmt > 0.5) out.push('ngoi'); else if (sp < 0.3) out.push('dung'); else if (sp < 3.2) out.push('di'); else out.push('chay');
        if (id === 'knife' || h === 'knife') out.push('dao'); else if (h === 'primary') out.push('sungtruong'); else if (h === 'secondary') out.push('sungluc');
        return out;
      };
      const d = window.__deaths.find(([id, t]) => g.time - t < 1.2 && !got.includes('chet'));
      if (d) { const c = g.chars.find((x) => x.id === d[0]); window.__deaths = []; return { id: c.id, tags: ['chet'] }; }
      for (const c of g.chars) {
        if (c === p || c.side !== 'defend' || !c.alive) continue;
        const tags = st(c).filter((t) => !got.includes(t));
        if (tags.length) return { id: c.id, tags };
      }
      return null;
    }, [...got]);
    if (!pick) continue;
    try { for (const [k, ang] of [['truoc', 0], ['phai', Math.PI / 2], ['sau', Math.PI], ['trai', -Math.PI / 2]]) {
      await page.evaluate(([id, ang]) => {
        const g = window.__game, p = g.player, c = g.chars.find((x) => x.id === id);
        const a = c.yaw + ang, R = 1.5;   // góc 0 = trước mặt nhân vật
        p.pos.set(c.pos.x - Math.sin(a) * R, c.pos.y, c.pos.z - Math.cos(a) * R); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
        p.yaw = Math.atan2(-(c.pos.x - p.pos.x), -(c.pos.z - p.pos.z)); p.pitch = -0.12;
      }, [pick.id, ang]);
      await page.waitForTimeout(90);
      for (const t of pick.tags) await page.screenshot({ path: `${dir}/${t}_${k}.png` });
    } } catch { continue; }
    pick.tags.forEach((t) => got.add(t));
    console.log('đã chụp', pick.tags.join(','), 'bot', pick.id);
  }
  console.log('thiếu', want.filter((w) => !got.has(w)).join(',') || '-', '| lỗi console', errs.length, JSON.stringify(errs.slice(0, 3)));
} finally { await browser.close(); await server.close(); }
