import { inRoom, toRoom, toWorld } from '../../../world/kheVong/layout';
import { clamp, mix, wrap } from './ty_rat_khung';

/** Sân của Tỵ, và những vật đặc cố định trong sân (toạ độ sân: x, y, bán kính). */
const SAN = 3, RONG = 50, SAU = 44, VAT = [[8, 14, 1.6], [42, 14, 1.6], [8, 28, 1.6], [42, 28, 1.6], [11, 27, 1], [39, 27, 1], [19, 22, 1.1], [31, 22, 1.1], [11, 15, 1], [39, 15, 1], [25, 29, 1], [11, 11.5, 1], [39, 11.5, 1], [22.4, 15.5, 1.2], [27.6, 15.5, 1.2], [22.5, 10, 1]] as const;
const N = 128, M = N - 1;
/** Số đo của vệt bò (mét, rad, giây). */
export const BO = {
  /** Khoảng cách hai điểm vệt. */ buoc: 0.15, /** Gốc cổ nằm sau tâm boss bao xa. */ goc: 1, /** Khúc trước uốn mềm theo cổ. */ mem: 5, /** Độ cong lớn nhất khi tự bẻ lái. */ cong: 0.9,
  /** Bước sóng, biên độ uốn khi bò chậm và khi lao nhanh. */ song: 6.6, bien: [0.88, 0.58], /** Ngực quay quá góc này gốc cổ mới xoay theo. */ tre: 0.85,
  /** Dời xa hơn chừng này trong một khung là dịch chuyển: dựng lại thế nằm. */ nhay: 3, /** Mép thân cách vách. */ ho: 0.85,
  /** Nằm nghỉ: đầu đuôi cách nhau quá chừng này phần chiều dài là còn duỗi thẳng, phải thu lại thành chữ S. */ duoi: 0.7,
  /** Thân nằm túm trong bán kính (quân phương) nhỏ hơn chừng này là đang rối thành cuộn, phải gỡ ra. */ tum: 3.25,
} as const;
/** Các dáng nằm để thử: hướng chung lệch sang bên, độ uốn. */
const LECH = [0, 0.7, -0.7, 1.15, -1.15, 1.5, -1.5, 2.1, -2.1, 0], UON = [1.25, 1.55, 1.9];
const dir = (a: number, d: number) => Math.sin(a) * d, dirZ = (a: number, d: number) => Math.cos(a) * d;

/**
 * Vệt mà gốc cổ đã bò qua, trong toạ độ thế giới. Thân sau nằm đúng trên vệt theo độ dài nên khúc nào cũng đi lại chỗ khúc trước vừa đi, không trượt ngang.
 * Chỉ khi đứng một chỗ mà quay người, khúc trước ({@link BO.mem} m) mới uốn theo, khúc sau nằm yên.
 */
export class Vet {
  /** Vòng đệm các điểm: 0 là mới nhất, sát gốc cổ. */ private readonly x = new Float64Array(N); private readonly z = new Float64Array(N); private h = 0;
  private readonly tx = new Float64Array(N); private readonly tz = new Float64Array(N);
  /** Gốc cổ trên đất, và hướng thân rời khỏi nó (0: +z). */ px = 0; pz = 0; huong = 0;
  /** Gốc cổ quanh tâm boss: góc, khoảng cách; pha và biên độ uốn. */ private goc = 0; private xa: number = BO.goc; private pha = 0; private bien = 0;
  private ox = 0; private oz = 0; private on = false;
  /** Đã bò bao xa (mét). */ dai = 0; /** 0 đứng yên … 1 đang bò. */ di = 0; /** Gốc cổ đang bò nhanh bao nhiêu (m/s). */ toc = 0; /** Nằm yên được mấy giây; dựng sẵn thế chữ S thì coi như đã yên. */ private yen = 9;
  /** Bán kính thân (kèm chút hở) ở từng điểm thưa của vệt; `day(s)`: bán kính cách đầu s mét. */ private readonly ban: Float32Array;
  constructor(day: (s: number) => number) { this.ban = Float32Array.from({ length: Math.floor(N / 3) }, (_, i) => day(4.8 + i * 3 * BO.buoc) + 0.06); }
  reset() { this.on = false; this.h = this.toc = this.dai = this.di = this.pha = this.bien = 0; this.yen = 9; }

