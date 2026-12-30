// Yêu cầu 2026-12-25: 5 giây đầu bấm B đổi súng, hạng Tab không bằng nhau, đạn xiên hai người, chém lưng chết ngay,
// không vết dao dưới nước, vết cào trên tường, vỏ đạn mất khi chết / hoá quái vật.
// Chạy: node scripts/job-b-check.mjs [gg dm tdm nuoc inf online] → ảnh ở production/qa/evidence/job-b-2026-12-25/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.env.OUT ?? 'production/qa/evidence/job-b-2026-12-25';
mkdirSync(dir, { recursive: true });
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['gg', 'dm', 'tdm', 'nuoc', 'inf', 'online'];
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
}
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
async function open() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => { fails++; console.log('LỖI TRANG', e.stack?.slice(0, 500)); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  return page;
}
async function solo(btn) {
  const page = await open();
  await page.click('#tab-fun'); await page.click(btn); await page.waitForTimeout(500); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0 && window.__game.time > 0, null, { timeout: 180000 });
  return page;
}
const shot = (p, n) => p.screenshot({ path: `${dir}/${n}.png` });
const until = (page, fn, arg, ms = 10000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const pickerOpen = () => !document.querySelector('#gg-hud .gg-picker').classList.contains('hidden');

/** 5 giây đầu: B mở bảng, chọn là đổi ngay; ai cũng đứng yên, không bắn, không ném được. */
async function countdown(page, name) {
  const s0 = await page.evaluate(() => { const g = window.__game; window.__p0 = g.chars.map((c) => [c.pos.x, c.pos.z]); window.__nades = g.player.grenades.length; return { ph: g.match.phase, left: g.match.timeLeft }; });
  ok(s0.ph === 'freeze' && s0.left > 3, `${name}: vào trận đang đếm ngược, còn ${s0.left.toFixed(1)} giây`);
  await page.keyboard.down('KeyW');
  const gun = () => page.evaluate(() => window.__game.player.weapon.def.id);
  const before = await gun();
  await page.keyboard.press('KeyB'); await page.waitForTimeout(250);
  if (name === 'Tử chiến') {
    ok(await page.evaluate(() => window.__game.buyMenu.open), `${name}: B mở cửa hàng`);
    await shot(page, 'dm_dem_nguoc_B');
    await page.evaluate(() => window.__game.buy?.(window.__game.player, 'ak47'));
    await page.keyboard.press('KeyB');
  } else {
    ok(await page.evaluate(pickerOpen), `${name}: còn sống bấm B mở bảng đổi súng`);
    await shot(page, `${name === 'Vua súng' ? 'gg' : 'tdm'}_dem_nguoc_B`);
    await page.keyboard.press('Digit3'); await page.waitForTimeout(200);
    const after = await gun();
    ok(after !== before && !(await page.evaluate(pickerOpen)), `${name}: phím 3 đổi ngay ${before} → ${after}, bảng đóng`);
    ok(await page.evaluate(() => window.__game.player.grenades.length === window.__nades), `${name}: đổi súng không mất lựu`);
  }
  // Ép bắn, chém, rút chốt lựu trong lúc đếm
  const t = await page.evaluate(() => { const g = window.__game, p = g.player, a = p.weapon.mag; p.drawEnd = p.nextFire = 0; p.semiReady = true; g.tryFire(p, true); for (const b of g.bots) { b.c.drawEnd = b.c.nextFire = 0; g.tryFire(b.c, true); } return { ph: g.match.phase, same: p.weapon.mag === a, shots: g.sounds.filter((x) => x.kind === 'shot').length, left: g.match.timeLeft }; });
  ok(t.ph === 'freeze' && t.same && t.shots === 0, `${name}: đang đếm thì người và bot không bắn được (còn ${t.left.toFixed(1)} giây)`);
  const moved = () => page.evaluate(() => { const g = window.__game; return Math.max(...g.chars.map((c, i) => Math.hypot(c.pos.x - window.__p0[i][0], c.pos.z - window.__p0[i][1]))); });
  if (await until(page, () => window.__game.match.timeLeft < 0.4 || window.__game.match.phase === 'live')) ok(await moved() < 0.05, `${name}: tới cuối đếm ngược không ai nhúc nhích (${(await moved()).toFixed(3)} m, đang giữ W)`);
  await until(page, () => window.__game.match.phase === 'live');
  await page.waitForTimeout(1200);
  ok(await moved() > 0.5, `${name}: hết 5 giây thì chạy được`);
  await page.keyboard.up('KeyW');
  if (name !== 'Tử chiến') {
    await page.evaluate(() => { const p = window.__game.player; p.spawnProtectedUntil = 1e9; });
    await page.keyboard.press('KeyB'); await page.waitForTimeout(200);
    ok(!(await page.evaluate(pickerOpen)), `${name}: vào trận rồi, còn sống bấm B không mở bảng nữa`);
  }
}
/** Tab: số mạng → chết ít → sát thương → bốc thăm; hạng liền mạch. */
async function tab(page, name, file) {
  await page.evaluate(() => { const g = window.__game; g.bots.length = 0; g.player.spawnProtectedUntil = 1e9; g.chars.forEach((c, i) => { c.kills = i < 6 ? 5 : i % 4; c.deaths = i < 3 ? 2 : 3; c.damageDealt = i < 2 ? 700 : 400; c.headshots = 0; }); });
  // Giữ Tab thẳng trong bộ phím của game: phím thật làm trình duyệt chuyển tiêu điểm khi chưa khoá chuột
  await page.evaluate(() => { const i = window.__game.input, old = i.isDown.bind(i); i.isDown = (k) => k === 'Tab' || old(k); });
  await page.waitForTimeout(600);
  await shot(page, file);
  const tables = await page.evaluate(() => [...document.querySelectorAll('#scoreboard')].filter((t) => t.offsetParent).flatMap((t) => { const cols = [...t.querySelectorAll('.bl')].map((c) => [...c.querySelectorAll('.br[data-id]')].map((r) => ({ hang: +r.querySelector('.rk').textContent, ha: +r.querySelector('.num.k').textContent, chet: +r.querySelectorAll('.num')[1].textContent, st: r.querySelector('.dg') ? +r.querySelector('.dg').textContent.replace(/\./g, '') : null }))); return cols[1]?.[0]?.hang === 1 ? cols : [cols.flat()]; }));
  await page.evaluate(() => { delete window.__game.input.isDown; });
  for (const rows of tables) {
    const k = rows.map((r) => [r.ha, -r.chet, r.st ?? 0]);
    ok(rows.length >= 8 && rows.every((r, i) => r.hang === i + 1), `${name}: ${rows.length} người, hạng 1…${rows.length} không trùng`);
    ok(k.every((v, i) => !i || (k[i - 1][0] - v[0] || k[i - 1][1] - v[1] || k[i - 1][2] - v[2]) >= 0), `${name}: đúng thứ tự mạng → chết ít → sát thương`);
  }
  ok(tables.length > 0, `${name}: đọc được bảng Tab`);
}
/** Trong trận thật: dựng hai địch thẳng hàng, một phát AWP; và chém lưng. */
async function pierce(page) {
  const r = await page.evaluate(async () => {
    const g = window.__game, p = g.player, foes = g.chars.filter((c) => c !== p && c.team !== p.team).slice(0, 3), { newWeapon } = await import('/src/game/character.ts'), { lineOfSight } = await import('/src/world/collision.ts');
    g.bots.length = 0;
    // Hướng thoáng nhất quanh người chơi
    const eye = p.eye(p.pos.clone()); let yaw = 0;
    for (let a = 0; a < 6.28; a += 0.1) if (lineOfSight(g.boxes, eye, { x: eye.x - Math.sin(a) * 9, y: eye.y - 0.4, z: eye.z - Math.cos(a) * 9 })) { yaw = a; break; }
    p.yaw = yaw; p.pitch = -0.05;
    foes.forEach((f, i) => { const d = i < 2 ? 4 + i * 1.6 : 60; f.alive = true; f.health = 100; f.armor = 100; f.helmet = true; f.spawnProtectedUntil = 0; f.pos.set(p.pos.x - Math.sin(yaw) * d, p.pos.y, p.pos.z - Math.cos(yaw) * d); f.prevPos.copy(f.pos); f.yaw = yaw; });
    window.__foes = foes; window.__yaw = yaw;
    p.slots.primary = newWeapon('awp'); g.switchWeapon(p, 'primary'); p.drawEnd = p.nextFire = 0; p.scope = 1; p.recoil = 0; p.vel.set(0, 0, 0); p.onGround = true;
    return p.weapon.def.id;
  });
  await page.waitForTimeout(500); await shot(page, 'dm_xien_truoc');
  const k = await page.evaluate(() => { const g = window.__game, p = g.player, [a, b] = window.__foes; p.yaw = window.__yaw; p.pitch = -0.05; for (const f of [a, b]) { f.spawnProtectedUntil = 0; f.health = 100; } p.drawEnd = p.nextFire = 0; p.semiReady = true; g.tryFire(p, true); return [a.alive, b.alive, g.time]; });
  await page.waitForTimeout(350); await shot(page, 'dm_xien_sau');
  ok(!k[0] && !k[1], `một phát AWP hạ cả hai người đứng cùng hàng (${r})`);
  const b = await page.evaluate(() => { const g = window.__game, p = g.player, f = window.__foes[2]; f.alive = true; f.health = 100; f.armor = 100; f.helmet = true; f.pos.set(p.pos.x - Math.sin(p.yaw) * 1.1, p.pos.y, p.pos.z - Math.cos(p.yaw) * 1.1); f.yaw = p.yaw; f.spawnProtectedUntil = 0; g.switchWeapon(p, 'knife'); p.scope = 0; p.drawEnd = p.nextFire = 0; p.semiReady = true; g.tryFire(p, true); return f.alive; });
  await page.waitForTimeout(200); await shot(page, 'dm_chem_lung');
  ok(!b, 'một nhát chém thường sau lưng hạ người đủ máu, đủ giáp');
}

const jobs = {
  async gg() { const p = await solo('#gungame'); await countdown(p, 'Vua súng'); await tab(p, 'Vua súng', 'gg_tab'); await p.context().close(); },
  async dm() { const p = await solo('#deathmatch'); await countdown(p, 'Tử chiến'); await tab(p, 'Tử chiến', 'dm_tab'); await pierce(p); await p.context().close(); },
  async tdm() { const p = await solo('#teamdeathmatch'); await countdown(p, 'Đấu đội'); await tab(p, 'Đấu đội', 'tdm_tab'); await p.context().close(); },
  /** Mỗi map có nước: đứng ở các chỗ lội / mép nước, chém xuống. */
  async nuoc() {
    const p = await open();
    for (const map of ['hue', 'ha_noi', 'sai_gon', 'da_nang']) {
      const r = await p.evaluate(async (map) => {
        const g = window.__game, { supportBelow } = await import('/src/world/collision.ts');
        g.startDeathmatch(map); document.querySelectorAll('#hub, .hub, #menu').forEach((e) => { e.style.display = 'none'; });
        for (let i = 0; i < 100 && !(g.effects.surfaces && g.running); i++) await new Promise((d) => setTimeout(d, 200));
        g.bots.length = 0;
        const c = g.player, V = c.pos.constructor, w = g.water, out = { map, water: w.present, n: 0, old: 0, bad: 0, splash: 0, at: null };
        for (const b of w.boxes ?? []) for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
          const x = b.min.x + ((i + 0.5) / 14) * (b.max.x - b.min.x), z = b.min.z + ((j + 0.5) / 14) * (b.max.z - b.min.z), top = w.hitDistance(new V(x, b.max.y + 0.5, z), new V(0, -1, 0), 3);
          if (top === null) continue;
          const wy = b.max.y + 0.5 - top, y = supportBelow(g.boxes, x, wy + 1, z, 0.3, 6), floor = Number.isFinite(y) ? y : 0;
          if (wy - floor > 1.5 || floor > wy + 0.6) continue;
          c.pos.set(x, floor, z); c.crouchAmt = 0;
          for (const pitch of [-1.4, -1, -0.6]) for (const yaw of [0, 1.6, 3.1, 4.7]) {
            c.pitch = pitch; c.yaw = yaw; out.n++;
            const eye = c.eye(new V()), dir = new V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), h = g.effects.surfaces.along(eye, dir, 1.9, new V());
            const under = h != null && w.hitDistance(eye.clone().addScaledVector(dir, h).setY(eye.y + dir.y * h + 2.5), new V(0, -1, 0), 2.5) !== null;
            if (under) { out.old++; out.at ??= [x, floor, z, yaw, pitch]; }
            const m = g.wallMark(c, 1.9);
            if (m?.[6] === 'water') out.splash++;
            // Dò cả quanh điểm chạm: mặt nước có thể dừng cách vách một khe nhỏ
            else if (m && [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([dx, dz]) => w.hitDistance(new V(m[0] + dx, m[1] + 2.5, m[2] + dz), new V(0, -1, 0), dx || dz ? 2.49 : 2.52) !== null)) { out.bad++; out.badAt ??= m.map((q) => typeof q === 'number' ? +q.toFixed(2) : q); }
          }
        }
        return out;
      }, map);
      ok(r.bad === 0, `${map}: ${r.n} nhát thử ở chỗ có nước, trước đây ${r.old} nhát để vết dưới nước, nay ${r.bad}${r.badAt ? ` (vd ${r.badAt})` : ''}; toé nước ${r.splash}${r.water ? '' : ' (map không có mặt nước)'}`);
      if (r.at) {
        await p.evaluate(([x, y, z, yaw]) => { const g = window.__game, c = g.player; c.pos.set(x, y, z); c.prevPos.copy(c.pos); c.yaw = yaw; c.pitch = -1; c.spawnProtectedUntil = 1e9; }, r.at);
        await p.waitForTimeout(6000);
        await p.evaluate(() => { const g = window.__game, c = g.player; g.effects.clearDecals(); g.switchWeapon(c, 'knife'); c.pitch = -1; for (let i = 0; i < 6; i++) { c.yaw += 0.25; c.drawEnd = c.nextFire = 0; g.tryFire(c, true); } });
        await p.waitForTimeout(120); await shot(p, `nuoc_${map}`);
      }
    }
    await p.context().close();
  },
  async inf() {
    const p = await solo('#infection');
    // Đang là người, bắn liên tiếp rồi hoá quái vật: vỏ đạn phải mất
    const shells = () => p.evaluate(() => { const g = window.__game; let n = 0; g.vmCamera.getObjectByName('ShellEject').children.forEach((m) => { for (let i = 0; i < m.count; i++) if (Math.hypot(m.instanceMatrix.array[i * 16], m.instanceMatrix.array[i * 16 + 1], m.instanceMatrix.array[i * 16 + 2]) > 1e-4) n++; }); return n; });
    await p.evaluate(() => { const g = window.__game, r = g.inf.rules; g.inf.bots.update = () => {}; g.inf.equip(g.player, 'ak47'); r.get(g.player.id).startedZombie = 99; r.timeLeft = 0.1; });
    await until(p, () => window.__game.inf.rules.phase === 'active'); await p.waitForTimeout(700);
    await p.evaluate(async () => { const g = window.__game, c = g.player; g.switchWeapon(c, 'primary'); for (let i = 0; i < 6; i++) { c.drawEnd = c.nextFire = 0; g.tryFire(c, true); await new Promise((d) => setTimeout(d, 40)); } });
    const n0 = await shells(); await shot(p, 'vo_dan_dang_ban');
    await p.evaluate(() => { const g = window.__game, r = g.inf.rules; for (const x of r.all()) if (x.role === 'zombie') x.turnUntil = 0; const z = g.chars.find((c) => g.inf.isZombie(c)).id; r.claw(z, g.player.id); r.claw(z, g.player.id); g.inf.flush(); });
    await p.waitForTimeout(150);
    const n1 = await shells(); await shot(p, 'vo_dan_hoa_quai_vat');
    ok(n0 > 0 && n1 === 0, `hoá quái vật: vỏ đạn đang bay ${n0} → ${n1}`);
    // Cào tường gần nhất
    const at = await p.evaluate(async () => {
      const g = window.__game, c = g.player, m = g.inf; m.rules.chooseClass(c.id, 'mutant'); m.rules.get(c.id).turnUntil = 0;
      for (let i = 0; i < 20; i++) await new Promise((d) => requestAnimationFrame(d));
      // Tìm chỗ đứng sát tường: đi quanh các điểm trên lưới, nhìn vuông góc mặt tường, không ai ở gần
      const pts = (await import('/src/game/deathmatchSpawns.ts')).deathmatchSpawns(g.map, g.nav);
      let best = null;
      for (const q of pts) {
        if (g.chars.some((o) => o !== c && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < 6)) continue;
        c.pos.set(q.x, q.y ?? 0, q.z);
        for (let a = 0; a < 6.28; a += 0.4) {
          c.yaw = a; c.pitch = 0; const w = g.wallMark(c, 3.5);
          if (!w || w[6] !== 'wall' || Math.abs(w[4]) > 0.05 || -Math.sin(a) * w[3] - Math.cos(a) * w[5] > -0.95) continue;
          if ([-0.4, 0.4].every((k) => { c.yaw = a + k; return g.wallMark(c, 4.5)?.[6] === 'wall'; })) { const l = Math.hypot(w[0] - q.x, w[2] - q.z), go = l - 1.3; best = { q: { x: q.x - Math.sin(a) * go, y: q.y, z: q.z - Math.cos(a) * go }, a, l }; break; }
        }
        if (best) break;
      }
      if (!best) return null;
      c.pos.set(best.q.x, best.q.y ?? 0, best.q.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = best.a - 0.35; c.pitch = 0;
      window.__claw = 0; const old = g.effects.claw.bind(g.effects); g.effects.claw = (...q) => { window.__claw++; old(...q); };
      return best.l;
    });
    for (const heavy of [false, false, true]) { await p.evaluate((h) => { const g = window.__game, c = g.player; c.nextFire = c.drawEnd = 0; c.yaw += 0.18; g.inf.attack(c, h); }, heavy); await p.waitForTimeout(900); }
    const made = await p.evaluate(() => ({ calls: window.__claw, mesh: window.__game.effects.slashes.length }));
    await p.evaluate(() => { window.__game.player.yaw -= 0.18; }); await shot(p, 'vet_cao_tuong');
    ok(made.calls === 3 && made.mesh === 3, `cào tường 3 nhát → ${made.calls} vết, ${made.mesh} hình trên tường (tường cách ${at?.toFixed(1)} m)`);
    await p.context().close();
    // Chết khi đang bắn (Tử chiến)
    const q = await solo('#deathmatch');
    await until(q, () => window.__game.match.phase === 'live');
    await q.evaluate(async () => { const g = window.__game, c = g.player; g.bots.length = 0; for (let i = 0; i < 5; i++) { c.drawEnd = c.nextFire = 0; c.semiReady = true; g.tryFire(c, true); await new Promise((d) => setTimeout(d, 40)); } const k = g.chars.find((x) => x !== c && x.alive); c.spawnProtectedUntil = 0; g.applyDamage(k, c, k.weapon.def, 999, 1, 'chest', 5); });
    await q.waitForTimeout(120);
    const n2 = await q.evaluate(() => { let n = 0; window.__game.vmCamera.getObjectByName('ShellEject').children.forEach((m) => { for (let i = 0; i < m.count; i++) if (Math.abs(m.instanceMatrix.array[i * 16]) + Math.abs(m.instanceMatrix.array[i * 16 + 1]) > 1e-4) n++; }); return n; });
    await shot(q, 'vo_dan_khi_chet');
    ok(n2 === 0, `chết lúc đang bắn: còn ${n2} vỏ đạn trên màn hình`);
    await q.context().close();
  },
  /** Hai máy: khách đổi súng trong 5 giây đầu, đứng yên tới hết đếm, thứ tự Tab giống nhau. */
  async online() {
    for (const mode of ['tdm', 'gg']) {
      const enter = async (name) => { const p = await open(); await p.click('#open-online'); await p.fill('#on-name', name); return p; };
      const host = await enter('Chủ'); await host.click('#on-create');
      if (!(await until(host, () => document.getElementById('on-code-v')?.textContent?.length >= 5, null, 30000))) { ok(false, `online ${mode}: không tạo được phòng (mạng?)`); return; }
      const guest = await enter('Khách'); await guest.fill('#on-code', await host.textContent('#on-code-v')); await guest.click('#on-join');
      ok(await until(host, () => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2, null, 30000), `online ${mode}: hai người trong phòng`); await guest.waitForTimeout(3000);
      await host.click(`#on-modeseg button[data-v="${mode}"]`); await host.waitForTimeout(400); await host.click('#on-go');
      ok(await until(guest, () => window.__game.running && window.__game.chars.length === 16 && window.__game.match.phase === 'freeze', null, 120000), `online ${mode}: khách vào trận còn đang đếm ngược`);
      const pos0 = await guest.evaluate(() => window.__game.player.pos.toArray()), left = await guest.evaluate(() => window.__game.match.timeLeft);
      await guest.keyboard.down('KeyW'); await guest.keyboard.press('KeyB'); await guest.waitForTimeout(150); await guest.keyboard.press('Digit2');
      const id = mode === 'tdm' ? 'glock18' : 'm4a1s';
      ok(await until(host, (id) => window.__game.match.phase === 'freeze' && window.__game.chars.find((c) => c.name === 'Khách').weapon.def.id === id, id, 4000), `online ${mode}: khách bấm B, 2 khi còn ${left.toFixed(1)} giây → chủ phòng đổi sang ${id}`);
      await shot(guest, `online_${mode}_khach`);
      const still = await guest.evaluate((a) => { const g = window.__game, p = g.player.pos; return [g.match.phase, Math.hypot(p.x - a[0], p.z - a[2])]; }, pos0);
      ok(still[0] === 'freeze' && still[1] < 0.05, `online ${mode}: khách giữ W lúc đếm vẫn đứng yên (${still[1].toFixed(3)} m)`);
      await until(guest, () => window.__game.match.phase === 'live'); await guest.waitForTimeout(900);
      ok(await guest.evaluate((a) => Math.hypot(window.__game.player.pos.x - a[0], window.__game.player.pos.z - a[2]) > 0.5, pos0), `online ${mode}: hết đếm khách chạy được`);
      await guest.keyboard.up('KeyW');
      await host.evaluate(() => { const g = window.__game; g.bots.length = 0; for (const c of g.chars) { c.kills = 3; c.deaths = 1; c.damageDealt = 250; } });
      await guest.waitForTimeout(700);
      const order = (p) => p.evaluate(async () => { const { deathmatchStandings } = await import('/src/game/match.ts'), g = window.__game; return deathmatchStandings(g.chars, g.match.tieSeed).map((x) => x.player.name).join(' > '); });
      const [a, b] = [await order(host), await order(guest)];
      ok(a === b, `online ${mode}: 16 người bằng nhau hết, hai máy bốc thăm ra cùng thứ tự${a === b ? '' : `\n${a}\n${b}`}`);
      await host.context().close(); await guest.context().close();
    }
  },
};
try { for (const j of want) { console.log(`— ${j}`); try { await jobs[j](); } catch (e) { fails++; console.log('HỎNG', j, e.message.slice(0, 400)); } } } finally { await browser.close(); await server.close(); }
console.log(fails ? `${fails} mục hỏng` : 'Tất cả đạt');
process.exit(fails ? 1 : 0);
