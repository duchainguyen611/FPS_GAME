// Soát mọi súng góc nhìn thứ nhất: mỗi khẩu 8 pha nạp đạn (băng còn 1 viên để chắc chắn nạp), 3 pha rút súng, 3 pha khoe súng.
// Ảnh cận vùng tay + súng; ghép sheet theo nhóm (kind). Một lượt nạp/rút/khoe mỗi khẩu, chụp liên tiếp theo mốc (≈ ±1 khung).
// Chạy: [SIDE=attack|defend] [GUNS=ak47,…] node production/qa/tools/fp-all-guns-shots.mjs
// → production/qa/evidence/fp-clip-check/all-guns/<phe>/<súng>_<pha>.png và sheet-<nhóm>.png (ghép bằng fp-all-guns-sheet.py)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const side = process.env.SIDE ?? 'attack';
const team = side === 'attack' ? 'thief' : 'police';
const dir = `production/qa/evidence/fp-clip-check/all-guns/${team}`;
mkdirSync(dir, { recursive: true });
const RELOAD = [0.08, 0.2, 0.35, 0.5, 0.6, 0.75, 0.82, 0.95], DRAW = [0.3, 0.6, 0.9], INSPECT = [0.25, 0.5, 0.75];
const CLIP = { x: 400, y: 200, width: 880, height: 520 };
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const index = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.stack?.split('\n').slice(0, 4).join(' | ')));
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  const guns = process.env.GUNS ? process.env.GUNS.split(',') : await page.evaluate(async () => {
    const { WEAPONS } = await import('/src/game/weapons.ts');
    return Object.values(WEAPONS).filter((w) => w.slot === 'primary' || w.slot === 'secondary').map((w) => w.id);
  });
  // Chụp liên tiếp theo mốc (ms kể từ lúc bắt đầu hành động)
  const series = async (id, tag, start, total, fr) => {
    const t0 = Date.now();
    await start();
    for (const f of fr) {
      await page.waitForTimeout(Math.max(0, f * total - (Date.now() - t0)));
      const name = `${id}_${tag}${String(Math.round(f * 100)).padStart(2, '0')}.png`;
      writeFileSync(`${dir}/${name}`, await page.screenshot({ clip: CLIP }));
    }
  };
  for (const id of guns) {
    const info = await page.evaluate(async (id) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      const d = w.def;
      return { kind: d.kind, draw: d.drawTime * 1000, reload: (d.shellReload ? 0.3 + d.reloadTime * 3 : d.reloadTime) * 1000 };
    }, id);
    await page.waitForTimeout(info.draw + 600);
    // Nạp: băng còn 1 viên (mọi khẩu đều phải nạp, kể cả khi băng đang đầy)
    await series(id, 'nap', () => page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; if (!me.startReload(g.time)) console.warn('reload-fail'); }), info.reload, RELOAD);
    await page.waitForTimeout(info.reload * 0.15 + 800);
    await series(id, 'rut', () => page.evaluate(() => { const g = window.__game, me = g.player, sl = me.weapon.def.slot; me.switchTo('knife', g.time); me.switchTo(sl, g.time + 0.001); }), info.draw, DRAW);
    await page.waitForTimeout(info.draw * 0.2 + 600);
    await series(id, 'khoe', () => page.evaluate(() => window.__game.viewmodel.inspect()), 2600, INSPECT);
    await page.waitForTimeout(1500);
    index.push({ id, kind: info.kind });
    console.log('ok', id, info.kind);
  }
  // Dao, lựu nổ, bom: chỉ rút + khoe (không nạp). Rút từ súng chính sang vật đó.
  for (const id of (process.env.EXTRAS ?? 'dao,luuNo,bom').split(',').filter(Boolean)) {
    const info = await page.evaluate(async (id) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(id); const sl = w.def.slot;
      if (sl === 'grenade' && !me.grenades.includes(id)) me.grenades.push(id);
      me.slots[sl] = w; if (me.current === sl) me.switchTo('primary', g.time);
      return { kind: w.def.kind, slot: sl, draw: w.def.drawTime * 1000 };
    }, id);
    await page.waitForTimeout(800);
    await series(id, 'rut', () => page.evaluate((sl) => { const g = window.__game, me = g.player; if (me.current === sl) me.switchTo('primary', g.time); me.switchTo(sl, g.time + 0.001); }, info.slot), Math.max(info.draw, 300), DRAW);
    await page.waitForTimeout(Math.max(info.draw, 300) * 0.2 + 600);
    await series(id, 'khoe', () => page.evaluate(() => window.__game.viewmodel.inspect()), 2600, INSPECT);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const g = window.__game; g.player.switchTo('primary', g.time); });
    await page.waitForTimeout(800);
    index.push({ id, kind: 'khac' });
    console.log('ok', id, info.kind);
  }
} finally { await browser.close(); await server.close(); }
writeFileSync(`${dir}/index.json`, JSON.stringify(index));
