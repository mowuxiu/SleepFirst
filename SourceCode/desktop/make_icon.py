"""Generate the SleepFirst application icon (.ico) with Pillow."""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent / "app.ico"
SIZE = 1024


def rounded_rect_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def main():
    bg = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(bg)
    draw.rounded_rectangle((0, 0, SIZE - 1, SIZE - 1), radius=230, fill=(49, 92, 87, 255))

    # 背景中的柔和圆环
    draw.ellipse((560, -160, 1220, 500), outline=(72, 120, 111, 255), width=26)

    # 月牙：暖白圆减去偏移圆
    cream = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(cream)
    cdraw.ellipse((190, 215, 720, 745), fill=(247, 246, 236, 255))
    cut = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    kdraw = ImageDraw.Draw(cut)
    kdraw.ellipse((365, 160, 870, 665), fill=(49, 92, 87, 255))
    crescent = Image.composite(cream, Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), cut.split()[3].point(lambda a: 255 - a))
    bg.alpha_composite(crescent)

    # 小星点，强化“夜间/睡眠”语义
    d2 = ImageDraw.Draw(bg)
    for cx, cy, r in [(760, 610, 26), (690, 760, 15), (845, 470, 13)]:
        d2.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(214, 170, 128, 255))

    mask = rounded_rect_mask(SIZE, 230)
    bg.putalpha(mask)
    frames = [bg.resize((s, s), Image.Resampling.LANCZOS) for s in (16, 24, 32, 48, 64, 128, 256)]
    frames[-1].save(OUT, format="ICO", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)], append_images=frames[:-1])
    bg.resize((256, 256), Image.Resampling.LANCZOS).save(OUT.with_name("app_preview.png"))
    print(f"Icon written: {OUT}")


if __name__ == "__main__":
    main()