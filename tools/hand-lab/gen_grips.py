"""Sinh bảng FP_GRIPS (src/game/fpGrips.ts) từ số đo lưới của mọi súng (scripts/fp-grip-fit.mjs → fit.json).
python tools/hand-lab/gen_grips.py <fit.json>  → in khối TypeScript ra stdout.
Tay phải: trục tay cầm khớp tuyến tính qua trung điểm các lát cắt ngang; súng bắn tỉa / báng liền (nova) / sawedoff / P90 / AUG
dựng từ mép trước tay cầm (số đo trong *_parts.py). Tay trái: tay đỡ ngửa dưới ốp tay ở z chọn theo cổ tay FK của clip gốc."""
import json, math, sys

d = json.load(open(sys.argv[1], encoding='utf-8'))
r4 = lambda x: round(x, 4)

# z (hệ súng) của khớp gốc ngón giữa tay trái; mode 'cup' = ngửa dưới ốp; node = đỡ theo node con (bơm shotgun)
LEFT = {
    'ak47': 0.36, 'm4a4': 0.352, 'm4a1s': 0.342, 'galil': 0.352, 'famas': 0.222, 'sg553': 0.342, 'aug': 0.133,
    'ump45': 0.262, 'mp7': 0.162, 'bizon': 0.242, 'p90': 0.122, 'mp9': 0.172, 'mac10': 0.172, 'mp5sd': 0.282,
    'ssg08': 0.282, 'awp': 0.322, 'g3sg1': 0.422, 'scar20': 0.322, 'nova': 0.40, 'xm1014': 0.382, 'sawedoff': 0.322,
    'mag7': 0.30, 'm249': 0.403, 'negev': 0.363,
}
PUMP = {'nova', 'sawedoff', 'mag7'}
# Hạ tay phải thêm (m, theo trục tay cầm) để ngón giữa nằm dưới vòng cò / không vướng ổ băng đạn mà quấn được báng
# (dò bằng hand-lab: lượng nhỏ nhất cho ngón 2–4 cùng quấn; súng lục: ngón giữa ôm ngay dưới vòng cò, cùng khung glock18 chung số)
SHIFT = {'galil': 0.003, 'famas': 0.006, 'sg553': 0.003, 'aug': 0.012, 'glock18': 0.012, 'usp_s': 0.012, 'p250': 0.012,
         'cz75': 0.012, 'p2000': 0.012, 'five_seven': 0.012, 'dual_berettas': 0.012, 'deagle': 0.012, 'r8': 0.012, 'ump45': 0.009,
         'mp7': 0.006, 'bizon': 0.006, 'p90': 0.006, 'mp9': 0.006, 'mp5sd': 0.003, 'g3sg1': 0.006, 'scar20': 0.006,
         'xm1014': 0.006, 'mag7': 0.003, 'm249': 0.003, 'negev': 0.003,
         # báng liền / tay cầm cưa nằm xa cò (≥ 7 cm): nâng khớp ngón trỏ cho đệm ngón tới cò (hand-lab RI)
         'nova': -0.04, 'sawedoff': -0.055}
def shifted(g, r):
    r['index'] = r4(r['index'] + SHIFT.get(g, 0))
    return r

PISTOLS = ('glock18', 'usp_s', 'p250', 'cz75', 'p2000', 'five_seven', 'dual_berettas', 'deagle', 'r8', 'tec9')

def front_edge(F0, F1, front, halfW, trig, mcp_up=0.004):
    """Tay cầm dựng từ hai điểm (y, z) trên mặt trước: trục song song mặt trước, lùi `front`."""
    gy, gz = F1[0] - F0[0], F1[1] - F0[1]
    n = math.hypot(gy, gz); gy, gz = gy / n, gz / n
    # pháp tuyến mặt trước, chĩa về nòng (z+)
    py, pz = -gz, gy
    if pz < 0: py, pz = -py, -pz
    ay, az = F0[0] - py * front, F0[1] - pz * front
    # đỉnh: lùi lên theo trục cho khớp ngón trỏ ngang F0 + mcp_up
    top = (ay - gy * 0.01 + mcp_up * 0, az - gz * 0.01)
    bottom = (top[0] + gy * 0.095, top[1] + gz * 0.095)
    return {'top': [0, r4(top[0]), r4(top[1])], 'bottom': [0, r4(bottom[0]), r4(bottom[1])], 'halfW': halfW, 'front': r4(front - 0.003),
            'trigger': trig, 'index': 0.01}

