// Chơi thật quái vật Đại Dịch bằng chuột và phím trong trình duyệt: cào một Chiến Giáp đứng yên, bật kỹ năng, thử ngoài tầm và lệch góc, rồi cầm súng bắn vào mặt / ngực / chân từng dạng. In sát thương, hiệu ứng, thời gian khung hình.
// node scripts/beast-play-check.mjs [dạng,dạng|all] [tệp ảnh ra]     (dạng Chiến Giáp thì chỉ thử bắn)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const ALL = ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy', 'guardian', 'blade', 'thunder'], HEROES = ['guardian', 'blade', 'thunder'];
const [who = 'all', out = 'production/qa/evidence/infection/quai-cao/choi_that.jpg'] = process.argv.slice(2), forms = who === 'all' ? ALL : who.split(',');
const server = await createServer({ server: { port: 0, watch: null, hmr: false, ws: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message, e.stack?.slice(0, 500))); page.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|\[vite\]|Vite server/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 500)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.addInitScript(() => { addEventListener('mousemove', (e) => { if (window.__hold) e.stopImmediatePropagation(); }, true); });   // chuột thật của máy không được xoay góc nhìn giữa bài thử
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' }); await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0); await page.waitForTimeout(1000);
await page.evaluate(() => { const g = window.__game; g.paused = false; g.inf.bots.update = () => {}; g.inf.rules.timeLeft = 0.05; });
await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
await page.evaluate(() => {
  const g = window.__game, m = g.inf, p = g.player, z = g.chars.find((c) => c !== p); window.__z = z; window.__rec = null; window.__hold = true;
  for (const c of g.chars) if (c !== p && c !== z) c.pos.set(30, 0, 30);
  /** Đặt vai: `c` thành dạng `form` (null: người thường). */
  window.__as = (c, form) => { const s = m.slot(c), hero = ['guardian', 'blade', 'thunder'].includes(form); Object.assign(s, { role: form ? (hero ? 'hero' : 'zombie') : 'human', hero: hero ? form : null, boss: form === 'boss', turnUntil: 0, readyE: 0, readyQ: 0, activeE: 0, activeQ: 0, level: 1 }); if (form && !hero) s.cls = s.nextCls = form; c.alive = true; if (!form) m.makeHuman?.(c); else hero ? m.makeHero(c) : m.makeZombie(c, false); c.team = form && !hero ? 'orange' : 'blue'; m.formedAt.clear(); s.turnUntil = 0; c.drawEnd = c.nextFire = c.spawnProtectedUntil = 0; m.rules.timeLeft = 170; };
  const loop = () => { const R = window.__rec; if (R) { const sw = m.look(p)?.swing; R.dt.push(performance.now()); R.fx = Math.max(R.fx, g.infVisuals.beasts.active + g.infVisuals.shields.active + (g.infVisuals.skills.active ?? 0)); if (R.n++ % R.every === 0 && R.pics.length < 10) { const c = document.createElement('canvas'); c.width = 384; c.height = 216; const x = c.getContext('2d'); x.drawImage(g.renderer.domElement, 0, 0, 384, 216); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText(R.name, 6, 16); R.pics.push(c); } if (sw) R.kinds.add((sw.heavy ? 'mạnh ' : 'thường ') + sw.arm); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
});
const rows = [], mouse = (b) => async () => { await page.mouse.down({ button: b }); await page.waitForTimeout(60); await page.mouse.up({ button: b }); };
/** `far`, `deg`: đặt mục tiêu cách bao xa, lệch bao nhiêu độ so với hướng nhìn. */
const act = async (name, every, go, ms, far = 1.6, deg = 0) => {
  await page.evaluate(([name, every, far, deg]) => { const g = window.__game, z = window.__z, p = g.player, a = (deg * Math.PI) / 180; p.pos.set(0, 0, -22.2); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.yaw = Math.PI; p.pitch = 0; p.nextFire = 0; z.pos.set(Math.sin(a) * far, 0, -22.2 + Math.cos(a) * far); z.prevPos.copy(z.pos); z.vel.set(0, 0, 0); z.yaw = 0; z.health = 90000; z.alive = true; window.__prog = g.renderer.info.programs.length; window.__rec = { name, n: 0, every, fx: 0, pics: [], dt: [], kinds: new Set() }; }, [name, every, far, deg]);
  await go(); await page.waitForTimeout(ms);
  const r = await page.evaluate(() => { const R = window.__rec; window.__rec = null; const s = document.createElement('canvas'); s.width = 3840; s.height = 216; const x = s.getContext('2d'); R.pics.forEach((c, i) => x.drawImage(c, i * 384, 0)); const d = R.dt.slice(1).map((t, i) => t - R.dt[i]).sort((a, b) => a - b); return { url: R.every < 90 ? s.toDataURL('image/jpeg', 0.85) : '', kinds: [...R.kinds].join('+'), dmg: 90000 - window.__z.health, fx: R.fx, mid: +d[d.length >> 1].toFixed(1), max: +d.at(-1).toFixed(1), at: R.dt.slice(1).map((t, i) => [t - R.dt[i], t - R.dt[0]]).sort((a, b) => b[0] - a[0])[0][1] | 0, prog: window.__game.renderer.info.programs.length - window.__prog }; });
  if (r.url) rows.push(r.url); return r;
};
await page.mouse.move(640, 360); await page.mouse.click(640, 360); await page.waitForTimeout(900);
for (const form of forms) {
  if (!HEROES.includes(form)) {
    await page.evaluate((form) => { window.__as(window.__z, 'guardian'); window.__as(window.__game.player, form); }, form); await page.waitForTimeout(450);
    const reach = await page.evaluate(async (f) => (await import('/src/game/infection/config.ts')).clawRange(f, false), form), T = [0.33, 0.5].map((k) => +(reach + k).toFixed(2)), L = await act(`${form} trái`, 4, async () => { await mouse('left')(); await page.waitForTimeout(form === 'boss' ? 680 : 540); await page.evaluate(() => { window.__one = 90000 - window.__z.health; }); await mouse('left')(); }, 500, T[0]), one = await page.evaluate(() => window.__one);
    const H = await act(`${form} phải`, 5, mouse('right'), form === 'boss' ? 1300 : 950, T[0]), E = await act(`${form} E`, 5, async () => { await page.keyboard.press('KeyE'); if (['healer', 'frenzy'].includes(form)) { await page.waitForTimeout(500); await mouse('left')(); } }, 800, 6);
    const near = await act('', 99, mouse('left'), 480, T[0]), out1 = await act('', 99, mouse('left'), 480, T[1]), in2 = await act('', 99, mouse('left'), 480, T[0], 49), out2 = await act('', 99, mouse('left'), 480, T[0], 62);
    console.log(`${form.padEnd(8)} trái ${one} rồi ${L.dmg - one} (${L.kinds}) · phải ${H.dmg} (${H.kinds}) · hiệu ứng: phải ${H.fx}, E ${E.fx} · cách ${T[0]} m: ${near.dmg}, ${T[1]} m: ${out1.dmg} · lệch 49° (sát mép màn hình): ${in2.dmg}, 62°: ${out2.dmg} · khung giữa/lâu nhất ms: trái ${L.mid}/${L.max}, phải ${H.mid}/${H.max}, E ${E.mid}/${E.max} (lúc ${E.at} ms) · shader mới: ${L.prog}, ${H.prog}, ${E.prog}`);
  }
  // Bắn thẳng vào điểm giữa từng hộp của dạng này, đứng cách 6 m; người bắn là Chiến Binh hoặc (khi bắn Chiến Giáp) chỉ đo vùng trúng
  const shots = await page.evaluate(async (form) => {
    const { rayAABB } = await import('/src/world/collision.ts'), { HIT_FIT } = await import('/src/game/infection/hitFit.ts'), g = window.__game, z = window.__z, res = {}; window.__as(z, form); z.yaw = 0.6; z.pos.set(0, 0, -16); z.vel.set(0, 0, 0); z.crouchAmt = 0;
    const F = HIT_FIT[form], M = g.models.get(z.id); g.paused = false; await new Promise((r) => setTimeout(r, 250)); M.root.updateMatrixWorld(true);
    // Vị trí thật của xương đầu trên màn hình lúc này, từ 4 phía
    let head = null; M.root.traverse((o) => { if (!head && o.isSkinnedMesh) { const i = o.skeleton.bones.findIndex((b) => /Head/.test(b.name)); if (i >= 0) head = o.skeleton.bones[i]; } }); const h = z.pos.clone(); if (head) head.getWorldPosition(h);
    const face = h.clone(); face.y = Math.min(Math.max(h.y + 0.08, z.pos.y + F.head[0] + 0.04), z.pos.y + F.head[1] - 0.04);
    let ok = 0; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, o = { x: face.x + Math.sin(a) * 6, y: face.y, z: face.z + Math.cos(a) * 6 }, d = { x: -Math.sin(a), y: 0, z: -Math.cos(a) }; let t = 99, q = ''; for (const b of z.hitboxes()) { const k = rayAABB(o, d, b.box, 99); if (k >= 0 && k < t) { t = k; q = b.group; } } if (q === 'head') ok++; }
    res.head = `${ok}/16`; res.bone = +(h.y - z.pos.y).toFixed(2); res.box = F.head.join('–'); return res;
  }, form);
  console.log(`${form.padEnd(8)} bắn vào đầu mô hình từ 16 hướng: trúng đầu ${shots.head} · xương đầu cao ${shots.bone} m, hộp đầu ${shots.box} m`);
}
await page.waitForTimeout(1200);
console.log('hiệu ứng còn lại sau khi nghỉ:', await page.evaluate(() => window.__game.infVisuals.beasts.active));
if (rows.length) { const b = await page.evaluate(async (rows) => { const s = document.createElement('canvas'); s.width = 3840; s.height = 216 * rows.length; const x = s.getContext('2d'); for (const [i, u] of rows.entries()) { const im = new Image(); im.src = u; await im.decode(); x.drawImage(im, 0, i * 216); } return s.toDataURL('image/jpeg', 0.8); }, rows); mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, Buffer.from(b.split(',')[1], 'base64')); }
await browser.close(); await server.close(); process.exit();
