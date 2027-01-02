// Boss ở cách máy quay bao xa, lệch trái phải bao nhiêu trong khung hình, suốt phim xuất hiện: cho bộ dựng tiếng động đặt tiếng đúng chỗ.
//   node scripts/vuot-ai-duong-phim.mjs [boss,boss]  → tools/creature-voices/duong_phim.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const { openMatch, BOSSES, goTo } = await import('./lib/vuot-ai-tran.mjs'), { prepare } = await import('./lib/vuot-ai-soi-vuong.mjs');
const OUT = 'tools/creature-voices/duong_phim.json', all = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}, { p, server, browser } = await openMatch({ tag: 'xuong' }); await prepare(p);
for (const k of process.argv[2]?.split(',') ?? BOSSES) {
  await goTo(p, k);
  all[k] = await p.evaluate(async ([k, n]) => {
    const g = window.__game, m = g.vuc, E = window.__E, cam = g.camera, V = cam.position.constructor, R = g.renderer, draw = R.render, v = new V(), rows = []; R.render = () => {};
    window.__clock.hold(); window.__ear.fake(); await window.__clock.rest(60); m.jump(n, k, 'boss'); for (let i = 0; i < 70; i++) window.__clock.step(1000 / 60); m.jump(n, k, 'boss');
    for (let t = 0; t < E.introSecs(k); t += 0.1) { const o = g.vucStage.visuals.boss.root; o.updateMatrixWorld(true); cam.updateMatrixWorld(true); v.setFromMatrixPosition(o.matrixWorld); v.y += 2; const far = v.distanceTo(cam.position); v.applyMatrix4(cam.matrixWorldInverse); const w = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect * Math.max(0.1, -v.z); rows.push([+t.toFixed(1), +far.toFixed(1), v.z > 0 ? (v.x > 0 ? 1 : -1) : +Math.max(-1, Math.min(1, v.x / w)).toFixed(2)]); for (let i = 0; i < 6; i++) window.__clock.step(1000 / 60); }
    window.__ear.free(); window.__clock.free(); R.render = draw; return rows;
  }, [k, BOSSES.indexOf(k) + 1]);
  console.log(k, all[k].filter((_, i) => i % 12 === 0).map(([t, d, x]) => `${t}s ${d}m ${x}`).join(' | '));
}
writeFileSync(OUT, JSON.stringify(all)); await browser.close(); await server.close(); process.exit(0);
