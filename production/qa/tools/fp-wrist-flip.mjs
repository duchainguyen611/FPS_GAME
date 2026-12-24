// Đo lật cổ tay góc nhìn thứ nhất lúc RÚT rồi NẠP: mỗi khung rAF ghi quaternion thế giới của Hand_L/Hand_R
// tương đối vmCamera, trục cẳng tay (LowerArm->Hand). Tính đổi góc/khung, quy ra độ/(1/60 s), phần xoắn quanh
// trục cẳng tay, tổng đổi góc trong cửa sổ 0,15 s. Gắn cờ: >30°/(1/60 s) hoặc >70° trong 0,15 s.
// Mốc: drawEnd (±0,25 s), reloadStart (0–0,35 s), reloadEnd (0,45 s trước kết thúc → +0,25 s), mid (giữa nạp).
// Chạy: SIDE=attack|defend node production/qa/tools/fp-wrist-flip.mjs [súng,súng…|all] [quality=low]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const ALL = 'ak47,m4a4,m4a1s,galil,famas,sg553,aug,mp7,mp9,mac10,bizon,mp5sd,ump45,p90,nova,sawedoff,mag7,xm1014,m249,negev,awp,ssg08,g3sg1,scar20,glock18,usp_s,p2000,deagle,r8,p250,tec9,cz75,dual_berettas,five_seven';
const arg = process.argv[2] ?? 'all';
const guns = (arg === 'all' ? ALL : arg).split(',');
const quality = process.argv[3] ?? 'low';
const side = process.env.SIDE ?? 'attack';
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
const qmul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
const ang = (d) => { const w = Math.min(1, Math.abs(d[3])); return 2 * Math.acos(w) * 180 / Math.PI; };
const twist = (d, ax) => { if (!ax) return NaN; const n = Math.hypot(...ax); const p = (d[0]*ax[0]+d[1]*ax[1]+d[2]*ax[2]) / n; return Math.abs(2 * Math.atan2(Math.abs(p), Math.abs(d[3])) * 180 / Math.PI); };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(([q, SIDE]) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ side: SIDE, map: 'hue', quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })); }, [quality, side]);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  for (const id of guns) {
    const r = await page.evaluate(async (id) => {
      const g = window.__game, me = g.player, mod = await import('/src/game/character.ts');
      const THREE = await import('/node_modules/.vite/deps/three.js');
      me.yaw = 0; me.pitch = 0;
      const w = mod.newWeapon(id);
      me.switchTo(w.def.slot === 'knife' ? (me.slots.secondary ? 'secondary' : 'primary') : 'knife', g.time);
      await new Promise((res) => setTimeout(res, 700));
      me.slots[w.def.slot] = w;
      const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
      const cq = new THREE.Quaternion(), hq = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
      const probe = () => {
        g.vmScene.updateMatrixWorld(true);
        g.vmCamera.getWorldQuaternion(cq); const ci = cq.clone().invert();
        const B = {};
        g.vmScene.traverse((o) => { if (['Hand_L', 'Hand_R', 'LowerArm_L', 'LowerArm_R'].includes(o.name) && !B[o.name] && shown(o)) B[o.name] = o; });
        const out = {};
        for (const s of ['L', 'R']) {
          const h = B['Hand_' + s], la = B['LowerArm_' + s];
          if (!h) { out[s] = null; continue; }
          h.getWorldQuaternion(hq); hq.premultiply(ci);
          let ax = null;
          if (la) { h.getWorldPosition(v1); la.getWorldPosition(v2); ax = v1.sub(v2).applyQuaternion(ci).toArray(); }
          const pn = new THREE.Vector3(0, 0, 1).applyQuaternion(hq).toArray().map((x) => +x.toFixed(2));
          out[s] = { q: hq.toArray(), ax, pn };
        }
        return out;
      };
      const fr = [];
      let t0 = performance.now(), reloadAt = -1, reloadEnd = 0, endAt = Infinity, drawEndT = -1;
      me.switchTo(w.def.slot, g.time);
      const dur = w.def.shellReload ? 0.3 + w.def.mag * w.def.reloadTime : w.def.reloadTime;
      await new Promise((res) => {
        const f = (t) => {
          const tt = t - t0;
          if (drawEndT < 0 && g.time >= me.drawEnd) drawEndT = tt;
          fr.push({ t: tt, h: probe() });
          if (reloadAt < 0 && tt > w.def.drawTime * 1000 + 300) { w.mag = 0; w.reserve = 90; me.startReload(g.time); reloadAt = tt; reloadEnd = tt + dur * 1000; endAt = reloadEnd + 500; }
          if (tt < endAt) requestAnimationFrame(f); else res();
        };
        requestAnimationFrame(f);
      });
      return { fr, drawEndT, reloadAt, reloadEnd };
    }, id);
    const { fr } = r;
    const win = { drawEnd: [r.drawEndT - 250, r.drawEndT + 250], reloadStart: [r.reloadAt, r.reloadAt + 350], mid: [r.reloadAt + 350, r.reloadEnd - 450], reloadEnd: [r.reloadEnd - 450, r.reloadEnd + 250] };
    const res = { gun: id, side };
    for (const s of ['L', 'R']) for (const [m, [a, b]] of Object.entries(win)) {
      let peak = 0, peakT = 0, tw = 0, tot = 0, totT = 0, pnA = null, pnB = null;
      for (let i = 1; i < fr.length; i++) {
        const F = fr[i], P = fr[i - 1];
        if (F.t < a || F.t > b || !F.h[s] || !P.h[s]) continue;
        const d = qmul(F.h[s].q, qinv(P.h[s].q)); const dt = Math.max(1, F.t - P.t);
        const rate = ang(d) * (1000 / 60) / dt;
        if (rate > peak) { peak = rate; peakT = F.t; tw = twist(d, F.h[s].ax) * (1000 / 60) / dt; }
        for (let j = i - 1; j >= 0 && F.t - fr[j].t <= 150; j--) { if (!fr[j].h[s]) continue; const A = ang(qmul(F.h[s].q, qinv(fr[j].h[s].q))); if (A > tot) { tot = A; totT = F.t; pnA = fr[j].h[s].pn; pnB = F.h[s].pn; } }
      }
      const rel = (t) => (m === 'drawEnd' ? t - r.drawEndT : m === 'reloadStart' || m === 'mid' ? t - r.reloadAt : t - r.reloadEnd).toFixed(0);
      res[`${s}.${m}`] = { peak: +peak.toFixed(1), twist: +tw.toFixed(1), at: rel(peakT), tot150: +tot.toFixed(1), totAt: rel(totT), pn: pnA && `${pnA}->${pnB}`, flag: peak > 30 || tot > 70 };
    }
    console.log(JSON.stringify(res));
  }
} finally { await browser.close(); await server.close(); }
