import * as THREE from 'three';

/** Gốc xoay của lớp rút (toạ độ root ≈ camera): chỗ tay phải cầm súng, để súng xoay quanh tay chứ không quanh mắt */
export const DRAW_PIVOT = new THREE.Vector3(0.09, -0.15, -0.32);
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q0 = new THREE.Quaternion(), _p = new THREE.Vector3();

/**
 * Lớp đè thủ tục cho động tác RÚT SÚNG góc nhìn thứ nhất, theo nhóm súng.
 * Chỉ cộng thêm vị trí/xoay lên root tay súng; không đổi thời gian rút (c.drawEnd / def.drawTime của luật chơi).
 * Clip "Draw" trong GLB vẫn chạy bên dưới (đưa súng từ dưới lên). Lớp này:
 *  1. Vào khung (0 → enterEnd): bù độ hạ của clip để thấy súng sớm, súng xoay/lật vào rồi "bắt lại" có quá đà.
 *  2. Nghiêng lên đạn (tiltFrom → rackAt): nghiêng/xoay súng sang tư thế lên đạn (khoe tay khoá / bệ trượt / ống bơm).
 *  3. Cú lên đạn (rackAt): giật mạnh, súng nảy, nhả về tư thế cầm và rung tắt dần.
 *  4. 12% cuối: mọi lệch về 0 mượt — hết rút là đúng tư thế bắn, không giật hình.
 */
export interface DrawStyle {
  /** Bù độ hạ của clip ở pha đầu (m, dương = nâng súng lên sớm) */
  lift: number;
  /** Lệch ngang/xuống khi vào khung (m) */
  side: number; drop: number;
  /** Xoay khi vào khung (rad): chúc nòng (x), quay ngang (y), lật cổ tay (z) — xoay hết về 0 ở enterEnd */
  pitch: number; yaw: number; roll: number;
  /** Hết pha vào khung (0..1) */
  enterEnd: number;
  /** Tư thế nghiêng lên đạn (rad, m): roll, pitch, yaw, dời ngang, dời lên */
  tiltRoll: number; tiltPitch: number; tiltYaw: number; tiltX: number; tiltY: number;
  /** Bắt đầu nghiêng và lúc lên đạn (0..1) */
  tiltFrom: number; rackAt: number;
  /** Cú lên đạn: lùi (m), chúc/ngóc (rad), xoay (rad) */
  rackBack: number; rackPitch: number; rackRoll: number;
  /** Quá đà khi bắt súng / sau cú lên đạn (0..1+) và rung nặng (súng máy) */
  overshoot: number; shake: number;
  /** Ổ quay (R8): mốc ngón cái phải kéo búa (0..1). rackAt ≥ 1 để tay trái KHÔNG với lên nóc súng (búa sát camera). */
  cockAt?: number;
  /** Kiểu CS2 (2026-12-23): roll chỉ là góc vào khung tĩnh, không quay vòng cổ tay. */
  noSpin?: boolean;
  /**
   * Pha DỰNG-GIỮ (CS2): súng lên tới tư thế dựng (pitch dương = NGÓC nòng, rz âm = lật nóc sang trái — đã kiểm bằng ảnh),
   * giữ trong lúc lên đạn, rồi hạ về tư thế bắn từ `to` tới settleAt (quá đà theo overshoot). rad / m; `in` = p lúc vào đủ.
   */
  hold?: { pitch: number; roll: number; yaw: number; x: number; y: number; z?: number; in: number; to: number };
  /** p lúc mọi lệch về 0 (mặc định 1): CS2 rút xong sớm hơn drawTime của luật — phần còn lại đứng yên. */
  settleAt?: number;
  /** false = không có cú lên đạn (shotgun, P90, Deagle…) — rõ ràng thay cho mẹo rackAt = 2. */
  rack?: boolean;
  /** Súng đôi: khẩu trái (WeaponSocket_L) xoay ngược chiều khẩu phải theo yaw / roll của lớp rút. */
  mirrorLeft?: boolean;
  /** Dao (2026-12-24): vào khung bằng smootherstep — vận tốc 0 ở đầu và cuối, không lật vọt ở khung đầu; vào lệch bằng smootherstep 15% đầu (vận tốc 0 ở p = 0). */
  easeIn?: boolean;
}


