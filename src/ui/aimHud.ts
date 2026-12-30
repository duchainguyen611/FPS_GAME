import './aim.css';
import type { AimView } from '../game/aim/session';

/** HUD của Luyện aim: dải số trên cùng, số đếm ngược giữa màn hình, bảng kết quả khi xong lượt. */
export class AimHud {
  private root = document.createElement('div');
  private strip = document.createElement('div');
  private count = document.createElement('div');
  private done = document.createElement('div');
  private last = new Map<HTMLElement, string>();

  constructor(parent: HTMLElement) {
    this.root.id = 'aim-hud'; this.root.className = 'hidden';
    this.strip.className = 'aim-strip'; this.count.className = 'aim-count'; this.done.className = 'aim-done hidden';
    this.root.append(this.strip, this.count, this.done);
    parent.appendChild(this.root);
  }

  show(on: boolean) { this.root.classList.toggle('hidden', !on); this.last.clear(); }

  private put(el: HTMLElement, html: string) { if (this.last.get(el) !== html) { this.last.set(el, html); el.innerHTML = html; } }

  update(v: AimView) {
    this.put(this.strip, `<b class="aim-name">${v.name}</b>${v.items.map(([label, value]) => `<span><i>${value}</i>${label}</span>`).join('')}`);
    this.put(this.count, v.count > 0 ? String(v.count) : '');
    this.done.classList.toggle('hidden', !v.result);
    if (v.result) this.put(this.done, `<h3>${v.result.title}</h3><p class="aim-score${v.result.record ? ' record' : ''}">${v.result.score}</p><p class="aim-rec">${v.result.record ? 'Kỷ lục mới' : v.result.best}</p><dl>${v.result.rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p class="aim-keys">${v.result.keys}</p>`);
  }
}
