# Khung súng lục dùng chung (glock18, usp_s, p250, cz75, p2000, five_seven, dual_berettas): 5–7 khẩu cùng khung gốc
# (khoá nòng x±0.0135 y 0.035–0.069, khung nhựa, tay cầm nghiêng), khác nhau ở độ dài khoá nòng / nòng / băng và chi tiết riêng.
# File <súng>_parts.py đặt CFG rồi exec file này. Toạ độ glTF đo từ bản gốc từng khẩu.
CFG = globals().get('CFG', {})
SL0, SL1 = CFG['slide']                 # khoá nòng z
BZ0, BZ1 = CFG['barrel']                # ống nòng thò ra z (BZ1 = điểm đầu nòng)
SLOPE = 0.2856                          # độ nghiêng tay cầm / băng (dz/dy)

def slant_quad(y_top, y_bot, z_front_top, z_rear_bot):
    """Hình bình hành theo độ nghiêng tay cầm: mặt trước / sau song song."""
    d = (y_top - y_bot) * SLOPE
    return [(z_front_top, y_top), (z_front_top - d, y_bot), (z_rear_bot, y_bot), (z_rear_bot + d, y_top)]

def build_body():
    # Khoá nòng: vát trước trên, bo cạnh; rãnh kéo phía sau giữ vị trí gốc; cửa thoát vỏ bên −x
    top = 0.069
    if CFG.get('open_slide'):   # Beretta: khoá nòng hở phía trước, lộ nòng
        prism(round_corners([(SL0, 0.035), (0.0578, 0.035), (0.0578, top), (SL0, top)], 0.003), 'x', -0.0135, 0.0135, 'metal', 0.0012)
        prism(round_corners([(0.0475, 0.035), (0.1525, 0.035), (0.1525, 0.055), (0.0475, 0.055)], 0.003), 'x', -0.0135, 0.0135, 'metal', 0.0010)
        cyl('z', (0, 0.060), 0.0070, 0.040, 0.160, 'metal', 0.0006)
    else:
        prism(round_corners([(SL0, 0.035), (SL1, 0.035), (SL1, top - 0.006), (SL1 - 0.008, top), (SL0, top)], 0.003), 'x', -0.0135, 0.0135, 'metal', (0.0015, 2 if HI else 1))
    for z in (-0.0315, -0.0235, -0.0155, -0.0075, 0.0005, 0.0085):
        if z > SL0 + 0.002: box(-0.0143, 0.0143, 0.0393, 0.0648, z, z + 0.003, 'metal', 0.0003 if HI else 0)
    if HI: box(-0.0139, -0.0133, 0.050, 0.064, 0.045, 0.078, 'metal', 0.0002)
    # Đầu ngắm trước, thước ngắm sau có khe
    prism(round_corners([(0.137, 0.0685), (0.143, 0.0685), (0.142, 0.0755), (0.138, 0.0755)], 0.001, 1), 'x', -0.002, 0.002, 'metal', 0.0003)
    for sx in (-1, 1):
        a, b = sorted((sx * 0.0018, sx * 0.009))
        box(a, b, 0.0685, 0.0755, -0.033, -0.027, 'metal', 0.0004)
    # Ống nòng rỗng ở đầu
    tube('z', (0, 0.054), 0.0032, 0.0060, BZ0, BZ1, 'metal', n=16 if HI else 8)
    sup = CFG.get('suppressor')
    if sup:   # ống giảm thanh gỡ được: mọi mặt phải có z > bareMuzzle + 0.003 (showSuppressor cắt)
        z0, z1 = sup
        cyl('z', (0, 0.054), 0.0160, z0, z1, 'metal', (0.0020, 3 if HI else 1))
        cyl('z', (0, 0.054), 0.0168, z0, z0 + 0.005, 'metal', 0.0004)
    # Khung nhựa: ray phụ kiện dưới mũi (gân), bo cạnh
    # Continuous lower frame and grip.
    frame = [
        (SL0 + 0.005, 0.036), (0.135, 0.036), (0.135, 0.012),
        (0.028, 0.012), (0.012, 0.001), (-0.0171, -0.0887),
        (-0.0556, -0.0777), (-0.036, -0.010), (-0.031, 0.009),
        (SL0 + 0.006, 0.020),
    ]
    prism(round_corners(frame, 0.007), 'x', -0.0135, 0.0135, 'poly', (0.0024, 2 if HI else 1))
    if HI:
        for z in (0.090, 0.104, 0.118):
            box(-0.0138, 0.0138, 0.014, 0.020, z, z + 0.006, 'poly', 0)
    # Tay cầm bo hai má + tấm nhám hai bên, cò, vòng cò
    if HI:
        panel = [(-0.022, 0.004), (0.002, -0.002), (-0.016, -0.070), (-0.044, -0.064)]
        for sx in (-1, 1):
            a, b = sorted((sx * 0.0133, sx * 0.0140))
            prism(round_corners(panel, 0.004, 2), 'x', a, b, 'poly', 0.0003)
    # Cò: mặt trước LÕM (ngón trỏ nằm trong lòng cong), mũi cò hướng về nòng — bản cũ bị ngược, đã lật quanh z=0.02616 (fix_trigger.mjs)
    prism(round_corners([(0.0303, 0.014), (0.0223, 0.006), (0.0193, -0.006), (0.0223, -0.019), (0.0263, -0.022), (0.0253, -0.009), (0.0273, 0.002), (0.0333, 0.012)], 0.002, 2),
          'x', -0.003, 0.003, 'metal', 0.0005)
    guard = [(0.070, 0.014), (0.070, -0.026), (0.064, -0.032), (0.055, -0.034), (0.007, -0.034), (0.000, -0.029)]
    prism(offset_path(guard, 0.0019), 'x', -0.004, 0.004, 'poly', 0.0006)
    for extra in CFG.get('extra', ()):   # chi tiết riêng (vd lẫy giữ khoá nòng Glock)
        extra()

def build_mag():
    mb, zmin = CFG.get('mag', (-0.1003, -0.0420))
    d = (0.0041 - mb) * SLOPE
    prism(slant_quad(0.0041, mb, 0.0144, zmin), 'x', -0.011, 0.011, 'metal', 0.0008)
    yb1, yb0, zb0, zb1 = CFG.get('base', (-0.0828, -0.1064, -0.0666, -0.0210))
    prism(round_corners(slant_quad(yb1, yb0, zb1, zb0), 0.003, 2), 'x', -0.015, 0.015, 'poly', 0.0012)
