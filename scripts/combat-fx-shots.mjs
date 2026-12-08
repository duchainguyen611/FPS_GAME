// Chụp hiệu ứng chiến đấu (lửa đầu nòng, lỗ đạn, tia lửa, khói) và đo thời gian vẽ khi đang có nhiều hiệu ứng.
// Chạy: node scripts/combat-fx-shots.mjs <nhãn> [--map=hue] [--q=medium,high,ultra]
// → production/qa/evidence/gfx/<nhãn>/fx_<map>_<mức>_<cảnh>.png + fx_timing.json
// Cảnh: tuong (xả loạt vào tường vữa), kimloai (bắn vào xe), gocnhin3 (bot bắn về phía camera), giua_loat (khung hình lúc đang bắn).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'truoc';
// --fx=off: tắt hiệu ứng chiến đấu kiểu mới (y như trước bước 4) để có ảnh "trước" cùng cảnh, cùng mức đồ họa
const fxOff = process.argv.includes('--fx=off');
const map = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue';
const qualities = (process.argv.find((a) => a.startsWith('--q='))?.slice(4) ?? 'medium,high,ultra').split(',');
const dir = `production/qa/evidence/gfx/${label}`;
mkdirSync(dir, { recursive: true });

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt');
const errors = [];
const timing = {};
try {
  for (const q of qualities) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    await page.addInitScript(([m, q]) => {
      localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: q, map: m, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
    }, [map, q]);
    await page.goto(url, { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
    await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    if (fxOff) await page.evaluate(() => { const g = window.__game; g.effects.setFancy(false); g.viewmodel.fancy = false; });
    // Đợi lưới tam giác (đặt lỗ đạn lên mặt tường thật) dựng xong ở mức Cao / Cực cao
    const gridInfo = await page.evaluate(async () => {
      const g = window.__game, t0 = performance.now();
      while (g.effects.isFancy && !(g.effects.grid?.ready) && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 50));
      return { ready: !!g.effects.grid?.ready, waitedMs: Math.round(performance.now() - t0) };
    });
    console.log(`[${q}] lưới tam giác:`, JSON.stringify(gridInfo));
    // Chuẩn bị: hết giờ chờ đầu vòng, chỉ giữ người chơi + 1 bot, người chơi cầm AK đầy đạn
    await page.evaluate(() => {
      const g = window.__game, p = g.player;
      g.match.phase = 'live'; g.phase = 'live';
      g.match.timeLeft = 999;
      const bot = g.chars.find((c) => c !== p && c.team !== p.team);
      window.__fxBot = bot;
      // Tắt AI của bot này (đứng yên làm mẫu)
      const ctl = g.bots.find((x) => x.c === bot); if (ctl) ctl.update = () => {};
      for (const c of g.chars) if (c !== p && c !== bot) { c.alive = false; c.pos.set(0, -50, 0); c.prevPos.copy(c.pos); }
      p.money = 16000;
      g.buy(p, 'ak47', true);
      g.switchWeapon(p, 'primary');
      p.drawEnd = 0;
      window.__fxSpots = (() => {
        // Tia từ a tới b có bị hộp nào (khác hộp đích) chắn không
        const blocked = (a, b, skip) => {
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
          for (const bx of g.boxes) {
            if (bx === skip || bx.noShot) continue;
            let t0 = 0, t1 = 1, ok = true;
            for (const [o, d, mn, mx] of [[a.x, dx, bx.minX, bx.maxX], [a.y, dy, bx.minY, bx.maxY], [a.z, dz, bx.minZ, bx.maxZ]]) {
              if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { ok = false; break; } continue; }
              let ta = (mn - o) / d, tb = (mx - o) / d;
              if (ta > tb) [ta, tb] = [tb, ta];
              t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
              if (t0 > t1) { ok = false; break; }
            }
            if (ok && t1 > 0.001 && t0 < 0.98) return true;
          }
          return false;
        };
        const near = (kind) => {
          // Mặt hộp lớn của loại vật liệu, chỗ đứng trước mặt 6 m còn trống
          let best = null;
          for (const b of g.boxes) {
            if (b.kind !== kind || b.noShot || b.maxY - b.minY < (kind === 'wall' ? 2.5 : 1.2) || Math.min(b.maxX - b.minX, b.maxZ - b.minZ) > 30) continue;
            const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
            for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const fx = nx ? (nx > 0 ? b.maxX : b.minX) : cx, fz = nz ? (nz > 0 ? b.maxZ : b.minZ) : cz;
              const sx = fx + nx * 5.5, sz = fz + nz * 5.5;
              if (!g.nav.isFree(sx, sz, b.minY) || Math.abs(b.minY) > 0.3) continue;
              const look = { x: fx, y: b.minY + 1.4, z: fz };
              if (blocked({ x: sx, y: b.minY + 1.6, z: sz }, look, b)) continue;
              // Đằng sau người chơi phải trống (chỗ đứng cho góc nhìn thứ ba)
              const d = Math.hypot(sx, sz);
              if (!best || d < best.d) best = { d, at: { x: sx, y: b.minY, z: sz }, look };
            }
          }
          return best;
        };
        return { wall: near('wall'), metal: near('car') ?? near('truck') ?? near('moto') };
      })();
    });
    const shoot = async (spot, n) => {
      await page.evaluate((s) => {
        const g = window.__game, p = g.player;
        p.pos.set(s.at.x, s.at.y, s.at.z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
        const dx = s.look.x - s.at.x, dz = s.look.z - s.at.z;
        p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(s.look.y - (s.at.y + 1.6), Math.hypot(dx, dz));
        p.weapon.mag = 30; p.recoil = 0;
        g.effects.clearDecals?.();
      }, spot);
      await page.waitForTimeout(250);
      for (let i = 0; i < n; i++) {
        await page.evaluate((s) => {
          const g = window.__game, p = g.player; p.weapon.mag = 30; p.nextFire = 0; p.recoil = 0;
          // Rải đạn quanh điểm ngắm (±1,5°) để thấy nhiều lỗ
          const dx = s.look.x - s.at.x, dz = s.look.z - s.at.z;
          p.yaw = Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 0.05;
          p.pitch = Math.atan2(s.look.y - (s.at.y + 1.6), Math.hypot(dx, dz)) + (Math.random() - 0.5) * 0.05;
          g.tryFire(p, true);
        }, spot);
        await page.waitForTimeout(95);
      }
    };
    const rows = [];
    const sp = await page.evaluate(() => window.__fxSpots);
    const shots = [];
    if (sp.wall) shots.push(['tuong', sp.wall]);
    if (sp.metal) shots.push(['kimloai', sp.metal]);
    for (const [name, s] of shots) {
      await shoot(s, 9);
      await page.evaluate(() => {
        const g = window.__game, p = g.player;
        p.weapon.mag = 30; p.nextFire = 0; g.tryFire(p, true);
        // Dừng hình đúng khung vừa bắn (hiệu ứng và tay súng không cập nhật) để chụp lửa đầu nòng
        window.__fxFreeze = [g.effects.update, g.viewmodel.update];
        // Cho tay súng chạy 1 nhịp rất ngắn để hiện chớp lửa, rồi dừng
        g.viewmodel.update(g.player, 0.001, g.time, 0, 0);
        g.effects.update(0.001);
        g.effects.update = () => {}; g.viewmodel.update = () => {};
      });
      await page.waitForTimeout(120);
      await page.screenshot({ path: `${dir}/fx_${map}_${q}_${name}_giua_loat.png` });
      await page.evaluate(() => { const g = window.__game; [g.effects.update, g.viewmodel.update] = window.__fxFreeze; });
      await page.waitForTimeout(260);
      await page.screenshot({ path: `${dir}/fx_${map}_${q}_${name}_sau_80ms.png` });
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${dir}/fx_${map}_${q}_${name}_vet.png` });
    }
    // Góc nhìn thứ ba: bot đứng 7 m bắn chéo qua mặt người chơi
    if (sp.wall) {
      await page.evaluate((s) => {
        const g = window.__game, p = g.player, b = window.__fxBot;
        p.pos.set(s.at.x, s.at.y, s.at.z); p.prevPos.copy(p.pos);
        const dx = s.look.x - s.at.x, dz = s.look.z - s.at.z, d = Math.hypot(dx, dz);
        // Bot đứng trước mặt người chơi 4,5 m, bắn ngang sang bên (thấy lửa đầu nòng từ cạnh)
        b.alive = true; b.health = 100;
        b.slots.primary = { def: p.slots.primary.def, mag: 30, reserve: 90 }; g.switchWeapon(b, 'primary'); b.drawEnd = 0;
        b.pos.set(s.at.x + (dx / d) * 4.5, s.at.y, s.at.z + (dz / d) * 4.5); b.prevPos.copy(b.pos);
        p.yaw = Math.atan2(-dx, -dz); p.pitch = -0.08;
        b.yaw = p.yaw + Math.PI / 2;
        b.pitch = 0;
        window.__fxBotAim = b.yaw;
      }, sp.wall);
      await page.waitForTimeout(300);
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => { const g = window.__game, b = window.__fxBot; b.drawEnd = 0; b.yaw = window.__fxBotAim; b.weapon.mag = Math.max(b.weapon.mag, 10); b.nextFire = 0; b.recoil = 0; g.tryFire(b, true); });
        await page.waitForTimeout(110);
      }
      await page.evaluate(() => {
        const g = window.__game, b = window.__fxBot;
        b.yaw = window.__fxBotAim; b.nextFire = 0; g.tryFire(b, true);
        window.__fxFreeze = [g.effects.update, g.viewmodel.update];
        // Cho tay súng chạy 1 nhịp rất ngắn để hiện chớp lửa, rồi dừng
        g.viewmodel.update(g.player, 0.001, g.time, 0, 0);
        g.effects.update(0.001);
        g.effects.update = () => {}; g.viewmodel.update = () => {};
      });
      await page.waitForTimeout(120);
      await page.screenshot({ path: `${dir}/fx_${map}_${q}_gocnhin3.png` });
      await page.evaluate(() => { const g = window.__game; [g.effects.update, g.viewmodel.update] = window.__fxFreeze; });
    }
    // Đo: vẽ khung hình khi vừa xả 30 viên (hạt + khói + vết còn trên màn hình)
    if (sp.wall) {
      await shoot(sp.wall, 4);
      const ms = await page.evaluate(() => {
        const g = window.__game, p = g.player, gl = g.renderer.getContext(), px = new Uint8Array(4);
        for (let i = 0; i < 30; i++) { p.weapon.mag = 30; p.nextFire = 0; g.tryFire(p, true); }
        const frame = () => { g.effects.update(1 / 240); g.render(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
        for (let i = 0; i < 10; i++) frame();
        let best = Infinity;
        for (let k = 0; k < 3; k++) {
          const t0 = performance.now();
          for (let i = 0; i < 30; i++) frame();
          best = Math.min(best, (performance.now() - t0) / 30);
        }
        return best;
      });
      rows.push({ spot: 'xa_30_vien', ms: +ms.toFixed(2) });
    }
    timing[q] = rows;
    console.log(`[${q}]`, rows.map((r) => `${r.spot} ${r.ms} ms (~${Math.round(1000 / r.ms)} FPS)`).join(', '));
    await page.close();
  }
  writeFileSync(`${dir}/fx_timing.json`, JSON.stringify({ map, timing }, null, 2));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) console.log('\nLỗi trong trang:\n' + [...new Set(errors)].join('\n'));
