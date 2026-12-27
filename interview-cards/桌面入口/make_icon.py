from PIL import Image, ImageDraw, ImageFilter, ImageFont

S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

# 阴影
shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.rounded_rectangle((132, 148, 892, 908), radius=190, fill=(60, 40, 20, 110))
shadow = shadow.filter(ImageFilter.GaussianBlur(26))
img.alpha_composite(shadow)

# 纸面（垂直渐变）
paper = Image.new("RGBA", (S, S), (0, 0, 0, 0))
pd = ImageDraw.Draw(paper)
top, bottom = (253, 249, 238), (238, 228, 208)
for y in range(128, 896):
    t = (y - 128) / 768
    c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
    pd.line([(128, y), (896, y)], fill=c)

mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle((128, 128, 896, 896), radius=190, fill=255)
img.paste(paper, (0, 0), mask)

d = ImageDraw.Draw(img)
# 内描边
d.rounded_rectangle((128, 128, 896, 896), radius=190, outline=(214, 201, 178, 255), width=3)

# 左侧朱红竖条
bar = Image.new("RGBA", (S, S), (0, 0, 0, 0))
bd = ImageDraw.Draw(bar)
bd.rounded_rectangle((176, 300, 190, 724), radius=7, fill=(165, 56, 42, 255))
img.alpha_composite(bar)

# 「卡」字
font_path = "/System/Library/Fonts/Supplemental/Songti.ttc"
font = None
for idx in (1, 3, 0, 2):
    try:
        f = ImageFont.truetype(font_path, 360, index=idx)
        # 选一个「卡」字宽度接近字号的（粗体）
        if f.getbbox("卡")[2] - f.getbbox("卡")[0] > 330:
            font = f
            break
    except Exception:
        continue
if font is None:
    font = ImageFont.truetype(font_path, 360, index=0)

text = "卡"
d.text((516, 492), text, font=font, fill=(165, 56, 42, 255), anchor="mm")

# 右下朱印
d.rounded_rectangle((736, 736, 806, 806), radius=9, fill=(165, 56, 42, 235))
seal_font = ImageFont.truetype(font_path, 52, index=0)
sb = d.textbbox((0, 0), "记", font=seal_font)
d.text((771, 771), "记", font=seal_font, fill=(250, 244, 230, 255), anchor="mm")

img.save("icon_1024.png")
print("icon ok")
