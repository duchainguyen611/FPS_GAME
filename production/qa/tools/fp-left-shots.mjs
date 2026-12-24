// Bảng ảnh tay trái theo bộ tư thế khoá (fpLeftPoseRig): 8 pha đều nhau của một động tác × 2 phe (tấn công / phòng thủ).
// Chạy: node production/qa/tools/fp-left-shots.mjs <súng,…> <draw|reload|inspect|idle|fire>
// → production/qa/evidence/fp-left-shots/<súng>_<động tác>.png (hàng trên: tấn công/thief, hàng dưới: phòng thủ/police)
// Dựng server / trình duyệt giống fp-clip-check.mjs. Mốc chụp đo bằng performance.now() trong trang (ghi trên ảnh).
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const ACTIONS = new Set(['reload', 'inspect', 'fire', 'draw', 'idle']);
const words = process.argv.slice(2).flatMap((a) => a.split(',')).filter(Boolean);
const guns = words.filter((w) => !ACTIONS.has(w));
if (!guns.length) guns.push('glock18');
const what = words.find((w) => ACTIONS.has(w)) ?? 'reload';
const dir = 'production/qa/evidence/fp-left-shots';
const raw = `${dir}/raw`;
mkdirSync(raw, { recursive: true });
const PHASES = 8;
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const shots = {};   // gun → side → [{file, ms, u}]
try {
  for (const side of ['attack', 'defend']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
    await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(800);
    for (const id of guns) {
      await page.evaluate(async ({ id }) => {
        const g = window.__game, me = g.player;
        const mod = await import('/src/game/character.ts');
        const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      }, { id });
      await page.waitForTimeout(1800);
      const dur = await page.evaluate(({ what }) => {
        const g = window.__game, me = g.player, d = me.weapon.def;
        return what === 'reload' ? d.reloadTime : what === 'draw' ? d.drawTime : what === 'inspect' ? 2.6 : what === 'idle' ? 4 : 0.6;
      }, { what });
      const list = [];
      for (let i = 0; i < PHASES; i++) {
        const u = (i + 0.5) / PHASES;
        // Mỗi pha chạy lại động tác từ đầu rồi chờ tới mốc (ảnh không phụ thuộc độ trễ chụp pha trước)
        const ms = await page.evaluate(async ({ what, at }) => {
          const g = window.__game, me = g.player;
          if (what === 'reload') { me.weapon.mag = 1; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; me.startReload(g.time); }
          else if (what === 'draw') { const sl = me.weapon.def.slot; me.switchTo('knife', g.time); me.switchTo(sl, g.time + 0.001); }
          else if (what === 'fire') g.viewmodel.onShot();
          else if (what === 'inspect') g.viewmodel.inspect();
          const t0 = performance.now();
          await new Promise((res) => { const f = () => (performance.now() - t0 >= at ? res() : requestAnimationFrame(f)); f(); });
          return performance.now() - t0;
        }, { what, at: u * dur * 1000 });
        const file = `${raw}/${id}_${what}_${side}_${i}.png`;
        writeFileSync(file, await page.screenshot({ clip: { x: 480, y: 240, width: 800, height: 480 } }));
        list.push({ file, ms: Math.round(ms), u });
        await page.waitForTimeout(Math.max(600, dur * 1000 + 600));
      }
      (shots[id] ??= {})[side] = list;
    }
    await page.close();
  }
  // Ghép bảng ảnh: 8 cột (pha) × 2 hàng (phe)
  const sheet = await browser.newPage({ viewport: { width: PHASES * 320, height: 2 * 212 + 30 } });
  for (const id of guns) {
    const cell = (s) => `<div style="position:relative"><img style="width:320px;height:192px;display:block" src="data:image/png;base64,${readFileSync(s.file).toString('base64')}"><span style="position:absolute;left:4px;top:2px;color:#ff0;font:12px monospace;text-shadow:0 0 2px #000">u=${s.u.toFixed(3)} ${s.ms}ms</span></div>`;
    const row = (side) => `<div style="color:#fff;font:13px sans-serif;height:20px">${side === 'attack' ? 'Tấn công (thief)' : 'Phòng thủ (police)'}</div><div style="display:flex">${shots[id][side].map(cell).join('')}</div>`;
    await sheet.setContent(`<body style="margin:0;background:#222"><div style="color:#fff;font:bold 14px sans-serif;height:10px"></div>${row('attack')}${row('defend')}<div style="color:#aaa;font:12px sans-serif">${id} ${what}</div></body>`);
    const out = `${dir}/${id}_${what}.png`;
    writeFileSync(out, await sheet.screenshot({ fullPage: true }));
    console.log('->', out);
  }
} finally { await browser.close(); await server.close(); }
