/**
 * Tay trái tiểu liên (mp9, mac10, mp7, mp5sd, ump45, p90, bizon) — học động tác từ video CS2.
 * Spec + mốc giây: .scratch/lefthand-smg.md. Toạ độ: mét, hệ súng (x phải, y lên, z trước nòng).
 * Nguyên tắc: vào từ dưới-trái, đầu/cuối ở neo 'grip' lệch ra ngoài (x âm) để không xuyên thân,
 * ngón đổi dần (relax → open → grip), khoá thưa giữ quán tính mềm.
 */
import { registerLeftPoses, type LeftClip, type LeftKey } from '../fpLeftPose';

interface SmgOpts {
  /** Mốc giây video bắt đầu đoạn của khẩu. */
  t0: number;
  /** Băng đạn ở nóc (P90). */
  topMag?: boolean;
  /** Băng dưới nòng làm chỗ cầm (Bizon). */
  helical?: boolean;
  /** Có kéo/đập khoá sau khi cắm băng. */
  bolt?: boolean;
  /** Lệch ra ngoài thân súng ở đầu/cuối lượt nạp (âm = trái). */
  out?: number;
  /** Hạ thấp điểm kết thúc (tránh lòng bàn tay lún thân). */
  settleY?: number;
}

const r = (t0: number, d: number) => `video ${(t0 + d).toFixed(1)}s`;

function draw(o: SmgOpts): LeftClip {
  return { keys: [
    { at: 0, anchor: 'grip', pos: [-0.12, -0.16, -0.06], palm: 'up', fingers: 'relax', w: 0.85, ref: r(o.t0, 0.3) },
    { at: 0.35, anchor: 'grip', pos: [-0.07, -0.08, -0.02], palm: 'in', fingers: 'open', w: 0.7, ref: r(o.t0, 0.5) },
    // Áp vào từ ngoài-dưới, ngón còn mở (ngón khum sát ốp làm ngón cắm vào thân).
    { at: 0.72, anchor: 'grip', pos: [-0.04, -0.035, 0], palm: 'side', fingers: 'open', ref: r(o.t0, 0.8) },
    // Ngón mở đặt sát ốp rồi mới nắm (nắm tại chỗ, không quét ngón qua thân).
    { at: 0.9, anchor: 'grip', pos: [-0.012, -0.01, 0], palm: 'side', fingers: 'open', ref: r(o.t0, 0.9) },
    { at: 1, anchor: 'grip', pos: [0, 0, 0], palm: 'side', fingers: 'grip', ref: r(o.t0, 1.0) },
  ] };
}

function inspect(o: SmgOpts): LeftClip {
  return { keys: [
    { at: 0, anchor: 'grip', pos: [0, 0, 0], fingers: 'grip', ref: r(o.t0, 1.0) },
    { at: 0.07, anchor: 'grip', pos: [-0.012, -0.01, 0], palm: 'side', fingers: 'open', ref: r(o.t0, 1.2) },
    { at: 0.2, anchor: 'grip', pos: [-0.045, -0.035, 0.01], palm: 'side', fingers: 'open', ref: r(o.t0, 1.5) },
    { at: 0.45, anchor: 'gun', pos: [-0.04, -0.08, 0.05], palm: 'up', fingers: 'relax', ref: r(o.t0, 2.5) },
    { at: 0.7, anchor: 'gun', pos: [-0.045, -0.075, 0.03], palm: 'up', fingers: 'relax', ref: r(o.t0, 3.5) },
    { at: 0.88, anchor: 'grip', pos: [-0.045, -0.035, 0], palm: 'side', fingers: 'open', ref: r(o.t0, 4.5) },
    { at: 0.95, anchor: 'grip', pos: [-0.012, -0.01, 0], palm: 'side', fingers: 'open', ref: r(o.t0, 4.8) },
    { at: 1, anchor: 'grip', pos: [0, 0, 0], palm: 'side', fingers: 'grip', ref: r(o.t0, 5.0) },
  ] };
}

/**
 * Mốc giây video của lượt nạp (đo từ khung .scratch/smg-frames/<súng>-reload-full.jpg):
 * s = bắt đầu (tay rời ốp), m = chạm băng, o = băng ra/tay thấp nhất, n = băng mới tới miệng ổ,
 * i = cắm xong, b = khoá (nếu có), e = về ốp.
 */
interface ReloadTimes { s: number; m: number; o: number; n: number; i: number; b?: number; e: number }

