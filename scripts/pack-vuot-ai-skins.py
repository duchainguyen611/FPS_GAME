# Đóng gói ảnh bề mặt thật cho các sân của chế độ Vượt ải (mỗi sân một loại đất, một loại đá riêng).
# Chạy: python -I scripts/pack-vuot-ai-skins.py <thư mục chứa file .zip của ambientCG> [tên ảnh cần làm lại, cách nhau dấu phẩy]
# Vào:  <Id>.zip (ambientCG, CC0, bản 1K-JPG). Ra: public/assets/tex/vuot-ai/<tên>.webp (màu) và <tên>_n.webp (pháp tuyến OpenGL).
# Ảnh màu được cân về cùng độ sáng trung bình (tuyến tính) để ánh sáng và màu đỉnh của map không phải chỉnh lại,
# và bớt mảng loang lớn để lặp lại không lộ ô vuông.
import io, os, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT = 'public/assets/tex/vuot-ai'
SIZE = 1024
# tên: (Id ambientCG, độ sáng trung bình, độ đậm màu, tương phản)
PACK = {
    # Đất: sân 1–13 (không có sân 4)
    'dat1': ('Ground085', .36, .85, 1.0), 'dat2': ('Ground110', .27, .8, .95), 'dat3': ('Ground081', .32, .55, 1.0),
    'dat5': ('Bricks113A', .36, .75, 1.0), 'dat6': ('Ground068', .33, .7, .95), 'dat7': ('Ground048', .29, .75, 1.0), 'dat8': ('ScatteredLeaves009', .32, 1.0, .95),
    'dat9': ('Ground093C', .44, .5, 1.0), 'dat10': ('Asphalt026C', .24, .7, 1.1), 'dat11': ('Snow014', .62, .8, 1.0), 'dat12': ('Gravel035', .29, .8, .9), 'dat13': ('Ground088', .42, .9, 1.05),
    # Đá của vách: sân 1–13 (da4: núi đá vôi phía xa)
    'da1': ('Rock061', .30, 1.0, 1.0), 'da2': ('Rock022', .24, 1.0, .95), 'da3': ('Rock048', .30, .9, .95), 'da4': ('Rocks011', .32, .9, .95), 'da5': ('Rock053', .28, .9, 1.0),
    'da6': ('Rock063', .29, .8, .95), 'da7': ('Rock050', .29, .9, 1.0), 'da8': ('Rock029', .30, .95, 1.0), 'da9': ('Rock026', .36, .45, .85), 'da10': ('Rock031', .22, .9, .95),
    'da11': ('Rock058', .32, .9, 1.0), 'da12': ('Rock035', .22, .9, .95), 'da13': ('Rock056', .34, .52, 1.0),
    # Vật liệu của đồ trong sân
    'betong': ('Concrete044D', .44, .8, 1.05), 'daduc': ('Rock062', .42, .5, 1.0), 'camthach': ('Marble012', .46, .5, 1.0), 'sathach': ('Concrete047A', .46, .8, 1.15),
    'thep': ('Metal041B', .42, .55, 1.0), 'go': ('Wood049', .46, .7, 1.0), 'bang': ('Ice003', .40, .8, .95), 'gach': ('Bricks097', .36, .9, 1.0),
}


TURN = {'go'}   # thớ gỗ trong ảnh nằm ngang, còn ván trong game chạy dọc: xoay 90 độ

def lin(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def srgb(a): return np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)


def one(job):
    src, name = job
    id_, mean, sat, con = PACK[name]
    z = zipfile.ZipFile(f'{src}/{id_}.zip')
    def img(kind):
        n = next((n for n in z.namelist() if n.endswith(f'_{kind}.jpg')), None)
        return None if n is None else np.asarray(Image.open(io.BytesIO(z.read(n))).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS), np.float32) / 255
    turn = name in TURN
    c = lin(img('Color'))
    ao = img('AmbientOcclusion')
    if ao is not None: c = c * (.45 + .55 * ao)
    W = np.array([.2126, .7152, .0722], np.float32)
    L = c @ W
    low = gaussian_filter(L, SIZE / 9, mode='wrap')
    k = (L / np.maximum(low, 1e-3)) ** con * (low / low.mean()) ** .3
    k *= mean / k.mean()
    k = np.where(k > .8, .8 + .2 * np.tanh((k - .8) / .2), k)          # chỗ quá sáng nén mềm, không cháy trắng
    hue = c / np.maximum(L, 1e-3)[..., None]
    flat = gaussian_filter(hue, (SIZE / 9, SIZE / 9, 0), mode='wrap')
    hue = hue / flat * (flat.mean((0, 1)) * .7 + flat * .3)
    out = np.clip(k[..., None] * (1 + (hue - 1) * sat), 0, 1)
    if turn: out = np.rot90(out)
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray((srgb(out) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=78, method=5)
    n = img('NormalGL')
    if turn: n = np.rot90(n); n = np.stack([1 - n[..., 1], n[..., 0], n[..., 2]], -1)          # xoay ảnh thì xoay cả hướng nghiêng
    Image.fromarray((n * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=74, method=5)
    return f'{name:9s} {id_:18s} màu {os.path.getsize(f"{OUT}/{name}.webp") // 1024} KB, pháp tuyến {os.path.getsize(f"{OUT}/{name}_n.webp") // 1024} KB'


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    names = sys.argv[2].split(',') if len(sys.argv) > 2 else list(PACK)
    with ProcessPoolExecutor(6) as ex:
        for line in ex.map(one, [(sys.argv[1], n) for n in names]): print(line)
    print('tổng', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB')
