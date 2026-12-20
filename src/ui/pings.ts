import * as THREE from 'three';

/** enemy: cảnh báo / địch · spot: ping mặc định / đi tới · watch: đang canh · help: cần hỗ trợ · mark: tấn công / điểm hẹn · bomb: bom rơi. */
export type PingKind = 'enemy' | 'spot' | 'watch' | 'help' | 'mark' | 'bomb';

/**
 * Ping địch / cảnh báo chỉ hiện trên radar và bản đồ lớn, không nổi trong màn hình game: dấu nổi che đúng chỗ địch
 * đang đứng (người dùng 2026-12-20).
 */
export const MAP_ONLY_PINGS: ReadonlySet<PingKind> = new Set(['enemy']);

export interface Ping {
  pos: THREE.Vector3;
  kind: PingKind;
  by: number;      // id người ping
  time: number;    // giây (performance.now)
  el: HTMLElement;
}

const LIFE = 4;
const _v = new THREE.Vector3();

/** Dấu ping của đội mình: biểu tượng nổi trên màn hình + chấm trên radar. */
export class Pings {
  list: Ping[] = [];
  private root: HTMLElement;

  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'pings';
    document.getElementById('hud')!.appendChild(this.root);
  }

  add(pos: THREE.Vector3, kind: PingKind, by: number, label: string) {
    // Mỗi người chỉ giữ 1 dấu ping
    for (const p of this.list.filter((x) => x.by === by)) this.remove(p);
    const el = document.createElement('div');
    el.className = `ping ${kind}`;
    el.innerHTML = `<i></i><span>${label}</span><em></em>`;
    if (MAP_ONLY_PINGS.has(kind)) el.style.display = 'none';
    this.root.appendChild(el);
    this.list.push({ pos: pos.clone(), kind, by, time: performance.now() / 1000, el });
  }

  private remove(p: Ping) {
    p.el.remove();
    this.list.splice(this.list.indexOf(p), 1);
  }

  clear() { for (const p of [...this.list]) this.remove(p); }

  /** Đặt dấu ping theo camera; ping sau lưng thì ghim ở mép màn hình. */
  update(camera: THREE.Camera, me: THREE.Vector3) {
    const now = performance.now() / 1000;
    const W = window.innerWidth, H = window.innerHeight;
    for (const p of [...this.list]) {
      const age = now - p.time;
      if (age > LIFE) { this.remove(p); continue; }
      _v.copy(p.pos).project(camera);
      let x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
      const behind = _v.z > 1;
      if (behind) { x = W - x; y = H - 40; }
      const pad = 30;
      const clamped = behind || x < pad || x > W - pad || y < pad || y > H - pad;
      x = Math.max(pad, Math.min(W - pad, x));
      y = Math.max(pad, Math.min(H - pad, y));
      p.el.style.transform = `translate(${x}px, ${y}px)`;
      p.el.style.opacity = String(Math.min(1, (LIFE - age) / 0.6));
      p.el.classList.toggle('edge', clamped);
      (p.el.lastElementChild as HTMLElement).textContent = `${Math.round(p.pos.distanceTo(me))}m`;
    }
  }
}
