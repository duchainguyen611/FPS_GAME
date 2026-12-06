/**
 * Mọi hằng số tinh chỉnh của AI bot (docs/AI_BOT_SPEC.md §0.8).
 * Luật trận (thời gian vòng, bom, gỡ bom…) KHÔNG nằm ở đây: lấy từ RULES trong game/match.ts.
 */

/** Bán kính nghe (m) của từng loại âm thanh (§3.2). Đi chậm / ngồi không phát tiếng bước chân. */
export const SOUND = {
  step: 25,
  land: 30,
  shot: 70,
  silenced: 20,
  reload: 10,
  plant: 30,
  defuse: 20,
  pin: 8,
  nade: 60,
  /** Có tường chắn giữa nguồn và người nghe: bán kính giảm 40%. */
  wallFactor: 0.6,
  /** Sai số hướng nghe (độ) và sai số khoảng cách (tỉ lệ). */
  dirErrDeg: 15,
  distErr: 0.25,
};

/** Nhận thức bằng mắt (§3.1). */
export const VISION = {
  fovDeg: 100,
  maxDist: 90,
  /** Tốc độ tích luỹ awareness gốc (đơn vị/giây) khi địch ở gần và giữa tầm nhìn. */
  awarenessRate: 7,
  /** Dưới khoảng cách này thì phát hiện tức thì. */
  instantDist: 4,
  /** Awareness giảm khi mất tầm nhìn (đơn vị/giây). */
  awarenessDecay: 1.5,
  /** Địch đang di chuyển / bắn thì dễ thấy hơn. */
  movingBoost: 1.6,
  firingBoost: 2.2,
};

/**
 * Phản xạ (§9): phân phối log-normal, trung bình theo độ khó (giây).
 * sigma là độ lệch chuẩn của log.
 */
export const REACTION = {
  mean: { easy: 0.65, normal: 0.42, hard: 0.25 } as Record<'easy' | 'normal' | 'hard', number>,
  sigma: 0.25,
  edgePenalty: 0.3,     // địch ở rìa tầm nhìn
  movingPenalty: 0.15,  // bot đang di chuyển
  blindPenalty: 0.35,   // bot vừa hết lóa
  preAimBonus: 0.4,     // địch xuất hiện đúng chỗ bot đang ngắm sẵn
  /** Góc (độ) coi là "ngắm sẵn" và "rìa tầm nhìn". */
  preAimDeg: 12,
  edgeDeg: 35,
  min: 0.12,
};

/** Trí nhớ & thông tin chung của đội (§3.3). */
export const MEMORY = {
  /** Thời gian (giây) để độ tin cậy giảm còn một nửa, theo nguồn tin. */
  halfLife: { seen: 4, heard: 2.5, team: 3, hurt: 2 } as Record<'seen' | 'heard' | 'team' | 'hurt', number>,
  /** Độ tin cậy ban đầu theo nguồn tin. */
  initial: { seen: 1, heard: 0.55, team: 0.85, hurt: 0.5 } as Record<'seen' | 'heard' | 'team' | 'hurt', number>,
  runSpeed: 5.2,
  /** Độ trễ báo vị trí (giây) giống người gọi. */
  calloutDelay: [0.3, 0.8] as [number, number],
  /** Cùng một nơi không báo lại trong bao lâu (giây). */
  calloutRepeat: 5,
};

/** Rút lui & lượng sức (§7.1). */
export const RETREAT = {
  allyRadius: 15,
  enemyRadius: 26,
  ratio: 0.6,
  lowHp: 35,
  weaponFactor: { sniper: 1.4, rifle: 1, smg: 0.8, shotgun: 0.85, pistol: 0.6, knife: 0.3, grenade: 0.3, bomb: 0.3 } as Record<string, number>,
  armorFactor: 1.15,
  /** Giữ súng khi P(thắng) dưới ngưỡng và súng đắt hơn ngưỡng. */
  savePWin: 0.15,
  saveMinPrice: 2700,
  /** Mỗi bot rút tối đa bao nhiêu lần trong một vòng. */
  maxPerRound: 3,
};

/** Kiểm tra góc (§7.2). */
export const ANGLES = {
  /** Chỉ xét các góc trong bán kính này (m). */
  range: 26,
  /** Góc lệch tối đa so với hướng đi (độ) để chọn kiểm tra (không ngoái hẳn ra sau). */
  maxOffDeg: 110,
  /** Coi là đã kiểm tra khi tâm nhìn nằm trong góc này (độ) và có đường nhìn. */
  clearDeg: 14,
  clearTime: 0.2,
  /** Xác suất hồi lại sau khi đã thấy trống (đơn vị/giây). */
  regrow: 0.04,
  /** Giữ một góc tối đa (giây) rồi chuyển. */
  dwell: 1.1,
  /** Người đi cuối nhóm ngoái lại sau lưng mỗi bao lâu (giây). */
  rearCheckEvery: [5, 9] as [number, number],
  /** Đi chậm khi tới gần góc nguy hiểm chưa kiểm tra (m) — cắt bánh. */
  sliceDist: 9,
  sliceMinProb: 0.35,
};

