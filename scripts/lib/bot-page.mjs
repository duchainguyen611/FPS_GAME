// Mở game trong trình duyệt ẩn, chỉ có logic, không vẽ hình. Dùng chung cho bot-10.mjs và bot-choi-thu.mjs.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e8 });

/**
 * both: bản git (vd. 'HEAD') → cả hai đội chạy não bot của bản đó.
 * rival: bản git → nạp thêm não của bản đó cạnh não đang có (window.__OldBrain), để hai não đấu nhau trong cùng một trận.
 */
function brainPlugin({ both, rival }) {
  const root = process.cwd().replace(/\\/g, '/'), files = rival ? new Set(git('ls-tree', '-r', '--name-only', rival, 'src/ai').split('\n')) : null;
  const at = (id) => id.split('?')[0].replace(/\\/g, '/').match(/\/src\/ai-cu\/(.+)$/)?.[1];
  return {
    name: 'nao-cu', enforce: 'pre',
    resolveId(src, from) {
      if (!files) return null;
      const abs = src.startsWith('/src/ai-cu/') ? root + src : from && at(from) && src.startsWith('.') ? path.posix.resolve(path.posix.dirname(`${root}/src/ai-cu/${at(from)}`), src) : null;
      const rel = abs && at(abs);
      if (rel) return [rel, `${rel}.ts`, `${rel}/index.ts`].filter((f) => files.has(`src/ai/${f}`)).map((f) => `${root}/src/ai-cu/${f}`)[0] ?? null;
      return abs ? this.resolve(abs, undefined, { skipSelf: true }) : null;
    },
    load(id) {
      const old = at(id);
      if (old && files) return git('show', `${rival}:src/ai/${old}`);
      const f = both && id.split('?')[0].replace(/\\/g, '/').match(/src\/ai\/[\w/-]+\.ts$/)?.[0];
      return f ? git('show', `${both}:${f}`) : null;
    },
  };
}

export async function botPages({ both, rival } = {}) {
  const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error', plugins: both || rival ? [brainPlugin({ both, rival })] : [] });
  await server.listen();
  let browser;
  for (const channel of [undefined, 'msedge', 'chrome']) {
    try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--disable-renderer-backgrounding'] }); break; } catch { /* thử trình duyệt khác */ }
  }
  if (!browser) throw new Error('Không mở được trình duyệt');
  return {
    /** Một trang đã có window.__game cho bản đồ này. */
    async open(map) {
      const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } }), page = await ctx.newPage();
      page.setDefaultTimeout(0);
      page.on('pageerror', (e) => console.log('LỖI TRANG', map, e.message));
      await page.route('**/src/main.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: `
        import { Game, DEFAULT_SETTINGS } from './game/game.ts';
        import { Audio3D } from './audio/audio.ts';
        ${rival ? "import { TeamBrain as Old } from '/src/ai-cu/teamBrain.ts'; window.__OldBrain = Old;" : ''}
        Game.prototype.frame = Game.prototype.prewarm = () => {};
        Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
        Audio3D.prototype.ensure = () => {};
        window.__game = new Game(document.getElementById('game'), { ...DEFAULT_SETTINGS, map: '${map}' });` }));
      await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => !!window.__game, null, { timeout: 60000 });
      return { ctx, page };
    },
    async close() { await browser.close(); await server.close(); },
  };
}
