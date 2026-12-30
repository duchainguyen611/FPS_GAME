/**
 * Giữ game mượt trên máy yếu: nhận ra card yếu, chọn mức đồ họa lần đầu và tự giảm tải khi FPS tụt.
 * Không dính tới three hay trang web để kiểm thử được.
 */

/** Card tích hợp trong CPU, card điện thoại, card rời phổ thông đời cũ, hoặc vẽ bằng CPU. Intel Arc loại card rời (A750, B580…) thì không. */
export function isWeakGpu(name: string): boolean {
  if (/arc(\(tm\))? [ab]\d{3}/i.test(name)) return false;
  return /intel|uhd|iris|radeon(\(tm\))? graphics|vega \d+ graphics|mali|adreno|powervr|apple|swiftshader|llvmpipe|basic render/i.test(name)
    || /geforce (gt |mx ?\d|\d{3}mx?\b)|radeon(\(tm\))? (hd|r[57]) /i.test(name);
}

/** "ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)" → "NVIDIA GeForce RTX 3050 Laptop GPU". */
export function gpuNameOf(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    return /^ANGLE \([^,]*,\s*(.+?)(?:\s*\(0x[0-9a-f]+\))?(?:\s+Direct3D.*)?,/i.exec(name)?.[1] ?? name;
  } catch { return ''; }   // trình duyệt giấu tên card
}

let probed: string | null = null;
/** Tên card mà game sẽ vẽ bằng, hỏi được trước khi tạo màn hình vẽ của game (rỗng = không hỏi được). */
export function probeGpu(): string {
  if (probed !== null) return probed;
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
  probed = gl ? gpuNameOf(gl) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return probed;
}

/** Các mốc của việc tự giảm tải (giây, ms, phần). */
export const LOAD = {
  /** Khung dài hơn mức này là chậm (dưới 50 FPS), ngắn hơn `fast` là mượt. */ slow: 20, fast: 17.6,
  /** CPU chiếm từ phần này của khung trở lên: nghẽn ở CPU, bớt điểm ảnh không giúp gì. */ cpuShare: 0.7,
  /** Độ phân giải thấp nhất so với mức đang chọn. Mức Thấp vốn đã vẽ 75 % nên thấp nhất là nửa cửa sổ. */ minScale: 0.75, minScaleLow: 0.67,
  /** Giảm hết cỡ mà khung không ngắn đi ít nhất chừng này thì trả lại hình nét. */ worth: 0.92,
  maxPerf: 3,
};

/**
 * Xem từng khung hình rồi quyết định bớt gì. Card nghẽn: hạ độ phân giải từng nấc, hết nấc thì bớt hiệu ứng. CPU nghẽn: để nguyên
 * độ nét, bớt luôn hiệu ứng (bớt bóng đổ, che sáng là bớt lệnh vẽ).
 */
export class FrameLoad {
  /** Phần độ phân giải đang vẽ so với mức đã chọn. */
  scale = 1;
  private frame = 16.7;
  private cpu = 0;
  private slowFor = 0;
  private fastFor = 0;
  private upAt = 0;
  private perfAt = 0;
  /** Khung dài bao nhiêu lúc bắt đầu hạ độ phân giải; 0 = chưa hạ. */
  private before = 0;
  /** Đã thử hạ độ phân giải mà không nhanh hơn. */
  private useless = false;

  /** Đổi mức đồ họa: thử lại từ đầu. */
  reset() { this.scale = 1; this.upAt = this.before = 0; this.useless = false; this.settle(); this.frame = 16.7; this.cpu = 0; }
  /** Vừa đổi gì đó, đếm giờ lại. */
  settle() { this.slowFor = this.fastFor = 0; }

  /** `dt` giây của khung, `cpuMs` phần JavaScript chạy trong khung đó. Trả việc cần làm, null = không làm gì. */
  step(dt: number, cpuMs: number, now: number, low: boolean, perf: number): { scale: number } | { perf: number } | null {
    const min = low ? LOAD.minScaleLow : LOAD.minScale;
    this.frame += (dt * 1000 - this.frame) * 0.1;
    this.cpu += (cpuMs - this.cpu) * 0.1;
    this.slowFor = this.frame > LOAD.slow ? this.slowFor + dt : 0;
    this.fastFor = this.frame < LOAD.fast ? this.fastFor + dt : 0;
    const noGain = this.useless || this.cpu > this.frame * LOAD.cpuShare;
    // Hạ hết cỡ mà vẫn chậm như cũ: không phải tại card, trả lại hình nét
    if (this.before && this.scale <= min && this.slowFor > 2 && this.frame > this.before * LOAD.worth) {
      this.useless = true; this.before = 0;
      return this.to(1);
    }
    // Hết nấc (hoặc hạ cũng vô ích) mà vẫn chậm 3 giây: bớt hiệu ứng nặng. Mượt lâu thì thử trả lại một bậc
    if (!low && this.slowFor > 3 && (noGain || this.scale <= min) && perf < LOAD.maxPerf && now > this.perfAt) {
      this.perfAt = now + 8000; this.settle();
      return { perf: perf + 1 };
    }
    if (!low && this.fastFor > 30 && this.scale >= 1 && perf > 0 && now > this.perfAt + 60000) {
      this.perfAt = now; this.settle();
      return { perf: perf - 1 };
    }
    if (this.slowFor > 1 && this.scale > min && !noGain) {
      this.before ||= this.frame;
      this.upAt = now + 20000;
      return this.to(Math.max(min, this.scale - 0.1));
    }
    if (this.fastFor > 5 && this.scale < 1 && now > this.upAt) {
      const next = Math.min(1, this.scale + 0.05);
      if (next === 1) this.before = 0;
      return this.to(next);
    }
    return null;
  }
  private to(scale: number) { this.scale = scale; this.settle(); return { scale }; }
}