def fit_right(o):
    trig = o['trig']
    rows = o['rows'] if len(o['rows']) >= 8 else o['rowsAll']
    use = rows[: max(4, int(len(rows) * 0.7))]
    ys = [r['y'] for r in use]; zs = [(r['zb'] + r['zf']) / 2 for r in use]
    my, mz = sum(ys) / len(ys), sum(zs) / len(zs)
    b = sum((y - my) * (z - mz) for y, z in zip(ys, zs)) / sum((y - my) ** 2 for y in ys)
    a = mz - b * my
    c = 1 / math.sqrt(1 + b * b)
    front = sum((r['zf'] - (a + b * r['y'])) * c for r in use) / len(use)
    halfW = sum((r['x1'] - r['x0']) / 2 for r in use) / len(use)
    ytop = trig[1] + 0.024
    top = [0, r4(ytop), r4(a + b * ytop)]
    gy, gz = -1 * c, -b * c
    bottom = [0, r4(ytop + gy * 0.095), r4(top[2] + gz * 0.095)]
    index = (ytop - (trig[1] + 0.011)) / c
    return {'top': top, 'bottom': bottom, 'halfW': r4(halfW), 'front': r4(front - 0.003), 'trigger': trig, 'index': r4(index)}

def special_right(g, o):
    t = o['trig']
    if g == 'awp':   # awp_parts.py grip_line (z, y) (-0.040, -0.030) → (-0.080, -0.080), báng nửa rộng 0.022
        return front_edge((-0.030, -0.040), (-0.080, -0.080), 0.024, 0.022, t)
    if g == 'ssg08':  # grip_line (-0.030, -0.025) → (-0.060, -0.070), sw 0.019
        return front_edge((-0.025, -0.030), (-0.070, -0.060), 0.022, 0.019, t)
    if g == 'nova':   # báng liền: mép trước cổ báng (-0.040, 0.000) → (-0.080, -0.030), rộng 0.020
        return front_edge((0.000, -0.040), (-0.030, -0.080), 0.022, 0.020, t)
    if g == 'sawedoff':  # mép trước tay cầm cưa (đo): (y -0.044, z -0.065) → (-0.080, -0.108)
        return front_edge((-0.044, -0.065), (-0.080, -0.108), 0.021, 0.018, t)
    if g == 'p90':    # thanh dưới lỗ ngón cái y -0.055…-0.035, z -0.075…0.035: tay quấn phần sau thanh, ngón trỏ luồn lỗ tới cò
        return {'top': [0, -0.012, -0.040], 'bottom': [0, -0.104, -0.058], 'halfW': 0.026, 'front': 0.017, 'trigger': t, 'index': 0.016}
    if g == 'aug':    # tay cầm thẳng đứng ngay sau vòng cò kín (mặt trước z 0.058)
        ytop = t[1] + 0.024
        return {'top': [0, r4(ytop), 0.038], 'bottom': [0, r4(ytop - 0.095), 0.034], 'halfW': 0.026, 'front': 0.017, 'trigger': t, 'index': 0.013}
    return None

def fit_left(g, o):
    zs = LEFT[g]
    row = min(o['support'], key=lambda s: abs(s['z'] - zs))
    yb = row['y'][0][0]
    x = row['x'] or row['xLow'] or [-0.02, 0.02]
    xc, xl = (x[0] + x[1]) / 2, x[1]
    spec = {'at': [r4(xc + 0.004), r4(yb - 0.011), zs], 'pitch': 0.45, 'yaw': 0.55, 'roll': 0.5,
            'thumb': [r4(xl + 0.005), r4(yb + 0.028), r4(zs + 0.08)]}
    if g in PUMP: spec['node'] = 'Pump'
    return spec