/** Kiểu rút còn dùng: chỉ dao (súng / lựu rút theo clip .glb gốc từ 2026-12-24). */
export const DRAW_STYLES: Record<string, DrawStyle> = {
  // Dao (2026-12-24, kiểu CS2): trồi từ dưới-phải, chúc mũi + lật cổ tay ~50° rồi dựng về, smootherstep không giật khung đầu
  knife: { lift: 0.1, side: 0.05, drop: 0.12, pitch: -0.35, yaw: 0.3, roll: 0.9, enterEnd: 0.55,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.4, shake: 0, easeIn: true },
};

/** Kiểu rút theo loại vũ khí: dao có lớp rút riêng; còn lại null (theo clip gốc). */
export function drawStyleFor(_id: string, kind: string): DrawStyle | null {
  return kind === 'knife' ? DRAW_STYLES.knife : null;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const cl = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** Ease-out có quá đà (back): vượt qua đích rồi về */
const backOut = (t: number, k: number) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };

/** Phần dùng chung để test: tổng lệch tại p (0 khi p ≥ 1) */
export function drawOffset(s: DrawStyle, p: number) {
  const o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  if (p >= 1 || p < 0) return o;
  // 1. Vào khung: rest đi từ 1 về 0 có quá đà
  const e = cl(p / s.enterEnd);
  const sm5 = e * e * e * (e * (6 * e - 15) + 10);
  // easeIn (dao): từ tư thế lệch đủ (dưới, nghiêng, lật cổ tay một phần) về 0 bằng smootherstep — vận tốc 0 ở đầu và cuối
  const rest = s.easeIn ? 1 - sm5 : 1 - backOut(e, 1.2 * s.overshoot + 0.4);
  const spin = s.easeIn ? rest : s.noSpin ? rest : 1 - backOut(e, 0.8);              // vòng lật cổ tay
  const settle = s.settleAt ?? 1;
  const rackOn = s.rack !== false && s.rackAt < 1;
  // Nâng bù: giữ súng trong khung khi clip gốc còn để súng dưới mép màn hình, nhả dần tới lúc lên đạn
  const lift = s.lift * smooth(cl(p / (s.noSpin || s.easeIn ? 0.22 : 0.1))) * (1 - (s.hold ? smooth(cl((p - s.hold.to) / Math.max(0.01, settle - s.hold.to))) : smooth(cl((p - 0.2) / (Math.min(s.rackAt, settle) - 0.15)))));
  o.x += s.side * rest; o.y += -s.drop * rest + lift;
  o.rx += s.pitch * rest; o.ry += s.yaw * rest; o.rz += s.roll * spin;
  // 2. Nghiêng lên đạn: vào dần tới rackAt, giữ thêm chút rồi nhả về sau cú lên đạn
  const tin = smooth(cl((p - s.tiltFrom) / Math.max(0.01, s.rackAt - s.tiltFrom)));
  const tout = smooth(cl((p - s.rackAt - 0.05) / 0.17));
  const tilt = tin * (1 - tout);
  o.rz += s.tiltRoll * tilt; o.rx += s.tiltPitch * tilt; o.ry += s.tiltYaw * tilt;
  o.x += s.tiltX * tilt; o.y += s.tiltY * tilt;
  // 3. Cú lên đạn: xung nhanh (5% tiến độ), hồi chậm, rồi nảy tắt dần
  // 2b. Dựng-giữ (CS2): lên tới hold.in, giữ tới hold.to, hạ về 0 ở settleAt có quá đà
  if (s.hold) {
    const h = s.hold, up = smooth(cl(p / Math.max(0.22, h.in)));   // ≥ 0,22: dựng nòng dần, không vọt ở 60 Hz
    const dn = cl((p - h.to) / Math.max(0.01, settle - h.to - 0.04));
    // Hạ về bằng ease-in-out (vận tốc 0 ở hai đầu) + nảy nhẹ khi dừng (hết đúng 0 ở dn = 1) — không giật hướng
    const k = up * (1 - smooth(dn) - 0.12 * s.overshoot * Math.sin(Math.PI * dn) * smooth(dn));
    o.rx += h.pitch * k; o.rz += h.roll * k; o.ry += h.yaw * k; o.x += h.x * k; o.y += h.y * k; o.z += (h.z ?? 0) * k;
  }
  const r = rackOn ? (p - s.rackAt) / 0.2 : -1;
  if (r >= 0 && r <= 1) {
    const ra = s.noSpin ? 0.3 : 0.18;   // CS2: cú lên đạn vào trong ≥ 3 khung ở 60 Hz, không giật 1 khung
    const hit = r < ra ? smooth(r / ra) : 1 - smooth((r - ra) / (1 - ra));
    const bounce = Math.sin(r * Math.PI * 3) * (1 - r) * 0.35 * s.overshoot;
    o.z += s.rackBack * hit; o.y -= s.rackBack * 0.3 * hit;
    o.rx += s.rackPitch * (hit + bounce); o.rz += s.rackRoll * (hit - bounce);
  }
  // Ổ quay: nghiêng giữ tới cockAt rồi nhả; cú kéo búa = ngóc nòng nhẹ + lùi 1 cm, nảy tắt dần
  if (s.cockAt !== undefined) {
    const out = smooth(cl((p - s.cockAt - 0.06) / 0.18));
    const tilt = smooth(cl((p - s.tiltFrom) / Math.max(0.01, s.cockAt - s.tiltFrom))) * (1 - out);
    const tOld = smooth(cl((p - s.tiltFrom) / Math.max(0.01, s.rackAt - s.tiltFrom)));
    const d = tilt - tOld;
    o.rz += s.tiltRoll * d; o.rx += s.tiltPitch * d; o.ry += s.tiltYaw * d; o.x += s.tiltX * d; o.y += s.tiltY * d;
    const r = (p - s.cockAt) / 0.16;
    if (r >= 0 && r <= 1) {
      const hit = r < 0.25 ? smooth(r / 0.25) : 1 - smooth((r - 0.25) / 0.75);
      o.rx += 0.1 * hit + Math.sin(r * Math.PI * 3) * (1 - r) * 0.03; o.z += 0.01 * hit;
    }
  }
  // Rung nặng (súng máy) khi tì súng lại sau pha nâng
  if (s.shake > 0) {
    const a = cl((p - s.enterEnd * 0.8) / 0.4);
    const amp = s.shake * Math.sin(a * Math.PI) * 0.025;
    o.rx += Math.sin(p * 90) * amp; o.rz += Math.sin(p * 70 + 1) * amp; o.y += Math.sin(p * 80) * amp * 0.15;
  }
  // 4. Vào mượt ở 6% đầu (không lật tay giữa khung ngay khung đầu) và về 0 mượt ở 12% cuối
  // Kiểu CS2 (noSpin): vào dần 18% để súng không xoay vọt trong 2 khung đầu
  const fi = cl(p / 0.15);
  const f = (s.easeIn ? fi * fi * fi * (fi * (6 * fi - 15) + 10) : smooth(cl(p / (s.noSpin ? 0.18 : 0.06)))) * (1 - smooth(cl((p - (settle - 0.12)) / 0.12)));
  for (const k of Object.keys(o) as (keyof typeof o)[]) o[k] *= f;
  return o;
}

