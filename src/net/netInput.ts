/**
 * Nguồn điều khiển của một người thật: bàn phím/chuột trên máy này (Input) hoặc gói phím của người chơi online (NetInput).
 * Máy chủ phòng chạy cùng một đoạn code điều khiển cho cả hai.
 */
export interface InputSource {
  isDown(code: string): boolean;
  wasPressed(code: string): boolean;
  /** Phím vật lý vừa bấm, không qua bảng phím đổi được (chỉ máy này có; menu số dùng). */
  rawPressed?(code: string): boolean;
  wasClicked(): boolean;
  wasRightClicked(): boolean;
  readonly mouseLeft: boolean;
  readonly mouseRight: boolean;
  readonly locked: boolean;
}

/** Các phím điều khiển nhân vật gửi qua mạng (phím giao diện như B, M, Tab xử lý ngay trên máy người chơi). */
export const NET_KEYS = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'KeyC',
  'KeyE', 'KeyR', 'KeyG', 'KeyQ', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyF',
] as const;

/** Một gói phím của người chơi online cho một nhịp mô phỏng (1/60 giây). */
export interface InputPacket {
  /** Số thứ tự gói (tăng dần). */
  s: number;
  /** Phím đang giữ (chỉ số trong NET_KEYS). */
  k: number[];
  /** Phím vừa bấm trong nhịp này. */
  p?: number[];
  /** Chuột trái / phải đang giữ. */
  ml?: 1;
  mr?: 1;
  /** Vừa click trái / phải. */
  c?: 1;
  r?: 1;
  /** Hướng nhìn. */
  y: number;
  pi: number;
  /** Thời điểm (giờ máy chủ) mà người chơi đang thấy các nhân vật khác — để máy chủ tua lại khi tính trúng đạn. */
  vt: number;
}

/** Điều khiển từ gói phím người chơi online: mỗi nhịp máy chủ lấy một gói theo thứ tự. */
export class NetInput implements InputSource {
  private queue: InputPacket[] = [];
  private down = new Set<string>();
  private pressed = new Set<string>();
  private click = false;
  private rclick = false;
  mouseLeft = false;
  mouseRight = false;
  locked = true;
  yaw = 0;
  pitch = 0;
  viewTime = 0;
  /** Số thứ tự gói vừa dùng (gửi lại cho người chơi để dự đoán di chuyển khớp với máy chủ). */
  ack = 0;

  push(p: InputPacket) {
    this.queue.push(p);
    // Mạng giật → dồn nhiều gói: bỏ bớt gói cũ (giữ lại phím vừa bấm) để không bị trễ mãi
    while (this.queue.length > 6) {
      const old = this.queue.shift()!;
      const next = this.queue[0];
      next.p = [...(old.p ?? []), ...(next.p ?? [])];
      if (old.c) next.c = 1;
      if (old.r) next.r = 1;
    }
  }

  /** Đầu mỗi nhịp mô phỏng: lấy gói kế tiếp (hết gói thì giữ nguyên phím đang giữ, bỏ phím vừa bấm). */
  step() {
    this.pressed.clear();
    this.click = this.rclick = false;
    const p = this.queue.shift();
    if (!p) return;
    this.down = new Set(p.k.map((i) => NET_KEYS[i]).filter(Boolean));
    for (const i of p.p ?? []) if (NET_KEYS[i]) this.pressed.add(NET_KEYS[i]);
    this.mouseLeft = !!p.ml;
    this.mouseRight = !!p.mr;
    this.click = !!p.c;
    this.rclick = !!p.r;
    this.yaw = p.y;
    this.pitch = p.pi;
    this.viewTime = p.vt;
    this.ack = p.s;
  }

  /** Người chơi rời phòng / chết: thả hết phím. */
  release() {
    this.queue = [];
    this.down.clear();
    this.pressed.clear();
    this.mouseLeft = this.mouseRight = false;
  }

  isDown(code: string) { return this.down.has(code); }
  wasPressed(code: string) { return this.pressed.has(code); }
  wasClicked() { return this.click; }
  wasRightClicked() { return this.rclick; }
}

/** Đóng gói trạng thái phím trên máy người chơi online thành một gói gửi máy chủ. */
export function packInput(src: InputSource, seq: number, yaw: number, pitch: number, viewTime: number, block: { move: boolean; press: boolean; fire: boolean }): InputPacket {
  const k: number[] = [], p: number[] = [];
  NET_KEYS.forEach((code, i) => {
    // Đang mở menu mua: không gửi phím E (không vô tình gỡ / đặt bom)
    if (!block.move && src.isDown(code) && !(block.press && code === 'KeyE')) k.push(i);
    if (!block.press && src.wasPressed(code)) p.push(i);
  });
  const pk: InputPacket = { s: seq, k, y: +yaw.toFixed(4), pi: +pitch.toFixed(4), vt: +viewTime.toFixed(3) };
  if (p.length) pk.p = p;
  if (!block.fire) {
    if (src.mouseLeft) pk.ml = 1;
    if (src.mouseRight) pk.mr = 1;
    if (src.wasClicked()) pk.c = 1;
    if (src.wasRightClicked()) pk.r = 1;
  }
  return pk;
}
