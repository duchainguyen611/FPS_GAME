# Nova: số đo từ public/assets/weapons/nova.glb (xem shotgun_common.py). Hộp nhựa đen, báng liền tay cầm.
CFG = dict(rcv=(0.021, 0.014, 0.076, -0.040, 0.160, 'poly'), barrel=(0.011, 0.062, 0.150, 0.700), tube=(0.011, 0.030, 0.150, 0.620), bead=0.690,
    stock=([(-0.040, 0.075), (-0.040, 0.000), (-0.080, -0.030), (-0.360, -0.105), (-0.403, -0.100), (-0.403, 0.040)], 'poly', 0.020),
    pad=(-0.417, -0.403, -0.100, 0.040), pump=(0.080, 'poly'), guard_top=0.014)
exec(open(os.path.join(HERE, 'shotgun_common.py'), encoding='utf-8').read())