  private X(k: number) { return this.x[(this.h + k) & M]; }
  private Z(k: number) { return this.z[(this.h + k) & M]; }
  private them(x: number, z: number) { this.h = (this.h - 1) & M; this.x[this.h] = x; this.z[this.h] = z; }

  /** Trả về có dựng lại thế nằm không (mới hiện, dịch chuyển). */
  step(ox: number, oz: number, yaw: number, dt: number): boolean {
    const far = this.on ? Math.hypot(ox - this.ox, oz - this.oz) : Infinity;
    if (far > BO.nhay) { this.dung(ox, oz, yaw); return true; }
    const n = Math.max(1, Math.ceil(far / 0.12)), h = Math.max(dt, 1e-3) / n, v = far / Math.max(dt, 1e-3), sx = this.ox, sz = this.oz, cu = this.dai;
    this.yen = this.di > 0.35 ? 0 : this.yen + dt; this.gian(Math.min(dt, 0.1)); this.go(Math.min(dt, 0.1));
    for (let i = 1; i <= n; i++) this.nhich(mix(sx, ox, i / n), mix(sz, oz, i / n), yaw, h, v);
    this.toc = (this.dai - cu) / Math.max(dt, 1e-3); return false;
  }

  private nhich(ox: number, oz: number, yaw: number, dt: number, v: number) {
    const bo = clamp((v - 0.4) / 1.6), L = BO.goc; this.di += ((bo > 0 ? 1 : 0) - this.di) * (1 - Math.exp(-(bo > 0 ? 7 : 4) * dt)); if (!bo && this.di < 0.003) this.di = 0;
    // Gốc cổ bị ngực kéo theo như rơ-moóc: còn trong tầm với thì nằm yên.
    let bx = this.ox + dir(this.goc, this.xa) - ox, bz = this.oz + dirZ(this.goc, this.xa) - oz; const r = Math.hypot(bx, bz), keo = Math.max(0, r - L); this.ox = ox; this.oz = oz;
    if (r > 0.05) this.goc = Math.atan2(bx, bz); this.xa = r > L ? L : Math.min(L, r + 1.3 * dt);
    // Thân đã cong về bên nào thì lần quay sau ưu tiên bên kia: ra chữ S chứ không tự quấn thành vòng.
    const cong = this.vong();
    if (!bo) { const d = this.ben(yaw - this.goc, cong), du = Math.abs(d) - BO.tre; if (du > 0) this.goc = wrap(this.goc + Math.sign(d) * Math.min(du, (0.5 + 1.6 * Math.min(1, du)) * dt)); }
    // Vừa bò vừa lượn: biên độ chỉ đổi theo quãng đường nên đứng lại là nằm im.
    if (keo > 0) { this.pha += (keo * 2 * Math.PI) / BO.song; this.bien += (mix(BO.bien[0], BO.bien[1], clamp((v - 2) / 4)) - this.bien) * (1 - Math.exp(-keo / 1.5)); this.dai += keo; }
    const w = this.bien * Math.sin(this.pha); bx = ox + dir(this.goc, this.xa) + dirZ(this.huong, w); bz = oz + dirZ(this.goc, this.xa) - dir(this.huong, w);
    const dx = bx - this.px, dz = bz - this.pz, len = Math.hypot(dx, dz);
    let fx = 0, fz = 0;
    if (len > 1e-6) {
      const a = wrap(Math.atan2(-dx, -dz) - this.huong); if (Math.abs(a) < 1.5) { const da = clamp(a, -BO.cong * len, BO.cong * len); this.huong += da; const f = len * Math.cos(a - da); if (f > 0) { fx = -dir(this.huong, f); fz = -dirZ(this.huong, f); } }
    }
    // Phần không tiến được thẳng theo thân thì khúc trước uốn theo.
    const nx = dx - fx, nz = dz - fz, lech = this.ben(this.goc - this.huong, cong), qua = Math.abs(lech) - (bo ? 0.75 : 0.3), q = qua > 0 ? Math.sign(lech) * Math.min(qua, (bo ? 4 : 0.4 + 1.5 * Math.min(1, qua)) * dt) : 0;
    if (Math.abs(nx) + Math.abs(nz) > 1e-7 || q) { this.uon(nx, nz, q); this.huong = wrap(this.huong + q); }
    this.px = bx; this.pz = bz;
    if (Math.hypot(bx - this.X(0), bz - this.Z(0)) >= BO.buoc) this.them(bx, bz);
  }

