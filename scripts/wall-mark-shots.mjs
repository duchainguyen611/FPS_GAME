// Vết cào của 8 quái vật và vết chém của 3 Chiến Giáp trên tường (hoặc sàn): mỗi đòn hai ô, trái là lúc vệt đang quét, phải là vết còn lại, để soi vết có đúng chiều vung không.
// node scripts/wall-mark-shots.mjs <dạng,…|all> <ảnh ra, hoặc thư mục/ để ra riêng từng dạng chỉ có vết, đã giấu tay> [tuong|san]   (ROOT: chạy trên bản khác để so trước / sau)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [who = 'all', out = 'production/qa/evidence/infection/quai-cao/vet-tuong.jpg', on = 'tuong'] = process.argv.slice(2), HERO = ['guardian', 'blade', 'thunder'];
const forms = who === 'all' ? ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy', ...HERO] : who.split(',');
const server = await createServer({ ...(process.env.ROOT ? { root: process.env.ROOT, configFile: false } : {}), server: { port: 0, watch: null, hmr: false, ws: false, fs: { strict: false } }, cacheDir: process.env.CACHE || undefined, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.setDefaultTimeout(80000); page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' }); await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0); await page.waitForTimeout(1200);
const res = await page.evaluate(async ([forms, HERO, floor, single]) => {
  const g = window.__game, m = g.inf, p = g.player, log = []; window.requestAnimationFrame = () => 0; g.adaptResolution = () => {}; g.paused = false; g.mouseLook = () => {}; m.bots.update = () => {};
  const rest = g.chars.filter((c) => c !== p), park = () => { for (const c of rest) { c.alive = true; c.pos.set(34, 0, 30); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); } };
  const as = (c, form) => { const s = m.slot(c), hero = HERO.includes(form); Object.assign(s, { role: form ? (hero ? 'hero' : 'zombie') : 'human', hero: hero ? form : null, boss: form === 'boss', turnUntil: 0, readyE: 0, readyQ: 0, activeE: 0, activeQ: 0, level: 1 }); if (form && !hero) s.cls = s.nextCls = form; c.alive = true; form ? (hero ? m.makeHero(c) : m.makeZombie(c, false)) : m.makeHuman(c); c.team = form && !hero ? 'orange' : 'blue'; m.formedAt.clear(); s.turnUntil = 0; c.drawEnd = c.nextFire = c.spawnProtectedUntil = 0; };
  // Tìm mặt tường phẳng: năm tia quanh hướng nhìn cùng chạm một mặt đứng
  const spot = { x: 0, z: -22.2, yaw: Math.PI };
  const look = (yaw, pitch) => { p.yaw = yaw; p.pitch = pitch; const w = g.wallMark(p, 14); return w && w[6] !== 'water' ? w : null; };
  p.pos.set(0, 0, -22.2);
  if (!floor) {   // lấy mặt phẳng nhất trong các mặt đứng quanh sân
    let best = null;
    for (const [x, z] of [[0, -22.2], [4, -22.2], [-4, -22.2], [0, -26], [8, -24], [0, -8], [12, -18], [-12, -18]]) for (let i = 0; i < 48; i++) {
      p.pos.set(x, 0, z); const c = look((i / 48) * Math.PI * 2, 0); if (!c || Math.abs(c[4]) > 0.1) continue;
      const l = Math.hypot(c[3], c[5]), n = [c[3] / l, c[5] / l], face = Math.atan2(n[0], n[1]), bx = c[0] + n[0] * 1.15, bz = c[2] + n[1] * 1.15; p.pos.set(bx, 0, bz);
      let bump = 0; for (const [a, b] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.45], [0, -0.45], [0.5, 0.4], [-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4]]) { const w = look(face + a, b); bump = Math.max(bump, w ? Math.abs((w[0] - c[0]) * n[0] + (w[2] - c[2]) * n[1]) : 9); }
      if (!best || bump < best.bump) best = { x: bx, z: bz, yaw: face, kind: c[6], bump };
    }
    if (!best || best.bump > 0.15) return { err: 'không thấy tường phẳng ' + JSON.stringify(best) }; Object.assign(spot, best);
  }
  const step = (dt) => { m.rules.phase = 'active'; m.rules.timeLeft = 170; park(); p.pos.set(spot.x, 0, spot.z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.yaw = spot.yaw; p.pitch = floor ? -1.4 : 0; g.render(g.advance(dt), dt); };
  const R = g.postfx.render.bind(g.postfx); let bare = false; g.postfx.render = (...a) => { if (bare) { g.viewmodel.root.visible = false; if (g.vmCreature) g.vmCreature.root.visible = false; } return R(...a); };
  const W = single ? 480 : 300, H = single ? 270 : 169, rows = [];
  as(rest[0], 'mutant'); as(rest[1], null); as(rest[2], null);
  for (const form of forms) {
    as(p, form); as(rest[0], HERO.includes(form) ? 'mutant' : 'guardian'); as(rest[1], 'mutant'); m.lastSwing.clear(); m.lastCast.clear(); m.swings.clear(); for (let i = 0; i < 26; i++) step(0.08); g.infVisuals.clearMorphs?.();
    const cells = [];
    const twice = !['blade', 'thunder'].includes(form);   // đòn thường một nhát: đánh tiếp ngay để ra nhát tay kia
    for (const move of ['trai', ...(twice ? ['trai2'] : []), 'phai', ...(HERO.includes(form) ? ['e'] : [])]) {
      const E = g.effects, kids = [...E.slashRoot.children]; for (const o of kids) o.visible = false; const s = m.slot(p); s.readyE = 0; p.nextFire = p.drawEnd = 0;
      const seen = new Set(), old = new Map(kids.map((o) => [o, o.geometry])), ok = move === 'e' ? m.skill(p, 'E') : m.attack(p, move === 'phai'), shots = []; if (!ok) log.push(`${form} ${move} không ra đòn`);
      let marks = 0, prev = 0; const grab = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const e = g.renderer.domElement, [a, b, k] = single ? [0.19, 0.17, 0.62] : [0, 0, 1]; cv.getContext('2d').drawImage(e, e.width * a, e.height * b, e.width * k, e.height * k, 0, 0, W, H); return cv; };
      for (let i = 0, n = move === 'trai' && twice ? 38 : 110; i < n; i++) {
        bare = single && i > n - 3;
        step(1 / 60); for (const o of E.slashRoot.children) if (old.get(o) !== o.geometry && !seen.has(o)) { seen.add(o); o.visible = true; } marks = seen.size;
        if (marks > prev) { prev = marks; shots.push(grab()); }
      }
      if (!marks) log.push(`${form} ${move} không để vết`);
      bare = false; cells.push([`${form} ${move} · ${marks} vết`, shots[0], shots.length > 1 ? shots.at(-1) : null, grab()]);
    }
    rows.push(cells);
  }
  if (single) return { log, spot, each: rows.map((r, j) => { const cv = document.createElement('canvas'); cv.width = r.length * W; cv.height = H; const x = cv.getContext('2d'); r.forEach((c, i) => x.drawImage(c[3], i * W, 0)); return [forms[j], cv.toDataURL('image/jpeg', 0.86)]; }) };
  const cols = Math.max(...rows.map((r) => r.length)), cv = document.createElement('canvas'); cv.width = cols * 2 * W; cv.height = rows.length * H; const x = cv.getContext('2d'); x.font = '13px sans-serif';
  rows.forEach((r, j) => r.forEach(([n, a, , z], i) => { if (a) x.drawImage(a, i * 2 * W, j * H); x.drawImage(z, (i * 2 + 1) * W, j * H); x.fillStyle = '#000a'; x.fillRect(i * 2 * W, j * H, 170, 18); x.fillStyle = '#fff'; x.fillText(n, i * 2 * W + 4, j * H + 13); }));
  return { log, spot, img: cv.toDataURL('image/jpeg', 0.88) };
}, [forms, HERO, on === 'san', out.endsWith('/')]);
if (res.err) console.log(res.err); else if (res.each) { mkdirSync(out, { recursive: true }); for (const [f, b] of res.each) writeFileSync(`${out}vet-${f}.jpg`, Buffer.from(b.split(',')[1], 'base64')); console.log(JSON.stringify(res.spot), res.log.join(' | ') || 'mọi đòn đều để vết'); } else { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, Buffer.from(res.img.split(',')[1], 'base64')); console.log(JSON.stringify(res.spot), res.log.join(' | ') || 'mọi đòn đều để vết'); }
await browser.close(); await server.close(); process.exit();
