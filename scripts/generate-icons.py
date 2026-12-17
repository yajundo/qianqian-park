#!/usr/bin/env python3
"""生成应用图标与启动图（macOS，依赖 Pillow 与 numpy）。

用法：python3 scripts/generate-icons.py
产物：public/icons/*.png
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

SIZE = 1024
TOP = np.array([255, 178, 77], dtype=np.float32)
BOTTOM = np.array([238, 118, 56], dtype=np.float32)
INK = (74, 46, 24, 255)
CREAM = (255, 247, 227, 255)


def gradient(size: int) -> Image.Image:
    y = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None, None]
    arr = TOP * (1 - y) + BOTTOM * y
    arr = np.repeat(arr, size, axis=1)
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")


def star_points(cx: float, cy: float, r: float) -> list[tuple[float, float]]:
    points: list[tuple[float, float]] = []
    for i in range(8):
        radius = r if i % 2 == 0 else r * 0.32
        angle = (i * 45 - 90) * np.pi / 180
        points.append((cx + radius * np.cos(angle), cy + radius * np.sin(angle)))
    return points


def draw_master() -> Image.Image:
    img = gradient(SIZE)

    # 太阳光芒：八条圆角射线
    ray_base = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    ray_draw = ImageDraw.Draw(ray_base)
    ray_draw.rounded_rectangle((SIZE / 2 - 34, 70, SIZE / 2 + 34, 250), radius=34, fill=(255, 226, 154, 255))
    rays = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    for angle in range(0, 360, 45):
        rotated = ray_base.rotate(angle, resample=Image.Resampling.BICUBIC, center=(SIZE / 2, SIZE / 2))
        rays = Image.alpha_composite(rays, rotated)
    img = Image.alpha_composite(img, rays)

    draw = ImageDraw.Draw(img)
    cx = cy = SIZE / 2

    # 装饰小星
    for sx, sy, sr in [(190, 250, 34), (840, 690, 28), (800, 190, 22)]:
        draw.polygon(star_points(sx, sy, sr), fill=(255, 247, 227, 210))

    # 太阳本体
    radius = 248
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=CREAM, outline=INK, width=24)

    # 腮红
    for side in (-1, 1):
        ex = cx + side * 150
        draw.ellipse((ex - 42, cy + 8, ex + 42, cy + 92), fill=(255, 164, 138, 255))

    # 眼睛与高光
    for side in (-1, 1):
        ex = cx + side * 82
        ey = cy - 36
        draw.ellipse((ex - 27, ey - 27, ex + 27, ey + 27), fill=INK)
        draw.ellipse((ex - 12, ey - 17, ex + 2, ey - 3), fill=(255, 247, 227, 255))

    # 微笑
    draw.arc((cx - 112, cy + 2, cx + 112, cy + 176), start=22, end=158, fill=INK, width=25)

    return img


def rounded(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, img.size[0] - 1, img.size[1] - 1), radius=radius, fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def load_font(size: int) -> ImageFont.FreeTypeFont | None:
    candidates = [
        "/System/Library/Fonts/Hiragino Sans GB.ttc",
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return None


def draw_splash(icon: Image.Image, width: int, height: int, icon_size: int, title_size: int, out_name: str) -> None:
    bg = gradient(max(width, height)).resize((width, height), Image.Resampling.LANCZOS)
    # 浅色蒙层，使启动图更柔和
    wash = Image.new("RGBA", (width, height), (255, 248, 232, 214))
    bg = Image.alpha_composite(bg, wash)

    draw = ImageDraw.Draw(bg)
    for sx, sy, r, color in [
        (width * 0.12, height * 0.16, 46, (255, 190, 96, 110)),
        (width * 0.88, height * 0.22, 26, (255, 190, 96, 90)),
        (width * 0.83, height * 0.78, 54, (76, 154, 255, 80)),
        (width * 0.15, height * 0.82, 30, (88, 196, 132, 110)),
    ]:
        draw.ellipse((sx - r, sy - r, sx + r, sy + r), fill=color)

    icon_small = rounded(icon.resize((icon_size, icon_size), Image.Resampling.LANCZOS), int(icon_size * 0.22))
    x = (width - icon_size) // 2
    y = int(height * 0.44) - icon_size // 2
    bg.alpha_composite(icon_small, (x, y))

    font = load_font(title_size)
    if font is not None:
        title = "芊芊乐园"
        text_box = draw.textbbox((0, 0), title, font=font)
        text_w = text_box[2] - text_box[0]
        text_h = text_box[3] - text_box[1]
        tx = (width - text_w) // 2 - text_box[0]
        ty = y + icon_size + int(height * 0.055) - text_box[1]
        draw.text((tx, ty), title, font=font, fill=(58, 46, 32, 255))

    bg.convert("RGB").save(OUT / out_name, optimize=True)


def main() -> None:
    master = draw_master()
    master.save(OUT / "icon-1024.png", optimize=True)

    for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")]:
        master.resize((size, size), Image.Resampling.LANCZOS).save(OUT / name, optimize=True)

    rounded(master, 210).resize((64, 64), Image.Resampling.LANCZOS).save(OUT / "favicon-64.png", optimize=True)
    rounded(master, 210).resize((32, 32), Image.Resampling.LANCZOS).save(OUT / "favicon-32.png", optimize=True)

    # iPad 第 9 代（10.2 英寸，2160 × 1620，264 ppi）
    draw_splash(master, 2160, 1620, 460, 150, "splash-landscape.png")
    draw_splash(master, 1620, 2160, 500, 160, "splash-portrait.png")
    print("图标与启动图已生成：", sorted(p.name for p in OUT.glob("*.png")))


if __name__ == "__main__":
    main()