  /** Khúc trước (9 m) đã cong tổng cộng bao nhiêu, tính cả chiều. */
  private vong() {
    let s = 0, tong = 0, a = this.huong; for (let i = 3; i < N && s < 9; i += 3) { const x = this.X(i) - this.X(i - 3), z = this.Z(i) - this.Z(i - 3), b = Math.atan2(x, z); tong -= wrap(b - a); a = b; s += Math.hypot(x, z); }
    return tong;
  }
  /** Quay thêm `d` theo bên nào: bên ngắn, trừ khi bên ấy làm thân cuộn quá nửa vòng. */
  private ben(d: number, cong: number) { d = wrap(d); const k = d - Math.sign(d || 1) * 2 * Math.PI; return Math.abs(d) > 1.6 && Math.abs(cong + k) + 0.8 < Math.abs(cong + d) ? k : d; }

  /** Hai khúc nằm đè dọc lên nhau thì từ từ nép ra hai bên, chỗ gập gắt thì nới tròn; nằm vắt ngang qua nhau thì thôi. Khúc sát gốc cổ giữ nguyên. */
  private gian(dt: number) {
    const { tx, tz } = this, C = 3, K = Math.floor(N / C), rc = this.ban; tx.fill(0, 0, K); tz.fill(0, 0, K); let dong = false;
    const nghi = this.di > 0.35 || this.yen > 4.5 ? 0 : (1 - this.di / 0.35) * clamp(4.5 - this.yen), thu = nghi ? clamp((this.thang(7, 29, C) - BO.duoi) / 0.1) : 0;
    for (let i = 1; i < K - 1; i++) {
      const x = this.X(i * C), z = this.Z(i * C), ux = this.X(i * C + C) - this.X(i * C - C), uz = this.Z(i * C + C) - this.Z(i * C - C), ul = Math.hypot(ux, uz) || 1;
      for (let j = i + 5; j < K - 1; j++) {
        const dx = this.X(j * C) - x, dz = this.Z(j * C) - z, can = rc[i] + rc[j], d = Math.hypot(dx, dz); if (d >= can || d < 1e-4) continue;
        const vx = this.X(j * C + C) - this.X(j * C - C), vz = this.Z(j * C + C) - this.Z(j * C - C), song = Math.abs(ux * vx + uz * vz) / (ul * (Math.hypot(vx, vz) || 1)); if (song < 0.7) continue;
        const k = ((can - d) / d) * clamp((song - 0.7) / 0.15), a = clamp((i - 2) / 6), b = 1; tx[i] -= dx * k * a; tz[i] -= dz * k * a; tx[j] += dx * k * b; tz[j] += dz * k * b; dong = true;
      }
      // Gập gắt: kéo về trung điểm hai bên
      const px = (this.X(i * C + C) + this.X(i * C - C)) / 2 - x, pz = (this.Z(i * C + C) + this.Z(i * C - C)) / 2 - z, g = Math.hypot(px, pz); if (g > 0.1 && i > 1) { const k = ((g - 0.1) / g) * 6; tx[i] += px * k; tz[i] += pz * k; dong = true; }
      if (nghi && i > 3) { const w = Math.min(7, i, K - 1 - i), k = nghi * Math.max(thu, w < 5 ? 0 : clamp((this.thang(i - w, i + w, C) - 0.935) / 0.04)); if (k > 0.01) { this.congThem(i, C, w, k); dong = true; } }
    }
    if (!dong) return; const san = inRoom(SAN, this.ox, this.oz), toi = 1.1 * dt;
    for (let i = 0; i < K; i++) { const l = Math.hypot(tx[i], tz[i]), k = l > 1e-6 ? Math.min(toi, l * 2.5 * dt) / l : 0; tx[i] *= k; tz[i] *= k; }
    for (let i = 1; i < K - 1; i++) for (let e = 0; e < C; e++) {
      const u = e / C, k = (this.h + i * C + e) & M, n = Math.min(K - 1, i + 2);
      this.x[k] += mix((tx[i - 1] + 2 * tx[i] + tx[i + 1]) / 4, (tx[i] + 2 * tx[i + 1] + tx[n]) / 4, u); this.z[k] += mix((tz[i - 1] + 2 * tz[i] + tz[i + 1]) / 4, (tz[i] + 2 * tz[i + 1] + tz[n]) / 4, u); if (san) this.chan(k);
    }
  }

