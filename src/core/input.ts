import { keybinds } from './keybinds';

/**
 * Bàn phím + chuột + khóa con trỏ.
 * isDown/wasPressed nhận mã gốc của hành động (vd 'KeyR' = nạp đạn); phím người chơi thật sự bấm
 * được dịch qua bảng phím (Cài đặt › Phím). Menu cần phím vật lý (số trong bảng mua) dùng rawPressed.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private rawDown = new Set<string>();
  private rawPress = new Set<string>();
  /** Phím vật lý → mã gốc đã dịch lúc nhấn (để nhả đúng mã dù bảng phím đổi giữa chừng). */
  private held = new Map<string, string>();
  mouseDX = 0;
  mouseDY = 0;
  mouseLeft = false;
  mouseRight = false;
  private clickPressed = false;
  private rightPressed = false;
  locked = false;
  /** Phím vật lý chế độ chơi giữ riêng (kỹ năng Vượt ải): chỉ đọc được bằng rawPressed, không chạy hành động trong bảng phím. */
  reserved: readonly string[] = [];
  /** Đang gõ chat hoặc ô tìm súng: phím không điều khiển nhân vật. */
  private typing = false;
  /** Gõ chat thì chuột cũng không bắn; gõ ô tìm súng thì chuột vẫn bấm được trong bảng. */
  private mouseOff = false;
  private lastMoveSmall = true;
  onLockChange: (locked: boolean) => void = () => {};

  constructor(private canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (this.typing) return;
      const own = this.reserved.includes(e.code), code = own ? null : keybinds.translate(e.code);
      if (this.locked && (['Tab', 'Space', 'ControlLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA'].includes(e.code) || own || (code && code !== e.code))) e.preventDefault();
      if (e.code === 'Escape' && this.locked) document.exitPointerLock();
      if (e.code === 'F1' || e.code === 'F2') e.preventDefault(); // mua nhanh, không mở trợ giúp / đổi tên
      if (this.locked && (e.ctrlKey || e.metaKey) && e.code !== 'ControlLeft') e.preventDefault();
      if (!this.rawDown.has(e.code)) this.rawPress.add(e.code);
      this.rawDown.add(e.code);
      if (!code || this.held.has(e.code)) return;
      this.held.set(e.code, code);
      if (!this.down.has(code)) this.pressed.add(code);
      this.down.add(code);
    });
    window.addEventListener('keyup', (e) => {
      this.rawDown.delete(e.code);
      const code = this.held.get(e.code);
      this.held.delete(e.code);
      if (code && ![...this.held.values()].includes(code)) this.down.delete(code);
    });
    // Đổi phím giữa trận: nhả hết để không kẹt phím cũ
    keybinds.onChange(() => this.releaseAll());
    window.addEventListener('blur', () => { this.releaseAll(); this.mouseLeft = this.mouseRight = false; });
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
      if (!this.locked || this.mouseOff) return;
      if (e.button === 0) { this.mouseLeft = true; this.clickPressed = true; }
      if (e.button === 2) { this.mouseRight = true; this.rightPressed = true; }
      if (e.button === 1) { this.middlePressed = true; e.preventDefault(); }
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0 || !(e.buttons & 1)) this.mouseLeft = false;
      if (e.button === 2 || !(e.buttons & 2)) this.mouseRight = false;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.releaseAll(); this.mouseLeft = this.mouseRight = false; }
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

  setTyping(on: boolean, keepMouse = false) {
    this.typing = on;
    this.mouseOff = on && !keepMouse;
    if (on) { this.releaseAll(); this.pressed.clear(); this.rawPress.clear(); this.mouseLeft = this.mouseRight = false; }
  }

  private releaseAll() { this.down.clear(); this.rawDown.clear(); this.held.clear(); }

  /** Hành động có mã gốc `code` đang giữ (theo bảng phím). */
  isDown(code: string) { return this.down.has(code); }
  /** Phím vật lý vừa bấm, không qua bảng phím (dùng cho số trong menu mua, Backspace). */
  rawPressed(code: string) { return this.rawPress.has(code); }
  wasPressed(code: string) { return this.pressed.has(code); }
  wasClicked() { return this.clickPressed; }
  /** Vừa bấm chuột giữa (đánh dấu ở Vực Đá). */
  wasMiddleClicked() { return this.middlePressed; }
  private middlePressed = false;
  wasRightClicked() { return this.rightPressed; }

  /** Gọi cuối mỗi tick logic. */
  endTick() {
    this.pressed.clear();
    this.rawPress.clear();
    this.clickPressed = false;
    this.rightPressed = false;
    this.middlePressed = false;
  }

  consumeMouse() {
    const d = { x: this.mouseDX, y: this.mouseDY };
    this.mouseDX = this.mouseDY = 0;
    return d;
  }
}
