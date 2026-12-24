# Khung chung shotgun (Nova, XM1014, Sawed-Off, MAG-7), cấu hình qua CFG. exec trong <súng>_parts.py.
# rcv (x, y0, y1, z0, z1, mat), barrel (r, y, z0, z1), tube (r, y, z0, z1) | None, bead z | None, stock (biên dạng, mat, w) | None,
# pad (z0, z1, y0, y1) | None, grip (biên dạng) | None, pump (nửa dài, mat), hg (x, y0, y1, z0, z1) | None.
def build_body():
    C = CFG
    x, y0, y1, z0, z1, rm = C['rcv']
    prism(round_corners([(-x, y0), (x, y0), (x, y1 - 0.008), (x - 0.006, y1), (-x + 0.006, y1), (-x, y1 - 0.008)], 0.004), 'z', z0, z1, rm, 0.0014)
    if HI:
        for sx in (-1, 1):
            a, b = sorted((sx * (x - 0.0004), sx * (x + 0.0010)))
            box(a, b, (y0 + y1) / 2 - 0.010, (y0 + y1) / 2 + 0.012, z0 + 0.06, z0 + 0.13, rm, 0.0003)   # cửa nạp đạn / thoát vỏ
        box(-x * 0.5, x * 0.5, y1 - 0.001, y1 + 0.003, z0 + 0.02, z1 - 0.02, rm, 0.0003)               # gờ ngắm trên hộp
    br, by, bz0, bz1 = C['barrel']
    cyl('z', (0, by), br, bz0, bz1, 'metal')
    tube('z', (0, by), br * 0.6, br + 0.0008, bz1 - 0.008, bz1, 'metal', n=SEG)
    if C.get('tube'):
        tr, ty, tz0, tz1 = C['tube']
        cyl('z', (0, ty), tr, tz0, tz1, 'metal')
        cyl('z', (0, ty), tr * 0.75, tz1, tz1 + 0.008, 'metal', 0.0006)
        box(-0.004, 0.004, ty + tr * 0.6, by - br * 0.6, tz1 - 0.020, tz1 - 0.004, 'metal', 0.0004)   # vòng nối ống-nòng
    if C.get('bead') is not None:
        cyl('y', (0, C['bead']), 0.0022, by + br - 0.001, by + br + 0.009, 'metal', 0.0003, n=8)
    if C.get('rear_ring'):
        rz, ry = C['rear_ring']
        box(-0.012, 0.012, y1, ry - 0.010, rz - 0.010, rz + 0.010, 'metal', 0.0006)
        tube('z', (0, ry), 0.007, 0.012, rz - 0.010, rz + 0.010, 'metal', n=16 if HI else 8)
    if C.get('front_post'):
        fz = C['front_post']
        box(-0.006, 0.006, by + br - 0.002, by + br + 0.022, fz - 0.006, fz + 0.006, 'metal', 0.0005)
    if C.get('rail'):
        rz0, rz1, ry0, ry1 = C['rail']
        box(-0.010, 0.010, ry0, ry1, rz0, rz1, 'metal', 0.0006)
        for k in range(int((rz1 - rz0) / 0.025)):
            box(-0.011, 0.011, ry1, ry1 + 0.003, rz0 + 0.008 + 0.025 * k, rz0 + 0.016 + 0.025 * k, 'metal', 0.0003 if HI else 0)
    if C.get('hg'):
        hx, hy0, hy1, hz0, hz1 = C['hg']
        prism(round_corners([(-hx, hy0), (hx, hy0), (hx, hy1), (-hx, hy1)], 0.010), 'z', hz0, hz1, 'poly', 0.0015)
        if HI:
            for z in [hz0 + (hz1 - hz0) * k / 7 for k in range(1, 7)]:
                box(-hx - 0.0008, hx + 0.0008, hy0 + 0.004, hy0 + 0.010, z - 0.004, z + 0.004, 'poly', 0.0003)
    if C.get('buffer'):
        bw, by0, by1, bz0b, bz1b = C['buffer']
        prism(round_corners([(-bw, by0), (bw, by0), (bw, by1), (-bw, by1)], 0.010), 'z', bz0b, bz1b, 'metal', 0.0010)
    if C.get('rods'):
        rz0, rz1, ry, rx = C['rods']
        for sx in (-1, 1):
            cyl('z', (sx * rx, ry), 0.0055, rz0, rz1, 'metal', 0.0004, n=12 if HI else 6)
    # Cò, vòng cò
    tz = C.get('trig_z', 0.0)
    # Cò: mặt trước LÕM (ngón trỏ nằm trong lòng cong), mũi cò hướng về nòng — bản cũ bị ngược, đã lật quanh z=0.02617 (fix_trigger.mjs)
    prism(round_corners([(tz + 0.0303, 0.012), (tz + 0.0223, 0.004), (tz + 0.0193, -0.008), (tz + 0.0223, -0.020), (tz + 0.0263, -0.023), (tz + 0.0253, -0.010), (tz + 0.0273, 0.002), (tz + 0.0333, 0.010)], 0.002, 2),
          'x', -0.003, 0.003, 'metal', 0.0005)
    prism(offset_path([(tz + 0.070, C.get('guard_top', 0.015)), (tz + 0.070, -0.028), (tz + 0.064, -0.034), (tz + 0.015, -0.034), (tz + 0.010, -0.028), (tz + 0.010, C.get('guard_top', 0.015))], 0.0020), 'x', -0.004, 0.004, 'poly', 0.0006)
    if C.get('grip'):
        prism(round_corners(C['grip'], 0.008), 'x', -0.016, 0.016, 'poly', (0.0050, 3 if HI else 2))
    if C.get('stock'):
        outline, sm, sw = C['stock']
        prism(round_corners(outline, 0.008, 3 if HI else 2), 'x', -sw, sw, sm, (0.0045, 3 if HI else 2))
        if HI and sm == 'poly':
            (za, ya), (zb, yb) = outline[1], outline[2]
            for t in (0.3, 0.6):
                z = za + (zb - za) * t; y = ya + (yb - ya) * t
                box(-sw - 0.0004, sw + 0.0004, y - 0.002, y + 0.002, z - 0.008, z + 0.006, sm, 0.0004)
    if C.get('pad'):
        pz0, pz1, py0, py1 = C['pad']
        prism(round_corners([(pz0, py0), (pz1, py0), (pz1, py1), (pz0, py1)], 0.004, 2), 'x', -C['stock'][2] - 0.001, C['stock'][2] + 0.001, 'poly', 0.0012)

def build_pump():
    L, pm = CFG['pump']
    prism(round_corners([(-0.025, -0.023), (0.025, -0.023), (0.025, 0.023), (-0.025, 0.023)], 0.012), 'z', -L, L, pm, 0.0015)
    n = int(L * 2 / 0.026)
    for k in range(n):
        z = -L + 0.016 + 0.026 * k
        if z + 0.008 > L - 0.010: break
        prism(round_corners([(-0.0240, -0.0255), (0.0240, -0.0255), (0.0240, -0.0190), (-0.0240, -0.0190)], 0.003, 2), 'z', z, z + 0.008, pm, 0.0003 if HI else 0)