function reload(o: SmgOpts, T: ReloadTimes): LeftClip {
  const out = o.out ?? -0.03, sy = o.settleY ?? 0, D = T.e - T.s;
  // Mốc 'at' theo nhịp cố định (mượt ở 60 Hz, mỗi khung ≤ 3,5 cm); ref giữ giây video tương ứng để đối chiếu.
  // Mốc video thật bị nén quá sát (vd. MAC-10 chạm băng 0,2 s sau khi rời ốp) → tay giật, nên không dùng trực tiếp.
  const AT: Record<number, number> = {};
  const hasBolt = !!o.bolt && T.b !== undefined;
  const seq = [T.s, T.s + D * 0.04, -1, T.m, (T.m + T.o) / 2, T.o, T.n, T.i];
  const fr = [0, 0.05, 0.12, 0.22, 0.32, 0.44, 0.56, 0.65];
  seq.forEach((t, i) => { if (t >= 0) AT[+t.toFixed(4)] = fr[i]; });
  if (hasBolt) { AT[+T.b!.toFixed(4)] = 0.73; AT[+((T.b! + T.e) / 2).toFixed(4)] = 0.79; }
  const at = (t: number) => AT[+t.toFixed(4)] ?? Math.min(1, Math.max(0, +((t - T.s) / D).toFixed(3)));
  const ref = (t: number) => `video ${t.toFixed(1)}s`;
  const lift = Math.min(T.m - 0.01, Math.max(T.s + (T.m - T.s) * 0.45, T.s + D * 0.08));
  AT[+lift.toFixed(4)] = 0.12;
  const k: LeftKey[] = [
    { at: 0, anchor: 'grip', pos: [0, 0, 0], fingers: 'grip', ref: ref(T.s) },
    { at: at(T.s + D * 0.04), anchor: 'grip', pos: [-0.012, -0.01, 0], palm: 'side', fingers: 'open', ref: ref(T.s + D * 0.04) },
    { at: at(lift), anchor: 'grip', pos: [out, -0.035, -0.01], palm: 'side', fingers: 'open', ref: ref(lift) },
  ];
  const mid = (a: number, b: number) => a + (b - a) * 0.5;
  if (o.topMag) {
    k.push(
      { at: at(T.m), anchor: 'mag', pos: [-0.04, 0.07, 0], palm: 'down', fingers: 'open', ref: ref(T.m) },
      { at: at(mid(T.m, T.o)), anchor: 'mag', pos: [-0.05, 0.11, -0.02], palm: 'down', fingers: 'relax', ref: ref(mid(T.m, T.o)) },
      // Video 275.6 tay vung sát camera — game KHÔNG làm theo (che màn hình): tay hạ ra trái-thấp.
      { at: at(T.o), anchor: 'top', pos: [-0.14, -0.06, -0.04], palm: 'in', fingers: 'relax', w: 0.6, ref: ref(T.o) },
      { at: at(T.n), anchor: 'top', pos: [-0.05, 0.09, 0], palm: 'down', fingers: 'relax', ref: ref(T.n) },
      { at: at(T.i), anchor: 'top', pos: [-0.04, 0.07, 0], palm: 'down', fingers: 'flat', ref: ref(T.i) },
    );
  } else if (o.helical) {
    k.push(
      { at: at(T.m), anchor: 'mag', pos: [-0.04, -0.06, 0.02], palm: 'up', fingers: 'relax', ref: ref(T.m) },
      { at: at(mid(T.m, T.o)), anchor: 'mag', pos: [-0.05, -0.07, 0.03], palm: 'up', fingers: 'relax', ref: ref(mid(T.m, T.o)) },
      { at: at(T.o), anchor: 'grip', pos: [-0.12, -0.16, 0.06], palm: 'up', fingers: 'relax', w: 0.6, ref: ref(T.o) },
      { at: at(T.n), anchor: 'magwell', pos: [-0.05, -0.10, 0.06], palm: 'up', fingers: 'relax', ref: ref(T.n) },
      { at: at(T.i), anchor: 'magwell', pos: [-0.04, -0.06, 0.02], palm: 'up', fingers: 'flat', ref: ref(T.i) },
    );
  } else {
    k.push(
      { at: at(T.m), anchor: 'mag', pos: [-0.05, -0.04, 0], palm: 'side', fingers: 'open', ref: ref(T.m) },
      { at: at(mid(T.m, T.o)), anchor: 'mag', pos: [-0.055, -0.07, -0.01], palm: 'side', fingers: 'relax', ref: ref(mid(T.m, T.o)) },
      { at: at(T.o), anchor: 'grip', pos: [-0.09, -0.12, -0.03], palm: 'in', fingers: 'relax', w: 0.6, ref: ref(T.o) },
      { at: at(T.n), anchor: 'magwell', pos: [-0.055, -0.12, 0], palm: 'side', fingers: 'relax', ref: ref(T.n) },
      { at: at(T.i), anchor: 'magwell', pos: [-0.04, -0.07, 0], palm: 'up', fingers: 'flat', ref: ref(T.i) },
    );
  }
  if (o.bolt && T.b !== undefined) {
    const b2 = mid(T.b, T.e);
    k.push(
      { at: at(T.b), anchor: 'bolt', pos: [-0.06, 0.02, 0.01], palm: 'in', fingers: 'relax', ref: ref(T.b) },
      { at: at(b2), anchor: 'bolt', pos: [-0.065, 0.02, -0.04], palm: 'in', fingers: 'relax', ref: ref(b2) },
    );
  }
  const pre = T.e - D * 0.16, pre2 = T.e - D * 0.06;
  AT[+pre.toFixed(4)] = hasBolt ? 0.88 : 0.82; AT[+pre2.toFixed(4)] = 0.94;
  k.push(
    { at: at(pre), anchor: 'grip', pos: [out, -0.035 + sy, -0.01], palm: 'side', fingers: 'open', ref: ref(pre) },
    { at: at(pre2), anchor: 'grip', pos: [-0.012, -0.01 + sy * 0.5, 0], palm: 'side', fingers: 'open', ref: ref(pre2) },
    { at: 1, anchor: 'grip', pos: [0, sy * 0.3, 0], palm: 'side', fingers: 'grip', ref: ref(T.e) },
  );
  // Lượt nạp ngắn (MP9, P90) làm vài khoá phụ trùng/ngược mốc: bỏ khoá không tăng thời gian.
  const keys: LeftKey[] = [];
  for (const key of k) if (!keys.length || key.at > keys[keys.length - 1].at) keys.push(key);
  return { keys };
}