/** Lựu đạn an toàn cho đồng đội (§8.4). */
export const NADE_SAFETY = {
  /** Lựu nổ / lửa: không ném nếu điểm rơi gần đồng đội hơn. */
  lethalRadius: 6,
  /** Lựu chớp: xét đồng đội trong bán kính này. */
  flashRadius: 30,
  /** Hình nón nhìn của đồng đội (nửa góc, độ). */
  flashConeDeg: 55,
};

/** Đồng bộ thời điểm khi chia quân (§6.2). */
export const SPLIT = {
  /** Độ lệch cho phép (giây). */
  tolerance: 1.5,
  runSpeed: 5.2,
};

/** Xoay quân / chống bị lừa (§6.4). */
export const ROTATE = {
  /** Điểm tín hiệu tối thiểu để kéo cả đội (tín hiệu mạnh). */
  strong: 4,
  /** Mỗi lần bị lừa trong trận thì ngưỡng tăng thêm. */
  fakePenalty: 1,
  maxStrong: 7,
};

/** Bandit chọn chiến thuật (§10.1). */
export const BANDIT = {
  /** Không dùng một bài quá N vòng liên tiếp (trừ khi bài đó thắng liên tục). */
  maxRepeat: 3,
  /** Thua liên tiếp N vòng → vòng sau bắt buộc đổi bài, không lặp lại bài của các vòng thua đó. */
  lossStreak: 2,
};

/** Tần số các lớp (Hz) (§2). */
/** Người mang bom (phe Tấn công). */
export const CARRIER = {
  /** Phải yên (không thấy địch) bao lâu mới đặt bom, giây. */
  quiet: 0.6,
  /** Như trên khi đội đang hơn người. */
  quietAhead: 0.35,
  /** Hệ số tăng độ dễ rút lui của người mang bom (giữ bom sống quan trọng hơn đọ súng). */
  retreatBias: 1.6,
  /** Người mang bom đứng lùi sau điểm tập kết bao nhiêu mét. */
  stagingBack: 6,
  /** Đọ súng xa hơn tầm này (m) mà không có đồng đội trong escortRange thì người mang bom tránh mặt. */
  avoidRange: 20,
  escortRange: 12,
};

/** Kho điểm ném (§8.2, §10.4). */
export const LINEUPS = {
  /** Sau từng này lần ném mới xét ngưng dùng. */
  minTries: 10,
  /** Tỉ lệ thành công tối thiểu để còn được dùng. */
  minSuccess: 0.2,
  /** Trừ điểm cho mỗi mét phải đi bộ tới chỗ đứng ném. */
  walkCost: 0.02,
  /** Đi bộ tối đa (m) tới chỗ đứng ném. */
  maxWalk: 16,
  /** Đứng cách chỗ ném dưới khoảng này (m) thì ném theo thông số sẵn. */
  standTol: 0.45,
  /** Khói nở cách mục tiêu dưới khoảng này (m) thì che được (mây khói bán kính 3,6 m) → thành công. */
  smokeHitTol: 3,
  /** Lựu chớp làm lóa địch ít nhất từng này giây mới tính là thành công. */
  flashMinBlind: 1,
  /** Lựu cháy: chờ tối đa từng này giây để xem có gây sát thương không. */
  mollyWindow: 7.5,
  /** Ném theo điểm ném: sai số tay chỉ còn từng này phần (ngắm theo mốc như người đã thuộc). */
  handErrScale: 0.3,
  /** Thời gian rút chốt + vung tay tới lúc lựu rời tay (giây, §8.3). */
  throwTime: 1.1,
  /** Khói cần thêm từng này giây để nở che kín. */
  smokeBloom: 0.6,
  /** Ập khu chờ lựu theo bài tối đa từng này giây. */
  maxExecuteWait: 7,
  /**
   * Khi sinh kho: sai lệch tối đa (m) giữa điểm rơi và mục tiêu. Spec ghi 1,5 m; khói nở rộng 3,6 m
   * nên cho phép 2,5 m, chớp nổ trên không cho phép 2 m.
   */
  genTol: { luuKhoi: 2.5, luuChop: 2, luuChay: 1.5, luuNo: 2 } as Partial<Record<string, number>>,
};

/** Người chơi ping trên bản đồ lớn (giữ M) và gọi đồng đội. */
export const PLAYER_CALL = {
  /** Ping cách tâm khu bom dưới khoảng này (m) thì tính là ping vào khu. */
  siteRadius: 20,
  /** Ping "đánh" của phe Công: gần khu này hơn khu kia ít nhất chừng này (m) thì cả đội đánh khu đó. */
  sideMargin: 12,
  /** Ping "địch ở đây" của phe Thủ: cách tâm khu dưới khoảng này (m) thì cả đội kéo về thủ khu đó. */
  defendRadius: 30,
  /** Số đồng đội tới cùng khi ping ngoài khu bom. */
  helpers: 2,
  /** Ping báo địch được bot nhớ bao lâu (giây). */
  memory: 8,
};

export const TICK = { team: 2, brain: 10 };
