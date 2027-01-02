// Quay video đặt bom THẬT (luật game: giữ E trong khu A ở Huế, bom thật hiện ra dưới đất) rồi gỡ bom từ phe Phòng thủ.
// Chạy: node production/qa/tools/plant-ground-video.mjs → production/qa/evidence/plant-ground-2026-12-24/ (video.html + khung JPEG)
// Không có ffmpeg (không cài): chụp JPEG liên tục kèm mốc thời gian, trang video.html phát lại theo thời gian thật.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const OUT = 'production/qa/evidence/plant-ground-2026-12-24';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0, showFps: 'off' })));
await page.goto(url, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.click('#play', { timeout: 120000 });
await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
await page.waitForTimeout(2000);
// Bỏ bot (cảnh yên, không ai bắn), bỏ thời gian mua, đưa người chơi vào giữa khu A
const info = await page.evaluate(async () => {
  const g = window.__game, p = g.player;
  g.bots.length = 0;
  if (g.match.phase === 'freeze') g.match.timeLeft = 0.05;
  return { phase: g.match.phase };
});
await page.waitForFunction(() => window.__game.match.phase === 'live', null, { timeout: 30000 });
await page.waitForTimeout(500);
const info2 = await page.evaluate(async () => {
  const g = window.__game, p = g.player;
  const { newWeapon } = await import('/src/game/character.ts');
  if (!p.slots.bomb) p.slots.bomb = newWeapon('bom');
  if (g.bombItem) { g.ground.remove?.(g.bombItem); g.bombItem = null; }
  g.bomb.state = 'carried'; g.bomb.carrier = p;
  const r = g.map.bombsites.A;
  const x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
  p.pos.set(x, p.pos.y + 3, z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
  p.current = 'bomb'; p.pitch = -0.2;
  return { x, z, phase: g.match.phase };
});
console.log('khu A', info, info2);
await page.waitForFunction(() => window.__game.match.phase === 'live' && window.__game.player.onGround, null, { timeout: 30000 });
await page.waitForTimeout(800);
console.log(await page.evaluate(() => { const g = window.__game, p = g.player; return { site: g.inBombsite(p.pos.x, p.pos.z), y: p.pos.y, yaw: p.yaw }; }));

const frames = []; const marks = []; const T0 = Date.now();
const film = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { const n = String(frames.length).padStart(4, '0'); await page.screenshot({ path: `${OUT}/f${n}.jpg`, type: 'jpeg', quality: 70 }); frames.push(Date.now() - T0); } };
const mark = (s) => { marks.push([frames.length, s]); console.log(frames.length, s); };
mark('cầm bom'); await film(1200);
// Đặt bom thật: giữ E (luật game: updateActions kiểm tra E đang giữ, trong khu, chưa đặt)
await page.keyboard.down('KeyE');
const started = await page.evaluate(() => { const g = window.__game; return g.player.action ? true : g.startAction(g.player, 'plant'); });
mark('bắt đầu đặt ' + started);
await film(3300);
await page.keyboard.up('KeyE');
const planted = await page.evaluate(() => { const g = window.__game, m = g.bombMesh; return { state: g.bomb.state, bomb: g.bomb.pos.toArray(), mesh: m.position.toArray(), visible: m.visible }; });
mark('đặt xong ' + JSON.stringify(planted));
await film(1500);
// Gỡ bom: đổi người chơi sang phe Phòng thủ (chỉ để quay), đứng cạnh bom, nhìn vào bom, giữ E
await page.evaluate(() => {
  const g = window.__game, p = g.player;
  p.side = 'defend';
  p.pitch = -0.5;
});
await page.keyboard.down('KeyE');
const def = await page.evaluate(() => { const g = window.__game; return g.player.action ? g.player.action.kind : g.startAction(g.player, 'defuse'); });
mark('bắt đầu gỡ ' + def);
await film(10800);
await page.keyboard.up('KeyE');
mark('sau gỡ ' + await page.evaluate(() => window.__game.bomb.state + ' ' + window.__game.match.phase));
await film(1200);
await ctx.close();
await browser.close(); await server.close();
writeFileSync(`${OUT}/frames.json`, JSON.stringify({ frames, marks }));
const html = `<!DOCTYPE html><meta charset=utf-8><title>Đặt bom xuống đất, gỡ bom</title><body style="margin:0;background:#000;color:#fff;font:14px sans-serif"><img id=v style="width:100%;max-width:1280px;display:block;margin:auto"><p style="text-align:center"><span id=m></span> — <button onclick="play()">Xem lại</button></p><script>const T=${JSON.stringify(frames)},M=${JSON.stringify(marks)};const v=document.getElementById('v'),mm=document.getElementById('m');let s;function play(){s=performance.now();step()}function step(){const t=performance.now()-s;let i=T.findIndex(x=>x>t);const k=i<0?T.length-1:Math.max(0,i-1);v.src='f'+String(k).padStart(4,'0')+'.jpg';let lab='';for(const [f,l] of M)if(f<=k)lab=l;mm.textContent='khung '+k+' · '+lab;if(i>=0)requestAnimationFrame(step)}for(let i=0;i<T.length;i++){new Image().src='f'+String(i).padStart(4,'0')+'.jpg'}play()</script>`;
writeFileSync(`${OUT}/video.html`, html);
console.log('xong', frames.length, 'khung', `${OUT}/video.html`);
