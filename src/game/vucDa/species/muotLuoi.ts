import * as THREE from 'three';

/**
 * Bo mịn lưới quái con mà giữ nguyên dáng: cạnh nào đang gấp khúc trên một mặt đáng lẽ cong thì chia đôi và đẩy điểm giữa ra đúng cung tròn
 * (pháp tuyến hai đầu cho biết mặt cong bao nhiêu). Mép sắc, phiến giáp, mặt phẳng không có độ cong nên không đổi. Điểm giữa lồi ra một phần, đỉnh cũ
 * thu vào phần còn lại, nên thân không béo lên và không nuốt mất gai, vằn, đinh gắn sát mặt.
 * Xong thì gộp các đỉnh trùng nhau, nên card đồ họa phải tính ít đỉnh hơn lưới gốc dù có nhiều mặt hơn.
 */
export const MUOT = {
  /** Cạnh lệch khỏi cung tròn quá chừng này thì chia (m): khoảng một điểm ảnh khi nhìn từ 2 m. */ saiSo: 0.003,
  /** Mỗi lượt chia nhân sai số với số này: lượt hai chỉ dành cho khối to, nên số tam giác không phình. */ luot: [1, 2.2],
  /** Hai pháp tuyến lệch quá chừng này (cos) là mép cố ý, không bo. */ gay: 0.1,
  /** Phần thu vào của đỉnh cũ 0…1 (0: chỉ lồi ra). */ thu: 0.6,
} as const;

/** Khoá số của một vị trí (làm tròn nửa milimét, đủ cho con vật tới 16 m). */
export const khoaCho = (x: number, y: number, z: number) => ((Math.round(x * 2e3) + 32768) * 65536 + Math.round(y * 2e3) + 32768) * 65536 + Math.round(z * 2e3) + 32768;
/** Mã số chung cho các đỉnh đứng cùng một chỗ. */
export function maCho(P: ArrayLike<number>): number[] {
  // Bảng băm mở trên số nguyên: nhanh hơn Map nhiều lần với lưới trăm nghìn đỉnh
  const n = P.length / 3, rong = 1 << Math.ceil(Math.log2(n * 2 + 2)), o = new Int32Array(rong).fill(-1), dau = new Int32Array(n), out: number[] = new Array(n); let so = 0;
  const X = new Int32Array(n), Y = new Int32Array(n), Z = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const x = X[i] = Math.round(P[i * 3] * 2e3), y = Y[i] = Math.round(P[i * 3 + 1] * 2e3), z = Z[i] = Math.round(P[i * 3 + 2] * 2e3); let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ (h >>> 13)) & (rong - 1);
    for (;;) { const c = o[h]; if (c < 0) { o[h] = so; dau[so] = i; out[i] = so++; break; } const d = dau[c]; if (X[d] === x && Y[d] === y && Z[d] === z) { out[i] = c; break; } h = (h + 1) & (rong - 1); }
  }
  return out;
}

/**
 * Trả về lưới mới (có chỉ mục) và bỏ lưới cũ. Mọi thuộc tính khác (màu, xương, vân) chia theo điểm giữa.
 * `tran`: cạnh nối hai đỉnh a, b được xê dịch nhiều nhất bao nhiêu mét (0 là giữ nguyên cạnh đó); bỏ trống thì không chặn.
 */