type SmgAct = 'draw' | 'reload' | 'inspect';
/**
 * skip: động tác chưa đạt (fp-clip-check 2026-12-24 còn ngón xuyên thân/băng > ~10 điểm ở một phe) → không đăng ký,
 * rig giữ cách cũ cho động tác đó cho tới khi sửa xong.
 */
function smg(o: SmgOpts, T: ReloadTimes, skip: SmgAct[] = []) {
  const all = { draw: draw(o), reload: reload(o, T), inspect: inspect(o) };
  for (const a of skip) delete (all as Partial<typeof all>)[a];
  return all;
}

registerLeftPoses({
  mp9: smg({ t0: 198.8, bolt: true }, { s: 211.4, m: 211.8, o: 212.3, n: 212.6, i: 212.9, b: 213.0, e: 213.3 }, ['draw', 'reload', 'inspect']),
  // MAC-10: tay thấp, ra trái nhiều — tránh cẳng tay che góc trên phải.
  mac10: smg({ t0: 213.7, bolt: true, out: -0.05 }, { s: 225.0, m: 225.2, o: 225.7, n: 226.2, i: 226.5, b: 226.7, e: 227.7 }, ['reload']), // 2026-12-24 Claude xem ảnh: băng lơ lửng, cẳng tay ngang màn hình
  // MP7: kết thúc hạ 1.5 cm để lòng bàn tay không lún thân.
  mp7: smg({ t0: 228.0, settleY: -0.02 }, { s: 240.2, m: 240.5, o: 241.5, n: 241.8, i: 242.0, e: 243.5 }, ['draw', 'reload', 'inspect']),
  // MP5-SD video: kéo khoá trước (258.4) rồi mới thay băng, đập khoá cuối (260.4); game giữ một lượt khoá cuối.
  mp5sd: smg({ t0: 243.8, bolt: true }, { s: 258.6, m: 259.0, o: 259.9, n: 260.1, i: 260.2, b: 260.4, e: 260.9 }, ['draw', 'reload', 'inspect']), // 2026-12-24 Claude: cách cũ tốt hơn (nạp cũ 0 điểm)
  p90: smg({ t0: 261.1, topMag: true }, { s: 274.0, m: 274.1, o: 275.1, n: 275.9, i: 276.1, e: 276.6 }, ['draw', 'reload', 'inspect']), // 2026-12-24 Claude: đỉnh 11 điểm, tạm cách cũ
  // UMP-45: đầu/cuối lượt nạp lệch ra 5 cm — hết xuyên thân.
  ump45: smg({ t0: 277.5, bolt: true, out: -0.05 }, { s: 290.3, m: 290.5, o: 291.2, n: 292.0, i: 292.4, b: 292.8, e: 293.5 }, ['reload']), // 2026-12-24 Claude xem ảnh: cẳng tay che nửa trái, không thấy băng
  bizon: smg({ t0: 293.8, helical: true, bolt: true }, { s: 307.5, m: 307.8, o: 308.3, n: 308.5, i: 308.7, b: 308.9, e: 309.8 }, ['draw', 'reload', 'inspect']),
});
