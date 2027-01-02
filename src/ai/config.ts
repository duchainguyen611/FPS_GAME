/**
 * Mọi hằng số tinh chỉnh của AI bot (docs/AI_BOT_SPEC.md §0.8).
 * Luật trận (thời gian vòng, bom, gỡ bom…) KHÔNG nằm ở đây: lấy từ RULES trong game/match.ts.
 */

/**
 * Chia việc nghĩ của bot ra nhiều khung (chống khựng hình): đầu vòng mỗi bot bắt đầu nghĩ lệch nhau ngẫu nhiên trong
 * `startSpread` giây (trước đây cả 10 bot cùng tìm đường trong khung đầu tiên); trong một nhịp game, tìm đường đã tốn quá
 * `pathMsPerTick` ms thì bot tới lượt nghĩ chờ sang nhịp sau (trễ ~16 ms, bot đầu tiên của nhịp luôn được nghĩ).
 */
export const THINK_SPREAD = { startSpread: 0.1, pathMsPerTick: 3 };

/**
 * Chọn lối chạy khỏi bom sắp nổ: thử tìm đường tới tối đa `maxTries` điểm (chỗ xuất phát, khu vực), điểm nằm ở hướng
 * ra xa quả bom thử trước. Trước đây thử hết ~10 điểm trong một lần nghĩ (Đà Nẵng: vài chục ms, game khựng).
 */
export const ESCAPE_PICK = { maxTries: 5 };

