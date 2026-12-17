import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const option = (key, fallback) => process.argv.find((v) => v.startsWith(`--${key}=`))?.slice(key.length + 3) ?? fallback;
const positive = (key, fallback, min = 1) => {
  const value = Number(option(key, fallback));
  if (!Number.isSafeInteger(value) || value < min) throw Error(`Invalid --${key}`);
  return value;
};
const replayFile = option('replay');
const replay = replayFile ? JSON.parse(await readFile(replayFile, 'utf8')) : null;
const maps = ['hue', 'ha_noi', 'sai_gon', 'da_nang'];
const selectedMap = option('map');
if (selectedMap && !maps.includes(selectedMap)) throw Error('Unknown map');
const limit = replay ? replay.trial.ordinal : positive('trials', 10000);
const fullRound = replay?.trial.stopOnRound ?? process.argv.includes('--full-round');
const tickLimit = replay?.trial.tickLimit ?? positive('ticks', fullRound ? 10000 : 900);
const seed = replay?.trial.runSeed ?? positive('seed', 20261217, 0);
const offset = replay?.trial.offset ?? positive('offset', 0, 0);
const mapBatch = replay?.trial.mapBatch ?? positive('map-batch', 1);
const lean = replay?.trial.lean ?? process.argv.includes('--lean');
const budgetMs = positive('budget-ms', 150000);
const inventoryProbe = replay ? !!replay.trial.inventoryProbe : !process.argv.includes('--natural-only');
const expectClean = process.argv.includes('--expect-clean');
const start = performance.now();
const dir = resolve(option('out', join('.scratch', 'playtest', new Date().toISOString().replace(/[:.]/g, '-'))));
await mkdir(dir, { recursive: true });

const git = (args) => execFileSync('git', args, { maxBuffer: 128 * 1024 * 1024 });
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const build = {
  version: pkg.version,
  commit: git(['rev-parse', 'HEAD']).toString().trim(),
  source: createHash('sha256').update(git(['diff', '--binary', 'HEAD', '--', 'src', 'play', 'public', 'package.json']))
    .update(await readFile('scripts/lib/playtest-runtime.mjs')).update(await readFile('scripts/playtest.mjs')).digest('hex'),
  profile: lean
    ? 'Vite local, original collision, AI and game ticks, visual model and radar allocation omitted'
    : 'Vite local, original collision, AI and game ticks, map rendering and eager prewarming disabled',
};
const report = {
  build, startedAt: new Date().toISOString(), seed, offset, mapBatch, requestedTrials: limit, tickLimit, budgetMs,
  stages: [...new Set([10, 100, 1000, 10000, limit].filter((n) => n <= limit))].sort((a, b) => a - b),
  started: 0, completed: 0, incomplete: 0, ticks: 0, roundsCompleted: 0, maximumBots: 0,
  coverage: {}, findings: {}, heapSamples: [], trials: [], browserErrors: [],
};
const save = (name, data) => writeFile(join(dir, name), JSON.stringify(data, null, 2));
const journal = (event) => appendFile(join(dir, 'trials.ndjson'), JSON.stringify(event) + '\n');
await writeFile(join(dir, 'report.json'), JSON.stringify(report, null, 2), { flag: 'wx' });

