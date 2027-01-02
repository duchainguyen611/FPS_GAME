/**
 * Kho tiếng nói thu sẵn (public/assets/audio/voice/*.bin, tạo bằng tools/radio-voice). Tải cả gói một lần, chỉ giải mã mẩu nào
 * sắp phát để không tốn bộ nhớ. Gói: 4 byte độ dài mục lục, mục lục JSON { câu: [vị trí, dài] }, rồi các tệp .ogg nối nhau.
 */
interface Loaded { bytes: ArrayBuffer; at: Record<string, [offset: number, length: number]>; base: number }

/** Đọc mục lục của một gói. */
export function openPack(bytes: ArrayBuffer): Loaded {
  const n = new DataView(bytes).getUint32(0, true);
  return { bytes, at: JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, n))) as Loaded['at'], base: 4 + n };
}

export class VoicePack {
  /** Giữ sẵn nhiều nhất chừng này mẩu đã giải mã. */
  static readonly KEEP = 60;
  private packs = new Map<string, Loaded>();
  private loading = new Map<string, Promise<void>>();
  private ready = new Map<string, Promise<AudioBuffer | null>>();
  constructor(private readonly get: (name: string) => Promise<ArrayBuffer> = async (name) => {
    const r = await fetch(new URL(`../assets/audio/voice/${name}.bin`, location.href).href);
    if (!r.ok) throw new Error(`${r.status}`);
    return r.arrayBuffer();
  }) {}

  /** Tải lần lượt các gói còn thiếu; gói lỗi (mất mạng) thì lần sau gọi lại sẽ thử tiếp. */
  async load(names: readonly string[]): Promise<void> {
    for (const n of names) {
      if (this.packs.has(n)) continue;
      let p = this.loading.get(n);
      if (!p) {
        p = this.get(n).then((b) => { this.packs.set(n, openPack(b)); }).catch(() => { /* thử lại lần sau */ }).finally(() => this.loading.delete(n));
        this.loading.set(n, p);
      }
      await p;
    }
  }

  /** Gói đầu tiên trong `names` có mẩu này (chỉ tính gói đã tải xong). */
  find(names: readonly string[], text: string): string | null {
    return names.find((n) => { const p = this.packs.get(n); return !!p && Object.hasOwn(p.at, text); }) ?? null;
  }

  decode(ctx: BaseAudioContext, name: string, text: string): Promise<AudioBuffer | null> {
    const key = `${name}|${text}`, had = this.ready.get(key), p = this.packs.get(name), at = p?.at[text];
    if (had) { this.ready.delete(key); this.ready.set(key, had); return had; }
    if (!p || !at) return Promise.resolve(null);
    const made = ctx.decodeAudioData(p.bytes.slice(p.base + at[0], p.base + at[0] + at[1])).catch(() => { this.ready.delete(key); return null; });
    this.ready.set(key, made);
    if (this.ready.size > VoicePack.KEEP) this.ready.delete(this.ready.keys().next().value!);
    return made;
  }
}
