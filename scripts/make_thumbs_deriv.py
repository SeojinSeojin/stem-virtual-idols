"""Thumbnails for 04-differenciate from clean 4K stills (render.mjs --frames ... --noSubs --noHud).

  .venv/bin/python scripts/make_thumbs_deriv.py <stills_dir> <out_dir>
Writes thumb_{1,2,3}_3840.jpg (3840x2160) and thumb_{1,2,3}.jpg (1280x720). Text: Pretendard ExtraBold, glow + outline,
same layout family as the 04-sincos thumbnails (series tag top-left, two-line hook at the bottom).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
FONT = "assets/fonts/Pretendard-ExtraBold.otf"
ROSE, BLUE, GOLD, WHITE = (255, 156, 203), (143, 208, 255), (255, 215, 122), (255, 255, 255)
THUMBS = [  # (still time, lines [(text, colour)], text block anchor 'bottom'|'top')
    ("23.30", [("두 점이 가까워질수록", WHITE), ("미분계수", GOLD)], "bottom"),
    ("31.50", [("Chain rule", BLUE), ("너 안의 나", ROSE)], "top-right"),
    ("46.75", [("Differentiate me", WHITE), ("순간의 변화율", GOLD)], "bottom"),
]


def glow_text(img, xy, text, size, col, anchor="ms"):
    f = ImageFont.truetype(FONT, size)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text(xy, text, font=f, fill=col + (255,), anchor=anchor)
    glow = layer.filter(ImageFilter.GaussianBlur(size * 0.18))
    img.alpha_composite(glow)
    d2 = ImageDraw.Draw(img)
    d2.text(xy, text, font=f, fill=col + (255,), anchor=anchor, stroke_width=max(4, size // 14), stroke_fill=(30, 18, 48, 255))


OUT.mkdir(parents=True, exist_ok=True)
for i, (t, lines, where) in enumerate(THUMBS, 1):
    img = Image.open(SRC / f"still_{t}.png" if (SRC / f"still_{t}.png").exists() else SRC / f"still_{t}.jpg").convert("RGBA")
    W, H = img.size
    k = W / 1280
    # soft vignette where the text goes, so it reads over bright bloom
    shade = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    if where == "bottom":
        for y in range(int(H * 0.55), H):
            a = int(150 * ((y - H * 0.55) / (H * 0.45)) ** 1.4)
            sd.line([(0, y), (W, y)], fill=(20, 10, 36, a))
    else:
        for y in range(0, int(H * 0.45)):
            a = int(140 * (1 - y / (H * 0.45)) ** 1.4)
            sd.line([(0, y), (W, y)], fill=(20, 10, 36, a))
    img.alpha_composite(shade)
    glow_text(img, (int(40 * k), int(62 * k)), "STEM POP · 미분계수", int(30 * k), WHITE, anchor="ls")
    size = int(92 * k)
    if where == "bottom":
        ys = [H - int(150 * k), H - int(48 * k)]
        for (txt, col), y in zip(lines, ys):
            glow_text(img, (W // 2, y), txt, size, col)
    else:
        ys = [int(170 * k), int(275 * k)]
        for (txt, col), y in zip(lines, ys):
            glow_text(img, (W - int(60 * k), y), txt, size, col, anchor="rs")
    rgb = img.convert("RGB")
    rgb.save(OUT / f"thumb_{i}_3840.jpg", quality=93)
    rgb.resize((1280, 720), Image.LANCZOS).save(OUT / f"thumb_{i}.jpg", quality=92)
    print("wrote", OUT / f"thumb_{i}.jpg")