export function muotLuoi(g: THREE.BufferGeometry, saiSo: number = MUOT.saiSo, cacLuot: readonly number[] = MUOT.luot, thu: number = MUOT.thu, tran?: (du: Record<string, number[]>, a: number, b: number) => number): THREE.BufferGeometry {
  const ten = Object.keys(g.attributes), cu = ten.map((k) => g.attributes[k] as THREE.BufferAttribute), co = cu.map((a) => a.itemSize), A = cu.map((a) => mang(a.array));
  const iP = ten.indexOf('position'), iN = ten.indexOf('normal'), P = A[iP], N = A[iN], du = Object.fromEntries(ten.map((k, q) => [k, A[q]])), iX = ten.indexOf('skinIndex'), iW = ten.indexOf('skinWeight');
  let T: number[] = g.index ? mang(g.index.array) : Array.from({ length: P.length / 3 }, (_, i) => i);
  const cho = maCho(P); let soCho = 0; for (const c of cho) soCho = Math.max(soCho, c + 1);
  for (let luot = 0; luot < cacLuot.length; luot++) {
    // Cạnh nào chia thì mọi mặt chung cạnh đó đều chia, cùng một điểm giữa: không hở, không răng cưa
    const lech = saiSo * cacLuot[luot], canh = new Map<number, { x: number; y: number; z: number; d: number; ma: number; a: number; b: number }>(), S = soCho;
    const khoa = (a: number, b: number) => { const x = cho[a], y = cho[b]; return x < y ? x * S + y : y * S + x; };
    for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = T[t + e], b = T[t + ((e + 1) % 3)], i = a * 3, j = b * 3; if (cho[a] === cho[b]) continue;
      const dot = N[i] * N[j] + N[i + 1] * N[j + 1] + N[i + 2] * N[j + 2]; if (dot > 0.9995 || dot < MUOT.gay) continue;
      const x = (P[j] - P[i]) / 2, y = (P[j + 1] - P[i + 1]) / 2, z = (P[j + 2] - P[i + 2]) / 2, u = x * N[i] + y * N[i + 1] + z * N[i + 2], v = -(x * N[j] + y * N[j + 1] + z * N[j + 2]), c = Math.sqrt((1 + dot) / 2), k = -0.5 / (c * (1 + c));
      const dx = k * (u * N[i] + v * N[j]), dy = k * (u * N[i + 1] + v * N[j + 1]), dz = k * (u * N[i + 2] + v * N[j + 2]), d = Math.hypot(dx, dy, dz); if (d < lech) continue;
      const h = khoa(a, b), o = canh.get(h); if (o && o.d >= d) continue;
      const toi = tran ? tran(du, a, b) : Infinity; if (toi <= 0) continue; const ngan = Math.min(1, (0.3 * Math.hypot(x, y, z)) / d, toi / d); canh.set(h, { x: dx * ngan, y: dy * ngan, z: dz * ngan, d, ma: o?.ma ?? soCho++, a: cho[a], b: cho[b] });
    }
    if (!canh.size) break;
    const lui = new Float64Array(S * 4); for (const c of canh.values()) for (const v of [c.a, c.b]) { lui[v * 4] += c.x; lui[v * 4 + 1] += c.y; lui[v * 4 + 2] += c.z; lui[v * 4 + 3]++; }
    // Hai mặt chung một cạnh, chung hai đỉnh thì chung luôn điểm giữa: khỏi phải gộp lại về sau
    const coCanh = new Uint8Array(S), daCo = new Map<number, number>(), D = P.length / 3; for (const c of canh.values()) coCanh[c.a] = coCanh[c.b] = 1;
    const moi: number[] = [], giua = (a: number, b: number): number => {
      if (!coCanh[cho[a]] || !coCanh[cho[b]]) return -1; const c = canh.get(khoa(a, b)); if (!c) return -1;
      const cap = a < b ? a * D + b : b * D + a, co_ = daCo.get(cap); if (co_ !== undefined) return co_; const n = P.length / 3; daCo.set(cap, n);
      for (let q = 0; q < A.length; q++) { const w = co[q], B = A[q]; if (q === iX || q === iW) continue; for (let r = 0; r < w; r++) B.push((B[a * w + r] + B[b * w + r]) / 2); }
      const f = 1 - thu; P[n * 3] += c.x * f; P[n * 3 + 1] += c.y * f; P[n * 3 + 2] += c.z * f; const l = Math.hypot(N[n * 3], N[n * 3 + 1], N[n * 3 + 2]) || 1; N[n * 3] /= l; N[n * 3 + 1] /= l; N[n * 3 + 2] /= l;
      if (iX >= 0) tronXuong(A[iX], A[iW], a, b); cho.push(c.ma); return n;
    };
    const xa = (a: number, b: number) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
    for (let t = 0; t < T.length; t += 3) {
      const v = [T[t], T[t + 1], T[t + 2]], m = [giua(v[0], v[1]), giua(v[1], v[2]), giua(v[2], v[0])], n = +(m[0] >= 0) + +(m[1] >= 0) + +(m[2] >= 0);
      if (!n) moi.push(...v);
      else if (n === 3) moi.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
      else if (n === 1) { const e = m.findIndex((x) => x >= 0), a = v[e], b = v[(e + 1) % 3], c = v[(e + 2) % 3]; moi.push(a, m[e], c, m[e], b, c); }
      else { const e = m.findIndex((x) => x < 0), a = v[e], b = v[(e + 1) % 3], c = v[(e + 2) % 3], p = m[(e + 1) % 3], q = m[(e + 2) % 3]; moi.push(p, c, q); if (xa(a, p) < xa(b, q)) moi.push(a, b, p, a, p, q); else moi.push(a, b, q, b, p, q); }
    }
    for (let v = 0; v < cho.length; v++) if (cho[v] < S && lui[cho[v] * 4 + 3]) { const q = cho[v] * 4, k = thu / lui[q + 3]; P[v * 3] -= lui[q] * k; P[v * 3 + 1] -= lui[q + 1] * k; P[v * 3 + 2] -= lui[q + 2] * k; }
    T = moi;
  }
  const out = g.index ? dong(ten, co, cu, A, T) : gop(ten, co, cu, A, T, iN); g.dispose(); return out;
}

