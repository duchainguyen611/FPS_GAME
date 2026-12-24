# Khung chung súng máy (M249, Negev), cấu hình qua CFG. exec trong <súng>_parts.py.
def build_body():
    C = CFG
    x, y0, y1, z0, z1 = C['rcv']
    prism(round_corners([(-x, y0), (x, y0), (x, y1), (-x, y1)], 0.004), 'z', z0, z1, 'metal', 0.0014)
    if 'mag_seat' in C:
        seat_x, seat_y0, seat_y1, seat_z0, seat_z1 = C['mag_seat']
        box(-seat_x, seat_x, seat_y0, seat_y1, seat_z0, seat_z1, 'metal', 0.0013)
    if HI:
        for sx in (-1, 1):
            a, b = sorted((sx * (x - 0.0004), sx * (x + 0.0012)))
            box(a, b, (y0 + y1) / 2 - 0.004, (y0 + y1) / 2 + 0.004, z0 + 0.02, z1 - 0.02, 'metal', 0.0003)
            for z in (z0 + 0.03, z1 - 0.03):
                cyl('x', (z, y1 - 0.012), 0.0025, sx * x - 0.0008, sx * x + 0.0008, 'metal', 0, n=8)
    cyl('x', (z1 - 0.07, (y0 + y1) / 2), 0.0045, -x - 0.014, -x, 'metal', 0.0005, n=10 if HI else 6)    # tay kéo khoá nòng
    if C.get('cover'):
        cx, cy0, cy1, cz0, cz1 = C['cover']
        prism(round_corners([(-cx, cy0), (cx, cy0), (cx, cy1 - 0.004), (cx - 0.006, cy1), (-cx + 0.006, cy1), (-cx, cy1 - 0.004)], 0.003), 'z', cz0, cz1, 'metal', 0.0010)
        if HI: cyl('x', (cz0 + 0.008, cy0 + 0.004), 0.004, -cx - 0.001, cx + 0.001, 'metal', 0.0003, n=10)
    if C.get('sight'):
        sx_, sy0, sy1, sz0, sz1 = C['sight']
        box(-sx_, sx_, sy0, sy1 - 0.008, sz0, sz1, 'metal', 0.0006)
        for s in (-1, 1):
            a, b = sorted((s * 0.003, s * sx_))
            box(a, b, sy1 - 0.010, sy1, sz0 + 0.010, sz1 - 0.010, 'metal', 0.0004)
    br, by, bz0, bz1 = C['barrel']
    cyl('z', (0, by), br, bz0, bz1, 'metal')
    birdcage((0, by), C['hider'][0], C['hider'][1], C['hider'][2])
    if C.get('shroud'):
        sx_, sy0, sy1, sz0, sz1, rings = C['shroud']
        # Gốc: nền ốp hiện sáng, vòng hiện tối -> lấy màu chéo (nền theo vòng gốc, vòng theo nền gốc)
        tint(sample_at(prism(round_corners([(-sx_, sy0), (sx_, sy0), (sx_, sy1), (-sx_, sy1)], 0.004), 'z', sz0, sz1, 'metal', 0.0012), 0, (sy0 + sy1) / 2, rings[0] + 0.0001), C.get('shroud_tint', 1.0))
        for z in rings:
            sample_at(prism(round_corners([(-sx_ - 0.0007, sy0 - 0.0007), (sx_ + 0.0007, sy0 - 0.0007), (sx_ + 0.0007, sy1 + 0.0007), (-sx_ - 0.0007, sy1 + 0.0007)], 0.0045), 'z', z + 0.0025, z + 0.0075, 'metal', 0.0004 if HI else 0), 0, sy1, (z + 0.010 + (z + 0.045)) / 2 if z + 0.045 < sz1 else sz1 - 0.01)
        if HI:
            for z in [(rings[k] + rings[k + 1]) / 2 for k in range(len(rings) - 1)]:
                for s in (-1, 1):
                    a, b = sorted((s * (sx_ - 0.001), s * (sx_ + 0.0006)))
                    box(a, b, (sy0 + sy1) / 2 - 0.008, (sy0 + sy1) / 2 + 0.008, z - 0.012, z + 0.012, 'metal', 0)
    if C.get('hg'):
        hx, hy0, hy1, hz0, hz1 = C['hg']
        prism(round_corners([(-hx, hy0), (hx, hy0), (hx, hy1), (-hx, hy1)], 0.010), 'z', hz0, hz1, 'poly', 0.0015)
        if HI:
            for z in [hz0 + (hz1 - hz0) * k / 5 for k in range(1, 5)]:
                for s in (-1, 1):
                    a, b = sorted((s * (hx - 0.001), s * (hx + 0.0008)))
                    box(a, b, hy0 + 0.014, hy1 - 0.014, z - 0.012, z + 0.012, 'poly', 0.0004)
    if C.get('handle'):
        hz0, hz1, hy0, hy1 = C['handle']
        prism(offset_path([(hz0, hy0), (hz0 + 0.02, hy1), (hz1 - 0.02, hy1), (hz1, hy0)], 0.006), 'x', -0.006, 0.006, 'poly', 0.0010)
    if C.get('lower'):
        lx, ly0, ly1, lz0, lz1, lm = C['lower']
        prism(round_corners([(-lx, ly0), (lx, ly0), (lx, ly1), (-lx, ly1)], 0.003), 'z', lz0, lz1, lm, 0.0008)
    # Chân chống gập (2 chân dọc nòng)
    lz0, lz1, ly, lx = C['bipod']
    for s in (-1, 1):
        cyl('z', (s * lx, ly), 0.0030, lz0, lz1, 'metal', 0.0003, n=10 if HI else 6)
        cyl('z', (s * lx, ly), 0.0038, lz1 - 0.010, lz1, 'metal', 0.0003, n=10 if HI else 6)
    box(-lx - 0.004, lx + 0.004, ly - 0.004, by - C['barrel'][0] + 0.001, lz0 - 0.008, lz0 + 0.004, 'metal', 0.0004)
    # Tay nắm trước nghiêng có rãnh ngón
    fg = C['fgrip']
    prism(round_corners(fg, 0.006), 'x', -0.015, 0.015, 'poly', (0.0040, 2))
    if HI:
        (za, ya), (zb, yb) = fg[1], fg[2]
        for t in (0.25, 0.5, 0.75):
            z = za + (zb - za) * t; y = ya + (yb - ya) * t
            box(-0.0158, 0.0158, y - 0.004, y + 0.004, z - 0.002, z + 0.006, 'poly', 0.0005)
    if C.get('buffer'):
        bw, by0, by1, bz0b, bz1b = C['buffer']
        prism(round_corners([(-bw, by0), (bw, by0), (bw, by1), (-bw, by1)], 0.010), 'z', bz0b, bz1b, 'metal', 0.0010)
    # Tay cầm, cò, vòng cò, báng
    prism(round_corners(C['grip'], 0.008), 'x', -0.017, 0.017, 'poly', (0.0050, 3 if HI else 2))
    # Cò: mặt trước LÕM (ngón trỏ nằm trong lòng cong), mũi cò hướng về nòng — bản cũ bị ngược, đã lật quanh z=0.02617 (fix_trigger.mjs)
    prism(round_corners([(0.0303, 0.012), (0.0223, 0.004), (0.0193, -0.008), (0.0223, -0.020), (0.0263, -0.023), (0.0253, -0.010), (0.0273, 0.002), (0.0333, 0.010)], 0.002, 2),
          'x', -0.003, 0.003, 'metal', 0.0005)
    prism(offset_path([(0.070, C['guard_top']), (0.070, -0.028), (0.064, -0.034), (0.015, -0.034), (0.010, -0.028)], 0.0020), 'x', -0.004, 0.004, 'poly', 0.0006)
    prism(round_corners(C['stock'], 0.008, 3 if HI else 2), 'x', -0.022, 0.022, 'poly', (0.0045, 3 if HI else 2))
    if HI:
        zb = C['stock'][-1][0]
        box(-0.0228, 0.0228, C['stock'][4][1] + 0.004, C['stock'][-1][1] - 0.004, zb - 0.002, zb + 0.008, 'poly', 0.0006)

def build_mag():
    hx, hy, hz = CFG['box']
    prism(round_corners([(-hz, -hy), (hz, -hy), (hz, hy), (-hz, hy)], 0.010), 'x', -hx, hx, 'poly', 0.0020)
    if HI:
        for s in (-1, 1):
            a, b = sorted((s * (hx - 0.001), s * (hx + 0.0012)))
            prism(round_corners([(-hz + 0.015, -hy + 0.015), (hz - 0.015, -hy + 0.015), (hz - 0.015, hy - 0.015), (-hz + 0.015, hy - 0.015)], 0.008), 'x', a, b, 'poly', 0.0005)
        box(-hx - 0.0015, hx + 0.0015, hy - 0.020, hy - 0.010, -0.010, 0.010, 'poly', 0.0004)   # quai xách hộp
    if CFG.get('feed'):
        fx, fy0, fy1, fz0, fz1 = CFG['feed']
        box(-fx, fx, fy0, fy1, fz0, fz1, 'poly', 0.0008)
