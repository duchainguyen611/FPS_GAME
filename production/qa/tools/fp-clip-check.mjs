// Đo tay xuyên súng trong hoạt ảnh góc nhìn thứ nhất (nạp đạn R, khoe súng F, bắn 1 phát → kéo khoá/bơm).
// Mỗi 33 ms: lấy 8 góc + tâm của mọi khối hộp ngón / lòng bàn tay (FingerHand_L/R), đưa về hệ súng, thử "nằm trong
// mesh súng" bằng chẵn lẻ số lần cắt của 3 tia (đa số 2/3). Chỉ xét mesh súng cứng đang hiện (cả băng đạn đang cầm).
// Chạy: [SIDE=attack|defend] [TAG=truoc|sau] node production/qa/tools/fp-clip-check.mjs <súng,…> [reload,inspect,fire]
// → in bảng; ảnh khung tệ nhất: production/qa/evidence/fp-clip-check/<TAG>/<phe>/<súng>_<hành động>.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
// Nhận cả "ak47,glock18 reload" lẫn "ak47 glock18 reload" (cách nhau bằng dấu cách): từ nào là hành động thì vào acts.
const ACTIONS = new Set(['reload', 'inspect', 'fire', 'draw', 'idle']);
const words = process.argv.slice(2).flatMap((a) => a.split(',')).filter(Boolean);
const guns = words.filter((w) => !ACTIONS.has(w));
if (!guns.length) guns.push('ak47');
const actWords = words.filter((w) => ACTIONS.has(w));
const acts = actWords.length ? actWords : ['reload', 'inspect', 'fire'];
const side = process.env.SIDE ?? 'attack';
const team = side === 'attack' ? 'thief' : 'police';
const tag = process.env.TAG ?? 'truoc';
const dir = `production/qa/evidence/fp-clip-check/${tag}/${team}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const summary = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  if (process.env.STEADY) await page.addInitScript((k) => { window.__vmReloadSteady = Number(k); }, process.env.STEADY);
  if (process.env.NEWDR) await page.addInitScript(() => { window.__vmNewDR = true; });   // đo cách rút / nạp mới (đã tắt) để so
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  for (const id of guns) {
    for (const what of acts) {
      await page.evaluate(async ({ id }) => {
        const g = window.__game, me = g.player;
        const mod = await import('/src/game/character.ts');
        if (id === 'knife') { me.switchTo('knife', g.time); return; }
        const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      }, { id });
      await page.waitForTimeout(1800);
      const res = await page.evaluate(async ({ id, what }) => {
        const g = window.__game, me = g.player;
        const THREE = await import('/node_modules/.vite/deps/three.js');
        const r = g.viewmodel.guns.get(id)?.glb;
        if (!r?.hands) return { err: 'no hands' };
        const root = g.viewmodel.guns.get(id).g, gun = r.gun;
        const handRoots = ['L', 'R'].map((s) => root.getObjectByName('FingerHand_' + s));
        const inHand = (o) => { for (let p = o; p; p = p.parent) if (handRoots.includes(p)) return true; return false; };
        const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
        const tris = () => {
          gun.updateWorldMatrix(true, true);
          const inv = gun.matrixWorld.clone().invert(), list = [], m = new THREE.Matrix4(), a = new THREE.Vector3();
          gun.traverse((o) => {
            if (!o.isMesh || o.isSkinnedMesh || inHand(o) || !shown(o)) return;
            m.multiplyMatrices(inv, o.matrixWorld);
            const out = [], bb = new THREE.Box3();
            const pos = o.geometry.getAttribute('position'), idx = o.geometry.index, n = idx ? idx.count : pos.count;
            for (let i = 0; i < n; i++) { a.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m); out.push(a.x, a.y, a.z); bb.expandByPoint(a); }
            list.push({ name: o.name, T: new Float32Array(out), bb });
          });
          return list;
        };
        const cnt = (T, p, d) => {
          let c = 0;
          for (let o = 0; o < T.length; o += 9) {
            const e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2];
            const e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
            const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
            const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
            const iv = 1 / det, sx = p.x - T[o], sy = p.y - T[o + 1], sz = p.z - T[o + 2];
            const u = (sx * px + sy * py + sz * pz) * iv; if (u < 0 || u > 1) continue;
            const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
            const v = (d[0] * qx + d[1] * qy + d[2] * qz) * iv; if (v < 0 || u + v > 1) continue;
            if ((e2x * qx + e2y * qy + e2z * qz) * iv > 0) c++;
          }
          return c;
        };
        const INSET = 0.3; // góc hộp lùi 30 % về tâm: bỏ qua chạm sát mặt (≈ 1–3 mm), chỉ đếm cắm sâu
        const DIRS = [[0.577, 0.577, 0.577], [-0.7, 0.1, 0.7], [0.1, -0.7, -0.7]];
        // Từng mesh riêng (mesh chồng nhau không triệt tiêu chẵn lẻ); trả tên mesh chứa điểm
        const inside = (L, p) => { for (const e of L) if (e.bb.containsPoint(p) && DIRS.filter((d) => cnt(e.T, p, d) % 2 === 1).length >= 2) return e.name; return null; };
        const probe = () => {
          const L = tris();
          const inv = gun.matrixWorld.clone().invert(), res = { L: 0, R: 0, Ln: [], Rn: [], meshes: L.length, probes: 0 };
          handRoots.forEach((h, i) => {
            if (!h || !shown(h)) return;
            const s = i ? 'R' : 'L';
            h.traverse((o) => {
              if (!o.isMesh || o.isSkinnedMesh) return;   // mesh gộp cả bàn tay (skinHand): hộp bao trùm cả tay, không phải khối thật
              o.geometry.computeBoundingBox();
              const b = o.geometry.boundingBox, pts = [b.getCenter(new THREE.Vector3())];
              for (let k = 0; k < 8; k++) pts.push(new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).lerp(pts[0], INSET));
              res.probes += pts.length;
              let n = 0;
              let hit = null;
              for (const p of pts) { const q = inside(L, p.applyMatrix4(o.matrixWorld).applyMatrix4(inv)); if (q) { n++; hit = q; } }
              if (n) { res[s] += n; res[s + 'n'].push(`${(o.name || o.parent?.name).replace('fp_arms_', '')}>${hit}`); }
            });
          });
          return res;
        };
        if (what === 'reload') { me.weapon.mag = 1; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; me.startReload(g.time); }
        else if (what === 'draw') { const sl = me.weapon.def.slot; me.switchTo('knife', g.time); me.switchTo(sl, g.time + 0.001); }
        else if (what === 'fire') { g.viewmodel.onShot(); }
        else if (what === 'inspect') g.viewmodel.inspect();   // 'idle': đứng yên, không làm gì
        const out = [], t0 = performance.now();
        let worst = { t: -1, n: 0 };
        while (performance.now() - t0 < 3800) {
          const t = Math.round(performance.now() - t0), p = probe();
          const n = p.L + p.R;
          out.push({ t, clip: r.oneName ?? '-', w: r.hands.arms.map((a) => a.side + a.w.toFixed(2) + (a.mag ? ' m' + a.wm.toFixed(2) + '@' + (a.dm * 100).toFixed(0) : '')).join(' '), L: p.L, R: p.R, names: [...new Set([...p.Ln, ...p.Rn])].slice(0, 6).join(',') });
          if (n > worst.n) worst = { t, n };
          await new Promise((res) => setTimeout(res, 33));
        }
        const p0 = probe();
        return { out, worst, meshes: p0.meshes, probes: p0.probes };
      }, { id, what });
      if (res.err) { console.log(id, what, res.err); continue; }
      const bad = res.out.filter((o) => o.L + o.R > 0);
      const peak = Math.max(0, ...res.out.map((o) => o.L + o.R));
      const base = res.out[0].L + res.out[0].R;
      const line = `${id.padEnd(14)} ${what.padEnd(8)} khung xuyên ${String(bad.length).padStart(3)}/${res.out.length}  đỉnh ${peak} điểm (khung 0: ${base})  tệ nhất t=${res.worst.t}ms  [mesh súng ${res.meshes}, điểm dò ${res.probes}]`;
      console.log(line);
      for (const o of bad.slice(0, 40)) console.log(`   t=${o.t} ${o.clip} ${o.w} L${o.L} R${o.R} ${o.names}`);
      summary.push(line);
      // Ảnh khung tệ nhất: chạy lại hành động, chụp ở cùng thời điểm (không ghi trùng ảnh cũ: thư mục theo TAG)
      if (res.worst.t >= 0) {
        await page.waitForTimeout(800);
        await page.evaluate(({ what }) => { const g = window.__game, me = g.player; if (what === 'reload') { me.weapon.mag = 1; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; me.startReload(g.time); } else if (what === 'draw') { const sl = me.weapon.def.slot; me.switchTo('knife', g.time); me.switchTo(sl, g.time + 0.001); } else if (what === 'fire') g.viewmodel.onShot(); else if (what === 'inspect') g.viewmodel.inspect(); }, { what });
        await page.waitForTimeout(res.worst.t);
        writeFileSync(`${dir}/${id}_${what}.png`, await page.screenshot());
        await page.waitForTimeout(3000);
      }
      // Nạp đạn: ảnh các pha (300 / 800 / 1400 / 2000 ms) để so trước/sau → fp-clip-check/reload/<TAG>/<phe>/
      if (what === 'reload') {
        const rd = `production/qa/evidence/fp-clip-check/reload/${tag}/${team}`;
        mkdirSync(rd, { recursive: true });
        await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; me.startReload(g.time); });
        const r0 = Date.now();
        for (const ms of [300, 800, 1400, 2000]) { await page.waitForTimeout(Math.max(0, ms - (Date.now() - r0))); writeFileSync(`${rd}/${id}_${ms}.png`, await page.screenshot({ clip: { x: 640, y: 300, width: 640, height: 420 } })); }
        await page.waitForTimeout(3500);
      }
    }
  }
} finally { await browser.close(); await server.close(); }
console.log('\n== TÓM TẮT ==\n' + summary.join('\n'));
