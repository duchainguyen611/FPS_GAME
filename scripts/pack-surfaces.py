# Gói ảnh bề mặt (PBR, CC0 từ ambientCG) thành 2 ảnh dải dọc cho shader chi tiết bề mặt (src/game/graphics.ts).
# Chạy: python scripts/pack-surfaces.py [cỡ=1024]
# Vào:  assets-src/textures/<Id>/<Id>_1K-JPG_{Color,NormalGL,Roughness[,AmbientOcclusion]}.jpg
# Ra:   public/assets/tex/surf_detail.jpg — mỗi lớp một ô vuông, xếp dọc theo SURFACES:
#         R = độ sáng chi tiết (trung bình 0,5 → nhân màu đỉnh 2×R: giữ màu gốc của map, chỉ thêm vân)
#         G = độ nhám, B = che khuất (AO; không có thì trắng)
#       public/assets/tex/surf_normal.jpg — pháp tuyến OpenGL (y lên), cùng thứ tự lớp
# Thứ tự lớp phải khớp SURFACE_LAYERS trong graphics.ts.
import io, os, sys
import numpy as np
from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

SURFACES = ['Plaster001', 'Concrete034', 'Asphalt026C', 'PavingStones130', 'Wood049', 'Metal032']
SIZE = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
SRC = 'assets-src/textures'
OUT = 'public/assets/tex'


def load(id_, kind, mode):
    p = f'{SRC}/{id_}/{id_}_1K-JPG_{kind}.jpg'
    if not os.path.exists(p):
        return None
    return np.asarray(Image.open(p).convert(mode).resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float32) / 255.0


def blur(a, r):
    # Làm mờ hộp tách được, vòng quanh mép (ảnh lặp liền mạch)
    for ax in (0, 1):
        acc = np.zeros_like(a)
        for k in range(-r, r + 1):
            acc += np.roll(a, k, axis=ax)
        a = acc / (2 * r + 1)
    return a


detail, normal = [], []
for id_ in SURFACES:
    col = load(id_, 'Color', 'RGB')
    lin = np.power(col, 2.2)
    lum = lin @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    # Bỏ loang màu lớn trong ảnh gốc (lặp lại thì lộ ô) — giữ vân nhỏ, map đã có loang màu riêng theo nhiễu
    low = blur(blur(lum, SIZE // 16), SIZE // 16)
    hi = lum / np.maximum(low, 1e-3)
    r = np.clip(hi * 0.5, 0, 1)
    g = load(id_, 'Roughness', 'L')
    ao = load(id_, 'AmbientOcclusion', 'L')
    b = ao if ao is not None else np.ones_like(r)
    detail.append(np.stack([r, g, b], -1))
    normal.append(load(id_, 'NormalGL', 'RGB'))
    print(f'{id_}: độ sáng trung bình {lum.mean():.3f}, R {r.mean():.3f}±{r.std():.3f}')

os.makedirs(OUT, exist_ok=True)
for name, arr, q in (('surf_detail', detail, 90), ('surf_normal', normal, 92)):
    img = Image.fromarray((np.concatenate(arr, 0) * 255 + 0.5).clip(0, 255).astype(np.uint8), 'RGB')
    img.save(f'{OUT}/{name}.jpg', quality=q, subsampling=0)
    print(f'{OUT}/{name}.jpg {img.size} {os.path.getsize(f"{OUT}/{name}.jpg") // 1024} KB')
