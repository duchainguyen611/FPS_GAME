import './aim.css';
import { AIM_DRILLS, AIM_OPTIONS, canSpray, DRILL_IDS, type AimConfig, type AimOption, type DrillId } from '../game/aim/config';
import { bestText } from '../game/aim/rules';
import { WEAPONS } from '../game/weapons';
import { keybinds } from '../core/keybinds';

/**
 * Bảng chọn bài Luyện aim: ở sảnh (thẻ bài bên trái, lựa chọn bên phải) và bản gọn trong bảng tạm dừng.
 * Sửa thẳng vào `cfg` dùng chung rồi gọi `onChange`; bấm nút lớn thì gọi {@link AimPanel.onStart}.
 */
export class AimPanel {
  onStart: () => void = () => {};
  /** Dòng báo đang tải dưới nút lớn. */
  readonly note = document.createElement('p');
  readonly go = document.createElement('button');
  private body = document.createElement('div');
  private drills = document.createElement('div');

  constructor(root: HTMLElement, private cfg: AimConfig, private onChange: () => void, private compact = false) {
    this.go.className = compact ? 'aim-again' : 'go';
    this.note.className = 'note';
    this.note.setAttribute('role', 'status');
    this.body.className = 'aim-body';
    if (compact) {
      this.drills.className = 'pseg grid3 aim-drills';
      root.append(this.drills, this.body, this.go);
    } else {
      const left = document.createElement('div'), right = document.createElement('div'), label = document.createElement('div');
      left.className = 'fun-left'; label.className = 'hub-label'; label.textContent = 'Chọn bài tập';
      this.drills.className = 'fun-list'; right.className = 'fun-panel hub-panel aim-panel';
      left.append(label, this.drills); right.append(this.body, this.go, this.note); root.append(left, right);
    }
    root.addEventListener('click', (e) => {
      const d = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset;
      if (d?.drill) { if (d.drill !== cfg.drill) { cfg.drill = d.drill as DrillId; this.changed(); } }
      else if (d?.opt && (cfg as unknown as Record<string, string>)[d.opt] !== d.v) { (cfg as unknown as Record<string, string>)[d.opt] = d.v!; this.changed(); }
    });
    this.go.addEventListener('click', () => this.onStart());
    this.refresh();
  }

  private changed() { this.onChange(); this.refresh(); }

  /** Vẽ lại theo lựa chọn hiện tại (kỷ lục và khẩu súng có thể đã đổi trong trận). */
  refresh() {
    const { cfg, compact } = this, drill = AIM_DRILLS[cfg.drill], gun = WEAPONS[cfg.gun];
    this.drills.innerHTML = DRILL_IDS.map((id) => { const d = AIM_DRILLS[id], on = id === cfg.drill ? ' on' : ''; return compact ? `<button class="${on.trim()}" data-drill="${id}">${d.name}</button>` : `<button class="fun-card aim-card${on}" data-drill="${id}"><b>${d.name}</b><span>${CARD[id]}</span></button>`; }).join('');
    const row = (k: AimOption) => { const o = AIM_OPTIONS[k]; return `<div class="aim-row"><span>${o.label}</span><div class="pseg" style="--n:${o.values.length}">${o.values.map(([v, t]) => `<button class="${cfg[k] === v ? 'on' : ''}" data-opt="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`; };
    const warn = cfg.drill === 'spray' && !canSpray(gun) ? `<p class="aim-warn">${gun.name} không bắn liên thanh, hãy đổi khẩu khác để tập ghìm.</p>` : '';
    this.body.innerHTML = (compact ? '' : `<h2>${drill.name.toUpperCase()}</h2><p class="aim-desc">${drill.desc}</p>`) + drill.options.map(row).join('')
      + `<div class="aim-row aim-gun"><span>Súng</span><b>${gun.name}</b><em>Bấm ${keybinds.label('buy')} lúc tập để đổi</em></div>${warn}<p class="aim-best">${bestText(cfg)}</p>`;
    this.go.textContent = compact ? `Làm lại từ đầu (${keybinds.label('aimRestart')})` : 'BẮT ĐẦU';
  }
}
/** Dòng ngắn trên thẻ bài. */
const CARD: Record<DrillId, string> = { clear: 'Bia quanh sân, hạ liên tục', reflex: 'Địch ló ra rồi rút vào', spray: 'Kéo tâm cho đạn dồn vào giữa' };