/** Bán kính nghe (m) của từng loại âm thanh (§3.2). Đi chậm / ngồi không phát tiếng bước chân. */
export const SOUND = {
  step: 35,
  land: 30,
  shot: 70,
  silenced: 20,
  reload: 10,
  plant: 30,
  defuse: 35,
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
  mean: { easy: 0.65, normal: 0.42, hard: 0.25, nightmare: 0 },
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

/**
 * Độ liều của bot (người chơi muốn bot không nhát):
 * - aggressionMin: tính cách liều lĩnh ngẫu nhiên trong [aggressionMin, 1] thay vì [0, 1].
 * - attackSave: phe Tấn công có rút về giữ súng trước khi đặt bom không (tắt: luôn cố vào đặt bom).
 * - clutchRush: phe Tấn công chỉ còn 1 người sống (chưa đặt bom) thì vào khu đặt bom ngay, không chờ.
 * - attackCommitTime: phe Tấn công còn dưới chừng này giây (chưa đặt bom) thì không rút lui nữa.
 * - maxWait: chờ tập kết tối đa (giây) theo lối đánh trước khi ập vào khu.
 */
export const COURAGE = {
  aggressionMin: 0.4,
  attackSave: false,
  clutchRush: true,
  attackCommitTime: 45,
  maxWait: { fast: 22, default: 40, slow: 55 } as Record<string, number>,
};

/**
 * Phòng thủ bị đông hơn (vd. 1 chọi 3–5) trước khi bom được đặt: chơi để sống — không đuổi theo, không lao đi
 * tìm tiếng động, canh góc rồi ló nhanh lấy thông tin, ném lựu từ chỗ nấp vào chỗ địch đã biết, bắn xong đổi chỗ.
 */
export const SURVIVAL = {
  /** Hơn kém người (đội mình − địch) từ mức này trở xuống thì vào chế độ sống sót. */
  outnumbered: -2,
  /** Chỉ còn mình thì kém từ mức này đã vào (1 chọi 2). */
  aloneOutnumbered: -1,
  /** Xác suất mỗi giây ném lựu vào chỗ địch vừa được báo (thay 0,2 × utility lúc thường). */
  nadeChance: 0.7,
  /** Ném khói chắn khi biết ≥ ngần này địch trong 20 m (không còn lựu nổ / lửa). */
  smokeWhen: 2,
  /** Khoảng giữa hai lần ló lấy thông tin (giây) và thời gian ló ra (giây). */
  peekEvery: [1.2, 2.4] as [number, number],
  peekLen: [0.18, 0.28] as [number, number],
  /** Hạ được địch / lộ vị trí: đổi chỗ sau khoảng (giây). */
  moveAfterKill: [0.6, 1.4] as [number, number],
};

/** Đi bộ (không tiếng bước chân) khi đã chạm địch: biết địch trong bán kính này (m), tin còn mới trong bấy nhiêu giây. */
/**
 * Quả chớp của ĐỊCH đang bay trong tầm mắt: bot có thể quay mặt đi (kể cả đang đấu súng) để khỏi bị lóa.
 * Lựu mồi trông y như quả chớp (người dùng 2026-12-11: "giả làm lựu chớp") nên bot cũng bị lừa quay đi, trừ khi
 * kịp nhận ra vạch đỏ (decoySpot). Mỗi quả chỉ xét một lần cho mỗi bot.
 */
export const FLASH_READ = {
  /** Xác suất quay mặt khi thấy quả chớp địch bay tới. */
  turnChance: 0.6,
  /** Chỉ xét quả trong khoảng này (m) và đã bay ít nhất minAge giây (kịp nhìn ra). */
  range: 25,
  minAge: 0.25,
  /** Nằm trong nửa trước tầm nhìn (cos góc lệch tối thiểu). */
  frontCos: 0.3,
  /** Xác suất nhận ra là lựu mồi (vạch đỏ) nên không quay đi. */
  decoySpot: 0.15,
  /** Quay đi bao lâu (giây). */
  turnTime: 1.3,
  /** Quay tới khi quả chớp lệch khỏi tâm nhìn chừng này (độ): qua 90° là hết lóa nặng, không cần quay hẳn lưng. */
  awayDeg: 105,
};

/**
 * Bản đồ chỗ chết (tactics/deathMap.ts, người dùng 2026-12-11): chỗ phe mình hay bị bắn hạ thì đến gần phải cẩn trọng —
 * đi chậm không tiếng, chĩa súng sẵn về chỗ địch hay đứng bắn, ném chớp mở góc trước, báo đồng đội.
 */
export const DEATH_MAP = {
  /** Cạnh ô lưới gom chỗ chết (m). */
  cell: 4,
  /** Cộng các ô trong bán kính này quanh điểm đang xét (m). */
  radius: 6,
  /** Từ bao nhiêu lần chết (đã phai) trở lên thì cẩn trọng. */
  careful: 2,
  /** Mỗi trận mới, số lần chết đã lưu nhân hệ số này (quên dần). */
  decay: 0.8,
  /** Ô phai dưới mức này thì xoá. */
  forget: 0.3,
  maxCells: 300,
  /** Nhìn trước theo hướng đi bao xa để biết sắp vào chỗ hay chết (m). */
  lookAhead: 5,
  /** Xác suất (nhân với độ dùng lựu của bot) ném chớp mở góc trước khi vào chỗ hay chết, mỗi chỗ một lần mỗi vòng. */
  flashChance: 0.8,
  /** Chỗ kẻ bắn phải cách bot ít nhất / nhiều nhất bao xa mới ném chớp (m). */
  flashMin: 6,
  flashMax: 24,
  /** Mức chết để bot báo đồng đội "chỗ này hay chết". */
  warnLevel: 3,
};

/**
 * Đi theo đường: nhắm theo đoạn giữa hai điểm đường (xem tactics/pathFollow.ts), không nhắm thẳng điểm kế tiếp.
 */
export const PATH_FOLLOW = {
  /** Nhắm trước bao xa dọc theo đoạn đường đang đi (m): nhỏ → bám sát đường đã dò, lớn → đi mượt hơn. */
  look: 1.5,
};

/**
 * Thấy đồng đội chết (người dùng 2026-12-12: phản ứng ngay): bot thấy (trong tầm nhìn rộng, không bị che) hoặc
 * nghe (đứng gần) đồng đội ngã thì lập tức quay súng về phía kẻ bắn, khựng lại giữ góc một lúc, phát hiện kẻ bắn
 * nhanh hơn nếu nó ló ra đúng hướng đó. Người gần + liều vẫn lao lên đổi mạng như cũ.
 */
export const WITNESS = {
  /** Thấy được người ngã trong bán kính này (m), góc nhìn rộng (độ, cả hai bên) — khoé mắt vẫn bắt được cú ngã. */
  seeR: 45,
  fovDeg: 160,
  /** Đứng gần hơn mức này (m) thì nghe tiếng là biết, không cần nhìn thấy. */
  hearR: 9,
  /** Quay tâm về phía kẻ bắn nhanh hơn bình thường (lần tốc độ ngắm) và giữ hướng đó bao lâu (giây). */
  turnBoost: 1.6,
  holdLook: [2.5, 4] as [number, number],
  /** Quay xong (lệch dưới 15°) trong vòng bao nhiêu giây (dùng cho kiểm thử). */
  turnWithin: 0.45,
  /** Khựng lại giữ góc (giây, ngẫu nhiên trong khoảng; người kiên nhẫn lâu hơn). */
  stop: [0.8, 1.8] as [number, number],
  /** Kẻ bắn nằm trong tầm mắt: độ nhận biết ban đầu (0..1) để ló ra là thấy gần như ngay. */
  awareBoost: 0.8,
  /** Phản xạ khi kẻ bắn ló ra đúng hướng đang canh (nhân với phản xạ thường). */
  reactScale: 0.7,
};

export const QUIET = { radius: 22, fresh: 6, siteFresh: 12 };

/** Rút lui & lượng sức (§7.1). */
export const RETREAT = {
  allyRadius: 15,
  enemyRadius: 26,
  ratio: 0.45,
  lowHp: 22,
  weaponFactor: { sniper: 1.4, rifle: 1, smg: 0.8, shotgun: 0.85, pistol: 0.6, knife: 0.3, grenade: 0.3, bomb: 0.3 } as Record<string, number>,
  armorFactor: 1.15,
  /** Giữ súng khi P(thắng) dưới ngưỡng và súng đắt hơn ngưỡng. */
  savePWin: 0.06,
  saveMinPrice: 2700,
  /** Mỗi bot rút tối đa bao nhiêu lần trong một vòng. */
  maxPerRound: 2,
};

/** Kiểm tra góc (§7.2). */
export const ANGLES = {
  /** Chỉ xét các góc trong bán kính này (m). */
  range: 26,
  /** Góc lệch tối đa so với hướng đi (độ) để chọn kiểm tra (không ngoái hẳn ra sau). */
  maxOffDeg: 55,
  /** Góc ít khả năng có địch hơn mức này thì không soi, cứ nhìn đường. */
  minProb: 0.22,
  /** Góc lệch hướng đang nhìn thêm chừng này (độ) thì phải đáng nghi thêm một lần `minProb` mới đáng quay sang. */
  turnCost: 45,
  /** Soi xong một góc thì nghỉ bấy lâu (giây) mới soi góc khác, trừ góc nằm gần hướng đang nhìn (độ). */
  rest: 1.8,
  restFreeDeg: 25,
  /** Coi là đã kiểm tra khi tâm nhìn nằm trong góc này (độ) và có đường nhìn. */
  clearDeg: 14,
  clearTime: 0.2,
  /** Xác suất hồi lại sau khi đã thấy trống (đơn vị/giây). */
  regrow: 0.04,
  /** Giữ một góc tối đa (giây) rồi chuyển. */
  dwell: 1.1,
  /** Người đi cuối nhóm ngoái lại sau lưng mỗi bao lâu (giây). */
  rearCheckEvery: [40, 60] as [number, number],
  /** Đi chậm khi tới gần góc nguy hiểm chưa kiểm tra (m) — cắt bánh. */
  sliceDist: 9,
  sliceMinProb: 0.35,
};

/**
 * Nhìn cho đằm lúc không bắn (người dùng 2027-01-02: "không muốn bot lia cam linh tinh nhiều nữa"). Trước đó bot quay
 * qua quay lại 8–9 lần mỗi phút vì nhìn từng điểm đường sát chân, soi mọi góc trong 110° và quay theo mọi tiếng động.
 */
export const CALM_LOOK = {
  /** Lúc đi: nhìn điểm xa nhất còn thấy được trong các khoảng này (m) dọc đường, không nhìn điểm ngay trước chân. */
  ahead: [16, 11, 7],
  /** Quay quá chừng này (độ) là quay lớn: xong thì giữ hướng `settle` giây, trừ khi có việc gấp. */
  bigTurn: 30,
  settle: 2,
  /**
   * Đầu đang yên (quay dưới `steadyTurn` độ/giây) thì khoé mắt nhận ra chuyển động sớm hơn: góc lệch nhân với số này lúc
   * tích luỹ awareness. Bù cho việc ít ngoái nhìn. Không đổi nón nhìn (VISION.fovDeg), không cho phản xạ "ngắm sẵn".
   */
  steadyTurn: 60,
  edgeSight: 0.3,
  /** Tiếng động trong bán kính này (m) là gấp: quay ngay. */
  urgentR: 14,
  /** Tiếng mới lệch hướng đang chú ý dưới chừng này (độ): giữ hướng cũ, chỉ chú ý lâu thêm. */
  sameDir: 30,
  /** Đang chạy: tiếng, tin báo ở xa hơn `farR` (m) và lệch đường đi quá `farOff` (độ) thì nhớ chứ không ngoái nhìn. */
  farR: 16,
  farOff: 60,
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
  // ── Setup Cong Thu.md mục 3 (người dùng 2026-12-20) ──
  /** Đánh thật: từ chừng này quả lựu nổ vào cùng một khu trong `nadeWindow` giây → tín hiệu mạnh. */
  nadeBurst: 3,
  nadeWindow: 5,
  /** Đánh thật: nghe tiếng bước chân của từ chừng này địch khác nhau ở một khu → tín hiệu mạnh. */
  stepCrowd: 3,
  /** Đánh thật: thấy từ chừng này địch trong / sát khu → tín hiệu mạnh. */
  seenCrowd: 3,
  /** Điểm cộng cho mỗi dấu hiệu đánh thật ở trên (đủ vượt ngưỡng strong). */
  crowdScore: 4,
  /** Khi xoay, mỗi khu không bị đánh giữ lại chừng này người neo (neo không bao giờ rời khu). */
  keepAnchor: 1,
};

/**
 * Phe Thủ ứng cứu / tự suy ra khu bị đánh (người dùng 2026-12-12):
 * - Đồng đội ngã ở một khu → người giữ giữa và người dư ở các khu khác sang ứng cứu NGAY (lúc nhận tin chết,
 *   không chờ đủ tín hiệu mạnh); mỗi khu khác vẫn giữ lại `keepAnchor` người neo, phòng bị lừa.
 * - Khu mình im lặng lâu (không thấy / nghe địch, không ai ngã gần đó trong `quietFor` giây, vòng đã qua
 *   `quietMin` giây) mà khu khác vừa có động (trong `contactAge` giây) → địch đang đánh khu đó: người dư ở khu
 *   im lặng tự xoay sang. Không khu nào có tin thì đứng yên (không đổi chéo vô ích).
 */
export const HELP_ROTATE = {
  /** Người ngã cách tâm khu dưới chừng này (m) — hoặc đang được giao giữ khu đó và cách dưới 1,5 lần — thì tính là ngã ở khu. */
  siteR: 32,
  /** Số người neo giữ lại ở mỗi khu khác khi đi ứng cứu / xoay. */
  keepAnchor: 1,
  /** Tin về địch (thấy, nghe) cách tâm khu dưới chừng này (m) thì tính là khu có động. */
  contactR: 42,
  /** Vòng đã qua chừng này giây mới bắt đầu suy luận "im lặng lâu". */
  quietMin: 35,
  /** Khu không có động chừng này giây thì coi là im lặng. */
  quietFor: 25,
  /** Khu khác có động trong chừng này giây gần đây thì coi là địch đang ở đó. */
  contactAge: 12,
};

/**
 * Chia lối khi phe Thủ dồn về một khu (xoay quân, về chỗ giữ): đồng đội đi cùng hướng đã chọn một lối thì mình né lối
 * đó, để hai người về A đi hai đường (trên / dưới) thay vì nối đuôi qua một lối (người dùng 2026-12-20). Luật chung
 * mọi map: chỉ né mềm (avoidCost), lối kia dài hơn quá nhiều thì vẫn đi chung.
 */
export const LANE_SPLIT = {
  /** Chỉ chia lối khi quãng đường thẳng tới đích từ chừng này m trở lên. */
  minDist: 25,
  /** Đồng đội tính là "cùng về đó" nếu đích cách đích mình ≤ goalR m và đang đứng cách mình ≤ fromR m. */
  goalR: 12, fromR: 18,
  /** Bỏ đoạn đầu / cuối đường của đồng đội (chỗ xuất phát và chỗ tới bao giờ cũng chung). */
  clearEnds: 8,
  /** Vòng tránh đặt dọc đường đồng đội mỗi step m, bán kính r m; đi qua tốn gấp avoidCost lần. */
  step: 4, r: 5, avoidCost: 2.5,
  /** Lối né dài hơn lối thường quá chừng này lần thì thôi, đi chung lối với đồng đội. */
  maxExtra: 1.25,
};

/**
 * Góc chết (bắn tỉa / góc giữ): đồng đội bị hạ bởi súng bắn tỉa, hoặc một góc hạ liền nhiều người → không lao lên
 * đổi mạng theo cùng một đường nữa. Có khói thì ném che đường bắn và đứng chờ khói nở rồi mới đi qua; không có khói
 * thì cả đội tìm đường vòng tránh vùng đó, phe Công chưa vào khu thì đổi sang khu khác.
 */
export const SNIPER_THREAT = {
  /** Loại súng coi là "một phát chết" (kẻ hạ đồng đội cầm loại này). */
  oneShotKinds: ['sniper'] as string[],
  /** Hoặc cùng một chỗ hạ ≥ repeatKills đồng đội trong repeatWindow giây, chỗ ngã cách nhau ≤ repeatR m. */
  repeatKills: 2, repeatWindow: 12, repeatR: 9,
  /** Vùng nguy hiểm: quanh chỗ đồng đội ngã và giữa đường bắn (bán kính m), giữ trong zoneTime giây. */
  zoneR: 5, zoneTime: 20,
  /** Tin nghe tiếng súng kém chắc chắn hơn vị trí đã thấy đồng đội ngã. */
  heardTime: 10, heardOpenRange: 12,
  /** Đi qua vùng nguy hiểm tốn gấp avoidCost lần khi tìm đường (có lối khác thì đi lối khác). */
  avoidCost: 12,
  /** Chỗ ném khói dọc đường bắn: 0 = chỗ đồng đội ngã, 1 = chỗ kẻ bắn. Người ném đứng trong smokeMaxD m. */
  smokeAlong: 0.6, smokeMaxD: 40,
  /** Từ lúc giao việc ném tới khi khói nở đủ che (giây): trước đó không ai bước vào vùng. */
  smokeWait: 4.5,
  /** Phe Công đổi khu khi không có khói, còn ít nhất chừng này bot và chưa bắt đầu vào khu. */
  switchMinAlive: 2,
};

/** Bandit chọn chiến thuật (§10.1). */
export const BANDIT = {
  /** Không dùng một bài quá N vòng liên tiếp (trừ khi bài đó thắng liên tục). */
  maxRepeat: 3,
  /** Thua liên tiếp N vòng → vòng sau bắt buộc đổi bài, không lặp lại bài của các vòng thua đó. */
  lossStreak: 2,
};

/**
 * Học từng quyết định (ai/decisions.ts): mỗi lựa chọn chấm điểm theo những gì xảy ra trong `window` giây sau đó
 * (hạ được địch = 1, bị hạ = 0, không có gì = `neutral` của lựa chọn đó).
 * - ruleN: số "vòng ảo" nghiêng về lựa chọn mà luật sẵn có khuyên (ruleShare thắng) — chưa có dữ liệu thì bot
 *   vẫn chơi gần như cũ, chỉ thử lựa chọn kia khoảng 1/5 số lần.
 * - coarseWeight: kinh nghiệm của tình huống thô (chỉ phe + thế quân) góp vào tình huống chi tiết.
 * - decay: kinh nghiệm cũ phai dần mỗi lần ghi (theo kịp khi người chơi đổi cách chơi).
 * - cooldown: một bot không hỏi lại cùng loại quyết định trong chừng này giây.
 */
export const DECISION_LEARN = {
  window: 6,
  ruleN: 8,
  ruleShare: 0.6,
  coarseWeight: 0.5,
  decay: 0.998,
  cooldown: 3,
  neutral: { push: 0.45, hold: 0.55, fight: 0.45, retreat: 0.55, go: 0.45, stay: 0.55, spray: 0.5, walk: 0.45 } as Record<string, number>,
};

/**
 * Công sau khi đặt bom, Thủ ném khói lên bom rồi gỡ (ai/bot.ts): Công nhớ chỗ bom, đứng ngoài khói xả súng vào.
 * - maxDist: chỉ xả khi bom cách ≤ chừng này (m) và nhìn thẳng được tới bom (chỉ khói che, không tường).
 * - aimH: ngắm cao hơn bom chừng này (m) — người gỡ ngồi sát bom; sweep: quét ngang ±m quanh bom.
 * - habitMin: đội đã học địch hay khói-gỡ (tỉ lệ ≥ chừng này) thì khói vừa phủ bom là bắn thăm dò luôn,
 *   không đợi nghe tiếng gỡ; tapGap: giây giữa hai phát thăm dò.
 */
export const SMOKE_SPRAY = {
  maxDist: 32,
  aimH: 0.75,
  sweep: 0.7,
  habitMin: 0.45,
  tapGap: 0.8,
  defuseTapGap: 0.24,
};

/**
 * Tiền của đội (ai/tactics/buyPlan.ts) — theo Setup Cong Thu.md mục 7 (người dùng 2026-12-20): full / force / eco.
 * - minReady: cần ít nhất chừng này người đủ súng tốt + giáp (tự mua hoặc được đồng đội drop) thì mới full buy.
 * - forceMin, ecoSpend: chỉ còn dùng để phân loại tình huống (khoá ghi nhật ký), không còn quyết định eco.
 * - learnRounds: số vòng đã ghi (đã phai) để kinh nghiệm force / eco được tin hơn luật.
 */
export const ECO = {
  minReady: 4,
  /** Tiền trung bình tối thiểu để force có nghĩa (SMG / Deagle + giáp). */
  forceMin: 2300,
  ecoSpend: 300,
  learnRounds: 6,
  /** Tiền một người tiêu khi force (SMG + giáp + 1 lựu) — dùng cho quy tắc "bẫy force". */
  forceSpend: 2400,
  /** Đội địch trung bình dưới mức này coi là đang yếu tiền (eco / force gãy) → mình force được. */
  enemyBroke: 2000,
  /** Bậc tiền thua tối đa (5 = $3.400): thua thêm không mất gì → force. */
  maxLossStep: 5,
};

/**
 * Hồ sơ đối thủ (ai/opponents.ts): chỗ từng đối thủ hay đứng bắn hạ người, khu hay đánh.
 * Người chơi thật được nhớ qua các trận (lưu máy, theo bản đồ); bot đối thủ chỉ nhớ trong trận.
 * - spotsMax: giữ bao nhiêu chỗ bắn gần nhất mỗi phe; clusterR: các chỗ cách nhau dưới chừng này (m) là một chỗ quen.
 * - minLean / minLeanRounds: tỉ lệ đánh một khu và số vòng tối thiểu để coi là thói quen.
 * - siteR: thấy đối thủ (phe Công) trong bán kính này quanh tâm khu (m) thì tính là đánh khu đó.
 * - warnChance: xác suất đầu vòng bot nhắc đồng đội về chỗ quen của đối thủ.
 */
export const OPPONENTS = {
  spotsMax: 30,
  clusterR: 4,
  minLean: 0.6,
  minLeanRounds: 3,
  siteR: 22,
  warnChance: 0.35,
  stackBonus: 0.12,
};

/**
 * Phòng thủ canh bom rơi (phe Công mất người cầm bom, bom nằm dưới đất): một bot Thủ đứng cách bom `dist` m,
 * nhìn vào bom, không cho địch nhặt (giữ tới hết giờ là thắng vòng).
 * - Đội Thủ biết chỗ bom khi tự tay hạ người cầm bom, hoặc có người đứng trong `knowRadius` m quanh bom.
 * - guards: số bot canh; guardsAhead: khi đội đang hơn ≥ 2 người.
 */
/**
 * Chiếm lại khu sau khi bom đặt (Phòng thủ): điểm tập trung cách bom `stageDist` m trên đường tới bom.
 * Có lối thứ hai (đường tránh vùng `avoidR` quanh đoạn cuối lối thứ nhất, cách điểm tập trung đầu ≥ `minApart` m,
 * dài không quá `maxLenRatio` lần + `maxLenExtra` m) và đủ `minGroup` người thì chia hai nhánh, vào cùng lúc.
 * minApart 10 → 9 (2026-12-08, Huế bản trước). Huế v4: Thủ xuất phát ở Sân Ngọ → A vào Bậc đá, B vào Cửa chợ, lối thứ hai đều quá dài → mỗi khu một điểm tập trung (từ Đại Nội thì A chia hai nhánh Thềm, Bậc đá).
 */
export const RETAKE = { stageDist: 14, avoidR: 6, avoidFrom: 4, avoidTo: 24, minApart: 9, maxLenRatio: 1.5, maxLenExtra: 12, minGroup: 3 };

/** Canh bom địch làm rơi. radii: các vòng (m) quanh bom để tìm chỗ đứng nhìn thấy bom. */
export const BOMB_GUARD = { dist: 7, radii: [7, 5, 9, 4, 11, 13], knowRadius: 30, guards: 1, guardsAhead: 2 };

/** Tần số các lớp (Hz) (§2). */
/** Người mang bom (phe Tấn công). */
export const CARRIER = {
  /** Phải yên (không thấy địch) bao lâu mới đặt bom, giây. */
  quiet: 0.6,
  /** Như trên khi đội đang hơn người. */
  quietAhead: 0.35,
  /** Hệ số tăng độ dễ rút lui của người mang bom (giữ bom sống quan trọng hơn đọ súng). */
  retreatBias: 1.2,
  /** Người mang bom đứng lùi sau điểm tập kết bao nhiêu mét. */
  stagingBack: 6,
  /** Đọ súng xa hơn tầm này (m) mà không có đồng đội trong escortRange thì người mang bom tránh mặt. */
  avoidRange: 20,
  escortRange: 12,
};

/**
 * Chỗ đặt bom khuất (ai/tactics/hiddenPlant.ts): người mang bom đặt ở chỗ lối vào của phe Thủ không nhìn thấy.
 * - step: lấy mẫu lối vào của Thủ mỗi chừng này mét; approachRange: chỉ xét điểm lối vào cách mép khu ≤ chừng này (m).
 * - grid / margin: lưới ô ứng viên trong khu (m) và chừa mép khu (vùng đặt bom tính theo hình chữ nhật).
 * - targetY: độ cao ngực người đang đặt bom (m) — điểm Thủ phải nhìn thấy để bắn.
 * - maxFloorDiff: chỉ xét chỗ cùng tầng với tâm khu (lệch độ cao ≤ chừng này m).
 * - depthCost: phạt mỗi giây phải chạy sâu thêm vào khu (so với chỗ gần lối Công nhất).
 * - pickSlack / pickTop: chọn ngẫu nhiên trong tối đa pickTop chỗ có điểm không kém chỗ tốt nhất quá pickSlack.
 * - reachTol: tới gần chỗ đã chọn chừng này (m) thì đặt; minTimeLeft: còn ít giờ hơn thì đặt ngay tại chỗ đang đứng.
 * - contactPlant: vừa thấy địch trong chừng này giây mà đã đứng trong khu thì đặt luôn (không đi lòng vòng giữa đạn).
 */
export const HIDDEN_PLANT = {
  step: 2,
  approachRange: 22,
  grid: 1,
  margin: 0.6,
  targetY: 1.1,
  maxFloorDiff: 1.2,
  depthCost: 0.5,
  pickSlack: 0.5,
  pickTop: 3,
  reachTol: 1.2,
  minTimeLeft: 20,
  contactPlant: 2,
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
/**
 * Đọc sớm khu người chơi (phe Công) định đánh — một luật chung cho mọi bản đồ (thay luật viết tay riêng Huế).
 * Đi vòng tới một khu = (bãi → chỗ đứng) + (chỗ đứng → khu) − (bãi → khu), theo đường đi thật. Khu ít vòng
 * nhất mà các khu khác vòng hơn nó ít nhất `lead` m thì coi là người chơi đã chọn khu đó (ra giữa: chưa rõ).
 * 30 m: đo trên mọi tuyến đánh của cả 3 bản đồ — tuyến thẳng không đọc nhầm khu; ở Huế gần bằng luật viết tay cũ.
 */
export const HEADING_READ = {
  lead: 30,
};

/** Ping "Rút lui" của người chơi (người dùng 2026-12-20): đồng đội trong `radius` m quanh chỗ ping lùi `back` m về phía nhà. */
export const PLAYER_RETREAT = { radius: 25, back: 12 };

/**
 * Người chơi cầm lõi (người dùng 2027-01-02): lõi đi khu nào cả đội đánh khu đó, không ập vào khu khi lõi còn ở xa.
 * - hold: hướng đi giữ nguyên chừng này giây mới tính là đã chọn khu; again: đổi theo xong bao lâu mới được đổi tiếp (giây).
 * - lead: đi vòng tới các khu kia dài hơn chừng này mét thì coi là đang đi khu này (nhạy hơn HEADING_READ.lead vì cả đội phải theo kịp lõi).
 * - near: lõi cách khu dưới chừng này mét đường đi thì cả đội chạy thẳng vào, khỏi tập kết.
 * - slack: lõi xa khu hơn điểm tập kết không quá chừng này mét đường đi thì coi là đã tới cùng đội.
 * - late: vòng còn dưới chừng này giây thì thôi chờ lõi.
 * - pinged: người chơi vừa chỉ khu trên bản đồ thì thêm chừng này giây nghe theo lời chỉ, chưa đoán theo chân người cầm lõi.
 * - home: bot còn cách bãi xuất phát dưới chừng này mét thì đi trọn tuyến; xa hơn thì vào tuyến từ chỗ đang đứng.
 */
export const CORE_LEAD = { hold: 1.5, again: 8, lead: 18, near: 45, slack: 14, late: 48, pinged: 12, home: 15 };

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


/**
 * Điểm giao tranh (cẩm nang D1): cộng điểm trước khi peek / đuổi / đi tìm địch.
 * Đấu khi tổng ≥ fight, cân nhắc ở khoảng (avoid, fight), tránh khi ≤ avoid (trừ khi bị buộc phải đánh).
 */
export const DUEL = {
  fight: 2,
  avoid: -1,
  w: {
    flash: 2,          // có chớp hỗ trợ (tự ném / đồng đội vừa ném vào đó)
    trade: 2,          // đồng đội đủ gần để đổi mạng
    preaim: 1,         // tâm đã đặt sẵn vào chỗ địch có thể đứng
    enemyWeak: 3,      // địch đang nạp đạn / bị lóa / đang đặt-gỡ bom (mình thấy / nghe được)
    enemyLowHp: 2,     // địch dưới 50 máu (mình đã bắn trúng)
    selfLowHp: -2,     // mình dưới 50 máu
    gunBetter: 1,
    gunWorse: -2,
    multiAngle: -3,    // bị nhìn từ ≥ 2 hướng
    perExtraEnemy: -1, // mỗi địch dư trong khu vực
    peeker: 1,         // mình là người ló ra
    carrier: -2,       // đang mang bom
    awpNoExit: -2,     // cầm AWP mà địch đã áp sát
    mustFight: 3,      // không đánh thì mất khu / mất bom / hết giờ
  },
  /** Đồng đội trong bán kính này (m) coi là đổi mạng được (≈ 2 giây chạy). */
  tradeDist: 10,
  /** Đếm địch / đồng đội trong bán kính này (m). */
  areaRadius: 22,
  /** Dưới khoảng này (m) coi là tầm gần, trên farRange là tầm xa. */
  closeRange: 10,
  farRange: 25,
  /** Cầm AWP mà địch gần hơn khoảng này (m): đổi súng lục (K-AWP-04). */
  awpSwapDist: 6,
};

/**
 * Kỹ năng ngôi sao (cẩm nang Phần Q). Mỗi đội có 1–2 ngôi sao (rating ≥ starMin), còn lại rating thấp.
 * Điểm ngôi sao = round(rating × 2 + form), kẹp [0, 3], chỉ cộng vào D1 khi đang trong cửa sổ ngôi sao.
 */
export const STAR = {
  starMin: 0.7,
  /** Số ngôi sao mỗi đội [ít nhất, nhiều nhất]. */
  perTeam: [1, 2] as [number, number],
  starRating: [0.7, 0.95] as [number, number],
  normalRating: [0.2, 0.5] as [number, number],
  maxPoints: 3,
  /** Cửa sổ Q-WIN-05: xác suất thắng vòng dưới mức này. */
  desperateP: 0.35,
  /** Cửa sổ Q-WIN-04: phong độ từ mức này. */
  hotForm: 0.5,
  /** Cửa sổ Q-WIN-07: đầu vòng (giây đã chơi). */
  openingTime: 25,
  /** Q-LIM-02: hơn từ chừng này người thì thôi làm pha ngôi sao. */
  limAdvantage: 2,
  /** Q-LIM-05: súng từ giá này là "súng đắt". */
  expensiveGun: 4000,
  /** Pha ngôi sao được chấm trong bấy nhiêu giây (hạ được = thành công, bị hạ = thất bại). */
  playWindow: 4,
  /** Q6: thay đổi phong độ. */
  form: { openingKill: 0.15, extraKill: 0.1, clutchWin: 0.3, starWin: 0.1, firstDeathUntraded: -0.15, starFail: -0.2, noDamage: -0.05, regress: 0.1 },
  /** Đổi mạng cho người chết đầu tiên trong bấy nhiêu giây thì không tính "chết không ai đổi". */
  tradeWindow: 3,
  /** Q-FORM-01: thất bại liên tiếp bấy nhiêu lần thì khoá cửa sổ ngôi sao bấy nhiêu vòng. */
  brakeFails: 2,
  brakeRounds: 2,
};

/**
 * Gỡ bom: bước lại sát quả bom rồi mới quỳ xuống gỡ, để tay chạm tới bom (người dùng 2026-12-30).
 * - reach: cách quả bom chừng này (m) là đủ sát; maxTime: bước quá chừng này giây chưa tới (bị chắn lối) thì gỡ từ chỗ đang đứng;
 * - spare: thời gian còn lại chỉ dư chừng này giây so với thời gian gỡ thì gỡ ngay, không bước nữa.
 */
export const BOMB_CLOSE_IN = { reach: 0.5, maxTime: 1, spare: 1.5 };
