// Quay đặt bom + gỡ bom THẬT (luật game) ở Huế khu A, góc nhìn thứ nhất, và ảnh người thứ ba.
// Chạy: node production/qa/tools/plant-defuse-v6-video.mjs → production/qa/evidence/plant-defuse-v6-2026-12-24/
//  - Ván 1 (phe Tấn công): người chơi giữ E đặt bom; sau đó một bot Phòng thủ quỳ gỡ bom (ảnh người thứ ba).
//  - Ván 2, 3 (phe Phòng thủ, cảnh sát): bot Tấn công đặt bom thật (ảnh người thứ ba: bom trên lưng, quỳ đặt, bom nằm
//    lại), rồi người chơi giữ E gỡ: ván 2 tay không (10 s), ván 3 có bộ gỡ (5 s).
// Không có ffmpeg (không cài): chụp JPEG liên tục kèm mốc thời gian, video.html phát lại theo thời gian thật.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const OUT = 'production/qa/evidence/plant-defuse-v6-2026-12-24';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const frames = []; const marks = [];
let page;
// Mốc thời gian chỉ tính lúc quay (bỏ khoảng nạp trang / dựng cảnh giữa các đoạn)
let acc = 0;
const film = async (ms) => { const t0 = Date.now(), end = t0 + ms; while (Date.now() < end) { const n = String(frames.length).padStart(4, '0'); await page.screenshot({ path: `${OUT}/f${n}.jpg`, type: 'jpeg', quality: 70 }); frames.push(acc + Date.now() - t0); } acc += Date.now() - t0; };
const mark = (s) => { marks.push([frames.length, s]); console.log(frames.length, s); };
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });

async function open(side) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0, showFps: 'off' })), side);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  // Bot đứng yên (không não), bỏ thời gian mua
  await page.evaluate(() => { const g = window.__game; window.__bots = g.bots.slice(); g.bots.length = 0; if (g.match.phase === 'freeze') g.match.timeLeft = 0.05; });
  await page.waitForFunction(() => window.__game.match.phase === 'live', null, { timeout: 30000 });
  await page.waitForTimeout(400);
  return ctx;
}
/** Đưa nhân vật tới (dx, dz) so với tâm khu A, quay mặt theo yaw. */
const place = (who, dx, dz, yaw, pitch) => page.evaluate(([who, dx, dz, yaw, pitch]) => {
  const g = window.__game, r = g.map.bombsites.A;
  const c = who === 'me' ? g.player : g.chars.find((x) => x.id === who);
  c.pos.set((r.minX + r.maxX) / 2 + dx, 6, (r.minZ + r.maxZ) / 2 + dz); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0);
  c.yaw = yaw; c.pitch = pitch;
}, [who, dx, dz, yaw, pitch]);

/** Người chơi đứng cách nhân vật `id` 2 m (chếch trước-phải), nhìn vào nó — chụp người thứ ba. */
const watch = (id, side = 1) => page.evaluate(([id, side]) => {
  const g = window.__game, b = g.chars.find((c) => c.id === id), p = g.player;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  p.pos.set(b.pos.x + fx * 1.3 + fz * 1.5 * side, b.pos.y, b.pos.z + fz * 1.3 - fx * 1.5 * side); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
  const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z;
  p.yaw = Math.atan2(-dx, -dz); p.pitch = -0.42;
}, [id, side]);
// ---------- Ván 1: phe Tấn công, người chơi đặt bom ----------
let ctx = await open('attack');
await page.evaluate(async () => {
  const g = window.__game, p = g.player;
  const { newWeapon } = await import('/src/game/character.ts');
  if (!p.slots.bomb) p.slots.bomb = newWeapon('bom');
  if (g.bombItem) { g.ground.remove(g.bombItem); g.bombItem = null; }
  g.bomb.state = 'carried'; g.bomb.carrier = p; p.current = 'bomb';
});
await place('me', 0, 0, Math.PI, -0.2);
await page.waitForTimeout(900);
mark('V1 cầm bom (phe Tấn công)'); await film(1000);
await page.keyboard.down('KeyE');
mark('V1 đặt bom: ' + await page.evaluate(() => { const g = window.__game; return g.player.action ? 'đang' : g.startAction(g.player, 'plant'); }));
await film(3300);
await page.keyboard.up('KeyE');
mark('V1 đặt xong ' + JSON.stringify(await page.evaluate(() => { const g = window.__game; return { state: g.bomb.state, mesh: g.bombMesh.position.toArray().map((v) => +v.toFixed(2)) }; })));
await film(1300);
// Người thứ ba: bot Phòng thủ (cảnh sát) quỳ gỡ bom — tay không rồi có bộ gỡ, chụp từng giai đoạn từ 2 m
const defBot = await page.evaluate(() => { const g = window.__game; return g.chars.find((c) => c.alive && g.match.sideOf[c.team] === 'defend').id; });
await page.evaluate((id) => {
  const g = window.__game, b = g.chars.find((c) => c.id === id), m = g.bombMesh.position;
  b.pos.set(m.x, g.bomb.pos.y, m.z + 0.35); b.prevPos.copy(b.pos); b.vel.set(0, 0, 0); b.yaw = 0; b.onGround = true;
}, defBot);
await watch(defBot);
await page.waitForTimeout(600);
for (const kit of [false, true]) {
  await page.evaluate(([id, kit]) => { const g = window.__game, b = g.chars.find((c) => c.id === id); g.cancelAction(b); b.kit = kit; console.log('defuse', g.startAction(b, 'defuse')); }, [defBot, kit]);
  const d = kit ? 5 : 10;
  for (const [t, n] of [[0.04, 'vao'], [0.1, 'mo_nap'], [0.4, 'dang_go'], [0.75, 'dang_go2']]) {
    await page.waitForFunction(([id, t]) => { const g = window.__game, a = g.chars.find((c) => c.id === id).action; return !a || (g.time - a.start) / (a.end - a.start) >= t; }, [defBot, t], { timeout: 15000 });
    await shot(`tp_go_${kit ? 'bo_go' : 'tay_khong'}_${n}`);
  }
}
await ctx.close();

