/**
 * Hằng số của não bot "pro" (src/ai/pro) — viết theo cẩm nang huong-dan-bot-choi-cs-nhu-nguoi-that.md.
 * Mỗi số ghi mã quy tắc trong cẩm nang mà nó thực hiện. Não cũ (src/ai/bot.ts, teamBrain.ts) không đọc file này.
 */
export const PRO = {
  /** D2: xác suất thắng vòng ước lượng nhanh (bảng D2). */
  winProb: {
    base: 0.5,
    /** Mỗi người hơn / kém. */
    perMan: 0.15,
    /** Kinh tế hơn hẳn (súng chính trung bình chênh ≥ econGap $): ±econBonus. */
    econGap: 1500,
    econBonus: 0.25,
    /** Bom đã đặt (cho Công): cộng từ plantedMin (bom mới đặt) tới plantedMax (bom sắp nổ). */
    plantedMin: 0.1,
    plantedMax: 0.2,
    /** Thủ không có kit, bom còn < noKitTime giây → Công +noKitBonus. */
    noKitTime: 15,
    noKitBonus: 0.2,
    /** Mỗi quả lựu hơn bên kia (theo số đã thấy ném) — tối đa utilMax. */
    perUtil: 0.02,
    utilMax: 0.1,
    /** Biết chỗ địch (tin còn mới) nhiều hơn địch biết mình. */
    infoBonus: 0.1,
    /** Công cần ít nhất ngần này giây để vào khu và đặt bom (B1: đặt ~3,2 s + đi). */
    attackNeedTime: 12,
  },
  /** F2 / D-PROB-01 / F-SAVE-02: khi nào save. */
  save: {
    /** Dưới ngưỡng này và có súng đáng giữ → save. */
    below: 0.2,
    /** Từ ngưỡng này trở lên → không bao giờ save. */
    never: 0.3,
    /** Không xét save trước giây thứ mấy của vòng (đầu vòng chưa đủ tin). */
    notBefore: 20,
  },
  /** N3: chống bị đọc vị khi chọn lối chơi. */
  antiRead: {
    /** Đã dùng cùng lối này ở 2 vòng liền trước cùng phe → trừ điểm (N-ANTI-01). */
    repeatPenalty: 3,
    /**
     * Chỉ dùng 1 vòng liền trước → trừ nhẹ. Bộ học chấm lối bằng mẫu Thompson (0..1, đã ngẫu nhiên có trọng số
     * như N-ANTI-02) nên mức trừ này chỉ nghiêng nhẹ, không cấm.
     */
    lastPenalty: 0.1,
    /** Nhớ bao nhiêu vòng gần nhất. */
    memory: 4,
  },
  /** D1 bổ sung của não pro (điểm cộng vào điểm giao tranh của não cũ). */
  duel: {
    /** L-ADV-01: đội hơn từ 2 người → không liều. */
    aheadBy: 2,
    aheadPenalty: -2,
    /** F-SURV-04: máu thấp mà còn đồng đội → để đồng đội peek trước. */
    lowHp: 50,
    lowHpPenalty: -1,
    /** Q-WIN-05: đội đang thua (P thắng < ngưỡng) → chơi an toàn cũng thua, cộng điểm. */
    desperateBelow: 0.35,
    desperateBonus: 1,
  },
  /** G-UTIL-01: máu dưới ngưỡng, đang đấu súng → ném hết lựu sát thương trước khi chết. */
  utilDump: { hp: 40, minDist: 6, maxDist: 24, seenWithin: 1.2 },
  /** T-BOM-06: người cầm bom sắp chết → ném bom về phía đồng đội gần nhất. */
  bombPass: { hp: 35, mateMaxDist: 22, mateMinDist: 3 },
  /**
   * Q8: pha trình diễn (dao kết liễu) — chỉ bot rating cao, tối đa 1 lần mỗi hiệp, khi vòng đã chắc thắng:
   * địch còn đúng 1 người, đội hơn ≥ minAdvantage, địch đã ăn ≥ enemyDmg sát thương của chính bot, đứng sát.
   */
  showboat: { minRating: 0.8, minAdvantage: 2, maxDist: 3.5, minHp: 60, enemyDmg: 50 },
  /** Nhịp chạy phần quyết định thêm của ProBot (giây). */
  thinkEvery: 0.2,
} as const;
