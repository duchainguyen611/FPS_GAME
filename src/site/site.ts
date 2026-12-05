// Trang tải về: lấy thông tin bản launcher mới nhất (GitHub Releases) và ghi chú bản game (manifest.json).
const REPO = 'duchainguyen611/FPS_GAME';
const SETUP = 'DiemNong-Launcher-Setup.exe';

const $ = (id: string) => document.getElementById(id)!;
const mb = (b: number) => `${(b / 1048576).toFixed(0)} MB`;
const date = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

interface Release { tag_name: string; published_at: string; assets: { name: string; size: number }[] }
interface Manifest { version: string; build: string; date?: string; notes?: string[] }

async function loadRelease() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (res.status === 404) {
      // Chưa có bản launcher nào được đăng (workflow đóng gói chưa chạy xong)
      const dl = $('dl');
      dl.classList.add('pending');
      dl.lastChild!.textContent = ' Launcher đang được chuẩn bị';
      $('dl-meta').textContent = 'Quay lại sau ít phút, hoặc chơi ngay trên trình duyệt.';
      $('dl-zip').parentElement!.hidden = true;
      return;
    }
    if (!res.ok) return; // hết lượt gọi API… nút tải vẫn dùng được
    const r = (await res.json()) as Release;
    const setup = r.assets.find((a) => a.name === SETUP);
    const ver = r.tag_name.replace(/^launcher-v/, '');
    $('dl-meta').textContent = `Windows 10 / 11 · 64-bit · Launcher ${ver}${setup ? ` · ${mb(setup.size)}` : ''} · ${date(r.published_at)}`;
  } catch { /* không có mạng tới GitHub API: giữ thông tin mặc định */ }
}

async function loadNotes() {
  const ul = $('notes');
  try {
    const m = (await (await fetch('manifest.json', { cache: 'no-store' })).json()) as Manifest;
    $('build-line').textContent = `Bản game ${m.version} · ${m.build}${m.date ? ` · ${date(m.date)}` : ''}`;
    ul.replaceChildren(...(m.notes?.length ? m.notes : ['Không có ghi chú cho bản này.']).map((n) => {
      const li = document.createElement('li');
      li.textContent = n;
      return li;
    }));
  } catch {
    ul.innerHTML = '<li class="muted">Chưa có thông tin bản cập nhật.</li>';
  }
}

loadRelease();
loadNotes();