// ---------- Ván 2, 3: phe Phòng thủ (cảnh sát), bot đặt bom, người chơi gỡ ----------
for (const kit of [false, true]) {
  ctx = await open('defend');
  const carrier = await page.evaluate(async () => {
    const g = window.__game;
    let c = g.bomb.carrier;
    if (!c) {
      c = g.chars.find((x) => x.alive && g.match.sideOf[x.team] === 'attack');
      const { newWeapon } = await import('/src/game/character.ts');
      c.slots.bomb = newWeapon('bom');
      if (g.bombItem) { g.ground.remove(g.bombItem); g.bombItem = null; }
      g.bomb.state = 'carried'; g.bomb.carrier = c;
    }
    return c.id;
  });
  await place('me', 0.4, -3.2, Math.PI - 0.12, -0.25);   // quay mặt về phía bot mang bom (+z)
  await page.waitForTimeout(1800);   // người chơi rơi từ y 6 xuống mặt khu A
  await place(carrier, 0, 0, Math.PI, 0);
  // Bot không có não thì không chạy vật lý rơi: đặt thẳng lên mặt đất (cao bằng người chơi đã đứng trên khu A)
  await page.evaluate((id) => { const g = window.__game, c = g.chars.find((x) => x.id === id); c.pos.y = g.player.pos.y; c.prevPos.copy(c.pos); c.onGround = true; }, carrier);
  await page.waitForFunction((id) => { const g = window.__game; return g.chars.find((x) => x.id === id).onGround && g.player.onGround; }, carrier, { timeout: 10000 });
  await page.waitForTimeout(500);
  await watch(carrier);
  await page.waitForTimeout(500);
  if (!kit) await shot('tp_bot_mang_bom');
  console.log('bot đặt', await page.evaluate((id) => { const g = window.__game, c = g.chars.find((x) => x.id === id); c.current = 'bomb'; return g.startAction(c, 'plant') + ' ' + JSON.stringify({ ground: c.onGround, site: g.inBombsite(c.pos.x, c.pos.z) }); }, carrier));
  for (const [t, n] of [[0.12, 'ha_bom'], [0.4, 'go_ma'], [0.7, 'go_ma2'], [0.95, 'buong']]) {
    await page.waitForFunction(([id, t]) => { const g = window.__game, a = g.chars.find((c) => c.id === id).action; return !a || (g.time - a.start) / (a.end - a.start) >= t; }, [carrier, t], { timeout: 15000 });
    if (!kit) await shot('tp_dat_' + n);
  }
  await page.waitForTimeout(500);
  const st = await page.evaluate(() => window.__game.bomb.state);
  if (!kit) await shot('tp_bom_nam_lai');
  // Bot đặt xong thì đi chỗ khác (để người chơi tới gỡ)
  await page.evaluate((id) => { const g = window.__game, c = g.chars.find((x) => x.id === id); c.pos.x += 6; c.prevPos.copy(c.pos); }, carrier);
  await page.evaluate((kit) => { const g = window.__game, p = g.player, m = g.bombMesh.position; p.kit = kit;
    p.pos.set(m.x, m.y + 0.6, m.z + 0.7); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.yaw = 0; p.pitch = -0.3; }, kit);
  await page.waitForTimeout(800);
  mark(`V${kit ? 3 : 2} bom ${st}, cảnh sát ${kit ? 'có bộ gỡ' : 'tay không'}`); await film(900);
  // Đo va chạm: mỗi khung hình, OBB từng khối của kìm / bộ gỡ so với OBB từng khối của nắp bom (tay gỡ góc nhìn thứ nhất)
  await page.evaluate(async () => {
    const { OBB } = await import('/node_modules/three/examples/jsm/math/OBB.js');
    const st = window.__hit = { frames: 0, hits: 0, worst: 0, at: [] };
    const obbs = (root) => { const out = []; root.traverse((o) => { if (!o.isMesh || !o.visible) return; o.geometry.computeBoundingBox(); const b = new OBB().fromBox3(o.geometry.boundingBox); b.applyMatrix4(o.matrixWorld); out.push(b); }); return out; };
    const loop = () => {
      const g = window.__game, r = g.viewmodel.defuse, a = g.player.action;
      if (r && a && a.kind === 'defuse' && r.g.visible) {
        r.g.updateMatrixWorld(true);
        const tool = g.player.kit ? r.kit : r.pliers;
        // Thân bom: mọi khối trừ nắp (đo riêng) và dây (dây đang cắt là chỗ chạm cố ý)
        const skip = new Set(); r.lid.traverse((o) => skip.add(o)); for (const w of r.wires) { w.a.traverse((o) => skip.add(o)); w.b.traverse((o) => skip.add(o)); }
        const body = []; r.body.traverse((o) => { if (o.isMesh && o.visible && !skip.has(o)) { o.geometry.computeBoundingBox(); const b = new OBB().fromBox3(o.geometry.boundingBox); b.applyMatrix4(o.matrixWorld); body.push(b); } });
        const A = obbs(tool), B = obbs(r.lid).concat(body);
        st.frames++;
        let hit = false;
        for (const x of A) for (const y of B) if (x.intersectsOBB(y)) hit = true;
        if (hit) { st.hits++; if (st.at.length < 10) st.at.push(+((g.time - a.start) / (a.end - a.start)).toFixed(3)); }
      }
      requestAnimationFrame(loop);
    };
    loop();
  });
  await page.keyboard.down('KeyE');
  mark(`V${kit ? 3 : 2} gỡ: ` + await page.evaluate(() => { const g = window.__game, p = g.player; return (p.action ? p.action.kind : g.startAction(p, 'defuse')) + ' ' + JSON.stringify({ side: p.side, pos: p.pos.toArray(), bomb: g.bomb.pos.toArray(), def: g.bomb.defuser?.id, phase: g.match.phase }); }));
  // Trình duyệt tự động có lúc bắn 'blur' → Input.releaseAll() thả E giữa chừng (lỗi môi trường quay, làm lần quay v2 bị
  // huỷ gỡ). Giữ E: gửi lại keydown mỗi 0,5 s trong lúc quay.
  const keep = setInterval(() => { page.keyboard.down('KeyE').catch(() => {}); }, 500);
  await film(kit ? 5600 : 10600);
  clearInterval(keep);
  await page.keyboard.up('KeyE');
  console.log('va chạm kìm/bộ gỡ × thân bom + nắp', kit ? 'có bộ gỡ' : 'tay không', JSON.stringify(await page.evaluate(() => window.__hit)));
  mark(`V${kit ? 3 : 2} sau gỡ: ` + await page.evaluate(() => window.__game.bomb.state + ' ' + window.__game.match.phase));
  await film(1400);
  await ctx.close();
}
await browser.close(); await server.close();
writeFileSync(`${OUT}/frames.json`, JSON.stringify({ frames, marks }));
const html = `<!DOCTYPE html><meta charset=utf-8><title>Đặt bom, gỡ bom (quỳ)</title><body style="margin:0;background:#000;color:#fff;font:14px sans-serif"><img id=v style="width:100%;max-width:1280px;display:block;margin:auto"><p style="text-align:center"><span id=m></span> — <button onclick="play()">Xem lại</button></p><script>const T=${JSON.stringify(frames)},M=${JSON.stringify(marks)};const v=document.getElementById('v'),mm=document.getElementById('m');let s;function play(){s=performance.now();step()}function step(){const t=performance.now()-s;let i=T.findIndex(x=>x>t);const k=i<0?T.length-1:Math.max(0,i-1);v.src='f'+String(k).padStart(4,'0')+'.jpg';let lab='';for(const [f,l] of M)if(f<=k)lab=l;mm.textContent='khung '+k+' · '+lab;if(i>=0)requestAnimationFrame(step)}for(let i=0;i<T.length;i++){new Image().src='f'+String(i).padStart(4,'0')+'.jpg'}play()</script>`;
writeFileSync(`${OUT}/video.html`, html);
console.log('xong', frames.length, 'khung', `${OUT}/video.html`);
