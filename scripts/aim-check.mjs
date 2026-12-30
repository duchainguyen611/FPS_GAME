/** Luyện aim: chạy thật cả ba bài bằng một "người chơi máy" ngắm chuẩn, đối chiếu số trên HUD với số đếm riêng, chụp ảnh từng bài.
 *  node scripts/aim-check.mjs [thư mục ảnh] [rộng=1920] [cao=1080]. Đặt SHOT_URL để dùng máy chủ đang chạy. CHI=clear,reflex,spray,xem,bam: chỉ làm phần đó (bam: bấm thật từ sảnh, tạm dừng đổi bài, đổi súng, thoát). */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const dir = process.argv[2] ?? 'production/qa/evidence/luyen-aim', W = +(process.argv[3] ?? 1920), H = +(process.argv[4] ?? 1080), only = process.env.CHI?.split(',');
mkdirSync(dir, { recursive: true });
let base = process.env.SHOT_URL, server;
if (!base) { server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
p.setDefaultTimeout(30000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
p.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0 })), process.env.MUC ?? 'high');
await p.goto(base + "play/", { waitUntil: "commit", timeout: 90000 });
await p.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 90000 });
const shot = (n) => p.screenshot({ path: `${dir}/${n}.png` });
const want = (k) => !only || only.includes(k);

/** Vào bài với lựa chọn cho trước; game tự chạy theo nhịp của script (không chờ thời gian thật). */
const start = (o) => p.evaluate(async (over) => {
  const g = window.__game, { DEFAULT_AIM } = await import('/src/game/aim/config.ts');
  g.startAim({ ...DEFAULT_AIM, ...over });
  document.getElementById('menu').classList.add('hidden');
  g.paused = false;
  await new Promise((r) => setTimeout(r, 300));
}, o);
/** Tua `s` giây; mỗi nhịp gọi `aim` (mã chuỗi) để đặt hướng nhìn và cò súng. */
const run = (s, how) => p.evaluate(async ([sec, mode]) => {
  const g = window.__game, { patternAt } = await import('/src/game/weapons.ts'), { BOARD } = await import('/src/world/aimRange/layout.ts'), { lineOfSight } = await import('/src/world/collision.ts');
  const me = g.player, inp = g.input, R = Math.PI / 180, log = (window.__log ??= { kills: 0, shots: 0, first: [] });
  g.advance = () => 1;   // vòng lặp thường đứng yên, script tự gọi từng nhịp
  for (let i = 0, n = Math.round(sec * 60); i < n; i++) {
    let fire = false;
    if (mode === 'kill' && g.aim.phase === 'run') {
      const eye = me.eye(), list = g.chars.filter((c) => c !== me && c.alive && lineOfSight(g.boxes, eye, { x: c.pos.x, y: c.pos.y + 1.68 - 0.32 * c.crouchAmt, z: c.pos.z }));
      const t = list.sort((a, b) => a.id - b.id)[0];
      if (t) {
        const [ry, rp] = patternAt(me.weapon.def, me.recoil), hb = t.hitboxes().find((h) => h.group === 'head').box, x = (hb.minX + hb.maxX) / 2 - eye.x, y = (hb.minY + hb.maxY) / 2 - eye.y, z = (hb.minZ + hb.maxZ) / 2 - eye.z;
        me.yaw = Math.atan2(-x, -z) + ry * R; me.pitch = Math.atan2(y, Math.hypot(x, z)) - rp * R; fire = i % 8 < 4;
      }
    } else if (mode === 'guide' || mode === 'noguide') {
      if (mode === 'guide') { const d = g.aim.guide, [ry, rp] = patternAt(me.weapon.def, me.recoil); if (d) { me.yaw = d[0] + ry * R * 0.5; me.pitch = d[1] - rp * R * 0.5; } }
      else { const e = me.eye(); me.yaw = 0; me.pitch = Math.atan2(BOARD.cy - e.y, e.z - BOARD.z); }
      fire = me.weapon.mag > 0 && !me.reloadEnd;
    }
    inp.mouseLeft = fire;
    const k = g.aim.tally?.kills;
    g.tick(1 / 60);
    if (g.aim.tally?.kills > k) log.kills += g.aim.tally.kills - k;   // một viên xiên hai bia là hai mạng
  }
  inp.mouseLeft = false;
  g.render(1, 1 / 60);
  return { view: g.aim.view(), kills: log.kills, alive: g.chars.filter((c) => c !== me && c.alive).length, mag: me.weapon.mag };
}, [s, how]);
const look = (yaw, pitch = 0) => p.evaluate(([y, q]) => { const g = window.__game; g.player.yaw = y; g.player.pitch = q; g.render(1, 0.016); }, [yaw, pitch]);
const at = async (x, z, yaw, pitch = 0) => { await p.evaluate(([X, Z]) => { const g = window.__game; g.player.pos.set(X, 0, Z); g.player.prevPos.copy(g.player.pos); }, [x, z]); await look(yaw, pitch); };