/** Chép mảng số sang mảng thường; vòng lặp nhanh hơn Array.from nhiều lần. */
function mang(a: ArrayLike<number>): number[] { const n = a.length, o: number[] = []; for (let i = 0; i < n; i++) o.push(a[i]); return o; }

/** Trọng số xương của điểm giữa: hai đầu cùng cặp xương thì lấy trung bình, khác cặp thì trộn hai xương nặng nhất. */
function tronXuong(X: number[], W: number[], a: number, b: number) {
  const m = new Map<number, number>(); for (const i of [a, b]) for (let r = 0; r < 4; r++) if (W[i * 4 + r] > 0) m.set(X[i * 4 + r], (m.get(X[i * 4 + r]) ?? 0) + W[i * 4 + r] / 2);
  const l = [...m].sort((p, q) => q[1] - p[1]).slice(0, 4), s = l.reduce((t, p) => t + p[1], 0) || 1; for (let r = 0; r < 4; r++) { X.push(l[r]?.[0] ?? l[0][0]); W.push(l[r] ? l[r][1] / s : 0); }
}

/** Đóng gói lưới vốn đã có chỉ mục (đỉnh dùng chung sẵn, không cần dò trùng); bỏ đỉnh không còn mặt nào dùng. */
function dong(ten: string[], co: number[], cu: THREE.BufferAttribute[], A: number[][], T: number[]): THREE.BufferGeometry {
  const ma = new Int32Array(A[0].length / co[0]).fill(-1), giu: number[] = [], ix = new Uint32Array(T.length); for (let t = 0; t < T.length; t++) { const v = T[t]; if (ma[v] < 0) { ma[v] = giu.length; giu.push(v); } ix[t] = ma[v]; }
  return xuat(ten, co, cu, A, giu, ix);
}

/** Gộp các đỉnh giống hệt nhau ở mọi thuộc tính, dựng lại lưới có chỉ mục. */
function gop(ten: string[], co: number[], cu: THREE.BufferAttribute[], A: number[][], T: number[], iN: number): THREE.BufferGeometry {
  const n = A[0].length / co[0], net = ten.map((k, q) => (k === 'position' ? 2e4 : q === iN ? 120 : 1e3)), rong = 1 << Math.ceil(Math.log2(n * 2 + 2)), o = new Int32Array(rong).fill(-1), ma = new Int32Array(n).fill(-1), giu: number[] = [], ix = new Uint32Array(T.length);
  const giong = (a: number, b: number) => { for (let q = 0; q < A.length; q++) { const w = co[q], B = A[q], k = net[q]; for (let r = 0; r < w; r++) if (Math.round(B[a * w + r] * k) !== Math.round(B[b * w + r] * k)) return false; } return true; };
  for (let t = 0; t < T.length; t++) {
    const v = T[t]; if (ma[v] < 0) {
      let h = 2166136261; for (let q = 0; q < A.length; q++) { const w = co[q], B = A[q], k = net[q]; for (let r = 0; r < w; r++) h = Math.imul(h ^ Math.round(B[v * w + r] * k), 16777619); }
      let s = (h ^ (h >>> 15)) & (rong - 1); while (o[s] >= 0 && !giong(giu[o[s]], v)) s = (s + 1) & (rong - 1); if (o[s] < 0) { o[s] = giu.length; giu.push(v); } ma[v] = o[s];
    }
    ix[t] = ma[v];
  }
  return xuat(ten, co, cu, A, giu, ix);
}
function xuat(ten: string[], co: number[], cu: THREE.BufferAttribute[], A: number[][], giu: number[], ix: Uint32Array): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  ten.forEach((k, q) => { const w = co[q], B = A[q], L = cu[q].array.constructor as new (n: number) => Float32Array, a = new L(giu.length * w); for (let i = 0; i < giu.length; i++) for (let r = 0; r < w; r++) a[i * w + r] = B[giu[i] * w + r]; g.setAttribute(k, new THREE.BufferAttribute(a, w, cu[q].normalized)); });
  g.setIndex(new THREE.BufferAttribute(giu.length < 65536 ? new Uint16Array(ix) : ix, 1)); g.computeBoundingSphere(); return g;
}
