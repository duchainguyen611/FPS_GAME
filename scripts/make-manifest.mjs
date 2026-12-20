// Chạy sau `vite build`: ghi dist/manifest.json — danh sách file của bản game + mã băm, để launcher
// (.exe và ứng dụng /app/) biết đã có bản mới chưa và chỉ tải lại những file thay đổi.
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = 'dist';
const ENTRY = 'play/index.html';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const git = (cmd) => { try { return execSync(`git ${cmd}`, { encoding: 'utf8' }).trim(); } catch { return ''; } };

const files = walk(DIST)
  .map((p) => relative(DIST, p).split(sep).join('/'))
  // Chỉ những gì game cần: trang play/ và assets/ (bỏ trang tải về, trang ứng dụng, ảnh, manifest)
  // (assets/main-* thuộc trang tải về, assets/app-* thuộc màn hình launcher của ứng dụng)
  .filter((p) => p.startsWith('play/') || (p.startsWith('assets/') && !/^assets\/(main|app)-/.test(p)))
  // File .glb nguồn để nhập map (DaNang.glb, 36,6 MB — scripts/import-mesh-map.mjs): launcher không cần tải về máy
  // người chơi. Chỉ bỏ đúng file nguồn: các .glb khác trong assets/map (vd. hue_shop_displays_v1.glb) game có tải.
  .filter((p) => p !== 'assets/map/DaNang.glb')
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
console.log(`manifest.json: bản ${pkg.version} (${build}), ${files.length} file`);
