# XM1014: số đo từ public/assets/weapons/xm1014.glb (xem shotgun_common.py). Bán tự động, không có ốp bơm.
CFG = dict(rcv=(0.021, 0.013, 0.077, -0.040, 0.180, 'metal'), barrel=(0.011, 0.062, 0.180, 0.680), tube=(0.012, 0.030, 0.180, 0.600),
    rear_ring=(0.000, 0.098), front_post=0.620, hg=(0.025, 0.010, 0.060, 0.270, 0.450), buffer=(0.015, 0.030, 0.060, -0.240, -0.035),
    grip=[(-0.026, 0.023), (0.012, 0.013), (-0.017, -0.089), (-0.056, -0.078)], guard_top=0.013,
    stock=([(-0.170, 0.075), (-0.170, 0.020), (-0.200, 0.005), (-0.310, -0.065), (-0.330, -0.060), (-0.330, 0.070)], 'poly', 0.022))
exec(open(os.path.join(HERE, 'shotgun_common.py'), encoding='utf-8').read())