const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false, watch: null }, logLevel: 'error' });
let browser;
let interrupted = false;
process.on('SIGINT', () => { interrupted = true; });
process.on('SIGTERM', () => { interrupted = true; });
try {
  await server.listen();
  for (const channel of [undefined, 'msedge', 'chrome']) {
    try {
      browser = await chromium.launch({ channel, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
      break;
    } catch { /* Try the next installed Chromium. */ }
  }
  if (!browser) throw Error('Could not launch Chromium, Chrome or Edge');
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => report.browserErrors.push({ trial: report.started, message: e.message, stack: e.stack }));
  page.on('crash', () => report.browserErrors.push({ trial: report.started, message: 'Renderer crashed' }));
  await page.route('**/src/main.ts*', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `
      import { Game, DEFAULT_SETTINGS } from '/src/game/game.ts';
      import { installPlaytest } from '/scripts/lib/playtest-runtime.mjs';
      Game.prototype.frame = Game.prototype.prewarm = Game.prototype.prewarmAI = () => {};
      Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
      Game.prototype.presentRoundStart = () => {};
      const settings = { ...DEFAULT_SETTINGS, quality: 'low', ambient: 'off', music: 'off', voice: 'off' };
      const game = new Game(document.getElementById('game'), settings);
      if (${lean}) {
        game.hud.setMap = game.hud.buildPortraits = () => {};
        game.addCharacterModel = (c) => game.models.set(c.id, {
          root: new game.scene.constructor(),
          muzzleWorld: (out) => c.eye(out),
        });
      }
      window.playtest = installPlaytest(game);
    `,
  }));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.playtest);
  const cdp = await page.context().newCDPSession(page);
  async function heap() {
    await cdp.send('HeapProfiler.collectGarbage');
    const data = await cdp.send('Runtime.getHeapUsage');
    report.heapSamples.push({ afterTrial: report.started, bytes: data.usedSize, totalBytes: data.totalSize });
  }
  await heap();
  const simulationStart = performance.now();
  for (let i = 0; i < limit; i++) {
    if (interrupted) { report.stopped = 'interrupted by operator'; break; }
    if (i >= Math.min(10, limit) && performance.now() - simulationStart >= budgetMs) {
      report.stopped = 'wall-clock budget reached';
      break;
    }
    const trial = {
      ordinal: i + 1, offset, mapBatch, lean, runSeed: seed, seed: (seed + Math.imul(offset + i, 0x9e3779b1)) >>> 0,
      map: replay?.trial.selectedMap || selectedMap || maps[Math.floor((offset + i) / mapBatch) % maps.length],
      selectedMap: replay?.trial.selectedMap || selectedMap || null,
      tickLimit, fastStart: !fullRound, stopOnRound: fullRound, inventoryProbe,
    };
    report.started++;
    report.activeTrial = trial;
    await journal({ event: 'start', ...trial });
    let result;
    try {
      result = await page.evaluate((config) => window.playtest.run(config), trial);
    } catch (error) {
      report.incomplete++;
      report.stopped = 'browser evaluation failed';
      await journal({ event: 'incomplete', ordinal: trial.ordinal, error: String(error) });
      await save(`trial-${trial.ordinal}-incomplete.json`, {
        build, trial, coordinates: null, state: null, inputHistory: null, logs: [String(error), error.stack],
        reproduce: `npm run playtest -- --replay="${join(dir, `trial-${trial.ordinal}-incomplete.json`)}"`,
      });
      delete report.activeTrial;
      break;
    }
    const { findings, occurrences, coverage, ...metrics } = result;
    report.trials.push({ ...metrics, coverage, occurrences });
    await journal({ event: 'result', ...metrics, coverage, occurrences });
    if (result.completed) report.completed++;
    else report.incomplete++;
    report.ticks += result.ticks;
    report.roundsCompleted += result.roundsCompleted;
    report.maximumBots = Math.max(report.maximumBots, result.bots);
    for (const [key, value] of Object.entries(coverage)) report.coverage[key] = (report.coverage[key] ?? 0) + value;
    for (let k = 0; k < findings.length; k++) {
      const issue = findings[k];
      const filename = `trial-${trial.ordinal}-${k + 1}-${issue.kind}.json`;
      report.findings[issue.kind] = (report.findings[issue.kind] ?? 0) + 1;
      await save(filename, {
        build, trial, ...issue, logs: [...report.browserErrors.filter((e) => e.trial === trial.ordinal), issue.message],
        reproduce: `npm run playtest -- --replay="${join(dir, filename)}" --budget-ms=${Math.max(budgetMs, Math.ceil(performance.now() - simulationStart + 30000))}`,
        replayNote: 'Replays the complete seeded trial prefix in a fresh local browser, preserving cross-match state. Input history records observed game commands, not a synthetic result.',
      });
    }
    if (report.stages.includes(report.started)) {
      await heap();
      console.log(`${report.completed}/${report.started} simulations completed, ${report.ticks} ticks, ${report.roundsCompleted} rounds; findings ${JSON.stringify(report.findings)}`);
    }
    delete report.activeTrial;
    if (findings.length || report.stages.includes(report.started) || report.started % 100 === 0) await save('report.json', report);
  }
  if (report.heapSamples.at(-1)?.afterTrial !== report.started) await heap();
  const warmed = report.heapSamples.filter((entry) => entry.afterTrial >= 100);
  if (warmed.length >= 2) {
    report.heapTrend = {
      fromTrial: warmed[0].afterTrial, toTrial: warmed.at(-1).afterTrial,
      changeBytes: warmed.at(-1).bytes - warmed[0].bytes,
      scope: 'JavaScript heap after forced garbage collection; excludes GPU memory',
    };
  }
  if (replay) {
    report.replayMatched = report.trials.at(-1)?.occurrences[replay.kind] > 0;
  }
} catch (error) {
  report.stopped = 'setup or monitoring failed';
  report.infrastructureError = String(error.stack ?? error);
  console.error(error);
} finally {
  await browser?.close();
  await server.close();
  report.elapsedMs = Math.round(performance.now() - start);
  await save('report.json', report);
  console.log(`${report.completed} completed, ${report.incomplete} incomplete, ${report.requestedTrials - report.started} not started. Report: ${join(dir, 'report.json')}`);
  const replayFailed = replay && report.replayMatched === expectClean;
  const findingsFailed = process.argv.includes('--fail-on-findings') && Object.keys(report.findings).length > 0;
  if (interrupted || report.infrastructureError || report.incomplete || replayFailed || findingsFailed) process.exitCode = 1;
}
