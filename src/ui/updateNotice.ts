/**
 * Báo ở sảnh khi máy chủ đã có bản game mới hơn bản đang chạy (người dùng 2026-12-27: bản web và launcher phải có đủ như trong mã).
 * Launcher chỉ thấy bản mới lúc mở; ai để game mở sẵn thì chơi mãi bản cũ mà không biết.
 */
const META = 'diem-nong-meta';

/** Có bản mới hơn bản đang chạy không. Thiếu một trong hai (mất mạng, chạy dev) thì coi như không. */
export const isNewer = (running: string | null, latest: string | null) => !!running && !!latest && running !== latest;

async function buildOnServer(manifest: URL): Promise<string | null> {
  try {
    const res = await fetch(manifest, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const build = res.ok ? ((await res.json()) as { build?: unknown }).build : null;
    return typeof build === 'string' ? build : null;
  } catch { return null; }
}

/** Bản launcher đang cài trên máy (launcher.ts ghi vào META ở địa chỉ /app/current khi cài xong). */
async function installedBuild(): Promise<string | null> {
  try { return ((await (await (await caches.open(META)).match(new URL('../../current', location.href)))?.json()) as { build?: string } | undefined)?.build ?? null; } catch { return null; }
}

/** Bắt đầu theo dõi: xem lúc mở, mỗi khi quay lại cửa sổ và mỗi `every` mili giây. Hiện `btn` khi có bản mới; bấm thì về launcher (ứng dụng) hoặc tải lại trang (web). */
export async function watchUpdates(btn: HTMLElement, inApp: boolean, every = 300000) {
  const manifest = new URL(inApp ? '../../../manifest.json' : '../manifest.json', location.href);
  const running = inApp ? await installedBuild() : await buildOnServer(manifest);
  if (!running) return;
  let last = 0;
  const look = async () => {
    if (document.hidden || performance.now() - last < 30000 && last) return;
    last = performance.now();
    if (isNewer(running, await buildOnServer(manifest))) btn.classList.remove('hidden');
  };
  btn.addEventListener('click', () => { if (inApp) location.replace(new URL('../../', location.href).href); else location.reload(); });
  document.addEventListener('visibilitychange', look);
  window.addEventListener('focus', look);
  setInterval(look, every);
  await look();
}
