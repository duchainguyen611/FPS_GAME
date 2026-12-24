// Kiểm "lần dùng đầu" giữa trận sau khi tải trận (prewarm / prewarmMatch + renderer.initTexture):
// mỗi sự kiện (bắn, đổi súng, ngắm, dao, 5 loại lựu, đặt bom, giết bot) ghi số shader (programs), ảnh (textures),
// lưới (geometries) tăng thêm và khung lớn nhất trong cửa sổ đo. Chạy từ gốc dự án:
//   node production/qa/tools/first-use-check.mjs [map=hue] [side=attack] [prewarm=on|off] [shots=0|1] [quality=high]
// shots=1: chụp khói / lửa / nổ vào C:/Users/Admin/AppData/Local/Temp/claude/s/023434664348/scratchpad/fu-<map>-<loại>.png
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [map = 'hue', side = 'attack', prewarm = 'on', shots = '0', quality = 'high'] = process.argv.slice(2);
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.text().startsWith('WHO2')) console.log(m.text()); });
  await page.addInitScript(([q, m, pw]) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: m, quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' }));
    if (pw === 'off') localStorage.setItem('diem-nong-prewarm', 'off'); else localStorage.removeItem('diem-nong-prewarm');
  }, [quality, map, prewarm]);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game?.map, null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  const load = await page.evaluate(([m, s]) => { const g = window.__game; const t0 = performance.now(); g.startPractice(m, 1, s); const ms = performance.now() - t0; for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); return ms; }, [map, side]);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
  const base = await page.evaluate(async () => {
    const g = window.__game, me = g.player, info = g.renderer.info;
    const mod = await import('/src/game/character.ts'), { WEAPONS } = await import('/src/game/weapons.ts');
    const { bombsiteAt } = await import('/src/world/mapData.ts');
    const frames = (ms) => new Promise((res) => { const fr = []; let last = performance.now(); const end = last + ms; const f = (t) => { fr.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(fr); }; requestAnimationFrame(f); });
    const snap = () => ({ p: info.programs.length, t: info.memory.textures, geo: info.memory.geometries });
    const give = (id) => { const w = mod.newWeapon(id); me.slots[w.def.slot] = w; return w; };
    const sw = (id) => { const w = give(id); me.switchTo(w.def.slot, g.time); };
    const aim = (pitch) => { me.pitch = pitch; };
    const fire = (n = 1) => { for (let i = 0; i < n; i++) { me.nextFire = 0; g.fireBullet(me); } };
    const nade = (type) => { give(type); me.grenades.push(type); me.current = 'grenade'; me.throwStrength = 0.7; aim(-0.25); g.throwGrenade(me); };
    const plant = () => {
      const s = g.map.sites[0], r = g.map.bombsites[s];
      const x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
      if (!bombsiteAt(g.map, x, z)) return 'site?';
      me.pos.x = x; me.pos.z = z; me.slots.bomb = mod.newWeapon('bom');
      if (g.match.phase !== 'live') g.match.phase = 'live';
      g.completePlant(me); g.presentPlant?.(me, me.pos.clone(), s); return g.match.bombPlanted ? 'ok' : 'fail';
    };
    const kill = () => {
      const v = g.chars.find((c) => c !== me && c.alive); if (!v) return 'nobot';
      g.applyDamage(me, v, WEAPONS.ak47, 500, 1, 'head', 5); return v.alive ? 'alive' : 'ok';
    };
    const events = {
      'fire ak47 (wall)': async () => { sw('ak47'); await frames(700); aim(0); fire(3); },
      'switch glock18': () => sw('glock18'),
      'fire glock18': () => { aim(0); fire(2); },
      'switch awp': () => sw('awp'),
      'awp scope in': async () => { await frames(600); me.scope = 1; },
      'awp scope out': () => { me.scope = 0; },
      'switch nova': () => sw('nova'),
      'fire nova': async () => { await frames(600); aim(0); fire(1); },
      'knife slash': async () => { sw('dao'); await frames(600); g.melee(me); },
      luuNo: () => nade('luuNo'), luuChop: () => nade('luuChop'), luuKhoi: () => nade('luuKhoi'),
      luuChay: () => nade('luuChay'), luuMoi: () => nade('luuMoi'),
      'plant bomb': () => plant(), 'bot kill': () => kill(),
    };
    window.__fu = { events, frames, snap, run: async (name, ms) => {
      await frames(300); const s0 = snap(); const pn = info.programs.length;
      const R = g.renderer, orig = R.renderBufferDirect; const hits = [];
      R.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) { const n = info.programs.length; const r = orig.apply(this, arguments); if (info.programs.length > n) hits.push((obj.name||obj.type)+' parent='+(obj.parent?.name||obj.parent?.type)+' gp='+(obj.parent?.parent?.name||'')+' mat='+mat.type+' cam='+cam.type+' layers='+obj.layers.mask+' inst='+!!obj.isInstancedMesh+' skin='+!!obj.isSkinnedMesh+' at='+obj.getWorldPosition(new obj.position.constructor()).toArray().map(v=>v.toFixed(0))); return r; };
      if (name==='luuKhoi') console.log('WHO2 pre '+info.programs.filter(p=>String(p.cacheKey).includes('flag-wave-override')).map(p=>String(p.cacheKey).replace(/,/g,' ').slice(0,400)).join(' ## ')); const fr0 = frames(ms); let note; try { note = await events[name](); } catch (e) { note = 'ERR ' + e.message; }
      const fr = await fr0; const s1 = snap(); R.renderBufferDirect = orig; if (hits.length) console.log('WHO2 '+name+' '+hits.join(' ; '));
      const np = info.programs.slice(pn); const who = [];
      if (np.length) { const P = g.renderer.properties; const chk = (o, m, tag) => { if (!m) return; const pr = P.get(m).currentProgram; if (pr && np.includes(pr)) who.push(tag + ':' + (o.name || o.type) + '/' + (o.parent?.name||o.parent?.type) + '/' + m.type + '/' + m.name); };
        for (const sc of [g.scene, g.vmScene]) sc.traverse((o) => { chk(o, o.material, 'm'); chk(o, o.customDepthMaterial, 'cd'); chk(o, o.customDistanceMaterial, 'cdist'); });
        console.log('WHO ' + name + ' ' + who.join(' ; ')); }
      return { event: name, progs: s1.p - s0.p, tex: s1.t - s0.t, geo: s1.geo - s0.geo, maxMs: +Math.max(...fr).toFixed(1), newProg: info.programs.slice(pn).map((p) => (p.name||'?')+'|'+String(p.cacheKey).replace(/,/g,' ').slice(0,400)).join(' ## '), note: typeof note === 'string' ? note : '' };
    } };
    return snap();
  });
  const plan = [['fire ak47 (wall)', 1500], ['switch glock18', 900], ['fire glock18', 700], ['switch awp', 900], ['awp scope in', 1400, 'scope', 1200], ['awp scope out', 600], ['switch nova', 900], ['fire nova', 1100], ['knife slash', 1300],
    ['luuNo', 3200, 'explosion', 1980], ['luuChop', 3000], ['luuKhoi', 5000, 'smoke', 4800], ['luuChay', 4000, 'molotov', 3000], ['luuMoi', 3000], ['plant bomb', 1200], ['bot kill', 1500]];
  const rows = [];
  const cdp = await page.context().newCDPSession(page);
  if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); }
  for (const [name, ms, shot, at] of plan) {
    const prof = process.env.PROF === name;
    if (prof) await cdp.send('Profiler.start');
    const pr = page.evaluate(([n, m]) => window.__fu.run(n, m), [name, ms]);
    if (shot && shots === '1') { await sleep(at); await page.screenshot({ path: `C:/Users/Admin/AppData/Local/Temp/claude/s/023434664348/scratchpad/fu-${map}-${shot}.png` }); }
    rows.push(await pr);
    if (prof) { const { profile } = await cdp.send('Profiler.stop'); const fs = await import('fs'); fs.writeFileSync(process.env.PROFOUT, JSON.stringify(profile)); }
  }
  console.log(`map=${map} side=${side} prewarm=${prewarm} startPractice ms=${load.toFixed(0)} base=${JSON.stringify(base)}`);
  console.table(rows);
  console.log('JSON', JSON.stringify({ map, side, prewarm, load: Math.round(load), base, rows }));
} finally { await browser.close(); await server.close(); }
