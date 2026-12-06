import type { Team } from '../game/character';
import type { ChatScope } from '../ai/chatBot';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const SCOPE_TAG: Record<ChatScope, string> = { team: 'ĐỘI', all: 'TẤT CẢ' };

/**
 * Khung chat góc dưới bên trái.
 * - Enter: mở ô gõ (mặc định chat trong đội). Đang gõ bấm Tab: đổi sang chat 2 đội, Tab lần nữa: về chat trong đội.
 * - Enter: gửi · Esc: đóng.
 * Tin nhắn mờ dần sau 10 giây; khi mở ô gõ thì hiện lại các tin gần đây.
 */
export class Chat {
  private root: HTMLElement;
  private log: HTMLElement;
  private input: HTMLInputElement;
  private tag: HTMLElement;
  open = false;
  scope: ChatScope = 'team';
  /** Có được mở chat lúc này không (đang chơi, không mở menu mua…). */
  canOpen: () => boolean = () => false;
  onSend: (text: string, scope: ChatScope) => void = () => {};
  onOpenChange: (open: boolean) => void = () => {};

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'chat';
    this.root.innerHTML = '<div id="chat-log"></div><div id="chat-row"><span id="chat-tag"></span><input id="chat-input" maxlength="120" autocomplete="off" spellcheck="false"></div><div id="chat-hint">Enter: gửi · Tab: đổi chat đội / 2 đội · Esc: đóng</div>';
    parent.appendChild(this.root);
    this.log = this.root.querySelector('#chat-log')!;
    this.input = this.root.querySelector('#chat-input')!;
    this.tag = this.root.querySelector('#chat-tag')!;

    window.addEventListener('keydown', (e) => {
      if (this.open || e.repeat) return;
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.canOpen()) { e.preventDefault(); this.start(); }
    });
    this.input.addEventListener('keydown', (e) => {
      // Phím gõ chữ không đi tới điều khiển game
      e.stopPropagation();
      if (e.code === 'Tab') { e.preventDefault(); this.setScope(this.scope === 'team' ? 'all' : 'team'); }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        const text = this.input.value.trim();
        this.close();
        if (text) this.onSend(text, this.scope);
      } else if (e.code === 'Escape') { e.preventDefault(); this.close(); }
    });
    this.input.addEventListener('keyup', (e) => e.stopPropagation());
    this.input.addEventListener('blur', () => { if (this.open) this.close(); });
  }

  start() {
    this.open = true;
    this.setScope('team');
    this.input.value = '';
    this.root.classList.add('open');
    this.onOpenChange(true);
    // Mở ngay trong lúc xử lý phím Enter: đợi một nhịp để Enter không lọt vào ô gõ
    requestAnimationFrame(() => { if (this.open) this.input.focus(); });
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('open');
    this.input.blur();
    this.onOpenChange(false);
  }

  private setScope(s: ChatScope) {
    this.scope = s;
    this.tag.textContent = `[${SCOPE_TAG[s]}]`;
    this.root.classList.toggle('all', s === 'all');
  }

  /** Thêm một dòng chat. */
  add(name: string, text: string, scope: ChatScope, team: Team, mine = false) {
    const el = document.createElement('div');
    el.className = `cl ${scope}${mine ? ' me' : ''}`;
    el.innerHTML = `<span class="ct">[${SCOPE_TAG[scope]}]</span> <b class="${team}">${esc(name)}:</b> ${esc(text)}`;
    this.log.appendChild(el);
    while (this.log.children.length > 30) this.log.firstElementChild!.remove();
    setTimeout(() => el.classList.add('old'), 10000);
  }

  clear() { this.log.innerHTML = ''; this.close(); }
}
