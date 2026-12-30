/**
 * Ảnh việc riêng từng ải của Vượt ải.
 *   node scripts/vuot-ai-side-shot.mjs --bang <thư mục ảnh> [món,món…|all|-] [hiệu ứng,…|all|-] [--cell=300x240] [--zoom=1]
 *     Bảng món × trạng thái và hiệu ứng × mốc giây, không vào trận (vài giây).
 *   CACHE=side node scripts/vuot-ai-side-shot.mjs <thư mục ảnh> [việc,việc…|all] [--hud] [--q=high|low] [--only=san,fx,nghi] [--net] [--hat]
 *     --hat: ghi lại mọi lần phun hạt (cách mắt bao xa, cỡ, số hạt, gọi từ đâu) trong lúc làm việc, để truy hạt to che màn hình.
 *     --net: mỗi khung dựng lại việc riêng từ gói gửi máy khách, để thấy đúng hình người chơi online nhận.
 *     Trong trận thật: tới sân của từng việc, để luật tự bày món, chụp món (nhìn từ chỗ đứng) và cả màn hình có HUD ở hai cỡ (--hud). In số lệnh vẽ có / không có việc riêng.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2), flag = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v = '1'] = a.slice(2).split('='); return [k, v]; })), pos = args.filter((a) => !a.startsWith('--')), dir = pos[0];
if (!dir) { console.log('thiếu thư mục ảnh'); process.exit(1); } mkdirSync(dir, { recursive: true });
const LOOKS = 'sot ban canLat toaLat van da bia be day guong moc nhu cuon trong'.split(' '), FX = 'dump jet pour novacan novahon novatrong trap ice chain dash step soul done fail beam'.split(' '), KINDS = 'can lat voi ray hon lo bay guong dua bang set trong'.split(' ');
const list = (v, all) => (!v || v === 'all' ? all : v === '-' ? [] : v.split(','));
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.env.CACHE ?? 'side'}` }); await server.listen();
const base = server.resolvedUrls.local[0]; let browser, code = 0;
for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
const open = async (w, h) => { const p = await browser.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(90000); p.on('pageerror', (e) => { code = 1; console.log('LỖI TRANG', e.stack?.slice(0, 900)); }); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /shader|GL/i.test(m.text()) && !/X3595|X4000/.test(m.text()))) console.log('console:', m.text().slice(0, 700)); }); return p; };
try {
  if (flag.bang) {
    const page = await open(1600, 900), cell = (flag.cell ?? '300x240').split('x').map(Number), per = +(flag.rows ?? 7), rows = [...list(pos[1], LOOKS).map((v) => [v, 0]), ...list(pos[2], FX).map((v) => [v, 1])];
    await page.route('**/__view', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf8"><body><script type="module" src="/tools/vuot-ai/side-view.js"></script>' }));
    for (let i = 0; i < rows.length; i += per) {
      const part = rows.slice(i, i + per); await page.goto('about:blank'); await page.goto(`${base}__view#${encodeURIComponent(JSON.stringify({ looks: part.filter((v) => !v[1]).map((v) => v[0]), fx: part.filter((v) => v[1]).map((v) => v[0]), cell, zoom: +(flag.zoom ?? 1) }))}`);
      await page.waitForFunction(() => window.__done, null, { timeout: 60000 }); const d = await page.evaluate(() => window.__done), out = `${dir}/bang_${i / per + 1}.png`; await page.setViewportSize({ width: d.w, height: d.h }); await page.screenshot({ path: out }); console.log(out, `${d.w}×${d.h}, ${d.programs} chương trình`); for (const n of d.notes) console.log(' ', n);
    }
  } else await inGame(list(pos[1], KINDS));
} catch (e) { code = 1; console.log(String(e).slice(0, 900)); } finally { await browser?.close(); await server.close(); }
process.exit(code);

