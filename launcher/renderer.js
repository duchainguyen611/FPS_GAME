// Giao diện launcher: hiển thị trạng thái mà tiến trình chính gửi sang.
const $ = (id) => document.getElementById(id);
const L = window.launcher;

const fmtMB = (b) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
const fmtDate = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};
const pct = (s) => (s.total ? Math.floor((s.done / s.total) * 100) : 0);

let current = { phase: 'checking' };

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

/** Màn hình cập nhật launcher: che giao diện chính cho tới khi launcher mở lại bản mới. */
function renderSplash(s) {
  const self = s.phase.startsWith('self-');
  $('splash').classList.toggle('hidden', !self);
  if (!self) return;
  const bar = $('splash-progress'), fill = $('splash-fill');
  bar.classList.toggle('indeterminate', s.phase !== 'self-updating');
  if (s.phase === 'self-checking') {
    $('splash-text').textContent = 'Đang kiểm tra bản cập nhật launcher…';
    $('splash-sub').innerHTML = '&nbsp;';
  } else if (s.phase === 'self-updating') {
    $('splash-text').textContent = `Đang cập nhật launcher ${s.selfVersion}… ${pct(s)}%`;
    $('splash-sub').textContent = s.total ? `${fmtMB(s.done)} / ${fmtMB(s.total)}` : ' ';
    fill.style.width = `${pct(s)}%`;
  } else {
    $('splash-text').textContent = 'Đang cài bản launcher mới, launcher sẽ tự mở lại…';
    $('splash-sub').innerHTML = '&nbsp;';
  }
}

function render(s) {
  current = s;
  renderSplash(s);
  const m = s.remote || s.local;
  renderNotes(m);
  $('build-line').textContent = m ? `Bản ${m.version} · ${m.build}${m.date ? ` · ${fmtDate(m.date)}` : ''}` : '—';

  const text = $('status-text'), sub = $('status-sub'), bar = $('progress'), fill = $('progress-fill');
  const btn = $('btn-main'), retry = $('btn-retry');
  text.classList.remove('err');
  bar.classList.remove('indeterminate', 'hidden');
  retry.classList.add('hidden');
  btn.disabled = true;
  btn.classList.remove('update');
  btn.textContent = 'CHƠI';
  fill.style.width = '0';

  switch (s.phase) {
    case 'checking':
      text.textContent = 'Đang kiểm tra bản cập nhật game…';
      sub.textContent = s.local ? `Bản trên máy: ${s.local.build}` : ' ';
      bar.classList.add('indeterminate');
      break;
    case 'update-available': {
      const first = !s.local;
      if (s.error) {
        text.textContent = `Cập nhật bị lỗi: ${s.error}`;
        text.classList.add('err');
      } else {
        text.textContent = first ? 'Chưa cài game' : 'Có bản cập nhật game mới';
      }
      sub.textContent = `${first ? 'Cần tải' : `Bản ${s.remote?.build ?? ''} · cần tải`} ${fmtMB(s.total)}${s.error ? ' · bấm để thử lại' : ''}`;
      bar.classList.add('hidden');
      btn.textContent = first ? 'CÀI ĐẶT' : 'CẬP NHẬT';
      btn.classList.add('update');
      btn.disabled = false;
      break;
    }
    case 'downloading':
      text.textContent = `${s.local ? 'Đang cập nhật game' : 'Đang cài game'}… ${pct(s)}%`;
      sub.textContent = `${fmtMB(s.done)} / ${fmtMB(s.total)}`;
      fill.style.width = `${pct(s)}%`;
      btn.textContent = s.local ? 'CẬP NHẬT' : 'CÀI ĐẶT';
      btn.classList.add('update');
      break;
    case 'ready':
      text.textContent = 'Sẵn sàng';
      sub.textContent = s.localBuild ? `Bản local trong dist (${s.local.build})` : `Đã có bản mới nhất (${s.local?.build ?? ''})`;
      fill.style.width = '100%';
      btn.disabled = false;
      break;
    case 'offline':
      // Không kiểm tra được bản mới nhưng đã có game trên máy: cứ cho chơi, không báo lỗi
      text.textContent = 'Sẵn sàng';
      sub.textContent = `Bản trên máy (${s.local?.build ?? ''})`;
      fill.style.width = '100%';
      btn.disabled = false;
      break;
    case 'error':
      text.textContent = s.localBuild ? 'Chưa có bản local' : 'Chưa tải được game';
      text.classList.add('err');
      sub.textContent = s.localBuild ? s.error : `${s.error} · Kiểm tra kết nối mạng rồi bấm Thử lại`;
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

/** Nút chính: CẬP NHẬT / CÀI ĐẶT khi có bản game mới, còn lại là CHƠI. */
function mainAction() {
  if ($('btn-main').disabled) return;
  if (current.phase === 'update-available') L.update();
  else L.play();
}

L.onState(render);
$('btn-main').addEventListener('click', mainAction);
$('btn-retry').addEventListener('click', () => L.retry());
$('btn-min').addEventListener('click', () => L.minimize());
$('btn-close').addEventListener('click', () => L.close());
document.addEventListener('keydown', (e) => { if (e.key === 'Enter') mainAction(); });
