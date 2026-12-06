# 发布封面 1200×675（16:9）：知乎蓝渐变 + 团队立绘 + 小看山 + 标题排版
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 675
img = Image.new('RGB', (W, H))
d = ImageDraw.Draw(img)

# 知乎蓝渐变背景
for y in range(H):
    t = y / H
    r = int(14 + (4 - 14) * t)
    g = int(91 + (38 - 91) * t)
    b = int(216 + (79 - 216) * t)
    d.line([(0, y), (W, y)], fill=(r, g, b))

# 装饰光斑
for cx, cy, rad, alpha in [(1050, 90, 130, 26), (180, 600, 110, 20), (880, 520, 70, 16)]:
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(255, 255, 255, alpha))
    img = Image.alpha_composite(img.convert('RGBA'), glow.filter(ImageFilter.GaussianBlur(40)))
d = ImageDraw.Draw(img)

F = 'C:/Windows/Fonts/'
def font(name, size):
    return ImageFont.truetype(F + name, size)

f_badge = font('msyh.ttc', 24)
f_title = font('msyhbd.ttc', 116)
f_sub   = font('msyhbd.ttc', 40)
f_tag   = font('msyh.ttc', 27)
f_pill  = font('msyhbd.ttc', 26)
f_foot  = font('msyh.ttc', 22)

# 左上：赛道徽条
d.rounded_rectangle([80, 96, 84 + 8, 140], 4, fill=(255, 184, 0))
d.text((104, 100), '知乎黑客松 S3 · AI × 陪伴与交互', font=f_badge, fill=(255, 255, 255, 220))

# 主标题
d.text((76, 168), '爽文自习室', font=f_title, fill=(255, 255, 255))

# 副标题（金）
d.text((84, 322), '番茄钟 × AI 爽文人生模拟器', font=f_sub, fill=(255, 214, 92))

# 标语
d.text((84, 396), '你专注学习的每一分钟，都在变成逆袭的剧情燃料', font=f_tag, fill=(226, 238, 255))

# 知乎味：赞同胶囊
pill_y = 458
t1 = '▲ 赞同 10w+'
w1 = d.textlength(t1, font=f_pill)
d.rounded_rectangle([84, pill_y, 84 + w1 + 44, pill_y + 52], 26, fill=(0, 102, 255))
d.text((106, pill_y + 10), t1, font=f_pill, fill=(255, 255, 255))
t2 = '真实热榜 · 天赋 · 属性检定'
w2 = d.textlength(t2, font=f_pill)
d.rounded_rectangle([84 + w1 + 68, pill_y, 84 + w1 + 68 + w2 + 44, pill_y + 52], 26,
                    outline=(255, 255, 255, 120), width=2)
d.text((84 + w1 + 90, pill_y + 10), t2, font=f_pill, fill=(226, 238, 255))

# 右侧：团队立绘（带投影）
char = Image.open('public/assets/img/char-study.png').convert('RGBA')
char = char.resize((460, int(460 * char.height / char.width)), Image.LANCZOS)
sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sh.paste(char, (W - 460 - 70, H - char.height + 4))
img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(18)))
img.paste(char, (W - 460 - 70, H - char.height - 22), char)
d = ImageDraw.Draw(img)

# 小看山乱入
ks = Image.open('public/assets/img/kanshan-run.png').convert('RGBA')
ks = ks.resize((130, int(130 * ks.height / ks.width)), Image.LANCZOS)
ks_x, ks_y = W - 560, H - ks.height - 40
shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.ellipse([ks_x + 12, ks_y + ks.height - 16, ks_x + 118, ks_y + ks.height + 2], fill=(0, 0, 0, 90))
img = Image.alpha_composite(img, shadow.filter(ImageFilter.GaussianBlur(6)))
d = ImageDraw.Draw(img)
img.paste(ks, (ks_x, ks_y), ks)

# 底部条
d.rectangle([0, H - 56, W, H], fill=(3, 20, 42))
d.text((80, H - 44), '手机浏览器即开即玩 · 免登录 · 刘看山全程陪学', font=f_foot, fill=(170, 192, 226))

img.convert('RGB').save('docs/cover.png')
print('✓ docs/cover.png (1200×675)')