/** Chụp trong trận: mỗi việc vào thẳng hiệp đầu của sân, cất hết quái, để luật bày món, rồi làm thật một lần để thấy hiệu ứng. */
async function inGame(kinds) {
  const page = await open(1280, 720), q = flag.q ?? 'high', only = flag.only ? flag.only.split(',') : null, want = (n) => !only || only.includes(n);
  await page.addInitScript((v) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: v, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })), q);
  await page.goto(base + 'play/'); await page.waitForFunction(() => !!window.__game); await page.click('#tab-fun'); await page.click('#vucda'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.vuc); await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const g = window.__game;
    // Vào hiệp đầu của sân có việc `kind`, không cho quái ra và không cho hiệp tự hết
    window.__go = async (kind) => {
      const [{ SIDE }, { YARDS }, { BOSS_IDS }] = await Promise.all([import('/src/game/vucDa/config.ts'), import('/src/game/vucDa/run.ts'), import('/src/game/vucDa/zodiac.ts')]), m = g.vuc;
      g.paused = false; m.jump(3, BOSS_IDS.find((k) => YARDS[k].waves === SIDE[kind].yard)); m.startWave(0); m.groups = [[`${m.kind}_n1`]]; m.nextGroup = 1e9; m.pendingMobs = []; m.mobs.clear(); m.strikes.length = 0;
      return m.stage;
    };
    window.__mob = (x, z, r = 'n1') => { const m = g.vuc, o = m.mobs.add(`${m.kind}_${r}`, x, z); o.lair = -1; o.next = o.hitAt = 1e9; return o; };
    // Người chơi đứng cách món `back` mét về phía giữa sân, nhìn thẳng vào món; các bot dạt ra sau lưng
    window.__face = async (n, back, side = 0, up = 1.2) => {
      const { room, toWorld } = await import('/src/world/kheVong/layout.ts'), m = g.vuc, r = room(m.stage), mid = toWorld(m.stage, r.width / 2, r.depth / 2), p = g.player, dx = mid.x - n.x, dz = mid.z - n.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      const x = n.x + ux * back - uz * side, z = n.z + uz * back + ux * side; p.pos.set(x, m.floorAt(x, z), z); p.vel.set(0, 0, 0); p.yaw = Math.atan2(-(n.x - x), -(n.z - z)); p.pitch = Math.atan2(n.y + up - (p.pos.y + 1.6), Math.hypot(n.x - x, n.z - z));
      g.chars.filter((c) => c !== p).forEach((c, i) => { c.pos.set(x + ux * (3 + i) , p.pos.y, z + uz * (3 + i)); c.vel.set(0, 0, 0); });
    };
    // Đứng ở điểm cho trước (toạ độ sân) nhìn vào một điểm thế giới
    window.__stand = async (at, to) => {
      const { toWorld } = await import('/src/world/kheVong/layout.ts'), m = g.vuc, p = g.player, w = toWorld(m.stage, at[0], at[1]), y = m.floorAt(w.x, w.z); p.pos.set(w.x, y, w.z); p.vel.set(0, 0, 0); p.yaw = Math.atan2(-(to.x - w.x), -(to.z - w.z)); p.pitch = Math.atan2(to.y - y - 1.6, Math.hypot(to.x - w.x, to.z - w.z));
      g.chars.filter((c) => c !== p).forEach((c, i) => { c.pos.set(w.x + Math.sin(p.yaw) * (3 + i), y, w.z + Math.cos(p.yaw) * (3 + i)); c.vel.set(0, 0, 0); });
    };
    // Dò chỗ đứng quanh `c` nhìn thấy mọi điểm trong `list`, chừa hai bên cho khỏi vướng cột
    window.__clear = async (list, c) => {
      const [{ raycastWorld }, { toRoom, room }] = await Promise.all([import('/src/world/collision.ts'), import('/src/world/kheVong/layout.ts')]), m = g.vuc, B = m.host.boxes, R = room(m.stage); let best = null, top = -1;
      for (let r = 9; r <= 15; r += 1.5) for (let i = 0; i < 36; i++) {
        const a = i * 0.1745, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, q = toRoom(m.stage, x, z); if (q.x < 4 || q.y < 4 || q.x > R.width - 4 || q.y > R.depth - 4 || list.some((n) => n !== c && Math.hypot(n.x - x, n.z - z) < 4.5)) continue;
        let open = 0; for (const n of list) for (const w of [-0.9, 0, 0.9]) { const dx = n.x - x, dz = n.z - z, l = Math.hypot(dx, dz), o = { x: x + (dz / l) * w, y: 1.6, z: z - (dx / l) * w }, h = raycastWorld(B, o, { x: dx / l, y: 0, z: dz / l }, l - 1); if (!h) open++; }
        const spread = Math.max(...list.map((n) => Math.abs(Math.atan2(Math.sin(Math.atan2(n.x - x, n.z - z) - Math.atan2(c.x - x, c.z - z)), Math.cos(Math.atan2(n.x - x, n.z - z) - Math.atan2(c.x - x, c.z - z)))))), v = open - (spread > 0.7 ? 4 : 0) - r * 0.05; if (v > top) { top = v; best = q; }
      }
      return window.__stand([best.x, best.y], { ...c, y: 1.6 });
    };
    // Vẽ một khung bằng máy quay tự do, có và không có đồ việc riêng, để đếm lệnh vẽ
    window.__calls = () => {
      const v = g.vucStage.visuals, R = g.renderer, one = () => { R.info.autoReset = false; R.info.reset(); g.postfx.render(true, performance.now() / 1000); const c = R.info.render.calls, t = R.info.render.triangles; R.info.autoReset = true; return [c, t]; }, a = one(); v.sides.root.visible = v.sideFx.root.visible = false; const b = one(); v.sides.root.visible = v.sideFx.root.visible = true; return [a[0] - b[0], a[0], a[1] - b[1]];
    };
  });
  const shot = (n) => page.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 88 }), tick = (ms) => page.waitForTimeout(ms), run = (f, a) => page.evaluate(f, a);
  // Ô và dấu của việc riêng có đè lên ô HUD nào khác, hay lọt ra ngoài màn hình không
  const clash = (tag) => run((tag) => {
    const box = (q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => [e.className || e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width > 2 && r.height > 2), out = [];
    const mine = box('.vd-side p, .vd-side small, .vd-marks > .side'), other = box('#radar, #zone-name, #radio, #chat-log .cl:not(.old), #vitals, #emblem, #ammo, #weaponbox, #killfeed .kf, .vd-top .line, .vd-top .obj, .vd-team, .vd-bag, .vd-skills, .vd-use, .vd-note.on, .vd-tip.on, .vd-down, .vd-marks > .use, .vd-marks > .hot');
    for (const [a, r] of mine) { if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${a || 'ô'} lọt ra ngoài`); for (const [b, v] of other) { const w = Math.min(r.right, v.right) - Math.max(r.left, v.left), h = Math.min(r.bottom, v.bottom) - Math.max(r.top, v.top); if (w > 1 && h > 1) out.push(`${a || 'ô'} đè ${b} ${w.toFixed(0)}×${h.toFixed(0)}`); } }
    window.__seen = (window.__seen ?? 0) + mine.length * other.length; return out.map((v) => `${tag}: ${v}`);
  }, tag);
  if (flag.net) await run(() => { const g = window.__game, f = g.vucStage.frame.bind(g.vucStage); g.vucStage.frame = (dt, v) => { const q = g.vuc.quest; if (g.vuc.side) q.applyNet(JSON.parse(JSON.stringify(q.net()))); return f(dt, v); }; });
  // Trang chụp không khoá được chuột: dòng nhắc bấm phím không có khi chơi thật
  await run(() => { const h = window.__game.hud, f = h.message.bind(h); h.message = (t, ...a) => (/click để điều khiển/.test(t) ? undefined : f(t, ...a)); document.querySelector('#center-msg').textContent = ''; });
  if (flag.hat) await run(() => { const g = window.__game, E = g.effects, f = E.burst.bind(E); window.__hat = []; E.burst = (p, n, c, k, v, s, ...r) => { const d = p.distanceTo(g.camera.position), at = (new Error().stack ?? '').split('\n').slice(2).map((l) => l.match(/at ([\w.$]+) .*?([\w]+\.ts)[^:]*:(\d+)/)).filter(Boolean).map((q) => `${q[1]}@${q[2]}:${q[3]}`).slice(0, 5); window.__hat.push(`${d.toFixed(1)} m · cỡ ${s} · ${k} hạt · tốc ${v.toFixed(1)} · #${c.toString(16)} · ${at.join(' < ')}`); return f(p, n, c, k, v, s, ...r); }; });
  let clock = Date.now();
  for (const k of kinds) {
    const stage = await run((v) => window.__go(v), k); await page.waitForFunction((s) => window.__game.shownYard === s, stage);
    const notes = [];
    if (k === 'can') await run(() => { const m = window.__game.vuc, n = m.side.nodes[0]; for (const [x, z] of [[-3, 2.5], [2.6, 3], [3.6, -1]]) m.quest.mobGone(window.__mob(n.x + x, n.z + z)); m.mobs.clear(); });
    // Món chính, nhìn từ chỗ đứng: cả giao diện
    const aim = { can: [0, 6.5], lat: [0, 6.5], voi: [0, 6], ray: [0, 6], hon: ['live', 7], lo: [0, 6], bay: [0, 7.5], guong: [0, 6], dua: [0, 9], bang: [0, 9], set: [2, 9], trong: [1, 8] }[k];
    await run(([i, b]) => { const m = window.__game.vuc, n = i === 'live' ? m.side.nodes.find((v) => v.state === 'ready') : m.side.nodes[i]; if (n.look === 'nhu') return window.__stand([9.5, 23], { x: n.x, y: 3.6, z: n.z }); return window.__face(n, b); }, aim); await tick(700); if (k === 'trong') { await page.waitForFunction(() => window.__game.vuc.side.nodes[1].state === 'lit', null, { timeout: 9000 }).catch(() => {}); await tick(80); }
    if (want('san')) await shot(`${k}_san`); const over = await clash('san');
    notes.push(await run(() => { window.__game.paused = true; const c = window.__calls(); window.__game.paused = false; return `thêm ${c[0]} lệnh vẽ (tổng ${c[1]}), ${(c[2] / 1000).toFixed(1)}k tam giác`; }));
    if (flag.hud && (kinds.length < 4 || 'can set lo'.includes(k))) { await page.setViewportSize({ width: 1920, height: 1080 }); await tick(500); await shot(`${k}_hud_1920`); over.push(...await clash('1920')); await page.setViewportSize({ width: 1280, height: 720 }); await tick(300); }
    // Làm thật một lần: quái đứng trong tầm, luật tự tính, chụp ở vài mốc giây
    const at = { can: [0.12, 0.5], lat: [0.55, 1.1], voi: [0.9, 2.3], ray: [0.25, 0.8], hon: [0.3, 0.75], lo: [0.5, 2.6], bay: [0.15, 0.7], guong: [0.5, 1.6], dua: [0.2, 0.8], bang: [0.62, 1.2], set: [0.12, 0.4], trong: [0.2, 0.6] }[k];
    await run(async (k) => {
      const g = window.__game, m = g.vuc, s = m.side, N = s.nodes, p = g.player, near = (n, r, c) => { for (let i = 0; i < c; i++) { const a = i / c * 6.28 + 0.4; window.__mob(n.x + Math.cos(a) * r, n.z + Math.sin(a) * r, i % 3 === 2 ? 'v1' : 'n1'); } }, along = (n, l, c, w = 0.8) => { for (let i = 0; i < c; i++) { const d = l * (i + 1) / (c + 1), b = i % 2 ? w : -w; window.__mob(n.x - Math.sin(n.yaw) * d + Math.cos(n.yaw) * b, n.z - Math.cos(n.yaw) * d - Math.sin(n.yaw) * b, i % 3 === 2 ? 'v1' : 'n1'); } };
      const hit = (n) => { for (let i = 0; i < 40 && n.state === 'ready'; i++) m.quest.shot(n.id, 60, p); }, look = (n, b, x, u) => window.__face(n, b, x, u);
      switch (k) {
        case 'can': near(N[0], 6, 7); await look(N[0], 10, 2, 0.8); m.side.got = m.side.need - 1; p.pos.x = N[0].x + 1.2; p.pos.z = N[0].z + 1.2; await new Promise((r) => setTimeout(r, 120)); { const v = m.side.nodes.find((n) => n.look === 'sot'); v.by = p.id; v.state = 'lit'; } break;
        case 'lat': along(N[2], 14, 6); { const n = N[2]; await window.__face({ x: n.x - Math.sin(n.yaw) * 7, y: 0, z: n.z - Math.cos(n.yaw) * 7 }, 9, 3, 1); } m.quest.used(0, p); break;
        case 'voi': along(N[0], 14, 6, 1.4); { const n = N[0]; await window.__face({ x: n.x - Math.sin(n.yaw) * 6, y: 0, z: n.z - Math.cos(n.yaw) * 6 }, 9, 3, 1); } hit(N[0]); break;
        case 'ray': { const n = N[0]; near(n, 2.2, 5); await look(n, 9, 3, 0.8); hit(n); break; }
        case 'hon': { const n = N.find((v) => v.state === 'ready'); near(n, 4.6, 6); await look(n, 9, 2, 1); m.side.got = m.side.need - 2; const l = [...m.mobs.list]; m.quest.mobGone(l[0]); m.quest.mobGone(l[1]); break; }
        case 'lo': { along(N[0], 12, 4, 1); const { toWorld } = await import('/src/world/kheVong/layout.ts'), L = (await import('/src/game/vucDa/config.ts')).SIDE.lo, w = toWorld(m.stage, L.to[0][0], L.at[0][1] + 3); for (const z of [19, 25, 31]) { const v = toWorld(m.stage, L.to[0][0], z); window.__mob(v.x, v.z, 'n1'); } await window.__stand([21, 27], { x: w.x, y: 0.4, z: w.z }); m.side.got = m.side.need - 1; m.quest.used(0, p); break; }
        case 'bay': near(N[0], 1.9, 5); await look(N[0], 8, 1.5, 1); hit(N[0]); break;
        case 'guong': { const n = N[0]; p.pos.set(n.x, m.floorAt(n.x, n.z), n.z); const o = N[1]; p.yaw = Math.atan2(-(o.x - 4 - n.x), -(n.z + 9 - n.z)); p.pitch = -0.06; for (let i = 0; i < 4; i++) window.__mob(n.x - Math.sin(p.yaw) * (6 + i * 3), n.z - Math.cos(p.yaw) * (6 + i * 3), 'n1'); break; }
        case 'dua': await look(N[1], 8, 1, 1.6); p.pos.set(N[0].x, m.floorAt(N[0].x, N[0].z), N[0].z); p.yaw = Math.atan2(-(N[1].x - N[0].x), -(N[1].z - N[0].z)); p.pitch = 0; break;
        case 'bang': { const n = { ...N[0], y: 0 }; near(n, 1.8, 5); await window.__stand([10.5, 22], { ...n, y: 1.8 }); hit(N[0]); break; }
        case 'set': { const c = { x: (N[0].x + N[1].x + N[2].x) / 3, y: 0, z: (N[0].z + N[1].z + N[2].z) / 3 }; near(c, 3.6, 7); await window.__clear([...N, c], c); hit(N[0]); hit(N[1]); hit(N[2]); break; }
        case 'trong': near({ x: (N[1].x + N[2].x) / 2, z: N[1].z + 9 }, 4, 6); await window.__face({ x: (N[1].x + N[2].x) / 2, y: 0, z: N[1].z + 4 }, 12, 0, 1.4); for (const n of m.side.nodes) n.state = 'ready'; for (const i of m.quest.work.seq) m.quest.shot(i, 60, p); break;
      }
    }, k);
    const t0 = Date.now(); let i = 0; for (const s of at) { await tick(Math.max(0, s * 1000 - (Date.now() - t0))); i++; if (want('fx')) await shot(`${k}_fx${i}`); over.push(...await clash(`fx${i}`)); }
    if (want('khac') && (k === 'can' || k === 'guong')) { await run(async (k) => { const m = window.__game.vuc, b = window.__game.chars.find((c) => c !== window.__game.player), n = m.side.nodes[0]; m.mobs.clear(); m.side.cool = 0; await window.__face(n, 6, 1.5, 1); if (k === 'can') { m.side.got = 1; m.quest.mobGone(window.__mob(n.x + 2.4, n.z + 2.6)); m.mobs.clear(); const o = m.side.nodes.find((v) => v.look === 'sot'); o.by = b.id; o.state = 'lit'; b.pos.set(n.x + 3, m.floorAt(n.x, n.z), n.z + 1.5); b.yaw = window.__game.player.yaw + 0.5; } else { n.state = 'ready'; n.hp = 1; b.pos.set(n.x, m.floorAt(n.x, n.z), n.z); b.yaw = window.__game.player.yaw + 1.9; b.pitch = 0; } const at = b.pos.clone(), yaw = b.yaw; if (k === 'guong') { b.human = true; window.__mob(n.x - Math.sin(yaw) * 7, n.z - Math.cos(yaw) * 7); } window.__pin = setInterval(() => { b.pos.copy(at); b.vel.set(0, 0, 0); b.yaw = yaw; }, 4); }, k); await tick(k === 'can' ? 260 : 900); await shot(`${k}_dongdoi`); await run(() => { clearInterval(window.__pin); const g = window.__game; g.chars.find((c) => c !== g.player).human = false; }); }
    // Dải xỉ vẽ ra có trùng vùng cháy của luật không: so bốn góc từng dải (mét)
    if (k === 'lo') notes.push(await run(() => { const g = window.__game, V = [], out = []; g.scene.traverse((o) => { const u = o.material?.uniforms; if (o.visible && u?.uLen && u.uK && o.geometry) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; o.updateWorldMatrix(true, false); V.push([[b.min.x, b.min.z], [b.max.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.max.z]].map(([x, z]) => { const p = g.player.pos.clone().set(x, 0, z).applyMatrix4(o.matrixWorld); return [p.x, p.z]; })); } });
      for (const z of g.vuc.quest.work.zones) { const q = z.s, X = -Math.sin(q.yaw), Z = -Math.cos(q.yaw), c = [[0, -1], [0, 1], [q.len, -1], [q.len, 1]].map(([d, s]) => [q.x + X * d - Z * s * q.w / 2, q.z + Z * d + X * s * q.w / 2]); out.push(`dài ${q.len}, lệch ${Math.min(...V.map((v) => Math.max(...c.map((p) => Math.min(...v.map((o) => Math.hypot(o[0] - p[0], o[1] - p[1]))))))).toFixed(2)} m`); } return `vùng cháy so với hình: ${out.join('; ')} (${V.length} hình)`; }));
    if (want('nghi')) { await tick(500); await shot(`${k}_nghi`); }
    notes.push(await run(() => { const s = window.__game.vuc.side; return `đã so ${window.__seen} cặp ô HUD · ` + (s ? `xong ${s.done} lần, ${s.got}/${s.need}, nghỉ ${Math.max(0, s.cool - window.__game.vuc.time).toFixed(0)} s` : 'mất việc'); }));
    if (flag.hat) { const l = await run(() => window.__hat.splice(0)), n = new Map(); for (const v of l) n.set(v, (n.get(v) ?? 0) + 1); for (const [v, c] of [...n].sort((a, b) => parseFloat(a[0]) - parseFloat(b[0])).slice(0, 24)) console.log(`   ×${c} ${v}`); }
    for (const v of new Set(over)) console.log('   ĐÈ', v); console.log(k, notes.join(' · '), `${((Date.now() - clock) / 1000).toFixed(1)} s`); clock = Date.now();
  }
}
