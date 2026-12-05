// Giao diện launcher: hiển thị trạng thái cập nhật mà tiến trình chính gửi sang.
const $ = (id) => document.getElementById(id);
const L = window.launcher;

const fmtMB = (b) => `${(b / 1048576).toFixed(1)} MB`;
const fmtDate = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

function renderNotes(m) {
  const ul = $('notes');
  ul.replaceChildren();
  const notes = m?.notes?.length ? m.notes : null;
  if (!notes) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = m ? 'Không có ghi chú cho bản này.' : 'Chưa có thông tin bản cập nhật.';
    ul.append(li);
    return;
  }
  for (const n of notes) {
    const li = document.createElement('li');
    li.textContent = n;
    ul.append(li);
  }
}

function render(s) {
  const m = s.remote || s.local;
  renderNotes(m);
  $('build-line').textContent = m ? `Bản ${m.version} · ${m.build}${m.date ? ` · ${fmtDate(m.date)}` : ''}` : '—';

  const text = $('status-text'), sub = $('status-sub'), bar = $('progress'), fill = $('progress-fill');
  const play = $('btn-play'), retry = $('btn-retry');
  text.classList.remove('err');
  bar.classList.remove('indeterminate', 'hidden');
  retry.classList.add('hidden');
  play.disabled = true;
  play.textContent = 'CHƠI';

  switch (s.phase) {
    case 'checking':
      text.textContent = 'Đang kiểm tra bản cập nhật…';
      sub.textContent = s.local ? `Bản trên máy: ${s.local.build}` : 'Lần đầu mở: sẽ tải game về máy';
      bar.classList.add('indeterminate');
      break;
    case 'downloading': {
      const pct = s.total ? Math.floor((s.done / s.total) * 100) : 100;
      text.textContent = s.local ? `Đang cập nhật… ${pct}%` : `Đang tải game… ${pct}%`;
      sub.textContent = `${fmtMB(s.done)} / ${fmtMB(s.total)}`;
      fill.style.width = `${pct}%`;
      break;
    }
    case 'ready':
      text.textContent = 'Sẵn sàng';
      sub.textContent = `Đã có bản mới nhất (${s.local?.build ?? ''})`;
      fill.style.width = '100%';
      play.disabled = false;
      break;
    case 'offline':
      text.textContent = 'Không kiểm tra được bản cập nhật';
      sub.textContent = `${s.error} · Vẫn chơi được bản trên máy (${s.local?.build ?? ''})`;
      bar.classList.add('hidden');
      retry.classList.remove('hidden');
      play.disabled = false;
      break;
    case 'error':
      text.textContent = 'Chưa tải được game';
      text.classList.add('err');
      sub.textContent = `${s.error} · Kiểm tra kết nối mạng rồi bấm Thử lại`;
      bar.classList.add('hidden');
      retry.classList.remove('hidden');
      break;
    case 'playing':
      text.textContent = 'Đang chơi';
      sub.textContent = 'Đóng cửa sổ game để quay về launcher';
      fill.style.width = '100%';
      break;
  }
}

L.onState(render);
$('btn-play').addEventListener('click', () => L.play());
$('btn-retry').addEventListener('click', () => L.retry());
$('btn-min').addEventListener('click', () => L.minimize());
$('btn-close').addEventListener('click', () => L.close());
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('btn-play').disabled) L.play(); });
