/**
 * Chụp từng khẩu trong game (tập bắn, không bot), góc nhìn thứ nhất: đang rút, cầm yên, bắn, ngắm, xem súng, nạp ở 7 nấc.
 * Mỗi khẩu một ảnh ghép → production/qa/evidence/new-guns/<tên>_<mã súng>_<phe>.jpg. Chia súng cho 4 trang chạy cùng lúc.
 * Dùng: node scripts/new-guns-ingame.mjs <tên> <attack|defend> <mã súng…>
 * Kèm số đo: khoảng cách tay trái ↔ băng đạn lúc băng đang rời ổ (băng không được trôi một mình).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [tag, side, ...guns] = process.argv.slice(2);
const dir = 'production/qa/evidence/new-guns';
mkdirSync(dir, { recursive: true });
// SHOT_URL: dùng máy chủ đang chạy sẵn (scripts/shot-server.mjs) thay vì tự mở
const server = process.env.SHOT_URL ? null : await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server?.listen();
const base = process.env.SHOT_URL ?? server.resolvedUrls.local[0];
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const W = 1120, H = 630, PAGES = Math.min(4, guns.length);
const RELOAD = [0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.9];
async function run(list) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'warning' && /mô hình/.test(m.text())) console.log(m.text().slice(0, 200)); });
  await page.addInitScript((side) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })); }, side);
  await page.goto(base + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.evaluate(async (side) => {
    const g = window.__game;
    g.startPractice('hue', 0, side);
    const st = document.createElement('style'); st.textContent = 'body > *:not(canvas):not(:has(canvas)), #menu, #hud { display: none !important; }'; document.head.append(st);
    window.__newWeapon = (await import('/src/game/character.ts')).newWeapon;
  }, side);
  await page.waitForTimeout(1200);
  for (const id of list) {
    const shots = [];
    const snap = async (name) => shots.push([name, (await page.screenshot({ type: 'jpeg', quality: 88, clip: { x: 400, y: 225, width: 720, height: 405 } })).toString('base64')]);
    const d = await page.evaluate((id) => {
      const g = window.__game, me = g.player, w = window.__newWeapon(id);
      me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time);
      return { draw: w.def.drawTime, reload: w.def.reloadTime, scope: !!w.def.scope };
    }, id);
    await page.waitForTimeout(d.draw * 400); await snap('rút 40%');
    await page.waitForTimeout(d.draw * 600 + 500); await snap('cầm');
    await page.evaluate(() => window.__game.viewmodel.onShot()); await page.waitForTimeout(50); await snap('bắn');
    await page.waitForTimeout(900);
    if (d.scope) { await page.evaluate(() => { const p = window.__game.player; p.scopeLevel = 1; }); await page.waitForTimeout(350); await snap('ngắm'); await page.evaluate(() => { window.__game.player.scopeLevel = 0; }); await page.waitForTimeout(250); }
    await page.evaluate(() => window.__game.viewmodel.inspect()); await page.waitForTimeout(900); await snap('xem súng'); await page.waitForTimeout(1900);
    await page.evaluate(() => {
      const g = window.__game, me = g.player; me.weapon.mag = 1; me.startReload(g.time); window.__gap = [];
      const T = g.camera.position.constructor, r = () => {
        if (!me.isReloading(g.time)) return;
        const v = g.viewmodel.guns.get(me.weapon.def.id)?.glb, m = v?.gun.getObjectByName('Magazine'), h = v?.gun.parent.parent && v.g?.getObjectByName?.('FingerHand_L');
        const root = g.viewmodel.root, hand = root.getObjectByName('FingerHand_L') ? [...(function* f(o) { if (o.name === 'FingerHand_L' && o.parent) yield o; for (const c of o.children) yield* f(c); })(v.gun.parent.parent.parent ?? root)][0] : null;
        if (m && hand) { const a = m.getWorldPosition(new T()), b = hand.getWorldPosition(new T()), at = v.gun.worldToLocal(a.clone()); window.__gap.push([+(1 - (me.reloadEnd - g.time) / me.weapon.def.reloadTime).toFixed(2), +a.distanceTo(b).toFixed(3), at.toArray().map((x) => +x.toFixed(3)), m.visible]); }
        requestAnimationFrame(r);
      }; r();
    });
    for (const f of RELOAD) {
      await page.waitForFunction((f) => { const g = window.__game, me = g.player; return !me.isReloading(g.time) || 1 - (me.reloadEnd - g.time) / me.weapon.def.reloadTime >= f; }, f, { polling: 'raf' });
      await snap(`nạp ${Math.round(f * 100)}%`);
    }
    await page.waitForTimeout(d.reload * 100 + 500); await snap('nạp xong');
    const gap = await page.evaluate(() => { const g = window.__gap; const rest = g[0]?.[2] ?? [0, 0, 0]; return g.filter((x) => Math.hypot(x[2][0] - rest[0], x[2][1] - rest[1], x[2][2] - rest[2]) > 0.02 && x[3]).map((x) => [x[0], x[1]]); });
    console.log(id, 'băng rời ổ', gap.length ? `${gap[0][0]}–${gap.at(-1)[0]}, tay trái cách gốc băng ${Math.min(...gap.map((x) => x[1]))}–${Math.max(...gap.map((x) => x[1]))} m` : 'không');
    const sheet = await ctx.newPage();
    await sheet.setViewportSize({ width: 2240, height: 100 });
    await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,560px);font:bold 20px sans-serif">${shots.map(([n, b]) => `<div style="position:relative"><img src="data:image/jpeg;base64,${b}" style="width:560px;display:block"><span style="position:absolute;left:6px;top:4px;color:#fff;background:#000a;padding:2px 6px">${id} ${n}</span></div>`).join('')}</body>`);
    await sheet.waitForFunction(() => [...document.images].every((i) => i.complete));
    writeFileSync(`${dir}/${tag}_${id}_${side}.jpg`, await sheet.screenshot({ type: 'jpeg', quality: 85, fullPage: true }));
    await sheet.close();
  }
  await ctx.close();
}
try { await Promise.all(Array.from({ length: PAGES }, (_, i) => run(guns.filter((_, k) => k % PAGES === i)).catch((e) => console.log('lỗi', i, e.message.slice(0, 300))))); }
finally { await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))]); }
process.exit(0);