# Súng trường: tay trái cầm như AK thật (ảnh tham khảo của người chơi) — phần sau ốp tay (AK: ốp gỗ, ngay trước vòng
# kim loại), khớp gốc ngón giữa cách mép trước băng đạn MAG_DZ theo nòng. Súng nặng nên tay ĐỠ: lòng bàn tay áp chặt mép
# dưới-phải ốp (điểm thấp nhất theo pháp tuyến lòng bàn tay ≈ mép phải ở 4 mm trên đáy, ấn 1 mm), bốn ngón dựng thẳng ôm
# mặt PHẢI, ngón cái dọc mặt TRÁI. Trục bàn tay không chĩa về trước (yaw = π/2) → nhìn ngang, bàn tay và cẳng tay dựng đứng
# dưới ốp như trong ảnh; cẳng tay chéo xuống sang trái pitch rad; cổ tay thẳng, khuỷu gập dưới súng (fpHandRig: mode 'mag').
# Số chỉnh trên ak47 (hand-lab, góc 'photo'). FAMAS (bullpup, băng đạn sau tay cầm): ốp tay ở z LEFT. AUG nắm tay cầm đứng
# phía trước (FOREGRIPS).
RIFLES = ('ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'sg553', 'awp', 'ssg08', 'g3sg1', 'scar20')
MAG_DZ, MAG_PITCH, MAG_YAW, MAG_ROLL = 0.135, 0.9, 1.1, 0.0
# Cẳng tay trái [drop, back] (rad, GripSpec.left.fore): chúc xuống trái rồi ngả về phía người — cổ tay gập như tay thật đỡ
# ốp AK (ảnh tham khảo thứ hai: lính quỳ bắn), khuỷu dưới–sau súng thay vì cẳng tay chĩa thẳng xuống.
MAG_FORE = (0.955, 0.284)
MAG_Z = {}   # z riêng của khẩu nếu chỗ MAG_DZ không nằm trên ốp tay

def rifle_left(g, o):
    zm = MAG_Z.get(g) or (LEFT[g] if g == 'famas' else o['mag'][2] + MAG_DZ)
    row = min(o['support'] if g == 'famas' else o['fore'], key=lambda s: abs(s['z'] - zm))
    yb = row['y'][0][0]
    x = row['x'] or row['xLow'] or [-0.02, 0.02]
    xl = row['xLow'] or x
    sp, cp = math.sin(MAG_PITCH), math.cos(MAG_PITCH)
    # Điểm tì: thấp nhất theo pháp tuyến lòng bàn tay (sin p, cos p) trong ba mẫu lát cắt (đáy gần mép phải, mép phải 4 mm /
    # 1,5 cm trên đáy) — lòng bàn tay ngửa thì tì ở đáy sát mép phải; ấn 1 mm
    px, py = min([(0.8 * xl[0], yb), (xl[0], yb + 0.004), (x[0], yb + 0.015)], key=lambda p: p[0] * sp + p[1] * cp)
    return {'at': [r4(px - 0.001 * sp), r4(py - 0.001 * cp), r4(zm)], 'pitch': MAG_PITCH, 'yaw': MAG_YAW, 'roll': MAG_ROLL,
            'thumb': [r4(x[1] + 0.011), r4(yb + 0.023), r4(zm + 0.06)], 'mode': 'mag', 'fore': list(MAG_FORE)}

# Súng dài khác (tiểu liên, shotgun, súng máy): chỉ súng lục mới duỗi thẳng hai tay — tay trái cầm y như súng trường
# (mode 'mag', cùng MAG_PITCH / MAG_YAW / MAG_FORE): lòng bàn tay ngửa đỡ mép dưới-phải ốp tay / tay bơm / phần trước thân,
# bốn ngón ôm mặt phải, ngón cái mặt trái, cẳng tay buông gần thẳng đứng, khuỷu dưới–sau súng.
# LONG_Z: z khớp gốc ngón giữa (hệ súng) — phần sau ốp, sát thân súng như AK; cả bàn tay (ngón út −4,3 cm … ngón trỏ
# +2,5 cm) nằm trên ốp, tránh băng đạn, chân chống súng máy (m249 z 0.32–0.37, negev 0.28–0.34), u tay nắm gập (mp7 / mp9),
# dốc mũi P90 (đỡ khối trước phẳng đáy, mũi dốc chặn trước ngón trỏ), giữa tay bơm shotgun.
# Điểm đỡ: điểm thấp nhất theo pháp tuyến lòng bàn tay trong các mẫu lát cắt (mép phải 4 mm / 1,5 cm trên đáy; ốp đáy phẳng
# thêm điểm đáy sát mép phải như súng trường) — ốp tròn (ổ đạn xoắn bizon) / đáy vát (m249) không có đáy phẳng nên chỉ lấy
# mặt bên; ấn 1 mm. Ngón cái: mặt trái, 2,3 cm trên đáy, chĩa tới trước 6 cm hoặc LONG_THUMB_DZ (thân ngắn / tay bơm ngắn:
# không chĩa quá mép trước).
LONG_Z = {'mac10': 0.145, 'mp9': 0.135, 'mp7': 0.125, 'mp5sd': 0.235, 'ump45': 0.255, 'p90': 0.09, 'bizon': 0.225,
          'nova': 0.375, 'xm1014': 0.355, 'mag7': 0.28, 'sawedoff': 0.31, 'm249': 0.29, 'negev': 0.256}
LONG_THUMB_DZ = {'mac10': 0.03, 'p90': 0.03, 'mag7': 0.04, 'sawedoff': 0.045}

def long_left(g, o):
    zm = LONG_Z[g]
    rows = [r for r in o['support'] + (o.get('fore') or []) if r['y']]
    row = min(rows, key=lambda s: abs(s['z'] - zm))
    yb = row['y'][0][0]
    x = row['x'] or row['xLow'] or [-0.02, 0.02]
    xl = row['xLow'] or x
    sp, cp = math.sin(MAG_PITCH), math.cos(MAG_PITCH)
    cand = [(xl[0], yb + 0.004), (x[0], yb + 0.015)]
    if xl[0] <= 0.75 * x[0]: cand.append((0.8 * xl[0], yb))   # mặt bên gần thẳng đứng → đáy phẳng tới sát mép phải
    px, py = min(cand, key=lambda p: p[0] * sp + p[1] * cp)
    spec = {'at': [r4(px - 0.001 * sp), r4(py - 0.001 * cp), r4(zm)], 'pitch': MAG_PITCH, 'yaw': MAG_YAW, 'roll': MAG_ROLL,
            'thumb': [r4(x[1] + 0.011), r4(yb + 0.023), r4(zm + LONG_THUMB_DZ.get(g, 0.06))], 'mode': 'mag', 'fore': list(MAG_FORE)}
    if g in PUMP: spec['node'] = 'Pump'
    return spec

# AUG (bullpup, tay cầm đứng phía trước — aug_parts.py: tứ giác (z, y) sau-dưới (0.1505, −0.0438), sau-trên (0.1739, 0.0379),
# trước-trên (0.2085, 0.028), trước-dưới (0.1851, −0.0537), x ±0.015, ba gờ ngăn ngón trên mặt trước ở y 0.0011 / −0.0182 /
# −0.0374): tay trái NẮM tay cầm đó (GripSpec.foregrip) như người bắn AUG thật — thân trước tay cầm chỉ dài ~5 cm, kẹt giữa
# vòng cò kín (z ≤ 0.10) và tay cầm, đỡ kiểu AK thì lòng bàn tay chạm vòng cò và các ngón tay phải. top: giữa cạnh trên (trục
# giữa hai mặt, nghiêng 16° chân về phía người); front: trục → mặt trước 0.018 − 3 mm như fit_right; trigger không dùng.
# Dò bằng hand-lab (LI / LD / LF): tay cầm ngắn nên bàn tay nắm thấp (index 0.035: ngón trỏ ngang rãnh giữa, ngón út ôm dưới
# chân tay cầm) để gót bàn tay và cổ tay nằm dưới mép trước thân súng (thân rộng ±0.026 hơn tay cầm ±0.015); down 0.3: tay
# cầm chéo trong lòng bàn tay; fore [1.2, 0.7]: cẳng tay từ dưới–trái–sau lên, khuỷu 62°, cổ tay 37° như súng trường; ngón cái
# vòng sau tay cầm ở thumb 0.045 (không chọc lên đáy thân).
# Vai thật tay phải riêng (GripSpec.realR): báng sát camera → cánh tay trên dựng đứng, khuỷu gập 97–135°; dò RR cho ~75–87°
REAL_R = {'negev': [0.3, -0.4, 0.25], 'm249': [0.23, -0.4, 0.13], 'nova': [0.21, -0.37, 0.1], 'sawedoff': [0.21, -0.37, 0.1]}
FOREGRIPS = {'aug': {'top': [0, 0.033, 0.1912], 'bottom': [0, -0.0584, 0.1651], 'halfW': 0.015, 'front': 0.015,
                     'trigger': [0, 0.0103, 0.2034], 'index': 0.065, 'thumb': 0.045, 'down': 0.3, 'fore': [1.2, 0.7]}}

def zf_at(o, y):
    """z mặt trước tay cầm ở độ cao y: nội suy hai lát cắt ngang gần nhất."""
    (y0, z0), (y1, z1) = [(r['y'], r['zf']) for r in sorted(o['rowsAll'], key=lambda r: abs(r['y'] - y))[:2]]
    return z0 if abs(y1 - y0) < 1e-6 else z0 + (z1 - z0) * (y - y0) / (y1 - y0)

# Tay trái súng lục: trục bàn tay (= cánh tay duỗi thẳng) chĩa lên PL_PITCH, vào trong (sang phải) PL_YAW → cánh tay trái
# đi từ vai trái chụm vào súng như thế bắn hai tay thẳng; lòng bàn tay quay vào mặt trái tay cầm (roll).
PL_PITCH, PL_YAW, PL_ROLL = 0.12, 0.55, 1.5
# Gót bàn tay → khớp gốc ngón giữa (mặt lòng) theo trục bàn tay, m
PL_HEEL = 0.063

def pistol_left(o, right):
    """Súng lục cầm hai tay: gót bàn tay trái áp mặt trái tay cầm ngay dưới vòng cò (giữa bề sâu tay cầm), bàn tay chéo
    về trước – sang phải nên bốn ngón quấn NGOÀI các ngón tay phải; ngón cái dọc khung dưới bệ trượt chĩa về nòng.
    Số chỉnh tay trên glock18 (hand-lab), suy cho khẩu khác theo cò, bề ngang và mặt trước tay cầm."""
    t, hw = o['trig'], right['halfW']
    hy = t[1] - 0.057
    heel = [hw + 0.004, hy, zf_at(o, hy) - 0.0254]
    cp = math.cos(PL_PITCH)
    H = [-math.sin(PL_YAW) * cp, math.sin(PL_PITCH), math.cos(PL_YAW) * cp]   # hệ súng: +x trái, +y lên, +z nòng
    at = [r4(heel[i] + H[i] * PL_HEEL) for i in range(3)]
    return {'at': at, 'pitch': PL_PITCH, 'yaw': PL_YAW, 'roll': PL_ROLL,
            'thumb': [r4(hw + 0.008), r4(t[1] + 0.013), r4(t[2] + 0.054)], 'mode': 'pistol'}

out = []
for g, v in d.items():
    o = v['out'][0]
    if g == 'dual_berettas':
        # Súng đôi: tay trái cầm khẩu thứ hai (node riêng dưới WeaponSocket_L) như tay phải cầm khẩu chính, đối xứng
        lg = shifted(g, fit_right(v['out'][1])); lg['node'] = 'Weapon_dual_berettas_L'
        out.append((g, shifted(g, fit_right(o)), None, lg))
        continue
    if g in PISTOLS:
        right = shifted(g, fit_right(o))
        out.append((g, right, pistol_left(o, right), None))
        continue
    right = shifted(g, special_right(g, o) or fit_right(o))
    left = None if g in FOREGRIPS else rifle_left(g, o) if g in RIFLES else long_left(g, o) if g in LONG_Z else fit_left(g, o) if g in LEFT else None
    out.append((g, right, left, None))

def ts(v):
    if isinstance(v, list): return '[' + ', '.join(ts(x) for x in v) + ']'
    if isinstance(v, str): return f"'{v}'"
    return repr(v)
for g, right, left, lg in out:
    r = ', '.join(f'{k}: {ts(v)}' for k, v in right.items())
    line = f'  {g}: {{\n    right: {{ {r} }},\n'
    if left: line += '    left: { ' + ', '.join(f'{k}: {ts(v)}' for k, v in left.items()) + ' },\n'
    if lg: line += '    leftGun: { ' + ', '.join(f'{k}: {ts(v)}' for k, v in lg.items()) + ' },\n'
    if g in REAL_R: line += f'    realR: {ts(REAL_R[g])},\n'
    if g in FOREGRIPS: line += '    foregrip: { ' + ', '.join(f'{k}: {ts(v)}' for k, v in FOREGRIPS[g].items()) + ' },\n'
    line += '  },'
    print(line)
# Dao: cầm chéo kiểu kiếm (saberFrame trong fpHandRig.ts) để tay phải duỗi thẳng mà lưỡi vẫn chĩa về trước — cán (hệ dao:
# cán z −0.11…0, lưỡi +Z) đi dưới gốc ngón trỏ ở z −0.012, trục cán cách mặt lòng 0.016; roll/tilt tính từ hướng cánh tay
# nằm ngang về trước trong khung Idle; dev 0.26 rad ≈ 15° cổ tay lệch về phía ngón út (lưỡi chỉ lệch ~25° khỏi trục tay nên
# không thể vừa thẳng cổ tay vừa nắm búa). Dò bằng hand-lab: khuỷu 5°, cổ tay 17°, 5 ngón ôm cán không xuyên.
# Lựu: cầm thân như cầm lon (trục thân dọc y, bán kính r; số đo
# bbox mesh Body: lựu nổ trứng y −0.032…0.073 r 0.0345, ba quả trụ y −0.055…0.073 r 0.032; khoen chốt trên-sau-trái
# để tay trái rút) — hàng khớp ngón giữa thân, cánh tay duỗi thẳng ra sau như cầm súng.
GRENADE = {'luu_no': (0.0345, 0.037), 'luu_chop': (0.032, 0.029), 'luu_khoi': (0.032, 0.029), 'luu_chay': (0.032, 0.029), 'luu_moi': (0.032, 0.029)}
DAO_SABER = {'z': -0.012, 'r': 0.016, 'roll': -1.458, 'tilt': 0.869, 'dev': 0.26}
print("  dao: { hold: { thumb: true, saber: { " + ', '.join(f'{k}: {ts(v)}' for k, v in DAO_SABER.items()) + " } } },")
for g, (r, yi) in GRENADE.items():
    grip = {'top': [0, 0.06, 0], 'bottom': [0, -0.04, 0], 'halfW': r, 'front': 0.018, 'trigger': [0, 0.06, 0.02], 'index': r4(0.06 - yi)}
    print(f"  {g}: {{ hold: {{ grip: {{ " + ', '.join(f'{k}: {ts(v)}' for k, v in grip.items()) + " } } },")
