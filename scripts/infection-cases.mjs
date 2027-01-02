// Đại Dịch V4.1.1 mục 8: các ca cần logic game thật (va chạm, tốc độ, bom, đỡ, gạt, đội hình mạng). Không vẽ hình, chạy dưới một phút.
// Các ca chỉ thuộc luật thuần nằm ở tests/infection.test.ts. Chạy: node scripts/infection-cases.mjs
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; } catch { /* thử tiếp */ }
}
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('console', (m) => { if (m.type() === 'log') console.log(m.text()); });
page.on('pageerror', (e) => console.log('LỖI', e.stack));
await page.route('**/src/main.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: `
  import { Game, DEFAULT_SETTINGS } from './game/game.ts';
  import { Audio3D } from './audio/audio.ts';
  import * as cfg from './game/infection/config.ts';
  import { WEAPONS } from './game/weapons.ts';
  window.__cfg = cfg; window.__W = WEAPONS;
  Game.prototype.frame = Game.prototype.prewarm = () => {};
  Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
  Audio3D.prototype.ensure = () => {};
  window.__game = new Game(document.getElementById('game'), { ...DEFAULT_SETTINGS });` }));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
page.setDefaultTimeout(0);
const out = await page.evaluate(() => {
  let seed = 7; Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = window.__game, cfg = window.__cfg, W = window.__W, res = [], DT = 1 / 60, V = cfg.HUMAN_SPEED;
  const ok = (id, pass, text) => res.push({ id, pass: !!pass, text });
  g.presentRoundStart = g.presentInfection = () => {};
  /** Chỗ trống rộng nhất trên mặt sân: mọi ô trong khung đều đứng được, không có gì cản. */
  let spot = null;
  const open = () => {
    if (spot) return spot;
    let best = -1;
    for (let x = -28; x <= 28; x += 1) for (let z = -28; z <= 28; z += 1) {
      let k = 0;
      const free = (hx, hz) => { for (let i = -hx; i <= hx; i += 0.5) for (let j = -hz; j <= hz; j += 0.5) if (g.boxes.some((b) => x + i > b.minX - 0.45 && x + i < b.maxX + 0.45 && z + j > b.minZ - 0.45 && z + j < b.maxZ + 0.45 && b.maxY > 0.05 && b.minY < 3)) return false; return true; };
      while (k < 14 && free(k + 1, Math.min(4, k + 1))) k++;
      if (k > best) { best = k; spot = { x, z }; }
    }
    console.log(`sân thử (${spot.x}, ${spot.z}) nửa rộng ${best}`);
    return (spot = { ...spot, half: best });
  };
  /** Trận mới, bot đứng yên; trả về các tiện ích đặt tình huống ở sân trống. */
  const fresh = () => {
    g.startInfection(); g.humans = []; g.player.human = g.player.isPlayer = false; g.running = false;
    const m = g.inf, r = m.rules; m.bots.update = () => {};
    r.timeLeft = DT / 2; g.tick(DT);
    for (const s of r.all()) s.turnUntil = 0;
    const O = open();
    let far = 0;
    for (const c of g.chars) { c.pos.set(-34 + (far % 8) * 1.2, 0, 26 + Math.floor(far / 8) * 1.2); far++; c.vel.set(0, 0, 0); c.spawnProtectedUntil = c.nextFire = c.drawEnd = 0; c.prevPos.copy(c.pos); }
    const drive = new Map();
    const run = (sec, f) => { for (let i = 0; i < Math.round(sec / DT); i++) { for (const c of g.chars) if (c.alive) { const d = drive.get(c.id); c.move(d?.x ?? 0, d?.z ?? 0, !!d?.jump, DT, g.boxes); } f?.(i * DT); g.tick(DT); } };
    const put = (c, x, z, yaw = 0, y = 0) => { c.pos.set(O.x + x, y, O.z + z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = yaw; c.pitch = 0; };
    const role = (k) => g.chars.filter((c) => m.role(c) === k), boss = () => g.chars.find((c) => m.slot(c).boss);
    const thin = (n) => { /* M9: con vừa phá huyết thanh chưa cào lây được ngay, nên hai con cào */ const [z, z2] = r.all().filter((s) => s.role === 'zombie' && !r.turning(s.id)).map((s) => s.id); for (const s of r.all().filter((x) => x.role === 'human').slice(n)) { r.claw(z, s.id); r.claw(z2, s.id); } for (const s of r.all()) s.turnUntil = 0; g.tick(DT); for (const s of r.all()) s.turnUntil = 0; };
    const hero = (c, id) => { m.request(c, 'hero', id); g.tick(DT); g.tick(DT); };
    return { m, r, run, put, drive, role, boss, thin, hero };
  };
  const cls = (s, c, id) => { s.m.slot(c).cls = s.m.slot(c).nextCls = id; c.health = s.m.maxHp(c); };
  const safe = (id, f) => { try { f(); } catch (e) { ok(id, false, 'lỗi: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } };

  safe('01', () => {   // dùng E được ở cấp 1, mỗi lần dùng đúng một hiệu ứng, đủ 8 chủng
    const bad = [];
    for (const id of Object.keys(cfg.ZOMBIES)) { const s = fresh(), c = id === 'boss' ? s.boss() : s.role('zombie').find((x) => !s.m.slot(x).boss); if (id !== 'boss') cls(s, c, id); s.put(c, 0, 0); let n = 0; s.m.onFx = (_c, fx) => { if (fx.k === 'skill') n++; }; const a = s.m.skill(c, 'E'), b = s.m.skill(c, 'E'); s.run(0.3); if (!a || b || n !== 1) bad.push(`${id}:${a},${b},${n}`); }
    ok('01', !bad.length, `8 chủng dùng E ở cấp 1, một hiệu ứng mỗi lần ${bad.join(' ')}`);
  });
  safe('02', () => {
    const s = fresh(), z = s.role('zombie').find((c) => !s.m.slot(c).boss), h = s.role('human')[0]; cls(s, z, 'armored');
    s.put(z, -10, 0, -Math.PI / 2); s.put(h, -2, 0, -Math.PI / 2); g.switchWeapon(h, 'knife');
    s.drive.set(z.id, { x: 1, z: 0 }); s.drive.set(h.id, { x: 1, z: 0 });
    const d0 = h.pos.x - z.pos.x; s.run(0.9); const v0 = z.hSpeed(), c0 = s.m.chasing(z); s.run(0.5); const v1 = z.hSpeed(), vh = h.hSpeed(), c1 = s.m.chasing(z), d1 = h.pos.x - z.pos.x;
    const f = cfg.CHASE.tiers[0].floor * V;
    ok('02', !c0 && c1 && v0 >= cfg.CHASE.floor * V - 0.1 && Math.abs(v1 - f) < 0.15 && d1 < d0 && v1 > vh, `trước 1 s ${v0.toFixed(2)} m/s, sau ${v1.toFixed(2)} (sàn ${f.toFixed(2)}), người ${vh.toFixed(2)}, khoảng cách ${d0.toFixed(1)}→${d1.toFixed(1)} m`);
    s.drive.set(z.id, { x: -1, z: 0 }); s.run(0.6); ok('02b', !s.m.chasing(z), 'quay lưng quá 0,4 giây: hết bám');
  });
  safe('03', () => {
    const one = (inf, shield) => { const s = fresh(), z = s.boss(), h = s.role('human')[0]; s.r.infectedCount = inf; s.put(z, 0, 0); s.put(h, 5, 0); if (shield) s.m.skill(z, 'E'); const hp = z.health; g.applyDamage(h, z, W.ak47, 100, 1, 'chest', 5); return (hp - z.health) / s.r.gunBuff / cfg.INFECTION.gunVsZombie; };
    const a = [0, 1, 3].map((i) => one(i)), b = one(0, true);
    ok('03', a.every((x, i) => Math.abs(x / a[2] - cfg.CHASE.tiers[i].gun) < 0.02) , `viên 100 còn ${a.map((x) => x.toFixed(1)).join(' / ')} khi đã nhiễm 0/1/3; thêm khiên ${b.toFixed(1)}`);
    ok('03b', Math.abs(b / a[2] - Math.min(cfg.CHASE.tiers[0].gun, cfg.ZOMBIES.boss.mods.gun)) < 0.02, 'khiên không nhân đôi với kháng đầu vòng');
    const s = fresh(), z = s.boss(); s.put(z, -3.5, 0); const x0 = z.pos.x; s.drive.set(z.id, { x: 1, z: 0 });
    const hs = s.role('human'); hs.forEach((h, i) => s.put(h, 3.8, -3 + i * 0.5)); z.health = 1e6;
    s.run(2, (t) => { if (Math.round(t * 60) % 6 === 0) for (const h of hs) g.applyDamage(h, z, W.ak47, 30, 1, 'chest', 10); });
    ok('03c', z.pos.x - x0 < 0, `13 khẩu bắn dồn 2 giây phải đẩy lùi Quái Trùm: đi ${(z.pos.x - x0).toFixed(1)} m (âm là lùi)`);
  });
  safe('04', () => {
    const s = fresh(), z = s.boss(), h = s.role('human')[0]; s.put(z, 0, 0); s.put(h, 0, -1.2); s.m.attack(z, true); s.run(1);
    const a = [s.m.role(h), s.m.slot(h).serum];
    const t = fresh(), two = t.role('zombie').filter((c) => !t.m.slot(c).boss), v = t.role('human')[0], n0 = t.r.infectedCount; t.put(two[0], -0.8, 0); t.put(two[1], 0.8, 0); t.put(v, 0, -1);
    for (const c of two) { c.yaw = Math.atan2(-(v.pos.x - c.pos.x), -(v.pos.z - c.pos.z)); t.m.attack(c, false); } t.run(0.5);
    ok('04', a[0] === 'human' && !a[1] && t.m.role(v) === 'zombie' && t.r.infectedCount === n0 + 1, `đánh kép: ${a}; hai con cùng đánh: ${t.m.role(v)}, lây +${t.r.infectedCount - n0}`);
  });
  const orb = (s, by, kind, x, y, z) => s.m.orbs.push({ id: 900 + s.m.orbs.length, kind, by: by.id, x: open().x + x, y, z: open().z + z, vx: 0, vy: 0, vz: -1, went: 1, boom: g.time + 0.02, on: null, ox: 0, oy: 0, oz: 0 });
  safe('06', () => {
    const s = fresh(), z = s.role('zombie')[0], [a, b] = s.role('human'); s.put(z, 8, 0); s.put(a, 0, 1); s.put(b, 0, -1); s.m.slot(b).serum = false; orb(s, z, 'parasite', 0, 0.5, 0); s.run(0.1);
    ok('06a', !s.m.slot(a).serum && !s.m.marked(a) && s.m.marked(b), 'còn liều thì mất liều, hết liều thì dính dấu'); s.run(5); ok('06b', s.m.role(b) === 'zombie', 'sau 5 giây hoá quái vật');
    const t = fresh(), zz = t.role('zombie')[0]; t.thin(3); const [h, k] = t.role('human'); t.hero(h, 'thunder'); t.put(h, 0, 1); orb(t, zz, 'parasite', 0, 0.5, 0); t.run(0.1); ok('06c', t.m.isHero(h) && !t.m.marked(h), 'Hero miễn nhiễm');
    const w = g.boxes.find((q) => q.kind === 'wall' && q.maxY > 2.5 && q.minY < 0.1 && q.maxX - q.minX < 0.9 && q.maxZ - q.minZ > 3 && q.minX > -30 && q.maxX < 30);
    if (w) { k.pos.set(w.maxX + 0.6, 0, (w.minZ + w.maxZ) / 2); t.m.slot(k).serum = true; t.m.orbs.push({ id: 999, kind: 'parasite', by: zz.id, x: w.minX - 0.3, y: 0.6, z: (w.minZ + w.maxZ) / 2, vx: 0, vy: 0, vz: 0, went: 1, boom: g.time + 0.02, on: null, ox: 0, oy: 0, oz: 0 }); t.run(0.1); ok('06d', t.m.slot(k).serum, 'sau tường không dính'); } else ok('06d', false, 'không tìm được bức tường thử');
  });
  safe('07', () => {
    const s = fresh(), z = s.role('zombie')[0], h = s.role('human')[0]; s.put(h, 0, 0.6); const x0 = h.pos.clone(); orb(s, z, 'impulse', 0, 0.3, 0); orb(s, z, 'impulse', 0.1, 0.3, 0);
    let top = 0; s.run(1.2, () => { top = Math.max(top, h.pos.y); }); const d = h.pos.distanceTo(x0);
    ok('07', d > 0.8 && d <= cfg.IMPULSE.push + 0.35 && top <= cfg.IMPULSE.up + 0.1, `hai bom cùng lúc hất một lần: ngang ${d.toFixed(2)} m, cao ${top.toFixed(2)} m`);
    const v = h.hSpeed(); ok('07b', v < 0.5, 'đáp xuống không giữ vận tốc');
    const q = s.role('human')[1], j = s.role('zombie').find((c) => !s.m.slot(c).boss); cls(s, j, 'ape'); s.put(j, 0, 5); s.m.skill(j, 'E'); s.drive.set(j.id, { x: 0, z: 0, jump: true }); let y = 0; s.run(1.1, (t) => { y = Math.max(y, j.pos.y); if (t > 0.1) s.drive.delete(j.id); });
    ok('07c', Math.abs(y - 1.225 * cfg.SKILL.jumpHeight) < 0.15, `Siêu nhảy cao ${y.toFixed(2)} m (thường 1,22)`); void q;
  });
  safe('09', () => {
    const duel = (id, act) => { const s = fresh(); s.thin(3); const h = s.role('human')[0], b = s.boss(); s.hero(h, id); s.put(b, 0, 0); s.put(h, 0, -2.2, Math.PI); h.health = s.m.maxHp(h); h.nextFire = 0; const hp = h.health; act(s, h, b, () => { s.m.attack(b, true); }); s.run(1.2, (t) => s.on?.(t)); return hp - h.health; };
    const D = cfg.CLAW.bossHeavy.dmg;
    const g1 = duel('guardian', (s, h, b, hit) => { s.m.skill(h, 'Q'); hit(); }), g2 = duel('blade', (s, h, b, hit) => { hit(); s.on = (t) => { if (Math.abs(t - 0.45) < DT / 2) { h.yaw = Math.PI / 2; s.m.skill(h, 'Q'); } }; }), g3 = duel('thunder', (s, h, b, hit) => { hit(); s.on = (t) => { if (Math.abs(t - 0.2) < DT / 2) s.m.skill(h, 'Q'); }; }), g0 = duel('guardian', (s, h, b, hit) => hit());
    ok('09', g0 === 2 * D && g1 === D && g2 === D && g3 === D, `đòn kép Quái Trùm: không đỡ ${g0}, Hộ Vệ đỡ ${g1}, Lưỡi Kiếm lướt sau nhát một ${g2}, Lôi Kích gạt ${g3}`);
  });
  safe('10', () => {
    const s = fresh(); s.thin(3); const h = s.role('human')[0], b = s.boss(), two = s.role('zombie').filter((c) => c !== b).slice(0, 2); s.hero(h, 'guardian'); s.put(h, 0, 0); [b, ...two].forEach((c, i) => { h.drawEnd = 0; s.put(c, -1 + i, -1.8); c.health = 500; c.spawnProtectedUntil = 0; });
    h.health = s.m.maxHp(h) - 2000; h.nextFire = 0; const p0 = s.m.slot(h).score, hp = h.health; s.m.skill(h, 'E'); s.run(0.7);
    ok('10', h.health - hp === 1200 && s.m.slot(h).score - p0 === 8 && [b, ...two].every((c) => s.m.role(c) === 'eliminated'), `một nhát ba con: hồi ${h.health - hp}, điểm +${s.m.slot(h).score - p0}`);
  });
  safe('11', () => {
    const s = fresh(), z = s.role('zombie')[0], h = s.role('human')[0]; s.m.slot(h).damageLeft = 900; z.health = 120; g.applyDamage(h, z, W.ak47, 800, 1, 'chest', 5); g.applyDamage(h, z, W.ak47, 800, 1, 'chest', 5);
    ok('11', s.m.slot(h).score === 2 && Math.round(s.m.slot(h).damageLeft) === 20 && s.m.slot(h).stats.zombieKills === 1, `điểm ${s.m.slot(h).score}, dư ${s.m.slot(h).damageLeft}`);
  });
  safe('14', () => {
    const s = fresh(); s.run(75.3); const n = s.m.log.waves.reduce((a, w) => a + w.ids.length, 0), box = s.r.supplies[9], [a, b] = s.role('human');
    for (const c of [a, b]) { c.pos.set(box.x, box.y, box.z); c.prevPos.copy(c.pos); c.slots.primary.reserve = 0; } const mag = a.slots.primary.mag, t0 = s.m.log.supplyTaken; s.run(0.1);
    const got = [a, b].filter((c) => c.slots.primary.reserve > 0).length; ok('14', n === 30 && got === 1 && s.m.log.supplyTaken === t0 + 1 && a.slots.primary.mag === mag, `3 đợt ${n} hòm, hai người tranh hòm số 9: ${got} người được`);
    s.r.timeLeft = 0.01; s.run(0.05); ok('14b', s.r.supplies.length === 0, 'hết vòng dọn sạch hòm');
  });
  safe('17', () => {
    const s = fresh(); s.thin(3); const h = s.role('human')[0], b = s.boss(); s.hero(h, 'blade'); s.put(b, 0, 0); s.put(h, 0, -1.5); h.health = 100; const z0 = s.r.infectedLeft, p0 = s.m.slot(b).score, i0 = s.m.slot(b).infections; s.m.attack(b, false); s.run(6);
    ok('17', !h.alive && s.m.role(h) === 'eliminated' && h.team === 'blue' && s.r.infectedLeft === z0 && s.m.slot(b).score - p0 === 3 && s.m.slot(b).infections === i0, 'Hero ngã: loại, giữ phe người, +3 một lần, sau 6 giây không hồi sinh');
    const n = JSON.parse(JSON.stringify(s.m.net(true))); ok('18', !!n.h, 'gói đồng bộ đầy đủ tạo được sau khi Hero ngã');
  });
  safe('19', () => {
    // Bị loại thật bằng đòn đánh rồi bấm chuột đổi người xem đủ vòng: chỉ thấy phe mình
    const seen = (c) => { const p = g.player; g.player = c; const ids = new Set(); g.spec.reset(); for (let i = 0; i < 40; i++) { ids.add(g.spectateTarget()); g.spectateInput({ wasClicked: () => i < 20, wasRightClicked: () => true }); } g.spec.reset(); g.player = p; return [...ids]; };
    const s = fresh(); s.thin(3); const h = s.role('human')[0], b = s.boss(); s.hero(h, 'blade');
    const z = s.role('zombie').find((c) => c !== b); s.put(h, 0, 0); s.put(z, 0, -1.5); z.health = 1; h.drawEnd = h.nextFire = z.spawnProtectedUntil = 0; s.m.attack(h, false); s.run(2);
    const zs = seen(z), zOk = s.m.role(z) === 'eliminated' && zs.length > 1 && zs.every((c) => c.alive && c.team === 'orange');
    s.put(b, 0, 0); s.put(h, 0, -1.5); h.health = 1; s.m.attack(b, false); s.run(2);
    const hs = seen(h), hOk = s.m.role(h) === 'eliminated' && hs.length > 1 && hs.every((c) => c.alive && c.team === 'blue');
    ok('19', zOk && hOk, `bị loại chỉ xem phe mình: quái vật (${s.m.role(z)}) xem ${zs.length} đồng bọn, Chiến Giáp (${s.m.role(h)}) xem ${hs.length} đồng đội`);
    for (const c of g.chars) if (c.team === 'orange') c.alive = false; const only = seen(z); ok('19b', only.length === 1 && only[0] === z, 'không còn đồng bọn sống: ở lại xác mình, không chuyển sang phe kia');
  });
  safe('16', () => {
    localStorage.setItem('diemNong.daiDich', '4'); const s = fresh(); const v = [cfg.infectionVersion(), s.r.tier?.floor ?? 0, cfg.SUPPLY.perWave]; localStorage.removeItem('diemNong.daiDich'); fresh(); const w = [cfg.infectionVersion(), cfg.SUPPLY.perWave];
    ok('16', v.join() === '4,0,3' && w.join() === '4.1.1,10', `bật V4: ${v}; tắt: ${w}`);
  });
  return res;
});
let bad = 0;
for (const r of out.sort((a, b) => a.id.localeCompare(b.id))) { if (!r.pass) bad++; console.log(r.pass ? 'ĐẠT ' : 'HỎNG', r.id, r.text); }
console.log(bad ? `${bad} ca hỏng` : 'TẤT CẢ ĐẠT');
await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