  /** Thân nằm túm tới đâu: bán kính quân phương của 16 m đầu. */
  tum() { const C = 3, n = 37; let x = 0, z = 0, q = 0; for (let i = 0; i < n; i++) { const a = this.X(i * C), b = this.Z(i * C); x += a; z += b; } x /= n; z /= n; for (let i = 0; i < n; i++) q += (this.X(i * C) - x) ** 2 + (this.Z(i * C) - z) ** 2; return Math.sqrt(q / n); }
  /** Xoay qua xoay lại một chỗ lâu thì thân rối thành cuộn: từ từ nới mọi khúc cong, đuôi quét ra chỗ thoáng cho tới khi lại là chữ S lỏng; gần vách thì lượn men theo vách. */
  private go(dt: number) {
    const can = clamp((BO.tum - this.tum()) / 0.4) * (1 - this.di); if (can < 0.01) return;
    const { tx, tz } = this, san = inRoom(SAN, this.ox, this.oz); let a = this.huong, moi = a, x = this.X(0), z = this.Z(0), xa = 0;
    for (let i = 1; i < N; i++) {
      const dx = this.X(i) - this.X(i - 1), dz = this.Z(i) - this.Z(i - 1), l = Math.hypot(dx, dz), b = l > 1e-4 ? Math.atan2(dx, dz) : a; moi += wrap(b - a) * (1 - 0.3 * clamp(i / 14)); a = b;
      if (san) { const p = toRoom(SAN, x, z), q = toRoom(SAN, x + dir(moi, 1), z + dirZ(moi, 1)); let u = q.x - p.x, v = q.y - p.y; u *= clamp(((u < 0 ? p.x : RONG - p.x) - BO.ho) / 1.6); v *= clamp(((v < 0 ? p.y : SAU - p.y) - BO.ho) / 1.6); if (Math.hypot(u, v) > 0.05) { const w = toWorld(SAN, p.x + u, p.y + v); moi += wrap(Math.atan2(w.x - x, w.z - z) - moi); } }
      const d = Math.max(l, BO.buoc); x += dir(moi, d); z += dirZ(moi, d); tx[i] = x - this.X(i); tz[i] = z - this.Z(i); xa = Math.max(xa, Math.hypot(tx[i], tz[i]));
    }
    const k = Math.min(0.7, 1.9 / (xa || 1)) * can * dt; for (let i = 1; i < N; i++) { const n = (this.h + i) & M; this.x[n] += tx[i] * k; this.z[n] += tz[i] * k; if (san) this.chan(n); }
  }

  /** Đoạn vệt giữa hai điểm thưa `a`, `b` thẳng bao nhiêu: đường chim bay chia đường bò (1 là thẳng đơ). */
  private thang(a: number, b: number, C: number) {
    let s = 0; for (let i = a * C; i < b * C; i += C) s += Math.hypot(this.X(i + C) - this.X(i), this.Z(i + C) - this.Z(i));
    return Math.hypot(this.X(b * C) - this.X(a * C), this.Z(b * C) - this.Z(a * C)) / (s || 1);
  }
  /** Nằm nghỉ mà thân còn duỗi thì thu mình: chỗ nào đang hơi cong thì cong thêm về bên ấy, đuôi được rút lên theo; gần vật đặc của sân thì giữ nguyên. */
  private congThem(i: number, C: number, w: number, k: number) {
    const x = this.X(i * C), z = this.Z(i * C), ux = this.X((i + w) * C) - this.X((i - w) * C), uz = this.Z((i + w) * C) - this.Z((i - w) * C), l = Math.hypot(ux, uz) || 1, moi = 0.1 * Math.sin((i * 2 * Math.PI) / 15);
    const nx = -uz / l, nz = ux / l, d = (x - (this.X((i - w) * C) + this.X((i + w) * C)) / 2) * nx + (z - (this.Z((i - w) * C) + this.Z((i + w) * C)) / 2) * nz + moi; let g = k * d * 0.55 * clamp(3.2 - Math.abs(d)) * clamp((i - 3) / 8); if (inRoom(SAN, this.ox, this.oz)) { const p = toRoom(SAN, x, z); for (const [u, v, r] of VAT) g *= clamp((Math.hypot(p.x - u, p.y - v) - r - 0.8) / 0.8); }
    this.tx[i] += nx * g; this.tz[i] += nz * g;
  }

