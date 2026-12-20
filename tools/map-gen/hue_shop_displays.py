"""Build the reusable Hue street-shop displays from the Hanoi/Saigon prop library."""
import json
import random
from pathlib import Path

import numpy as np
from glb import Builder, GLB, mat4
from shopfront import BUILD, C, F, cabinet, low_table, shelves

ROOT = Path(__file__).resolve().parents[2]
# Same order as the 42 signs in src/world/hue.ts.
KINDS = """pho pho snail banhmi coffee cakes moto barber pharmacy gold phone printer karaoke
hotel beer hotpot rolls jars appliance tailor materials wash keys shoes tea sugarcane rolls
che pho paint silk snail grill pho grill pottery clock glasses fry lottery computer dental""".split()


class DisplayMesh(Builder):
    def _g(self, mat):
        return super()._g('wares')  # one vertex-coloured primitive per shop type


class DisplayProps(F):
    def __init__(self, mesh):
        super().__init__(mesh, mat4())
        self.bounds = []

    def record(self, draw, *args, **kwargs):
        vertices = self.vis._g('wares')['pos']
        start = len(vertices)
        draw(*args, **kwargs)
        points = np.asarray(vertices[start:])
        low, high = points.min(axis=0), points.max(axis=0)
        # Keep furniture and substantial wares. Cups and garnish sit on solid shelves.
        if np.sort(high - low)[1] >= 0.22:
            self.bounds.append(np.round(np.r_[low, high], 3).tolist())

    def box(self, *args, **kwargs):
        self.record(super().box, *args, **kwargs)

    def cyl(self, *args, **kwargs):
        self.record(super().cyl, *args, **kwargs)

    def sph(self, *args, **kwargs):
        self.record(super().sph, *args, **kwargs)


def equipment(f, kind):
    if kind in ('paint', 'materials'):
        shelves(f, -1.5, 1.5, [0.55, 1.12], 0.45)
        for y in [0.55, 1.12]:
            for i in range(7):
                x = (i - 3) * 0.4
                if kind == 'paint':
                    f.cyl((x,y+0.015,0.25),(x,y+0.31,0.25),0.14,C[['red','green','blue'][i%3]])
                    f.cyl((x,y+0.31,0.25),(x,y+0.34,0.25),0.15,C['inox'])
                else:
                    for j in range(3):
                        f.box((x,y+0.065+j*0.1,0.22),(0.36,0.1,0.25),C['tan'])
        return
    low_table(f, 0, 0.4, w=2.9, d=0.7, h=0.78)
    if kind in ('computer', 'dental'):
        for x in [-0.75, 0.75]:
            f.box((x,0.91,0.37),(0.12,0.24,0.12),C['silver'])
            f.box((x,1.23,0.32),(0.85,0.5,0.08),C['black'])
            f.box((x,1.23,0.365),(0.77,0.42,0.02),C['glass'])
            f.box((x,0.82,0.60),(0.56,0.04,0.18),C['white'])
        if kind == 'dental':
            f.box((1.08,1.85,0.08),(0.16,0.55,0.07),C['green'])
            f.box((1.08,1.85,0.08),(0.55,0.16,0.07),C['green'])
    elif kind == 'printer':
        for x in [-0.8,0.65]:
            f.box((x,1.04,0.44),(0.83,0.48,0.53),C['white'])
            f.box((x,1.30,0.44),(0.85,0.07,0.52),C['dark'])
            f.box((x,1.08,0.72),(0.55,0.07,0.06),C['dark'])
    elif kind == 'clock':
        for i in range(5):
            x = (i-2)*0.55
            f.cyl((x,1.5,0.03),(x,1.5,0.14),0.23,C['cream'],seg=16)
            f.box((x,1.56,0.15),(0.018,0.13,0.02),C['black'])
            f.box((x+0.05,1.5,0.15),(0.11,0.018,0.02),C['black'])
    else:
        for i in range(7):
            x = (i-3)*0.38
            for dx in [-0.06,0.06]:
                f.cyl((x+dx,0.86,0.48),(x+dx,0.86,0.51),0.055,C['glass'])
            f.box((x,0.87,0.5),(0.05,0.014,0.02),C['gold'])


def main():
    glb = GLB('Hue shop displays')
    roots, bounds = [], {}
    for kind in dict.fromkeys(KINDS):
        mesh = DisplayMesh()
        frame = DisplayProps(mesh)
        if kind in BUILD:
            BUILD[kind](frame, random.Random(kind))
        else:
            equipment(frame, kind)
        bounds[kind] = frame.bounds
        index, offset, scale = glb.mesh_quantized(kind, mesh)
        roots.append(glb.node(kind, mesh=index, t=offset, s=scale))
    glb.save(str(ROOT / 'public/assets/map/hue_shop_displays_v1.glb'), roots)
    (ROOT / 'src/world/hue/shopDisplays.json').write_text(
        json.dumps(dict(kinds=KINDS, sections=bounds), separators=(',', ':'))+'\n', encoding='utf8')


if __name__ == '__main__':
    main()
