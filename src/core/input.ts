/** Bàn phím + chuột + khóa con trỏ. */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  mouseLeft = false;
  mouseRight = false;
  private clickPressed = false;
  private rightPressed = false;
  locked = false;
  /** Đang gõ chat: phím không điều khiển nhân vật, chuột không bắn. */
  private typing = false;
  private lastMoveSmall = true;
  onLockChange: (locked: boolean) => void = () => {};

  constructor(private canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (this.typing) return;
      if (['Tab', 'Space', 'ControlLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA'].includes(e.code) && this.locked) e.preventDefault();
      if (e.code === 'Escape' && this.locked) document.exitPointerLock();
      if (e.code === 'F1' || e.code === 'F2') e.preventDefault(); // mua nhanh, không mở trợ giúp / đổi tên
      if (this.locked && (e.ctrlKey || e.metaKey) && e.code !== 'ControlLeft') e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); this.mouseLeft = this.mouseRight = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      // Trình duyệt đôi khi làm rơi mouseup khi khóa chuột (giữ bắn lâu → súng tự bắn mãi): đồng bộ theo e.buttons
      if (!(e.buttons & 1)) this.mouseLeft = false;
      if (!(e.buttons & 2)) this.mouseRight = false;
      // Chrome trên Windows đôi khi gửi một cú nhảy rất lớn khi khóa chuột → bỏ qua
      const big = Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250;
      if (big && this.lastMoveSmall) { this.lastMoveSmall = false; return; }
      this.lastMoveSmall = !big;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.locked || this.typing) return;
      if (e.button === 0) { this.mouseLeft = true; this.clickPressed = true; }
      if (e.button === 2) { this.mouseRight = true; this.rightPressed = true; }
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0 || !(e.buttons & 1)) this.mouseLeft = false;
      if (e.button === 2 || !(e.buttons & 2)) this.mouseRight = false;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.down.clear(); this.mouseLeft = this.mouseRight = false; }
      this.onLockChange(this.locked);
    });
  }

  /** Toàn màn hình + khóa phím (Chrome/Edge) để Ctrl+W không đóng tab khi vừa ngồi vừa đi. */
  async enterFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      await (navigator as any).keyboard?.lock?.();
    } catch { /* trình duyệt không hỗ trợ */ }
  }

  /** F11: bật/tắt toàn màn hình. */
  async toggleFullscreen() {
    if (document.fullscreenElement) {
      try {
        (navigator as any).keyboard?.unlock?.();
        await document.exitFullscreen();
      } catch { /* bỏ qua */ }
    } else {
      await this.enterFullscreen();
    }
  }

  /** Khóa chuột, ưu tiên chuyển động thô (không tăng tốc chuột của Windows, mượt hơn). */
  lock() {
    try {
      const p = (this.canvas as any).requestPointerLock({ unadjustedMovement: true }) as Promise<void> | undefined;
      p?.catch?.(() => {
        const q = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        q?.catch?.(() => {});
      });
    } catch {
      this.canvas.requestPointerLock();
    }
  }

  setTyping(on: boolean) {
    this.typing = on;
    if (on) { this.down.clear(); this.pressed.clear(); this.mouseLeft = this.mouseRight = false; }
  }

  isDown(code: string) { return this.down.has(code); }
  wasPressed(code: string) { return this.pressed.has(code); }
  wasClicked() { return this.clickPressed; }
  wasRightClicked() { return this.rightPressed; }

  /** Gọi cuối mỗi tick logic. */
  endTick() {
    this.pressed.clear();
    this.clickPressed = false;
    this.rightPressed = false;
  }

  consumeMouse() {
    const d = { x: this.mouseDX, y: this.mouseDY };
    this.mouseDX = this.mouseDY = 0;
    return d;
  }
}