if (want('xem')) {
  await start({ drill: 'clear', arc: 'full', range: 'mix' });
  await run(3.4, 'none');
  for (const [n, yaw] of [['bac', 0], ['tay', Math.PI / 2], ['nam', Math.PI], ['dong', -Math.PI / 2]]) { await look(yaw, 0.02); await shot(`san_${n}`); }
  await at(18, -24, 2.4, -0.05); await shot('san_goc');
}
if (want('clear')) {
  await start({ drill: 'clear', move: 'strafe', arc: 'half', range: 'mix' });
  let r = await run(1.2, 'none');
  ok(r.view.count > 0 && r.alive === 0, `Hạ bia: đếm ngược ${r.view.count}, chưa có bia`);
  await shot('ha_bia_dem_nguoc');
  r = await run(2.2, 'none');
  ok(r.view.count === 0 && r.alive === 5, `Hạ bia: hết đếm ngược có ${r.alive} bia`);
  await look(0); await shot('ha_bia_bat_dau');
  await p.evaluate(() => { window.__log = null; });
  r = await run(20, 'kill'); await shot('ha_bia_dang_ban');
  ok(r.view.items[0][1] === String(r.kills) && r.kills > 8, `Hạ bia: HUD ghi ${r.view.items[0][1]}, đếm riêng ${r.kills}; ${r.view.items.map((v) => v.join(' ')).join(', ')}; còn ${r.alive} bia`);
  ok(r.alive === 5, `Hạ bia: hạ con này có con khác thay, vẫn ${r.alive} bia`);
  r = await run(42, 'kill'); await shot('ha_bia_ket_qua');
  ok(!!r.view.result && r.alive === 0, `Hạ bia: hết 60 giây ra kết quả "${r.view.result?.score}"`);
  await start({ drill: 'clear', headOnly: 'on' });
  await run(3.2, 'none');
  const body = await p.evaluate(() => { const g = window.__game, c = g.chars.find((o) => o !== g.player && o.alive), hp = c.health; g.applyDamage(g.player, c, g.player.weapon.def, 36, 0.7, 'chest', 10); const a = c.health; g.applyDamage(g.player, c, g.player.weapon.def, 200, 1, 'head', 10); return [hp, a, c.alive]; });
  ok(body[0] === body[1] && !body[2], `Chỉ tính đầu: trúng ngực còn ${body[1]} máu, trúng đầu thì ngã`);
}
if (want('reflex')) {
  for (const speed of ['slow', 'fast']) {
    await start({ drill: 'reflex', speed, lane: 'mid' });
    await p.evaluate(() => { window.__log = null; });
    let r = await run(3.6, 'none'); let pics = 0;
    if (speed === 'slow') for (let i = 0; i < 160 && pics < 4; i++) {
      r = await run(0.1, 'none');
      if (await p.evaluate(() => window.__game.aim.peek?.state === 'show')) { await run(0.25, 'none'); await shot(`phan_xa_lo_${++pics}`); await run(1.5, 'none'); }
    }
    const missed = +r.view.items[2][1];
    if (speed === 'slow') ok(missed >= 1, `Phản xạ: không bắn thì địch rút vào, để lọt ${missed}`);
    r = await run(95, speed === 'fast' ? 'kill' : 'none');
    ok(!!r.view.result, `Phản xạ (${speed}): đủ 30 lần ra kết quả "${r.view.result?.score}" ${r.view.result?.rows.map((v) => v.join(' ')).join(', ')}`);
    await shot(`phan_xa_ket_qua_${speed}`);
  }
}
if (want('spray')) {
  for (const wall of ['10', '20', '30']) for (const how of ['guide', 'noguide']) {
    if (how === 'noguide' && wall !== '20') continue;
    await start({ drill: 'spray', wall, gun: 'ak47' });
    if (how === 'guide' && wall !== '10') { await run(0.9, how); await shot(`ghim_${wall}m_dang_xa`); }
    const r = await run(4.5, how), inRing = parseInt(r.view.items[2][1]);
    ok(how === 'guide' ? inRing >= 70 : inRing <= 40, `Ghìm súng ${wall} m, ${how === 'guide' ? 'theo chấm' : 'giữ yên tâm'}: ${r.view.items.map((x) => x.join(' ')).join(', ')}`);
    await shot(`ghim_${wall}m_${how === 'guide' ? 'theo_cham' : 'giu_yen'}`);
  }
}
if (want('bam')) {
  const st = () => p.evaluate(() => { const g = window.__game, vis = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && r.height > 0; }; return { drill: g.aim?.cfg.drill, wall: g.aim?.cfg.wall, phase: g.aim?.phase, gun: g.player?.weapon?.def.id, paused: g.paused, body: document.body.className, pause: vis('pause'), tools: vis('aim-tools'), menu: vis('menu'), scr: document.getElementById('menu').dataset.screen, saved: JSON.parse(localStorage.getItem('diem-nong-aim') ?? '{}') }; });
  /** Như bấm Esc: nhả chuột, game tự dừng và mở bảng Tạm dừng. */
  const pause = async () => { await p.evaluate(() => document.exitPointerLock()); await p.waitForFunction(() => window.__game.paused); await p.waitForTimeout(200); };
  await p.click('.hub-tab[data-screen="aim"]'); await p.click('#aim [data-drill="spray"]'); await p.click('#aim .go');
  await p.waitForFunction(() => window.__game.aim, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  let v = await st();
  ok(v.drill === 'spray' && !v.menu && /\baim\b/.test(v.body), `Bấm Bắt đầu ở sảnh: vào bài ${v.drill}, sảnh đã đóng`);
  await pause();
  v = await st(); ok(v.pause && v.tools, 'Tạm dừng: hiện bảng đổi bài'); await shot('tam_dung');
  await p.click('#aim-tools [data-drill="reflex"]'); v = await st();
  ok(v.drill === 'reflex' && v.phase === 'count' && v.saved.drill === 'reflex', `Tạm dừng: bấm Phản xạ thì bài đổi sang ${v.drill}, bắt đầu lại và nhớ lựa chọn`);
  await p.click('#aim-tools [data-drill="spray"]'); await p.click('#aim-tools [data-k="wall"][data-v="10"], #aim-tools [data-key="wall"] [data-v="10"], #aim-tools button:text-is("10 m")'); v = await st();
  ok(v.wall === '10', `Tạm dừng: đổi cách bảng còn ${v.wall} m`);
  await p.click('#aim-tools .aim-again'); await p.waitForTimeout(400);
  await p.waitForFunction(() => !window.__game.paused); await p.keyboard.press('KeyB'); await p.waitForTimeout(400); if (!await p.evaluate(() => window.__game.buyMenu.open)) await p.keyboard.press('KeyB'); await p.waitForTimeout(500); await shot('bam_B'); await p.evaluate(() => { const g = window.__game; g.buy(g.player, 'm4a4', true); }); await p.keyboard.press('KeyB'); await p.waitForTimeout(300); v = await st();
  ok(v.gun === 'm4a4' && v.saved.gun === 'm4a4', `Đổi súng lúc tập: cầm ${v.gun}, lần sau vào vẫn khẩu đó`);
  await pause(); await p.click('#quit'); await p.waitForTimeout(600); v = await st();
  ok(!v.drill && v.menu && v.scr === 'aim' && !/\baim\b/.test(v.body), `Về màn hình chính: đúng màn Luyện aim, không còn dấu vết bài tập (${v.scr}, "${v.body}")`);
  await p.click('.hub-tab[data-screen="fun"]'); await p.click('#deathmatch'); await p.click('#dm-start');
  await p.waitForFunction(() => window.__game.match?.deathmatch, null, { timeout: 60000 }); await p.waitForTimeout(500); v = await st();
  ok(!v.drill && !/\baim\b/.test(v.body), 'Vào Tử chiến ngay sau đó: không lẫn giao diện Luyện aim');
}
console.log(fails ? `CÒN ${fails} LỖI` : 'XONG, không lỗi');
await b.close(); await server?.close();
process.exit(fails ? 1 : 0);
