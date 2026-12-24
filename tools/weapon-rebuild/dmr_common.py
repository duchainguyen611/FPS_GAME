# Khung chung súng bắn tỉa bán tự động (G3SG1, SCAR-20), cấu hình qua CFG. exec trong <súng>_parts.py.
def build_body():
    C = CFG
    if 'mag_seat' in C:
        x, y0, y1, z0, z1 = C['mag_seat']
        box(-x, x, y0, y1, z0, z1, 'metal', 0.0010)
    # Hộp khoá nòng trên (bo, vai thu hẹp) + hộp dưới, gân bên, tay kéo bên trái
    x, y0, y1, z0, z1 = C['upper']
    tint(prism(round_corners([(-x, y0), (x, y0), (x, y1 - 0.010), (x - 0.007, y1), (-x + 0.007, y1), (-x, y1 - 0.010)], 0.004), 'z', z0, z1, 'metal', 0.0014), C.get('upper_tint', 1.0))
    x2, ly0, ly1, lz0, lz1 = C['lower']
    prism(round_corners([(-x2, ly0), (x2, ly0), (x2, ly1), (-x2, ly1)], 0.004), 'z', lz0, lz1, C.get('lower_mat', 'metal'), 0.0012)
    if HI:
        for sx in (-1, 1):
            a, b = sorted((sx * (x - 0.0004), sx * (x + 0.0012)))
            box(a, b, (y0 + y1) / 2 - 0.003, (y0 + y1) / 2 + 0.003, z0 + 0.02, z1 - 0.02, 'metal', 0.0003)
    cyl('x', (z1 - 0.06, (y0 + y1) / 2 + 0.006), 0.0040, -x - 0.012, -x, 'metal', 0.0005, n=10 if HI else 6)
    # Ray trên có rãnh (tuỳ chọn)
    if C.get('rail'):
        rz0, rz1, ry0, ry1 = C['rail']
        box(-0.011, 0.011, ry0, ry1, rz0, rz1, 'metal', 0.0006)
        for z in C['rail_slots']:
            box(-0.012, 0.012, ry1, ry1 + 0.003, z, z + 0.008, 'metal', 0.0003 if HI else 0)
    # Ốp tay (tuỳ chọn) có lỗ thoát nhiệt
    if C.get('hg'):
        hx, hy0, hy1, hz0, hz1 = C['hg']
        prism(round_corners([(-hx, hy0), (hx, hy0), (hx, hy1), (-hx, hy1)], 0.010), 'z', hz0, hz1, 'poly', 0.0015)
        for z in [hz0 + (hz1 - hz0) * k / 6 for k in range(1, 6)] if HI else ():
            for sx in (-1, 1):
                a, b = sorted((sx * (hx - 0.001), sx * (hx + 0.0008)))
                box(a, b, hy0 + 0.012, hy1 - 0.012, z - 0.010, z + 0.010, 'poly', 0.0004)
    # Nòng, hãm nòng
    br, by, bz0, bz1 = C['barrel']
    cyl('z', (0, by), br, bz0, bz1, 'metal')
    rr, fz0, fz1 = C['brake']
    cyl('z', (0, by), rr, fz0, fz1, 'metal', 0.0010)
    tube('z', (0, by), br * 0.45, rr, fz1 - 0.005, fz1, 'metal', n=16 if HI else 8)
    if HI:
        for z in (fz0 + (fz1 - fz0) * 0.3, fz0 + (fz1 - fz0) * 0.6):
            for sx in (-1, 1):
                a, b = sorted((sx * (rr - 0.004), sx * (rr + 0.0004)))
                box(a, b, by - rr * 0.5, by + rr * 0.5, z, z + (fz1 - fz0) * 0.15, 'metal', 0)
    # Ống ngắm + vòng kẹp
    cy, sz0, sz1, sr, fg, rg, tz = C['scope']
    scope(cy, sz0, sz1, sr, sr * 1.22, sr * 1.10, fg, rg, tz)
    for z in C['rings']:
        tube('z', (0, cy), sr, sr + 0.003, z, z + 0.018, 'metal', n=SEG)
        box(-0.010, 0.010, C['ring_y0'], cy - sr, z + 0.002, z + 0.016, 'metal', 0.0006)
    # Tay cầm, cò, vòng cò
    prism(round_corners(C['grip'], 0.008), 'x', -0.016, 0.016, 'poly', (0.0050, 3 if HI else 2))
    # Cò: mặt trước LÕM (ngón trỏ nằm trong lòng cong), mũi cò hướng về nòng — bản cũ bị ngược, đã lật quanh z=0.02616 (fix_trigger.mjs)
    prism(round_corners([(0.0303, 0.017), (0.0223, 0.009), (0.0193, -0.004), (0.0223, -0.018), (0.0263, -0.021), (0.0253, -0.008), (0.0273, 0.004), (0.0333, 0.015)], 0.002, 2),
          'x', -0.003, 0.003, 'metal', 0.0005)
    prism(offset_path([(0.070, C['guard_top']), (0.070, -0.028), (0.064, -0.034), (0.015, -0.034), (0.010, -0.028)], 0.0020), 'x', -0.004, 0.004, 'poly', 0.0006)
    # Báng (biên dạng gốc), đệm má, đệm báng
    prism(round_corners(C['stock'], 0.008, 3 if HI else 2), 'x', -C['sw'], C['sw'], C.get('stock_mat', 'poly'), (0.0045, 3 if HI else 2))
    if C.get('cheek'):
        z0c, z1c, y0c, y1c, w = C['cheek']
        prism(round_corners([(z0c, y0c), (z1c, y0c), (z1c, y1c), (z0c, y1c)], 0.008), 'x', -w, w, 'poly', 0.0020)
    if HI:
        zb = C['stock'][-1][0]
        box(-C['sw'] - 0.0008, C['sw'] + 0.0008, C['stock'][4][1] + 0.004, C['stock'][-1][1] - 0.004, zb - 0.002, zb + 0.008, C.get('stock_mat', 'poly'), 0.0006)

def build_mag():
    prism(round_corners([(0.030, 0.002), (0.030, -0.096), (-0.037, -0.102), (-0.037, 0.002)], 0.003, 2), 'x', -0.012, 0.012, 'metal', 0.0012)
    if HI:
        for s in (-1, 1):
            lo, hi = (0.0118, 0.0130) if s > 0 else (-0.0130, -0.0118)
            box(lo, hi, -0.085, -0.010, -0.010, 0.004, 'metal', 0.0003)
    prism(round_corners([(0.023, -0.096), (-0.046, -0.096), (-0.046, -0.111), (0.023, -0.111)], 0.003, 2), 'x', -0.015, 0.015, 'poly', 0.0010)
