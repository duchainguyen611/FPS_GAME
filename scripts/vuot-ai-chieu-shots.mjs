/**
 * Dải ảnh chiêu của boss Vượt ải trong trận thật, luật chạy từng bước 1/60 giây, vẽ 30 hình/giây nên ảnh nào cũng đúng thời điểm:
 *   node scripts/vuot-ai-chieu-shots.mjs <boss,boss|all> <thư mục ra> [chiêu: ADBECF] [góc: cao|nguoi] [rộng ô]
 * Mỗi hàng một chiêu; hai ô đầu là lúc báo (45 %, 92 %), sáu ô sau từ lúc nổ. `nguoi`: nhìn bằng mắt chính người bị nhắm.
 * AN=tia,man: giấu lớp. QUAI=1: chụp chiêu của 5 loài quái con thay cho boss. Q=low|medium|high|ultra. TINH=1: bật Giảm hiệu ứng.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [who = 'all', dir = 'production/qa/evidence/vuot-ai/chieu', skills = 'ADBECF', eye = 'cao', cell = '480'] = process.argv.slice(2), ORDER = ['ty_rat', 'suu', 'dan', 'mao', 'hac_long_dia_tam', 'ti_snake', 'ngo', 'mui', 'than', 'dau', 'tuat', 'thiet_giac'];
const list = who === 'all' ? ORDER : who.split(','); mkdirSync(dir, { recursive: true });
const server = process.env.URL ? null : await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-vucda-chieu${process.env.KHO ?? ''}` }); await server?.listen();
let b; for (const channel of ['chrome', 'msedge']) try { b = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ }
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(180000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 600)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('console:', m.text().slice(0, 900)); } });
await p.addInitScript(([q, calm]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal', reducedFx: calm ? 'on' : 'off' })), [process.env.Q ?? 'high', !!process.env.TINH]);
await p.goto((process.env.URL ?? server.resolvedUrls.local[0]) + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500); await p.click('#dm-start');
await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
await p.evaluate(() => { const g = window.__game; g.frame = () => {}; g.paused = false; g.input.locked = true; g.vucStage.film = null; });
// AN=tia,man: giấu từng lớp hiệu ứng (tên ở kit.ts) để tìm lớp gây lỗi hình
if (process.env.AN) await p.evaluate((names) => window.__game.scene.traverse((o) => { if (names.includes(o.name.replace('chieu-', ''))) o.material.visible = false; }), process.env.AN.split(','));
for (const kind of list) {
  const out = await p.evaluate(async ([kind, floor, skills, eye, W, mobs]) => {
    const g = window.__game, m = g.vuc, S = 1 / 60, H = Math.round((W * 9) / 16), cam = g.camera, me = g.player, notes = [], BR = (await import('/src/game/vucDa/config.ts')).BOSS_RULES, { MOBS } = await import('/src/game/vucDa/config.ts');
    m.jump(floor, kind, 'boss'); const boss = m.boss; boss.skipIntro(); m.scene = null;
    const bots = g.chars.filter((c) => c !== me), bait = eye === 'nguoi' ? me : bots[0], rows = mobs ? m.constructor && Object.keys(MOBS).filter((k) => MOBS[k].boss === kind) : [...skills];
    const home = { ...boss.home }, mid = m.midYard(), f = { x: mid.x - home.x, z: mid.z - home.z }, l = Math.hypot(f.x, f.z) || 1; f.x /= l; f.z /= l; const at = (a, s) => ({ x: home.x + f.x * a - f.z * s, z: home.z + f.z * a + f.x * s });
    const sheet = document.createElement('canvas'); sheet.width = W * 8; sheet.height = H * rows.length; const x = sheet.getContext('2d'); x.font = '600 20px sans-serif';
    const far = kind === 'hac_long_dia_tam', spot = [at(far ? 15 : 9, 1.5), at(far ? 17 : 11, -7), at(far ? 19 : 14, 8), at(far ? 22 : 16, -10)];
    const eye0 = at(far ? 25 : 15.5, far ? -13 : kind === 'tuat' ? -7 : 6), look0 = at(far ? 6 : 5, 0), eyeAt = { ...eye0 }, look = { ...look0 }, draw0 = g.postfx.__draw ??= g.postfx.render.bind(g.postfx);
    g.postfx.render = (...a) => { const own = g.models.get(me.id); if (own) own.root.visible = false; if (eye !== 'nguoi') { cam.position.set(eyeAt.x, m.floorAt(eyeAt.x, eyeAt.z) + (mobs ? 2.7 : far ? 5 : 3.9), eyeAt.z); cam.lookAt(look.x, mobs ? m.floorAt(look.x, look.z) + 0.9 : (far ? 4.5 : 1.7), look.z); cam.updateMatrixWorld(true); } draw0(...a); };
    const vm = g.vmScene ?? g.postfx.vmScene; if (vm) vm.visible = eye === 'nguoi';
    const hold = () => { let i = 0; for (const c of g.chars) { const q = c === bait ? spot[0] : c === me ? eyeAt : spot[1 + (i++ % 3)]; c.pos.set(q.x, m.floorAt(q.x, q.z), q.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.health = 100; c.alive = true; m.slot(c).guard = m.time - 1; m.slot(c).down = null; } if (eye === 'nguoi') { me.yaw = Math.atan2(-(boss.x - me.pos.x), -(boss.z - me.pos.z)); me.pitch = Math.atan2(far ? 5 : 1.6, Math.hypot(boss.x - me.pos.x, boss.z - me.pos.z)); } };
    const hurt = m.hurt; m.hurt = () => false; m.bots.update = () => {}; if (!mobs) { m.mobs.list.length = 0; m.mobs.update = () => {}; }
    boss.pick = () => bait; boss.safeWarn = (_s, w) => w; const one = () => { hold(); g.advance(S); boss.hp = Math.max(boss.hp, boss.max * [0.9, 0.6, 0.2][boss.phase]); }, step = () => { one(); one(); g.render(1, S * 2); }, phaseOf = { A: 0, D: 0, B: 1, E: 1, C: 2, F: 2 };
    const snap = (col, r, tag) => { x.drawImage(g.renderer.domElement, col * W, r * H, W, H); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(col * W, r * H, 230, 24); x.fillStyle = '#fff'; x.fillText(tag, col * W + 6, r * H + 18); };
    for (let i = 0; i < 10; i++) step();
    if (mobs) {
      // Quái con: đặt con quái giữa sân, ép ra chiêu vào người đứng cách `d` mét, máy quay ở bên sườn
      boss.update = () => {}; const free = (q) => m.host.nav.isFree(q.x, q.z, m.floorAt(q.x, q.z)), tune = { d: 0, side: 1 };
      for (const [r, kind2] of rows.entries()) {
        const spec = MOBS[kind2], d = Math.min(Math.max(2.4, spec.range * 0.6), 7), base = [[11, 0], [14, 3], [14, -5], [17, 0], [9, 5]].map(([a, s]) => ({ o: at(a, s), c: at(a + d, s), eye: [at(a + d * 0.55, s + 5.4), at(a + d * 0.55, s - 5.4)] })).find((q) => free(q.o) && free(q.c) && q.eye.some(free)) ?? { o: at(11, 0), c: at(11 + d, 0), eye: [at(11 + d * 0.55, 7)] };
        const e = base.eye.find(free) ?? base.eye[0]; Object.assign(eyeAt, eye === 'nguoi' ? base.c : e); Object.assign(look, { x: (base.o.x + base.c.x) / 2, z: (base.o.z + base.c.z) / 2 }); Object.assign(spot[0], base.c); for (let i = 1; i < 4; i++) Object.assign(spot[i], at(30, (i - 2) * 3));
        m.mobs.list.length = 0; m.strikes.length = 0; for (let i = 0; i < 40; i++) step();
        const o = m.mobs.add(kind2, base.o.x, base.o.z), yaw = Math.atan2(-(base.c.x - base.o.x), -(base.c.z - base.o.z)); Object.assign(o, { lair: -1, yaw, hitAt: 1e9, next: 1e9, target: bait.id }); for (let i = 0; i < 6; i++) step(); Object.assign(o, { x: base.o.x, z: base.o.z, yaw, hitAt: 1e9, next: 1e9 });
        m.mobs.cast(o, { m, o, c: bait, x: o.x, z: o.z, yaw, d, tx: base.c.x, tz: base.c.z }); o.next = 1e9; const t0 = m.time, fire = o.until, plan = [t0 + (fire - t0) * 0.5, t0 + (fire - t0) * 0.93, ...[0.06, 0.16, 0.32, 0.6, 1, 1.8].map((v) => fire + v)];
        for (let col = 0; col < 8;) { step(); if (m.time >= plan[col]) { snap(col, r, col < 2 ? `${kind2.split('_').at(-1)} báo` : `${spec.skill} +${(m.time - fire).toFixed(2)}`); col++; } }
      }
      void tune; m.mobs.list.length = 0;
    } else for (const [r, a] of rows.entries()) {
      let col = 0; const ph = mobs ? 0 : phaseOf[a];
      if (!mobs) {
        while (boss.phase < ph) { boss.hp = boss.max * [0, 0.69, 0.34][boss.phase + 1]; boss.hurt(1); for (let i = 0; i < 80; i++) step(); }
        boss.clear(); boss.weak = null; boss.x = home.x; boss.z = home.z; boss.action = ''; boss.next = a; boss.cursor = 0; boss.puzzle.rest(); if (a === 'ABC'[ph]) { boss.target = bait.id; boss.puzzle.arm(); boss.puzzle.s.armedAt = m.time - 99; }
        boss.set('recover', 0.5); boss.choose = () => { boss.next = a; };
        let n = 0; for (; n < 900 && boss.state !== 'warn'; n++) { step(); if (boss.state === 'recover' && n > 40) { boss.next = a; } }
        if (boss.state !== 'warn') { notes.push(`${kind} ${a}: không ra chiêu (${boss.state})`); continue; }
        { let cx = 0, cz = 0, n = 0; for (const q of boss.beats) for (const s of q.shapes) if (s.k !== 'all') { const d = s.k === 'strip' ? s.len / 2 : 0; cx += s.x - Math.sin(s.yaw ?? 0) * d; cz += s.z - Math.cos(s.yaw ?? 0) * d; n++; } const o = n && !far ? { x: cx / n - look0.x, z: cz / n - look0.z } : { x: 0, z: 0 }, l = Math.hypot(o.x, o.z), k = l > 5 ? 0.62 : 0; Object.assign(eyeAt, { x: eye0.x + o.x * k, z: eye0.z + o.z * k }); Object.assign(look, { x: look0.x + o.x * k, z: look0.z + o.z * k }); if (!m.host.nav.isFree(eyeAt.x, eyeAt.z, m.floorAt(eyeAt.x, eyeAt.z))) Object.assign(eyeAt, eye0); }
        const plan = [0.45, 0.92].map((k) => boss.beatAt + (boss.beatFire - boss.beatAt) * k), nb = boss.beats.length; let seen = 0, last = 0;
        for (n = 0; n < 1500 && col < 8; n++) {
          step(); const t = m.time;
          for (let i = seen; i < boss.beats.length; i++) if (boss.beats[i].fired) { seen = i + 1; const T = boss.beats[i], act = T.end - T.fire, end = seen === nb; const q = nb >= 3 ? (end ? [0.08, 0.35] : [0.08, 0.35]) : nb === 2 ? (end ? [0.08, 0.3, 0.7] : [0.08, 0.3, 0.6]) : act > 1.4 ? [0.1, act * 0.25, act * 0.5, act * 0.8, act + 0.1, act + 0.6] : [0.05, 0.14, 0.28, 0.5, 0.85, 1.4]; for (const v of q) plan.push(T.fire + v); last = T.fire; }
          plan.sort((p, q) => p - q);
          if (plan.length && t >= plan[0]) { const v = plan.shift(); const fire = boss.beats[0]?.fire ?? last; snap(col++, r, `${a} ${v < fire && seen === 0 ? 'báo' : `+${(t - last).toFixed(2)}`}`); }
          if (!plan.length && seen >= nb && t > last + 3) break;
        }
      }
      for (let i = 0; i < 24; i++) step();
    }
    m.hurt = hurt; delete m.hurt; delete m.bots.update; delete m.mobs.update; g.postfx.render = draw0;
    return { url: sheet.toDataURL('image/jpeg', 0.86), notes };
  }, [kind, ORDER.indexOf(kind) + 1, skills, eye, +cell, !!process.env.QUAI]);
  writeFileSync(`${dir}/${kind}${process.env.QUAI ? '_quai' : ''}${eye === 'nguoi' ? '_nguoi' : ''}.jpg`, Buffer.from(out.url.split(',')[1], 'base64')); console.log(kind, 'xong', out.notes.join(' | '));
}
console.log(bad ? `HỎNG ${bad}` : 'KHÔNG LỖI'); await b.close(); await server?.close();
