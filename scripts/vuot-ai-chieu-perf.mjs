/**
 * Đo giá của bộ hiệu ứng chiêu Vượt ải trong trình duyệt thật: boss ra chiêu liên tục cùng 6 quái con đủ loài.
 *   node scripts/vuot-ai-chieu-perf.mjs [ải,ải] [mức đồ họa]
 * Mặc định: mỗi pha dừng ở 5 thời điểm đang ra chiêu, vẽ lại đúng khung đó nhiều lần, xen kẽ CÓ và GIẤU các lớp chiêu, chờ card vẽ xong rồi lấy lần nhanh nhất — không lệ thuộc máy đang bận hay rảnh. KHUNG=1: giữ nhịp 60 khung/giây, đếm shader, lưới, ảnh nạp giữa trận và khung trên 25 ms.
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';
const stages = (process.argv[2] ?? '1,5,7,12').split(',').map(Number), Q = process.argv[3] ?? 'high', LOCK = !!process.env.KHUNG;
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-vucda-chieu${process.env.KHO ?? ''}` }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...(LOCK ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit'])] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(90000); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })), Q);
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500); await p.click('#dm-start');
await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(3000);
for (const n of stages) console.log(await p.evaluate(async ([n, lock]) => {
  const { BOSS_IDS } = await import('/src/game/vucDa/zodiac.ts'), { MOBS } = await import('/src/game/vucDa/config.ts'), g = window.__game, m = g.vuc, me = g.player, kind = BOSS_IDS[n - 1], art = g.vucStage?.visuals?.art ?? g.vucVisuals?.art;
  g.paused = false; m.jump(n, kind, 'boss'); m.boss.skipIntro(); m.scene = null; const boss = m.boss, wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), kinds = Object.keys(MOBS).filter((k) => MOBS[k].boss === kind);
  const holder = art ?? (() => { for (const o of [g, g.vucStage ?? {}]) for (const v of Object.values(o)) if (v?.art?.brush) return v.art; })(); if (!holder) return `${kind}: không thấy bộ vẽ chiêu`;
  const real = holder.update.bind(holder), empty = { strikes: [], mobs: { list: [] }, boss: null }; let on = true, cpu = 0, calls = 0;
  holder.update = (mm, ...a) => { const t = performance.now(); real(on ? mm : empty, ...a); if (on) { cpu += performance.now() - t; calls++; } };
  const mid = m.midYard(), dx = mid.x - boss.home.x, dz = mid.z - boss.home.z, l = Math.hypot(dx, dz) || 1; m.hurt = () => false;
  const keep = setInterval(() => { for (const c of g.chars) { c.health = 100; m.slot(c).guard = g.time + 9; } me.pos.set(boss.home.x + (dx / l) * 16, me.pos.y, boss.home.z + (dz / l) * 16); me.yaw = Math.atan2(dx, dz); me.pitch = 0.05; }, 30);
  let k = 0; const cast = setInterval(() => { boss.hp = Math.max(boss.hp, boss.max * [0.9, 0.6, 0.2][boss.phase]); if (m.mobs.list.length < 6) { const s = ((k % 6) - 2.5) * 2.2; m.mobs.add(kinds[k % kinds.length], boss.home.x + (dx / l) * 9 - (dz / l) * s, boss.home.z + (dz / l) * 9 + (dx / l) * s); } const o = m.mobs.list[k++ % Math.max(1, m.mobs.list.length)]; if (o) { o.hp = 1e6; if (o.state !== 'wind' && o.state !== 'act') { const c = me, yaw = Math.atan2(-(c.pos.x - o.x), -(c.pos.z - o.z)), d = Math.hypot(c.pos.x - o.x, c.pos.z - o.z); try { m.mobs.cast(o, { m, o, c, x: o.x, z: o.z, yaw, d, tx: c.pos.x, tz: c.pos.z }); } catch { /* con này đang bận */ } } } if (boss.state === 'recover' || boss.state === 'chase') boss.set('recover', 0.05); }, 180);
  const late = []; const run = (secs) => new Promise((done) => { const f = [], r = g.renderer; let np = r.info.programs.length; let last = performance.now(); const end = last + secs * 1000, go = (t) => { if (lock && r.info.programs.length > np) { late.push(`+${((secs * 1000 - end + t) / 1000).toFixed(1)}s ${owners(r.info.programs.slice(np))}`); np = r.info.programs.length; } f.push(t - last); last = t; if (t < end) requestAnimationFrame(go); else done(f.slice(1)); }; requestAnimationFrame(go); void r; }), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  // Vật nào trong cảnh đang dùng các shader vừa nạp
  const owners = (list) => { const got = new Set(); for (const sc of [g.scene, g.vmScene ?? g.postfx.vmScene]) sc?.traverse((o) => { for (const mt of [o.material, o.customDepthMaterial].flat()) if (mt && [...(g.renderer.properties.get(mt).programs?.values() ?? [])].some((v) => list.includes(v))) { const up = []; for (let q = o; q && up.length < 5; q = q.parent) up.push(q.name || q.type); got.add(`${mt.type}/${mt.name || '-'} ở ${up.join('<')}`); } }); return [...got].slice(0, 8).join(' | ') || `ngoài cảnh: ${list.map((v) => `${v.type}/${v.name} ${String(v.cacheKey).slice(0, 60)}…${String(v.cacheKey).slice(-110)}`).join(', ')}`; };
  if (lock && !g.__soi) { const R = g.renderer, raw = g.__soi = R.renderBufferDirect; window.__tre = []; R.renderBufferDirect = function (cam, sc, geo, mt, o, grp) { const n0 = R.info.programs.length; raw.call(R, cam, sc, geo, mt, o, grp); if (R.info.programs.length > n0) { const up = []; for (let q = o; q && up.length < 7; q = q.parent) up.push(q.name || q.type); window.__tre.push(`${mt.type} side ${mt.side} · ${o.type} inst ${!!o.isInstancedMesh} skin ${!!o.isSkinnedMesh} morph ${Object.keys(geo.morphAttributes).length} attr ${Object.keys(geo.attributes)} · vật liệu ${[o.material].flat().map((x) => `${x.type}/${x.name}/side ${x.side}/shadowSide ${x.shadowSide}/alphaTest ${x.alphaTest}`)} · ${up.join('<')}`); } }; }
  let out = `${kind}:`; const inf = g.renderer.info, before = [inf.programs.length, inf.memory.geometries, inf.memory.textures];
  for (let ph = 0; ph < 3; ph++) {
    while (boss.phase < ph) { boss.hp = boss.max * [0, 0.69, 0.34][boss.phase + 1]; boss.hurt(1); await wait(lock ? 1.2 : 0.8); }
    if (lock) { const p0 = inf.programs.length, f = await run(ph ? 1 : 4.5); out += ` pha ${ph + 1} chậm nhất ${Math.max(...f).toFixed(0)} ms, ${f.filter((v) => v > 25).length}/${f.length} khung > 25 ms, shader mới ${inf.programs.length - p0}${late.length ? ` (${late.splice(0).join('; ')})` : ''};`; }
    else {
      const gl = g.renderer.getContext(), px = new Uint8Array(4), draw = () => { const t = performance.now(); g.render(1, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }, mid = (a) => Math.min(...a);
      const layers = []; g.scene.traverse((o) => { if (o.name.startsWith('chieu-')) layers.push(o); }); const have = [], none = [];
      for (let q = 0; q < 5; q++) {
        await wait(0.75); let held = false; g.frame = () => { held = true; }; for (let i = 0; i < 60 && !held; i++) await wait(0.02); const A = [], B = [], mats = layers.map((o) => o.material);
        for (let i = 0; i < 9; i++) { for (const o of mats) o.visible = true; const x = draw(); for (const o of mats) o.visible = false; const y = draw(); if (i) { A.push(x); B.push(y); } } for (const o of mats) o.visible = true; delete g.frame; g.frame(performance.now()); have.push(mid(A)); none.push(mid(B));
      }
      const more = have.map((v, i) => v - none[i]); out += ` pha ${ph + 1}: khung ${avg(have).toFixed(1)} ms, lớp chiêu thêm trung bình ${avg(more).toFixed(2)}, nặng nhất ${Math.max(...more).toFixed(2)} ms (${layers.length} lớp);`;
    }
  }
  out += ` CPU vẽ chiêu ${(cpu / Math.max(1, calls)).toFixed(2)} ms/khung`; if (lock) out += ` · ${window.__tre.splice(0).map((v) => `\n   dịch trễ: ${v}`).join('')}\n   shader ${before[0]}→${inf.programs.length}, lưới ${before[1]}→${inf.memory.geometries}, ảnh ${before[2]}→${inf.memory.textures}`;
  clearInterval(keep); clearInterval(cast); holder.update = real; delete m.hurt; m.mobs.list.length = 0; return out;
}, [n, LOCK]));
console.log(bad ? `HỎNG ${bad}` : 'KHÔNG LỖI'); await b.close(); await server.close();
