# Khung chung súng bắn tỉa khoá nòng trượt (SSG 08, AWP), cấu hình qua CFG. exec trong <súng>_parts.py.
# CFG: stock (biên dạng nhìn ngang), sw (nửa bề rộng báng), cheek (đệm má, tuỳ chọn), pad (đệm báng z0,z1, tuỳ chọn),
# rcv (x, y0, y1, z0, z1), barrel (r, y, z0, z1), brake (r, z0, z1) | None, scope (cy, z0, z1, r, front_glass, rear_glass, turret_z),
# rings (z,...), ring_y0, mag (x, y0, z0, z1 trong hệ cục bộ), mag_seat (x, y0, y1, z0, z1).
def build_body():
    C = CFG
    prism(round_corners(C['stock'], 0.008, 3 if HI else 2), 'x', -C['sw'], C['sw'], 'poly', (0.0050, 3 if HI else 2))
    x, y0, y1, z0, z1 = C['mag_seat']
    box(-x, x, y0, y1, z0, z1, 'metal', 0.0015)
    if HI:
        # rãnh nhám tay cầm + ốp trước
        for t in (0.25, 0.45, 0.65):
            (z0, y0), (z1, y1) = C['grip_line']
            z = z0 + (z1 - z0) * t; y = y0 + (y1 - y0) * t
            box(-C['sw'] - 0.0004, C['sw'] + 0.0004, y - 0.002, y + 0.002, z - 0.010, z + 0.004, 'poly', 0.0004)
        fz0, fz1 = C['fore']
        for sx in (-1, 1):
            a, b = sorted((sx * C['sw'], sx * (C['sw'] + 0.0015)))
            box(a, b, 0.008, 0.022, fz0, fz1, 'poly', 0.0004)
    if C.get('cheek'):
        z0, z1, y0, y1, w = C['cheek']
        prism(round_corners([(z0, y0), (z1, y0), (z1, y1), (z0, y1)], 0.008), 'x', -w, w, 'poly', 0.0020)
    if C.get('pad'):
        z0, z1, y0, y1 = C['pad']
        prism(round_corners([(z0, y0), (z1, y0), (z1, y1), (z0, y1)], 0.004, 2), 'x', -C['sw'] - 0.001, C['sw'] + 0.001, 'poly', 0.0012)
    # Hộp khoá nòng tròn (trụ) + đế ray, cửa thoát vỏ
    x, y0, y1, z0, z1 = C['rcv']
    r = min(x, (y1 - y0) / 2)
    cyl('z', (0, (y0 + y1) / 2), r, z0, z1, 'metal', (0.0015, 2))
    box(-x * 0.7, x * 0.7, y1 - 0.004, y1 + 0.004, z0 + 0.010, z1 - 0.010, 'metal', 0.0006)
    if HI: box(-x - 0.0006, -x + 0.0008, (y0 + y1) / 2 - 0.006, (y0 + y1) / 2 + 0.008, z0 + 0.03, z0 + 0.09, 'metal', 0.0003)
    # Nòng thon, rãnh khía (HI), hãm nòng
    br, by, bz0, bz1 = C['barrel']
    prism(circle(0, by, br * 1.15, SEG), 'z', bz0, bz0 + (bz1 - bz0) * 0.35, 'metal', 0.0006, scale_hi=1 / 1.15)
    cyl('z', (0, by), br, bz0 + (bz1 - bz0) * 0.35, bz1, 'metal', 0.0006)
    if HI:
        for k in range(6):
            a = math.radians(30 + 60 * k)
            prism(sector(0, by, br - 0.0012, br + 0.0003, a - 0.12, a + 0.12, 1), 'z', bz0 + (bz1 - bz0) * 0.4, bz1 - 0.05, 'metal', 0)
    if C.get('brake'):
        rr, z0b, z1b = C['brake']
        cyl('z', (0, by), rr, z0b, z1b, 'metal', 0.0010)
        if HI:
            for z in (z0b + (z1b - z0b) * 0.3, z0b + (z1b - z0b) * 0.6):
                for sx in (-1, 1):
                    a, b = sorted((sx * (rr - 0.004), sx * (rr + 0.0004)))
                    box(a, b, by - rr * 0.55, by + rr * 0.55, z, z + (z1b - z0b) * 0.18, 'metal', 0)
    else:
        tube('z', (0, by), br * 0.45, br * 1.05, bz1 - 0.006, bz1, 'metal', n=16 if HI else 8)
    # Ống ngắm + vòng kẹp
    cy, sz0, sz1, sr, fg, rg, tz = C['scope']
    scope(cy, sz0, sz1, sr, sr * 1.25, sr * 1.12, fg, rg, tz)
    for z in C['rings']:
        tube('z', (0, cy), sr, sr + 0.003, z, z + 0.018, 'metal', n=SEG)
        box(-0.010, 0.010, C['ring_y0'], cy - sr, z + 0.002, z + 0.016, 'metal', 0.0006)
    # Cò, vòng cò
    # Cò: mặt trước LÕM (ngón trỏ nằm trong lòng cong), mũi cò hướng về nòng — bản cũ bị ngược, đã lật quanh z=0.01850 (fix_trigger.mjs)
    prism(round_corners([(0.026, 0.030), (0.017, 0.020), (0.011, 0.000), (0.013, -0.015), (0.017, -0.022), (0.018, -0.008), (0.019, 0.008), (0.025, 0.020)], 0.002, 2),
          'x', -0.003, 0.003, 'metal', 0.0005)
    prism(offset_path([(0.065, 0.002), (0.065, -0.026), (0.058, -0.032), (0.012, -0.032), (0.005, -0.026), (0.005, -0.010)], 0.0020), 'x', -0.004, 0.004, 'poly', 0.0006)

def build_mag():
    x, y0, z0, z1 = CFG['mag']
    prism(round_corners([(z0, 0.0), (z1, 0.0), (z1, y0), (z0, y0)], 0.004), 'x', -x, x, 'metal', 0.0012)
    if HI: box(-x - 0.0005, x + 0.0005, y0 + 0.004, y0 + 0.010, z0 + 0.004, z1 - 0.004, 'metal', 0.0004)
