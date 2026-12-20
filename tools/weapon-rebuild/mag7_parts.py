# MAG-7: số đo từ public/assets/weapons/mag7.glb (xem shotgun_common.py). Hộp thép lớn, ray trên, báng rút 2 thanh,
# băng đạn cắm trong tay cầm (hệ cục bộ gốc 0,0.005,0), ốp bơm gần (hệ cục bộ gốc 0,0,0.28).
CFG = dict(rcv=(0.025, 0.007, 0.083, -0.060, 0.300, 'metal'), barrel=(0.012, 0.060, 0.300, 0.420),
    rail=(-0.025, 0.225, 0.082, 0.094), rods=(-0.220, -0.055, 0.040, 0.012), trig_z=0.012, guard_top=0.009,
    pump=(0.060, 'poly'))
exec(open(os.path.join(HERE, 'shotgun_common.py'), encoding='utf-8').read())
_body = build_body
def build_body():
    _body()
    box(-0.017, 0.017, -0.006, 0.008, -0.037, 0.013, 'poly', 0.0010)        # vòng nhựa trên tay cầm
    prism(round_corners([(-0.232, -0.050), (-0.218, -0.050), (-0.218, 0.050), (-0.232, 0.050)], 0.004, 2), 'x', -0.023, 0.023, 'poly', 0.0012)
def build_mag():
    prism(round_corners([(0.024, 0.001), (-0.002, -0.113), (-0.051, -0.101), (-0.025, 0.001)], 0.004), 'x', -0.015, 0.015, 'metal', (0.0030, 2))
    if HI:
        for sx in (-1, 1):
            a, b = sorted((sx * 0.0148, sx * 0.0160))
            prism(round_corners([(0.012, -0.010), (-0.008, -0.095), (-0.038, -0.088), (-0.018, -0.010)], 0.004, 2), 'x', a, b, 'metal', 0.0003)
    prism(round_corners([(0.000, -0.104), (-0.058, -0.092), (-0.061, -0.110), (-0.002, -0.122)], 0.003, 2), 'x', -0.018, 0.018, 'poly', 0.0010)
