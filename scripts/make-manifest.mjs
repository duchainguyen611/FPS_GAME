// Chạy sau `vite build`: ghi dist/manifest.json — danh sách file của bản game + mã băm, để launcher
// (.exe và ứng dụng /app/) biết đã có bản mới chưa và chỉ tải lại những file thay đổi.
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = process.env.DIST ?? 'dist';   // đóng gói thử ra thư mục khác thì đặt biến DIST
const ENTRY = 'play/index.html';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const git = (cmd) => { try { return execSync(`git ${cmd}`, { encoding: 'utf8' }).trim(); } catch { return ''; } };

/**
 * Mô hình bản đồ (assets/map/*.glb) mà mã game đã dựng có nhắc tên → phải có trong bản tải. Đọc từ chính các file .js của
 * dist nên thêm / đổi bản đồ trong mã là tự có, không phải sửa ở đây. File không ai nhắc tên (bản cũ, bản thử) thì launcher
 * không tải; file gốc vẫn nằm trong public/ và trên trang web. Tên không có đuôi: mapData.ts ghép '.glb' lúc chạy.
 */
const gameJs = walk(join(DIST, 'assets')).filter((p) => p.endsWith('.js')).map((p) => readFileSync(p, 'utf8')).join('\n');
const mapInUse = (file) => {
  const base = file.slice(0, -'.glb'.length);
  return gameJs.includes(`/${file}`) || ['"', "'", '`'].some((q) => gameJs.includes(`${q}${file}${q}`) || gameJs.includes(`${q}${base}${q}`));
};
/** Bản đồ chỉ dùng khi tự bật cờ thử nghiệm (localStorage 'diem-nong-danang-v2' = 'off'): 45 MB, không bắt mọi người tải. */
const MAP_TRIAL_ONLY = new Set(['map_da_nang.glb']);
const skippedMaps = [];
const keepFile = (p) => {
  const map = /^assets\/map\/([^/]+\.glb)$/.exec(p)?.[1];
  if (!map || (mapInUse(map) && !MAP_TRIAL_ONLY.has(map))) return true;
  skippedMaps.push(map);
  return false;
};

const files = walk(DIST)
  .map((p) => relative(DIST, p).split(sep).join('/'))
  // Chỉ những gì game cần: trang play/ và assets/ (bỏ trang gốc, trang ứng dụng, manifest)
  // (assets/main-* thuộc trang gốc, assets/app-* thuộc màn hình launcher của ứng dụng)
  .filter((p) => p.startsWith('play/') || (p.startsWith('assets/') && !/^assets\/(main|app)-/.test(p)))
  // File .glb nguồn để nhập map (DaNang.glb, 36,6 MB — scripts/import-mesh-map.mjs): launcher không cần tải về máy
  // người chơi. Chỉ bỏ đúng file nguồn: các .glb khác trong assets/map (vd. hue_shop_displays_v1.glb) game có tải.
  .filter((p) => p !== 'assets/map/DaNang.glb')
  .filter(keepFile)
  .sort()
  .map((path) => {
    const buf = readFileSync(join(DIST, path));
    return { path, size: buf.length, sha256: createHash('sha256').update(buf).digest('hex') };
  });
if (!files.some((f) => f.path === ENTRY)) throw new Error(`Thiếu ${ENTRY} trong dist/`);

// Mã bản dựng: đổi mỗi khi nội dung game đổi (băm của toàn bộ danh sách file)
const build = createHash('sha256').update(files.map((f) => `${f.path}:${f.sha256}`).join('\n')).digest('hex').slice(0, 12);
const commit = (process.env.GITHUB_SHA || git('rev-parse HEAD')).slice(0, 7);
const notes = git('log -8 --format=%s').split('\n').filter(Boolean);

const manifest = { name: 'Điểm Nóng', version: pkg.version, build, commit, entry: ENTRY, date: new Date().toISOString(), notes, files };
writeFileSync(join(DIST, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`manifest.json: bản ${pkg.version} (${build}), ${files.length} file, ${(files.reduce((s, f) => s + f.size, 0) / 1e6).toFixed(1)} MB`);
if (skippedMaps.length) console.log(`Không đưa vào bản tải (game không dùng): ${skippedMaps.join(', ')}`);