  /** Uốn khúc trước: dời (x, z) và xoay `q` quanh gốc cổ, càng xa gốc càng ít. */
  private uon(x: number, z: number, q: number) {
    let s = 0, ux = this.px, uz = this.pz, gan = 1, xa = 0; const san = inRoom(SAN, this.ox, this.oz);
    for (let i = 0; i < N; i++) {
      const k = (this.h + i) & M, ax = this.x[k], az = this.z[k]; s += Math.hypot(ax - ux, az - uz); ux = ax; uz = az; if (s >= BO.mem) break;
      const u = 1 - s / BO.mem, w = u * u * (3 - 2 * u), c = Math.cos(q * w), n = Math.sin(q * w), rx = ax - this.px, rz = az - this.pz;
      this.x[k] = this.px + rx * c + rz * n + x * w; this.z[k] = this.pz + rz * c - rx * n + z * w; if (san) this.chan(k);
      if (i) { const d = Math.hypot(this.x[k] - this.x[(k - 1) & M], this.z[k] - this.z[(k - 1) & M]); gan = Math.min(gan, d); xa = Math.max(xa, d); }
    }
    if (gan < 0.06 || xa > 0.3) this.deu(this.px + x, this.pz + z);
  }
  /** Không để thân xuyên vách sân. */
  private chan(k: number) { const p = toRoom(SAN, this.x[k], this.z[k]), x = clamp(p.x, BO.ho, RONG - BO.ho), y = clamp(p.y, BO.ho, SAU - BO.ho); if (x !== p.x || y !== p.y) { const w = toWorld(SAN, x, y); this.x[k] = w.x; this.z[k] = w.z; } }
  /** Rải lại điểm cách đều sau khi uốn mạnh. */
  private deu(x: number, z: number) {
    const { tx, tz } = this; for (let i = 0; i < N; i++) { tx[i] = this.X(i); tz[i] = this.Z(i); }
    let i = 0, ax = x, az = z; this.h = 0;
    for (let n = 0; n < N; n++) {
      let con = BO.buoc; for (;;) { const bx = i < N ? tx[i] : ax + (tx[M] - tx[M - 1]) * 9, bz = i < N ? tz[i] : az + (tz[M] - tz[M - 1]) * 9, d = Math.hypot(bx - ax, bz - az); if (d >= con || i >= N) { const k = con / Math.max(1e-6, d); ax += (bx - ax) * k; az += (bz - az) * k; break; } con -= d; ax = bx; az = bz; i++; }
      this.x[n] = ax; this.z[n] = az;
    }
  }

