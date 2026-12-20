# Sawed-Off: số đo từ public/assets/weapons/sawedoff.glb (xem shotgun_common.py). Tay cầm gỗ, ốp bơm gỗ.
CFG = dict(rcv=(0.021, 0.014, 0.076, -0.040, 0.160, 'metal'), barrel=(0.013, 0.062, 0.150, 0.440), tube=(0.011, 0.028, 0.150, 0.400), bead=0.430,
    stock=([(-0.030, 0.070), (-0.030, 0.000), (-0.060, -0.040), (-0.120, -0.090), (-0.160, -0.060), (-0.120, 0.030)], 'wood', 0.018),
    pump=(0.070, 'wood'), guard_top=0.016)
exec(open(os.path.join(HERE, 'shotgun_common.py'), encoding='utf-8').read())
