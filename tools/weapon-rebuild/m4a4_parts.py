# Hình khối M4A4 (exec trong rebuild.py: dùng prism/box/cyl/round_corners/circle/offset_path, HI, SEG, RSEG)
# Toạ độ glTF đo từ public/assets/weapons/m4a4.glb: nòng tâm y 0.062, ray trên y 0.082–0.0945, kính ngắm tâm y 0.12.

# Cấu hình họ AR-15 (m4a1s_parts.py đặt CFG rồi exec file này)
CFG = globals().get('CFG', {})
RAIL_END = CFG.get('rail_end', 0.450)       # cuối ray trên
HG_END = CFG.get('hg_end', 0.446)           # cuối ốp tay
HG_BUMPS = CFG.get('hg_bumps', (0.239, 0.284, 0.329, 0.374, 0.419))
FRONT = CFG.get('front', 'm4a4')            # 'm4a4': nòng + thước trước + lồng chống chớp; 'm4a1s': nòng ngắn + ống giảm thanh
OPTIC = CFG.get('optic', 'reddot')          # 'reddot' | 'irons'
MAG_LEN = CFG.get('mag_len', 0.160)

def sector(cx, cy, r0, r1, a0, a1, n=3):
    """Hình quạt vành khuyên (cho lồng chống chớp, ống kính)."""
    o = [(cx + r1 * math.cos(a0 + (a1 - a0) * k / n), cy + r1 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    i = [(cx + r0 * math.cos(a0 + (a1 - a0) * k / n), cy + r0 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    return o + i[::-1]

def ring(axis, c, r0, r1, lo, hi, mat, n=None, bevel=0.0):
    n = n or (12 if HI else 8)
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        prism(sector(c[0], c[1], r0, r1, a0, a1, 1 if not HI else 2), axis, lo, hi, mat, bevel)

def build_body():
    # Hộp khoá nòng dưới (có loe ổ băng) + trên, nắp cửa thoát vỏ, trợ lực khoá nòng
    prism(round_corners([(-0.04, 0.047), (0.16, 0.047), (0.16, 0.020), (0.132, 0.000), (0.132, -0.012), (0.056, -0.012), (0.056, -0.003), (-0.04, -0.003)], 0.004),
          'x', -0.017, 0.017, 'metal', 0.0015)
    box(-0.0165, 0.0165, 0.046, 0.082, -0.045, 0.225, 'metal', 0.0015)
    box(-0.0172, -0.0164, 0.058, 0.074, 0.040, 0.100, 'metal', 0.0003)
    cyl('z', (-0.0195, 0.068), 0.0065, 0.030, 0.080, 'metal', 0.0006, n=12 if HI else 8)
    if HI: cyl('z', (-0.0195, 0.068), 0.0045, 0.022, 0.032, 'metal', 0.0004, n=12 if HI else 8)   # bản TP bỏ cho vừa 100 KB
    # Cần lên đạn chữ T phía sau
    box(-0.0045, 0.0045, 0.074, 0.083, -0.058, -0.045, 'metal', 0.0006)
    box(-0.0165, 0.0165, 0.074, 0.083, -0.064, -0.056, 'metal', 0.0008)
    # Ray Picatinny trên: đế + răng (giữ đúng vị trí 14 răng của bản gốc)
    box(-0.011, 0.011, 0.082, 0.0910, -0.010, RAIL_END, 'metal', 0.0008)
    for k in range(14):
        z = 0.001 + 0.030 * k
        if z + 0.008 > RAIL_END: break
        box(-0.012, 0.012, 0.0905, 0.0945, z, z + 0.008, 'metal', 0)
    # Ốp tay: ống vuông bo tròn + ray hai bên (5 răng như bản gốc), vòng đỡ sau và nắp trước
    prism(round_corners([(-0.023, 0.035), (0.023, 0.035), (0.023, 0.085), (-0.023, 0.085)], 0.010), 'z', 0.222, HG_END, 'poly', 0.0012)
    for s in (-1, 1):
        a, b = sorted((s * 0.0225, s * 0.0242))
        # Lỗ thoát nhiệt hai bên ốp tay: giữ đúng vị trí, kích thước và màu các ô của bản gốc (người dùng yêu cầu giữ)
        for z in HG_BUMPS:
            a2, b2 = sorted((s * 0.0225, s * 0.0245))
            box(a2, b2, 0.052, 0.068, z, z + 0.022, 'poly', 0.0004 if HI else 0)
    prism(round_corners([(-0.0245, 0.033), (0.0245, 0.033), (0.0245, 0.087), (-0.0245, 0.087)], 0.011), 'z', 0.213, 0.223, 'metal', 0.0006)
    prism(round_corners([(-0.0235, 0.034), (0.0235, 0.034), (0.0235, 0.084), (-0.0235, 0.084)], 0.010), 'z', HG_END - 0.001, HG_END + 0.006, 'metal', 0.0005)
    if FRONT == 'm4a4':
        # Nòng, khối thước ngắm trước tam giác (tai + đầu ngắm), vấu lê
        cyl('z', (0, 0.062), 0.0085, 0.446, 0.605, 'metal')
        prism(round_corners([(0.527, 0.052), (0.553, 0.052), (0.548, 0.090), (0.535, 0.090)], 0.003, 2), 'x', -0.0065, 0.0065, 'metal', 0.0008)
        for s in (-1, 1):
            a, b = sorted((s * 0.0042, s * 0.0064))
            box(a, b, 0.088, 0.104, 0.537, 0.547, 'metal', 0.0004)
        cyl('y', (0, 0.542), 0.0014, 0.088, 0.101, 'metal', 0.0002, n=8)
        if HI: box(-0.003, 0.003, 0.043, 0.053, 0.540, 0.556, 'metal', 0.0004)   # bản TP bỏ cho vừa 100 KB
        # Lồng chống chớp A2: vòng sau, vòng trước, 5 nan (đáy kín)
        cyl('z', (0, 0.062), 0.0095, 0.600, 0.670, 'metal', 0.0004)
        cyl('z', (0, 0.062), 0.0125, 0.600, 0.613, 'metal', 0.0006)
        if HI:
            tube('z', (0, 0.062), 0.0090, 0.0125, 0.660, 0.670, 'metal', n=16)
            for k in range(6):
                a = math.radians(-90 + 60 * k + 30)
                prism(sector(0, 0.062, 0.0092, 0.0123, a - 0.22, a + 0.22, 2), 'z', 0.612, 0.661, 'metal', 0)
            prism(sector(0, 0.062, 0.0092, 0.0123, math.radians(-110), math.radians(-70), 2), 'z', 0.612, 0.661, 'metal', 0)
        else:
            cyl('z', (0, 0.062), 0.0120, 0.612, 0.670, 'metal', 0)
    else:   # M4A1-S: nòng ngắn tới 0.500 (bareMuzzle), ren, ống giảm thanh 0.504–0.700 (gỡ được: mọi mặt z > 0.503)
        cyl('z', (0, 0.062), 0.0085, HG_END, 0.497, 'metal')
        cyl('z', (0, 0.062), 0.0072, 0.496, 0.5025, 'metal', 0.0002)
        cyl('z', (0, 0.062), 0.0170, 0.5045, 0.700, 'metal', (0.0025, 3 if HI else 1))
        cyl('z', (0, 0.062), 0.0179, 0.5160, 0.522, 'metal', 0.0005)
        cyl('z', (0, 0.062), 0.0040, 0.6995, 0.7005, 'metal', 0, n=12 if HI else 8)
        # thước ngắm trước gập trên ray (bản gốc: z 0.395–0.405)
        prism(round_corners([(0.392, 0.0905), (0.408, 0.0905), (0.404, 0.112), (0.396, 0.112)], 0.002, 2), 'x', -0.004, 0.004, 'metal', 0.0004)
    if OPTIC == 'reddot':
        # Kính ngắm chấm đỏ: đế kẹp + núm, ống tròn rỗng có kính, núm chỉnh trên và bên
        box(-0.012, 0.012, 0.0915, 0.1045, 0.080, 0.120, 'metal', 0.0008)
        cyl('x', (0.100, 0.098), 0.0035, 0.012, 0.0175, 'metal', 0.0004, n=10 if HI else 6)
        if HI:
            tube('z', (0, 0.120), 0.0126, 0.0160, 0.075, 0.125, 'metal', n=SEG)
            cyl('z', (0, 0.120), 0.0127, 0.098, 0.100, 'glass', 0.0, n=16)
        else:   # bản TP: ống kín, kính dán hai đầu
            cyl('z', (0, 0.120), 0.0160, 0.075, 0.125, 'metal', 0, n=10)
            cyl('z', (0, 0.120), 0.0125, 0.0735, 0.1265, 'glass', 0, n=10)
        cyl('y', (0, 0.100), 0.0042, 0.135, 0.1415, 'metal', 0.0004, n=12 if HI else 8)
        cyl('x', (0.100, 0.120), 0.0042, 0.0155, 0.0215, 'metal', 0.0004, n=12 if HI else 8)
    else:   # thước ngắm sau kiểu A2 trên ray (bản gốc: z 0.015–0.025)
        box(-0.010, 0.010, 0.0905, 0.100, 0.010, 0.030, 'metal', 0.0008)
        for sx in (-1, 1):
            a, b = sorted((sx * 0.0025, sx * 0.0085))
            box(a, b, 0.099, 0.112, 0.016, 0.024, 'metal', 0.0004)
    # Cò, vòng cò, nút nhả băng, lẫy giữ khoá nòng, cần chọn chế độ bắn
    # Cò: mặt trước LÕM (ngón trỏ nằm trong lòng cong), mũi cò hướng về nòng — bản cũ bị ngược, đã lật quanh z=0.02814 (fix_trigger.mjs)
    prism(round_corners([(0.0323, 0.003), (0.0243, -0.004), (0.0213, -0.015), (0.0243, -0.025), (0.0283, -0.027), (0.0273, -0.016), (0.0293, -0.006), (0.0353, 0.002)], 0.002, 2),
          'x', -0.003, 0.003, 'metal', 0.0005)
    guard = [(0.070, 0.002), (0.070, -0.026), (0.064, -0.032), (0.055, -0.034), (0.015, -0.034), (0.010, -0.028)]
    prism(offset_path(guard, 0.0019), 'x', -0.004, 0.004, 'poly', 0.0006)
    cyl('x', (0.135, 0.030), 0.0042, 0.0165, 0.0195, 'metal', 0.0004, n=12 if HI else 8)
    if HI: box(-0.0186, -0.0168, 0.020, 0.036, 0.138, 0.152, 'metal', 0.0003)   # bản TP bỏ cho vừa 100 KB
    prism([(-0.006, 0.030), (0.016, 0.036), (0.016, 0.040), (-0.006, 0.036)], 'x', 0.0168, 0.0186, 'metal', 0.0003)
    if HI: cyl('x', (-0.006, 0.033), 0.0035, 0.0168, 0.0188, 'metal', 0.0003, n=10 if HI else 6)   # bản TP bỏ cho vừa 100 KB
    # Tay cầm A2 có gợn ngón ở mép trước, bo hai má
    A, B = Vector((0.0095, 0.0077)), Vector((-0.0181, -0.0884))
    d = (B - A); nrm = Vector((d.y, -d.x)).normalized()
    if nrm.x < 0: nrm = -nrm
    front = [tuple(A + d * t + nrm * o) for t, o in ((0.30, 0.0), (0.42, 0.0045), (0.54, 0.0))]
    prism(round_corners([(-0.027, 0.0182), (0.0095, 0.0077)] + front + [(-0.0181, -0.0884), (-0.0546, -0.078)], 0.006), 'x', -0.0155, 0.0155, 'poly', (0.006, 4 if HI else 2))
    # Ống đệm báng + đai ốc + các nấc chỉnh báng
    cyl('z', (0, 0.045), 0.0150, -0.240, -0.040, 'metal')
    cyl('z', (0, 0.045), 0.0168, -0.052, -0.040, 'metal', 0.0005)
    for k in range(6 if HI else 0):
        z = -0.160 + 0.015 * k
        box(-0.0045, 0.0045, 0.0275, 0.0315, z, z + 0.006, 'metal', 0)
    # Báng thu gọn bo tròn + đệm cao su
    prism(round_corners([(-0.17, 0.075), (-0.17, 0.02), (-0.2, 0.005), (-0.29, -0.065), (-0.31, -0.06), (-0.31, 0.07)], 0.010), 'x', -0.021, 0.021, 'poly', (0.005, 3 if HI else 2))
    box(-0.0045, 0.0045, 0.008, 0.018, -0.200, -0.176, 'poly', 0.0005)
    prism(round_corners([(-0.321, -0.0645), (-0.309, -0.0645), (-0.309, 0.0705), (-0.321, 0.0705)], 0.004, 2), 'x', -0.022, 0.022, 'poly', 0.0012)

def build_mag():
    # STANAG: thẳng trên, cong nhẹ về trước ở dưới (cục bộ theo node Magazine)
    k = MAG_LEN / 0.160
    front = [(0.030, 0.0), (0.0305, -0.04 * k), (0.0325, -0.08 * k), (0.0365, -0.12 * k), (0.041, -0.152 * k)]
    rear = [(-0.0215, -0.152 * k), (-0.0265, -0.12 * k), (-0.0305, -0.08 * k), (-0.0345, -0.04 * k), (-0.035, 0.0)]
    prism(round_corners(front + rear, 0.003, 2), 'x', -0.012, 0.012, 'metal', 0.0014)
    for s in ((-1, 1) if HI else ()):                    # 2 gân dọc mỗi má
        lo, hi = (0.0118, 0.0132) if s > 0 else (-0.0132, -0.0118)
        for u in (0.33, 0.67):
            path = [(r[0] + (f[0] - r[0]) * u, f[1]) for f, r in zip(front[1:], rear[::-1][1:])]
            prism(offset_path(path, 0.0025), 'x', lo, hi, 'metal', 0.0004)
    prism(round_corners([(0.0435, -0.150 * k), (-0.0235, -0.150 * k), (-0.024, -MAG_LEN), (0.044, -MAG_LEN)], 0.002, 2), 'x', -0.0135, 0.0135, 'metal', 0.0008)
