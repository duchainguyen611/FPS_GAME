// Bắn một viên thật qua hai đối thủ đứng thẳng hàng, chụp dòng hạ gục có icon bắn xiên; đếm tiếng bấm nút ở sảnh. node scripts/pierce-icon-shot.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/ban-xien'; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', (e) => console.log('LỖI', e.message));
await p.addInitScript(() => { localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0.3 })); window.__n = 0; for (const C of [AudioBufferSourceNode, OscillatorNode]) { const o = C.prototype.start; C.prototype.start = function (...a) { window.__n++; return o.apply(this, a); }; } });
await p.goto((process.env.URL ?? 'http://localhost:5318/') + 'play/'); await p.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'));
const n = () => p.evaluate(() => window.__n); const a = await n(); await p.waitForTimeout(1500); const idle = await n(); await p.click('#tab-fun'); await p.waitForTimeout(200); const c = await n();
console.log(`tiếng ở sảnh: đứng yên +${idle - a}, bấm một nút +${c - idle}`);
await p.evaluate(() => document.getElementById('deathmatch').click()); await p.waitForTimeout(500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running); await p.waitForTimeout(1000);
const r = await p.evaluate(() => {
  const g = window.__game, me = g.player, [x, y] = g.chars.filter((c) => c !== me), log = [], kill = g.hud.kill.bind(g.hud);
  g.hud.kill = (...a) => { log.push([a[1].name, a[6]]); kill(...a); };
  // Tìm hướng thoáng quanh người chơi, xếp hai đối thủ thẳng hàng ở 3 m và 5 m rồi bắn đạn thật
  const eye = me.pos.clone(); eye.y += 1.2;
  for (let k = 0; k < 16 && log.length < 2; k++) {
    const a = (k / 16) * Math.PI * 2, d = me.pos.clone().set(Math.sin(a), 0, Math.cos(a));
    [x, y].forEach((f, i) => { f.pos.copy(me.pos).addScaledVector(d, 3 + 2 * i); f.health = i ? 5 : 100; f.armor = 0; f.alive = true; f.spawnProtectedUntil = 0; });
    for (let n = 0; n < 6 && x.alive && y.alive; n++) { x.health = y.health = 5; g.traceShot(me, { ...(me.slots.primary ?? me.slots.secondary).def, damage: 100, penetration: 3 }, eye.clone(), d.clone(), false, { imp: [], blood: [], pen: [] }); }
  }
  return log;
});
console.log('bắn thật:', JSON.stringify(r), r.some((k) => k[1] === 'body') ? 'ĐẠT có bắn xiên' : 'HỎNG');
await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/dong_ha_guc.png`, clip: { x: 1000, y: 0, width: 600, height: 300 } }); await b.close();
