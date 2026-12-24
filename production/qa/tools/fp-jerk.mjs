// Đo độ giật tay súng góc nhìn thứ nhất lúc RÚT rồi NẠP (luyện tập, Huế), theo từng khung rAF thật.
// Mỗi khung ghi: dt, số tick game chạy trong khung, vị trí (hệ cảnh viewmodel, cm) của gốc súng, cổ tay phải, cổ tay trái.
// Tính bước dời mỗi khung và gia tốc (sai phân bậc 2). Gai = gia tốc > 3× trung vị cửa sổ ±6 khung và > 0,4 cm,
// hoặc bước dời > 2 cm và > 3× trung vị. In bảng tổng + vài gai đầu kèm pha (draw/reload) và số tick khung đó.
// Chạy từ gốc dự án (hoặc cwd = worktree cũ): node <đường dẫn>/fp-jerk.mjs [súng,súng…] [quality=low]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const guns = (process.argv[2] ?? 'ak47,m4a4,glock18,usp_s,awp,mp9,nova,mac10').split(',');
const quality = process.argv[3] ?? 'low';
const side = process.env.SIDE ?? 'attack';   // phe: attack | defend
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(([q, SIDE]) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ side: SIDE, map: 'hue', quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })); }, [quality, side]);
  if (process.env.RAW) await page.addInitScript(() => { window.__vmRawTime = true; });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  const rows = [];
  for (const id of guns) {
    const r = await page.evaluate(async (id) => {
      const g = window.__game, me = g.player, mod = await import('/src/game/character.ts');
      const THREE = await import('/node_modules/.vite/deps/three.js');
      me.yaw = 0; me.pitch = 0;
      let ticks = 0;
      if (!g.__tw) { const f = g.tick; g.tick = function (...a) { ticks++; window.__ticks = (window.__ticks || 0) + 1; return f.apply(this, a); }; g.__tw = 1; }
      const w = mod.newWeapon(id);
      me.switchTo(w.def.slot === 'knife' ? (me.slots.secondary ? 'secondary' : 'primary') : 'knife', g.time);
      await new Promise((res) => setTimeout(res, 700));
      me.slots[w.def.slot] = w;
      const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
      const v = new THREE.Vector3();
      const probe = () => {
        g.vmScene.updateMatrixWorld(true);
        let gun = null, R = null, L = null;
        g.vmScene.traverse((o) => { if (!shown(o)) return; if (!gun && o.name === 'Weapon_' + id) gun = o; if (!R && o.name === 'Hand_R') R = o; if (!L && o.name === 'Hand_L') L = o; });
        const p = (o) => (o ? o.getWorldPosition(v).multiplyScalar(100).toArray() : null);
        return [p(gun ?? g.viewmodel.root), p(R), p(L)];
      };
      const fr = [];
      let last = performance.now(), t0 = last, lastT = window.__ticks || 0;
      let reloadAt = -1, endAt = Infinity;
      me.switchTo(w.def.slot, g.time);
      await new Promise((res) => {
        const f = (t) => {
          const tk = (window.__ticks || 0) - lastT; lastT = window.__ticks || 0;
          const phase = g.time < me.drawEnd ? 'draw' : me.isReloading(g.time) ? 'reload' : 'idle';
          fr.push({ t: t - t0, dt: t - last, tk, phase, p: probe() }); last = t;
          if (reloadAt < 0 && t - t0 > w.def.drawTime * 1000 + 300 && !(w.def.mag > 0)) { reloadAt = t - t0; endAt = reloadAt + 800; }
          else if (reloadAt < 0 && t - t0 > w.def.drawTime * 1000 + 300) { w.mag = 0; w.reserve = 90; me.startReload(g.time); reloadAt = t - t0; endAt = reloadAt + (w.def.shellReload ? 0.3 + w.def.mag * w.def.reloadTime : w.def.reloadTime) * 1000 + 500; }
          if (t - t0 < endAt) requestAnimationFrame(f); else res();
        };
        requestAnimationFrame(f);
      });
      return { fr, draw: w.def.drawTime, reload: w.def.reloadTime };
    }, id);
    const fr = r.fr;
    const med = (a) => { const s = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
    const out = { gun: id };
    const spikes = [];
    for (const [k, name] of [[0, 'G'], [1, 'R'], [2, 'L']]) {
      const P = fr.map((f) => f.p[k]);
      const d = P.map((p, i) => (i && p && P[i - 1] ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]) : NaN));
      const a = P.map((p, i) => (i && i < P.length - 1 && p && P[i - 1] && P[i + 1] ? Math.hypot(P[i + 1][0] - 2 * p[0] + P[i - 1][0], P[i + 1][1] - 2 * p[1] + P[i - 1][1], P[i + 1][2] - 2 * p[2] + P[i - 1][2]) : NaN));
      let n = 0, amax = 0;
      for (let i = 2; i < fr.length - 2; i++) {
        if (fr[i].phase === 'idle' && fr[i - 2].phase === 'idle' && fr[i + 2].phase === 'idle') continue;
        const wa = [], wd = [];
        for (let j = Math.max(1, i - 6); j <= Math.min(fr.length - 2, i + 6); j++) if (j !== i) { wa.push(a[j]); wd.push(d[j]); }
        const ma = med(wa), md = med(wd);
        if (a[i] > amax) amax = a[i];
        const accSp = a[i] > 0.4 && a[i] > 3 * ma;
        const jmpSp = d[i] > 2 && d[i] > 3 * md;
        if (accSp || jmpSp) { n++; if (spikes.length < 40 && (!process.env.ONLY || process.env.ONLY === name)) spikes.push(`${name}@${fr[i].t.toFixed(0)}ms ${fr[i].phase} a=${a[i].toFixed(2)} d=${d[i].toFixed(2)} tk=${fr[i - 1].tk},${fr[i].tk},${fr[i + 1].tk}`); }
      }
      out[name] = n; out[name + 'amax'] = +amax.toFixed(2);
    }
    const dts = fr.map((f) => f.dt).slice(1), tk = fr.map((f) => f.tk);
    out.frames = fr.length; out.dtMed = +med(dts).toFixed(1); out.dtMax = +Math.max(...dts).toFixed(1);
    out.tick0 = tk.filter((x) => x === 0).length; out.tick2 = tk.filter((x) => x >= 2).length;
    rows.push(out);
    console.log(JSON.stringify(out));
    if (process.env.VERBOSE) for (const s of spikes) console.log('   ', s);
  }
} finally { await browser.close(); await server.close(); }
