"""Vietnamese text atlas for the map (shop signs, plates, stencil ads, gate, banners)."""
import io
from PIL import Image, ImageDraw, ImageFont

import os as _os
def _font(linux, win):
    # Font DejaVu (Linux); không có thì dùng Arial của Windows. Không dùng Arial Narrow: thiếu dấu tiếng Việt (ả, ọ, ữ...).
    return linux if _os.path.exists(linux) or not _os.path.exists(win) else win
FB = _font('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'C:/Windows/Fonts/arialbd.ttf')
FBC = _font('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf', 'C:/Windows/Fonts/arialbd.ttf')
FR = _font('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed.ttf', 'C:/Windows/Fonts/arial.ttf')

SHOPS = [
    ('PHỞ BÒ', 'Gia truyền - Tái, nạm, gầu'), ('BÚN BÒ HUẾ', 'Bún - Bánh canh'), ('CƠM TẤM', 'Sườn - Bì - Chả'),
    ('BÁNH MÌ', 'Pate - Thịt nguội - Xíu mại'), ('CÀ PHÊ', 'Cà phê sữa đá - Bạc xỉu'), ('TẠP HÓA', 'Bánh kẹo - Nước ngọt - Gạo'),
    ('SỬA XE MÁY', 'Vá vỏ - Thay nhớt - Bơm hơi'), ('HỚT TÓC NAM', 'Cạo mặt - Gội đầu'), ('NHÀ THUỐC', 'Thuốc tây - Dụng cụ y tế'),
    ('TIỆM VÀNG BẠC', 'Mua bán - Cầm đồ'), ('SIM THẺ CÀO', 'Điện thoại - Phụ kiện'), ('PHOTOCOPY', 'In ấn - Ép plastic'),
    ('KARAOKE', 'Phòng lạnh - Âm thanh hay'), ('NHÀ NGHỈ', 'Phòng lạnh - Giá rẻ'), ('BIA HƠI', 'Mồi nhậu các loại'),
    ('LẨU DÊ', 'Nướng - Lẩu - Tái chanh'), ('BÚN CHẢ', 'Bún chả Hà Nội'), ('GẠO - NƯỚC MẮM', 'Đại lý cấp 2'),
    ('ĐIỆN NƯỚC', 'Sửa chữa - Lắp đặt'), ('MAY ĐO', 'Sửa quần áo lấy liền'), ('VẬT LIỆU XÂY DỰNG', 'Sắt thép - Xi măng - Cát đá'),
    ('RỬA XE', 'Xe máy - Ô tô'), ('LÀM CHÌA KHÓA', 'Mở khóa tận nơi'), ('GIÀY DÉP', 'Hàng Việt Nam chất lượng cao'),
    ('TRÀ SỮA', 'Trân châu đường đen'), ('NƯỚC MÍA', 'Sầu riêng - Tắc'), ('BÁNH CUỐN', 'Bánh cuốn nóng'),
    ('XÔI - CHÈ', 'Xôi gấc - Chè đậu'), ('CHÁO LÒNG', 'Cháo - Bánh quẩy'), ('ĐỒ SƠN', 'Sơn nước - Bột trét'),
    ('THỜI TRANG', 'Quần áo - Túi xách'), ('ỐC LUỘC', 'Ốc các loại'), ('HỦ TIẾU', 'Hủ tiếu Nam Vang'),
    ('MÌ QUẢNG', 'Mì Quảng ếch - gà'), ('NEM NƯỚNG', 'Nem nướng Nha Trang'), ('GỐM SỨ', 'Bát - Đĩa - Chum vại'),
    ('ĐỒNG HỒ', 'Sửa - Thay pin'), ('KÍNH MẮT', 'Đo mắt miễn phí'), ('BÁNH XÈO', 'Bánh xèo - Bánh khọt'),
    ('VÉ SỐ', 'Xổ số kiến thiết'), ('INTERNET', 'Máy mạnh - Mạng nhanh'), ('NHA KHOA', 'Răng - Hàm - Mặt'),
]
SIGN_BG = [(126, 40, 34), (37, 54, 90), (44, 84, 56), (150, 112, 36), (96, 66, 42), (32, 86, 88), (92, 34, 46), (64, 70, 78)]
STREETS = ['ĐƯỜNG HOA SỮA', 'HẺM 42', 'NGÕ CHỢ', 'ĐƯỜNG CẦU ĐÁ', 'HẺM 42/7', 'ĐƯỜNG BẾN CŨ', 'NGÕ 15', 'PHỐ CHỢ CŨ']
DECALS = [('KHOAN CẮT BÊ TÔNG', '09xx.xxx.xxx', (25, 25, 25)), ('HÚT HẦM CẦU', '09xx.xxx.xxx', (25, 40, 120)),
          ('THÔNG CỐNG NGHẸT', '09xx.xxx.xxx', (25, 25, 25)), ('NHẬN CHUYỂN NHÀ', 'Trọn gói - Giá rẻ', (25, 40, 120)),
          ('CẤM ĐỔ RÁC', 'Phạt tiền theo quy định', (150, 25, 25)), ('CẤM ĐẬU XE', 'Trước cửa nhà', (150, 25, 25)),
          ('KHU A', '', (150, 25, 25)), ('KHU B', '', (150, 25, 25))]
PAPERS = ['CHO THUÊ NHÀ', 'BÁN NHÀ CHÍNH CHỦ', 'CHO THUÊ PHÒNG', 'CẦN SANG QUÁN']
NUMBERS = ['12', '14', '16A', '18', '21', '23/5', '27', '31', '33B', '42', '45', '47/2', '58', '60', '62', '71']

def _fit(d, text, font_path, max_w, size):
    while size > 10:
        f = ImageFont.truetype(font_path, size)
        if d.textlength(text, font=f) <= max_w: return f
        size -= 2
    return ImageFont.truetype(font_path, size)

def build(scale=1.0):
    S = 2048
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    R = {'shop': [], 'street': [], 'decal': [], 'paper': [], 'number': []}
    def rect(x, y, w, h): return (x/S, y/S, (x + w)/S, (y + h)/S)
    # shop signs 512x128
    for i, (main, sub) in enumerate(SHOPS):
        x, y = (i % 4)*512, (i // 4)*128
        bg = SIGN_BG[i % len(SIGN_BG)]
        d.rectangle([x, y, x + 511, y + 127], fill=bg + (255,))
        d.rectangle([x + 6, y + 6, x + 505, y + 121], outline=(235, 225, 200, 255), width=3)
        fg = (245, 232, 190, 255) if i % 3 else (255, 255, 255, 255)
        f = _fit(d, main, FB, 470, 64); tw = d.textlength(main, font=f)
        d.text((x + (512 - tw)/2, y + 12), main, font=f, fill=fg)
        f2 = _fit(d, sub, FR, 460, 26); tw2 = d.textlength(sub, font=f2)
        d.text((x + (512 - tw2)/2, y + 88), sub, font=f2, fill=(230, 220, 200, 255))
        R['shop'].append(rect(x, y, 512, 128))
    y0 = 1408
    # gate sign 1024x256
    d.rectangle([0, y0, 1023, y0 + 255], fill=(150, 30, 26, 255))
    d.rectangle([10, y0 + 10, 1013, y0 + 245], outline=(230, 190, 80, 255), width=6)
    f = _fit(d, 'CHỢ PHỐ CŨ', FB, 900, 150); tw = d.textlength('CHỢ PHỐ CŨ', font=f)
    d.text(((1024 - tw)/2, y0 + 30), 'CHỢ PHỐ CŨ', font=f, fill=(240, 200, 80, 255))
    f2 = ImageFont.truetype(FR, 30); t2 = 'Mở cửa 5 giờ - 19 giờ hằng ngày'
    d.text(((1024 - d.textlength(t2, font=f2))/2, y0 + 200), t2, font=f2, fill=(240, 220, 180, 255))
    R['gate'] = rect(0, y0, 1024, 256)
    # banners 1024x128
    for k, (txt, bg, fg) in enumerate((('THANH LÝ - XẢ KHO - GIÁ RẺ', (160, 32, 28), (245, 215, 80)),
                                       ('MỪNG KHAI TRƯƠNG', (160, 32, 28), (245, 215, 80)))):
        yy = y0 + k*128
        d.rectangle([1024, yy, 2047, yy + 127], fill=bg + (255,))
        f = _fit(d, txt, FB, 960, 80); d.text((1024 + (1024 - d.textlength(txt, font=f))/2, yy + 18), txt, font=f, fill=fg + (255,))
        R.setdefault('banner', []).append(rect(1024, yy, 1024, 128))
    y1 = y0 + 256
    # street plates 256x64 (blue, white text)
    for i, t in enumerate(STREETS):
        x = i*256; d.rectangle([x, y1, x + 255, y1 + 63], fill=(28, 74, 150, 255))
        d.rectangle([x + 4, y1 + 4, x + 251, y1 + 59], outline=(240, 240, 240, 255), width=2)
        f = _fit(d, t, FBC, 236, 34); d.text((x + (256 - d.textlength(t, font=f))/2, y1 + 12), t, font=f, fill=(250, 250, 250, 255))
        R['street'].append(rect(x, y1, 256, 64))
    y2 = y1 + 64
    # stencil decals 512x64 (transparent background)
    for i, (t, sub, col) in enumerate(DECALS):
        x, y = (i % 4)*512, y2 + (i // 4)*64
        txt = t if not sub else f'{t}  {sub}'
        f = _fit(d, txt, FBC, 496, 44); d.text((x + (512 - d.textlength(txt, font=f))/2, y + 8), txt, font=f, fill=col + (235,))
        R['decal'].append(rect(x, y, 512, 64))
    y3 = y2 + 128
    # paper signs 256x128 (white paper, red text)
    for i, t in enumerate(PAPERS):
        x = i*256; d.rectangle([x + 4, y3 + 4, x + 251, y3 + 123], fill=(244, 242, 232, 255))
        words = t.split(' '); lines = [' '.join(words[:2]), ' '.join(words[2:])] if len(words) > 2 else [t]
        for k, ln in enumerate(lines):
            f = _fit(d, ln, FB, 230, 40); d.text((x + (256 - d.textlength(ln, font=f))/2, y3 + 14 + k*50), ln, font=f, fill=(190, 20, 20, 255))
        R['paper'].append(rect(x + 4, y3 + 4, 248, 120))
    # house numbers 128x64 (blue enamel plates)
    for i, t in enumerate(NUMBERS):
        x = 1024 + (i % 8)*128; y = y3 + (i // 8)*64
        d.rounded_rectangle([x + 2, y + 2, x + 125, y + 61], 8, fill=(30, 80, 160, 255), outline=(240, 240, 240, 255), width=3)
        f = _fit(d, t, FB, 110, 42); d.text((x + (128 - d.textlength(t, font=f))/2, y + 8), t, font=f, fill=(255, 255, 255, 255))
        R['number'].append(rect(x, y, 128, 64))
    bio = io.BytesIO(); im.save(bio, 'PNG', optimize=True)
    return bio.getvalue(), R, im

if __name__ == '__main__':
    png, R, im = build(); im.save('/tmp/sign_atlas.png'); print(len(png), {k: len(v) if isinstance(v, list) else 1 for k, v in R.items()})