/** Cộng lớp rút súng lên root. p = tiến độ rút 0..1 (1 = xong). */
export function applyDraw(root: THREE.Object3D, s: DrawStyle, p: number): void {
  // QA: globalThis.__noDrawFx = true để chụp ảnh "trước" (chỉ clip gốc)
  if ((globalThis as { __noDrawFx?: boolean }).__noDrawFx) return;
  const o = drawOffset(s, p);
  // Xoay quanh DRAW_PIVOT: pos += R0·(P − Rd·P)
  _q0.copy(root.quaternion);
  _q.setFromEuler(_e.set(o.rx, o.ry, o.rz));
  _p.copy(DRAW_PIVOT).applyQuaternion(_q).negate().add(DRAW_PIVOT).applyQuaternion(_q0);
  root.position.add(_p);
  root.position.x += o.x; root.position.y += o.y; root.position.z += o.z;
  root.quaternion.multiply(_q);
  // Súng đôi: khẩu trái xoay ngược chiều (yaw, roll đổi dấu so với khẩu phải). Gốc xoay khẩu trái lưu ở userData; lệch về 0
  // khi rút xong (drawOffset = 0 ở p ≥ 1) nên khẩu trái về đúng tư thế nghỉ.
  if (s.mirrorLeft) {
    const L = root.getObjectByName('WeaponSocket_L');
    if (L) {
      const base = (L.userData.drawBase ??= L.quaternion.clone()) as THREE.Quaternion;
      L.quaternion.copy(base).multiply(_q.setFromEuler(_e.set(0, -2 * o.ry, -2 * o.rz)));
    }
  }
}
