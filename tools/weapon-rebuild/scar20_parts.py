# SCAR-20: số đo từ public/assets/weapons/scar20.glb (xem dmr_common.py). Hộp trên và báng màu cát.
CFG = dict(upper=(0.022, 0.025, 0.095, -0.100, 0.340), lower=(0.018, -0.005, 0.045, -0.040, 0.160),
    rail=(-0.050, 0.340, 0.096, 0.104), rail_slots=tuple(-0.039 + 0.030 * k for k in range(13)),
    barrel=(0.011, 0.060, 0.340, 0.800), brake=(0.015, 0.760, 0.820),
    scope=(0.140, -0.110, 0.240, 0.0205, 0.241, -0.112, 0.065), rings=(-0.029, 0.161), ring_y0=0.104,
    grip=[(-0.028, 0.018), (0.010, 0.007), (-0.017, -0.089), (-0.056, -0.078)], guard_top=0.002,
    stock=[(-0.100, 0.090), (-0.100, 0.030), (-0.160, 0.020), (-0.370, -0.075), (-0.410, -0.070), (-0.400, 0.080)], sw=0.021, upper_tint=0.9)
exec(open(os.path.join(HERE, 'dmr_common.py'), encoding='utf-8').read())
