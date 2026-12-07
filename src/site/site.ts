// Trang chính: ghi chú bản game (manifest.json). Cài game qua launcher trên Chrome (trang app/), không còn bản .exe.
const $ = (id: string) => document.getElementById(id)!;
const date = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

interface Manifest { version: string; build: string; date?: string; notes?: string[] }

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

loadNotes();
