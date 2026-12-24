/** Dòng trạng thái của Đấu đội dưới đồng hồ: nhóm súng đang dùng, bao lâu nữa đổi sang nhóm nào, mạng hạ / chết của mình. */
import type { Character } from '../game/character';
import { LEVELS } from '../game/gunGame';
import { TDM, tdmGroupAt } from '../game/teamDeathmatch';

const nameOf = (i: number) => LEVELS.find((l) => l.id === TDM.gunGroups[i])!.name;

export class TdmHud {
  private el = document.createElement('div');
  private last = '';
  private group = -1;

  constructor(root: HTMLElement) {
    this.el.id = 'tdm-info';
    this.el.className = 'hidden';
    root.appendChild(this.el);
  }

  show(on: boolean) { this.el.classList.toggle('hidden', !on); this.last = ''; this.group = -1; }

  /** elapsed: số giây trận đã chạy theo đồng hồ máy chủ phòng. Trả tên nhóm súng nếu vừa đổi nhóm. */
  update(me: Character, elapsed: number): string | null {
    const g = tdmGroupAt(elapsed), next = g + 1 < TDM.gunGroups.length;
    const left = Math.max(0, Math.ceil((g + 1) * TDM.groupSeconds - elapsed));
    const html = `<span><b>${nameOf(g)}</b> ${g + 1}/${TDM.gunGroups.length}</span>`
      + `<span>${next ? `${nameOf(g + 1)} sau` : 'Hết trận sau'} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span>`
      + `<span>Hạ <b>${me.kills}</b> · Chết <b>${me.deaths}</b></span>`;
    if (html !== this.last) { this.last = html; this.el.innerHTML = html; }
    const changed = this.group >= 0 && g !== this.group;
    this.group = g;
    return changed ? nameOf(g) : null;
  }
}
