# Glock-18: khung súng lục chung + lẫy giữ khoá nòng bên −x (bản gốc x −0.016…−0.013).
CFG = dict(slide=(-0.038, 0.148), barrel=(0.133, 0.154),
           extra=(lambda: box(-0.016, -0.013, 0.046, 0.054, -0.021, -0.009, 'metal', 0.0004),))
exec(open(os.path.join(HERE, 'pistol_common.py'), encoding='utf-8').read())
