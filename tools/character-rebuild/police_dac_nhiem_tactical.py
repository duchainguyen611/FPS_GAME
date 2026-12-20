# Mẫu thử "tactical" cho police_dac_nhiem: thân bo tròn nhẹ + trang bị gắn cứng vào xương.
# blender --background --python tools/character-rebuild/police_dac_nhiem_tactical.py -- <gốc.glb> <ra_v2.glb>
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gear as G

src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
G.setup(src)
G.drop_faces('plastic', 'Head')   # mũ cũ có vành: thay bằng mũ cứng mới
# Thân bo cạnh (G.round_body) làm file ~240 KB → bỏ để giữ ngân sách 300 KB; trang bị bo tròn đủ đổi bóng dáng

DARK = (0.035, 0.037, 0.04)     # đen nhám: găng, giày, bao súng, thắt lưng (vật liệu gear, không đổi màu)
TAN = (0.05, 0.052, 0.055)
STEEL = (0.09, 0.09, 0.095)
V1 = (0.16, 0.17, 0.18)          # cloth/plastic: policeBlue đổi sang xanh theo độ sáng
V2 = (0.24, 0.25, 0.26)
V3 = (0.32, 0.33, 0.34)
LENS = (0.05, 0.07, 0.09)

for s, x in (('L', 1), ('R', -1)):
    # Găng tay + cổ găng
    G.box(f'glove_{s}', (0.19 * x, -0.013, 0.858), (0.098, 0.084, 0.112), 'gear', DARK, f'Hand_{s}', 0.014)
    G.box(f'glove_knuckle_{s}', (0.19 * x, -0.058, 0.85), (0.08, 0.012, 0.05), 'gear', TAN, f'Hand_{s}', 0.004)
    # Đệm khuỷu (sau khuỷu là +Y)
    G.box(f'elbow_{s}', (0.19 * x, 0.052, 1.15), (0.096, 0.03, 0.09), 'gear', DARK, f'LowerArm_{s}', 0.012)
    # Đệm gối (trước gối là −Y)
    G.box(f'knee_{s}', (0.1 * x, -0.098, 0.465), (0.12, 0.035, 0.13), 'gear', DARK, f'LowerLeg_{s}', 0.014)
    G.box(f'knee_strap_{s}', (0.1 * x, -0.005, 0.44), (0.142, 0.16, 0.022), 'gear', DARK, f'LowerLeg_{s}', 0.006)
    # Giày cổ cao: cổ giày trên ống chân, đế trên bàn chân
    G.box(f'boot_top_{s}', (0.1 * x, -0.005, 0.15), (0.148, 0.172, 0.17), 'gear', DARK, f'LowerLeg_{s}', 0.016)
    G.box(f'boot_{s}', (0.1 * x, -0.048, 0.04), (0.146, 0.27, 0.07), 'gear', DARK, f'Foot_{s}', 0.02)
    G.box(f'sole_{s}', (0.1 * x, -0.048, 0.006), (0.15, 0.276, 0.014), 'gear', TAN, f'Foot_{s}', 0.005)
    G.box(f'toe_{s}', (0.1 * x, -0.165, 0.05), (0.13, 0.04, 0.05), 'gear', DARK, f'Foot_{s}', 0.016)
    # Quai vai áo giáp
    G.box(f'strap_{s}', (0.12 * x, -0.01, 1.515), (0.08, 0.3, 0.025), 'cloth', V1, 'Chest', 0.008)
    # Túi bên hông (trên đai lưng)
    G.box(f'side_pouch_{s}', (0.168 * x, -0.02, 1.16), (0.05, 0.1, 0.11), 'cloth', V2, 'Spine', 0.012)
    G.box(f'side_flap_{s}', (0.172 * x, -0.02, 1.214), (0.054, 0.104, 0.02), 'cloth', V3, 'Spine', 0.006)

# Đai áo giáp quanh bụng + 3 túi băng đạn trước bụng (chừa chữ CẢNH SÁT ở ngực)
G.box('cummerbund', (0, -0.005, 1.175), (0.32, 0.215, 0.1), 'cloth', V1, 'Spine', 0.02)
for i, x in enumerate((-0.085, 0, 0.085)):
    G.box(f'mag_pouch_{i}', (x, -0.132, 1.165), (0.074, 0.045, 0.115), 'cloth', V2, 'Spine', 0.012)
    G.box(f'mag_flap_{i}', (x, -0.137, 1.222), (0.078, 0.05, 0.022), 'cloth', V3, 'Spine', 0.006)
    G.box(f'mag_tab_{i}', (x, -0.162, 1.205), (0.03, 0.006, 0.02), 'gear', DARK, 'Spine', 0.002)

# Thắt lưng chiến thuật + khoá
G.box('belt', (0, -0.002, 1.035), (0.33, 0.225, 0.05), 'gear', DARK, 'Hips', 0.014)
G.box('buckle', (0, -0.118, 1.035), (0.07, 0.012, 0.04), 'metal', STEEL, 'Hips', 0.004)

# Bao súng ngắn ở đùi phải
G.box('holster_strap_hi', (-0.1, 0.0, 0.86), (0.17, 0.18, 0.03), 'gear', DARK, 'UpperLeg_R', 0.008)
G.box('holster_strap_lo', (-0.1, 0.0, 0.72), (0.165, 0.175, 0.03), 'gear', DARK, 'UpperLeg_R', 0.008)
G.box('holster', (-0.197, -0.01, 0.775), (0.05, 0.11, 0.19), 'gear', DARK, 'UpperLeg_R', 0.014)
G.box('holster_grip', (-0.197, 0.01, 0.89), (0.036, 0.055, 0.07), 'metal', STEEL, 'UpperLeg_R', 0.008, rot=(12, 0, 0))

# Bộ đàm trên quai vai trái + ăng-ten
G.box('radio', (0.12, -0.17, 1.455), (0.055, 0.035, 0.095), 'gear', DARK, 'Chest', 0.008)
G.cyl('radio_ant', (0.135, -0.17, 1.545), 0.006, 0.09, 'gear', DARK, 'Chest', 'Z', 6)
G.box('radio_ptt', (-0.12, -0.165, 1.47), (0.04, 0.025, 0.04), 'gear', DARK, 'Chest', 0.006)

# Mũ cứng: vỏ elip, ray hai bên, đế gắn kính đêm phía trước, kính bảo hộ
G.shell('helmet', (0, 0.008, 1.755), (0.142, 0.15, 0.125), 'plastic', V1, 'Head', cut_z=1.755)
for s, x in (('L', 1), ('R', -1)):
    G.box(f'rail_{s}', (0.139 * x, 0.015, 1.785), (0.01, 0.12, 0.022), 'metal', STEEL, 'Head', 0.003)
    G.box(f'ear_{s}', (0.13 * x, 0.0, 1.705), (0.022, 0.06, 0.07), 'gear', DARK, 'Head', 0.01)
G.box('nvg_mount', (0, -0.15, 1.81), (0.05, 0.022, 0.045), 'metal', STEEL, 'Head', 0.006)
G.box('goggles', (0, -0.142, 1.785), (0.17, 0.03, 0.05), 'glass', LENS, 'Head', 0.012)

G.join_and_export(dst)
