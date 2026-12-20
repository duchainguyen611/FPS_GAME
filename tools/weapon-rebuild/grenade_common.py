# Khung chung lựu đạn trụ (chớp, khói, cháy): thân trụ, dải màu, nắp, chốt nổ, cần bẩy. CFG: style 'can' | 'frag'.
def build_body():
    if CFG['style'] == 'frag':
        # Lựu nổ: thân quả trứng tiện tròn (lathe) theo bbox gốc y -0.032..0.052, r 0.034; cổ r 0.013
        prof = [(-0.032, 0.007), (-0.030, 0.016), (-0.024, 0.026), (-0.014, 0.032), (-0.002, 0.034), (0.010, 0.034),
                (0.022, 0.031), (0.033, 0.026), (0.042, 0.019), (0.048, 0.014)]
        n = 24 if HI else 12
        bm = bmesh.new(); rings = []
        for y, r in prof:
            rings.append([bm.verts.new(G(r * math.cos(2 * math.pi * k / n), y, r * math.sin(2 * math.pi * k / n))) for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        PARTS.append((bm, 'metal', 0))
        if HI:   # khía múi: 8 rãnh dọc nông nổi lên trên mặt trứng
            for y in (-0.012, 0.008, 0.026):
                r = 0.0345 if y < 0.02 else 0.0315
                tube('y', (0, 0), r - 0.0015, r, y, y + 0.0025, 'metal', n=n)
        cyl('y', (0, 0), 0.013, 0.046, 0.060, 'metal', 0.0010)
    else:
        cyl('y', (0, 0), 0.030, -0.055, 0.055, 'metal', 0.0015)
        cyl('y', (0, 0), 0.032, 0.000, 0.012, 'poly', 0.0008)
        if HI:
            for y in (-0.050, 0.048):
                tube('y', (0, 0), 0.0295, 0.0312, y, y + 0.003, 'metal', n=SEG)
            for k in range(6):   # lỗ thoát khói / chớp ở nắp
                a = math.pi * k / 3
                cyl('y', (0.018 * math.cos(a), 0.018 * math.sin(a)), 0.0035, 0.0545, 0.0555, 'metal', 0, n=8)
        cyl('y', (0, 0), 0.020, 0.055, 0.060, 'metal', 0.0008)
    # ngòi + cần bẩy
    cyl('y', (0, 0), 0.010, 0.057, 0.073, 'metal', 0.0008, n=16 if HI else 8)
    prism(offset_path([(0.019, 0.070), (0.021, 0.060), (0.024, 0.040), (0.022, 0.016)], 0.0025), 'x', -0.008, 0.008, 'metal', 0.0004)
