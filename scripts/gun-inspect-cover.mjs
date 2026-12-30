// Đo lúc khoe súng (F): bao nhiêu % hình súng trên màn hình bị tay che (góc nhìn thứ nhất).
// node scripts/gun-inspect-cover.mjs <attack|defend> [mã súng…]   (không ghi mã = mọi súng; cần shot-server, SHOT_URL)
// Mỗi mốc vẽ hai lần vào khung nhỏ: chỉ có súng, rồi súng + tay; phần súng mất đi là phần bị che.
import { chromium } from 'playwright';
const [side = 'defend', ...ids] = process.argv.slice(2), base = process.env.SHOT_URL ?? 'http://localhost:5199/'; let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
await page.goto(base + 'play/', { timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
const all = await page.evaluate(async (side) => {
  const g = window.__game, T = await import('/@id/three'); g.startPractice('hue', 0, side); const nw = (await import('/src/game/character.ts')).newWeapon, { WEAPONS } = await import('/src/game/weapons.ts');
  await new Promise((r) => setTimeout(r, 800));
  let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; const draw = g.renderer.render.bind(g.renderer); g.renderer.render = () => {}; g.adaptResolution = () => {};
  await new Promise((r) => setTimeout(r, 100));
  const step = () => { now += 1000 / 60; g.frame(now); }, W = 480, H = 270, rt = new T.WebGLRenderTarget(W, H), buf = new Uint8Array(W * H * 4), red = new T.MeshBasicMaterial({ color: 0xff0000, side: T.DoubleSide, toneMapped: false }), green = new T.MeshBasicMaterial({ color: 0x00ff00, side: T.DoubleSide, toneMapped: false });
  window.__cover = (id) => {
    const me = g.player, w = nw(id), vm = g.viewmodel; me.slots.primary = me.slots.secondary = undefined; const slot = w.def.slot; me.slots[slot] = w; me.current = 'knife'; me.switchTo(slot, g.time);
    for (let i = 0; i < w.def.drawTime * 60 + 45; i++) step();
    const root = vm.guns.get(id).g, measure = () => {
      const old = [], hide = []; g.vmScene.traverse((o) => { if (!o.visible) return; if (o.isMesh) { let mine = false; for (let p = o; p; p = p.parent) if (p === root) mine = true; if (mine) old.push([o, o.material, /^fp_arms/.test(o.name)]); else hide.push(o); } else if (o.isSprite || o.isPoints || o.isLine) hide.push(o); });
      for (const o of hide) o.visible = false; for (const [o, , arm] of old) o.material = arm ? green : red;
      const count = (arms) => { for (const [o, , arm] of old) if (arm) o.visible = arms; const rt0 = g.renderer.getRenderTarget(); g.renderer.setRenderTarget(rt); g.renderer.setClearColor(0, 0); g.renderer.clear(); draw(g.vmScene, g.vmCamera); g.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); g.renderer.setRenderTarget(rt0); let r = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] > 100 && buf[i + 1] < 60) r++; return r; };
      const a = count(false), b = count(true); for (const [o, m, arm] of old) { o.material = m; if (arm) o.visible = true; } for (const o of hide) o.visible = true; return a ? 1 - b / a : 0; };
    const rest = measure(), out = []; vm.inspect(); for (let i = 0; i < 400 && vm.inspectT >= 0; i++) { step(); if (i % 8 === 0 && vm.inspectT >= 0) out.push([vm.inspectT, measure()]); }
    return { rest, out };
  };
  return Object.values(WEAPONS).filter((d) => d.slot === 'primary' || d.slot === 'secondary').map((d) => d.id);
}, side);
const p = (x) => String(Math.round(x * 100)).padStart(3) + '%';
console.log('súng'.padEnd(15) + 'lúc cầm | khoe: nửa đầu tb, cao nhất | nửa sau tb, cao nhất');
for (const id of ids.length ? ids : all) {
  const r = await page.evaluate((id) => window.__cover(id), id), half = (a, b) => { const v = r.out.filter(([t]) => t >= a && t < b).map((x) => x[1]); return [v.reduce((s, x) => s + x, 0) / Math.max(1, v.length), Math.max(0, ...v)]; }, [m1, x1] = half(0.1, 0.5), [m2, x2] = half(0.55, 0.92);
  console.log(id.padEnd(15) + p(r.rest) + '    | ' + p(m1) + ' ' + p(x1) + ' | ' + p(m2) + ' ' + p(x2));
}
await browser.close();