  /** Dựng thế nằm chữ S lỏng phía sau: thử nhiều dáng, lấy dáng thoáng nhất (vách, vật đặc đã biết của sân). */
  dung(ox: number, oz: number, yaw: number) {
    this.on = true; this.yen = 9; this.ox = ox; this.oz = oz; this.goc = yaw; this.xa = BO.goc; this.huong = yaw; this.dai = this.di = this.pha = this.bien = 0; this.px = ox + dir(yaw, BO.goc); this.pz = oz + dirZ(yaw, BO.goc);
    const san = inRoom(SAN, ox, oz); let best = Infinity, lay = 0;
    for (let n = 0; n < 30; n++) { const p = this.nam(n, san); if (p < best - 1e-6) { best = p; lay = n; } if (!san) break; }
    this.nam(lay, san);
  }
  /** Dáng thứ `n`: hướng chung lệch dần sang một bên, uốn theo đường sông. Trả về điểm phạt. */
  private nam(n: number, san: boolean) {
    const veer = LECH[n % 10], uon = UON[Math.floor(n / 10)], ben = n % 10 === 9 ? -1 : 1, D = BO.buoc; let x = this.px, z = this.pz, phat = Math.abs(veer) * 2 + Math.abs(uon - 1.25) * 6; this.h = 0;
    for (let i = 0; i < N; i++) {
      const s = (i + 0.5) * D, a = this.goc + veer * clamp(s / 3.4) + ben * uon * Math.sin((2 * Math.PI * s) / 12.5) * clamp(s / 2); x += dir(a, D); z += dirZ(a, D); this.x[i] = x; this.z[i] = z;
      if (!san) continue; const p = toRoom(SAN, x, z), e = Math.max(BO.ho - p.x, BO.ho - p.y, p.x - RONG + BO.ho, p.y - SAU + BO.ho); if (e > 0) phat += 1 + e; for (const [u, v, r] of VAT) { const d = r + 0.7 - Math.hypot(p.x - u, p.y - v); if (d > 0) phat += 1 + d; }
    }
    if (san) for (let i = 0; i < N; i++) this.chan(i);
    return phat;
  }
  /** Nằm theo đường cho sẵn: điểm thứ i cách gốc cổ (i + 1)·bước; dùng cuối phim. */
  dat(ox: number, oz: number, px: number, pz: number, huong: number, at: (i: number, out: { x: number; z: number }) => void) {
    this.on = true; this.yen = 9; this.ox = ox; this.oz = oz; this.px = px; this.pz = pz; this.goc = Math.atan2(px - ox, pz - oz); this.xa = Math.min(BO.goc, Math.hypot(px - ox, pz - oz)); this.huong = huong; this.dai = this.di = this.pha = this.bien = 0; this.h = 0;
    for (let i = 0; i < N; i++) { at(i, _o); this.x[i] = _o.x; this.z[i] = _o.z; }
  }

  /** Từ gốc cổ đi dọc thân bao xa thì ra khỏi vòng bán kính `r` quanh (ox, oz). */
  raVong(ox: number, oz: number, r: number) { let s = 0, x = this.px, z = this.pz; for (let i = 0; i < N; i++) { const ax = this.X(i), az = this.Z(i), d = Math.hypot(ax - x, az - z), e = Math.hypot(ax - ox, az - oz); if (e > r) { const c = Math.hypot(x - ox, z - oz); return s + d * clamp((r - c) / Math.max(1e-4, e - c)); } s += d; x = ax; z = az; } return s; }
  /** Thân rời vòng ấy (ở mét thứ `J`) về bên nào thì cuộn theo chiều cho thuận: 1 hoặc −1 (góc tính từ +x sang +z). */
  chieu(ox: number, oz: number, J: number) { this.dau(); this.tai(J, _o); const x = _o.x - ox, z = _o.z - oz; this.tai(J + 1.2, _o); return x * (_o.z - oz - z) - z * (_o.x - ox - x) >= 0 ? 1 : -1; }

  private ci = 0; private cs = 0; private cx = 0; private cz = 0;
  /** Bắt đầu dò vệt từ gốc cổ. */
  dau() { this.ci = 0; this.cs = 0; this.cx = this.px; this.cz = this.pz; }
  /** Điểm cách gốc cổ `s` mét; gọi theo `s` tăng dần sau {@link dau}. */
  tai(s: number, out: { x: number; z: number }) {
    for (;;) {
      const i = this.ci, het = i >= N, bx = het ? this.cx + (this.X(M) - this.X(M - 1)) * 40 : this.X(i), bz = het ? this.cz + (this.Z(M) - this.Z(M - 1)) * 40 : this.Z(i), d = Math.hypot(bx - this.cx, bz - this.cz);
      if (het || this.cs + d >= s) { const k = (s - this.cs) / Math.max(1e-6, d); out.x = mix(this.cx, bx, k); out.z = mix(this.cz, bz, k); return; }
      this.cs += d; this.cx = bx; this.cz = bz; this.ci++;
    }
  }
}
const _o = { x: 0, z: 0 };
