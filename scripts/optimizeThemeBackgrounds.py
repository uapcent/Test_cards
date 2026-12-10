"""Shrinks assets/theme_backgrounds/* to a sensible size for how they're
actually shown: dimmed, blurred and masked behind a figure, never at full
size or full sharpness. A picture dropped in straight from a screenshot or a
stock clip can be a couple of MB at 1920px+ wide, which is wasted weight for
something nobody ever sees at full resolution or full clarity — it just makes
that theme's first backdrop load feel slow.

Also evens out how dark the picture is to begin with. The CSS that draws it
applies one fixed amount of dimming to every theme alike, so a naturally
dark scene (a cave, a starship corridor) can end up dimmed into invisibility
while a bright one still reads fine — brightening only the dark ones here,
toward everyone else's rough level, means the shared CSS dimming treats them
consistently instead.

There are only a handful of these, so it's cheap to always redo the lot
rather than track what's already been done.

    python scripts/optimizeThemeBackgrounds.py
"""
from pathlib import Path
from PIL import Image, ImageEnhance, ImageStat

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "assets/theme_backgrounds"

MAX_WIDTH = 1600
WEBP_QUALITY = 78
SUPPORTED_EXTS = {".png", ".jpg", ".jpeg", ".webp"}

TARGET_MEAN = 55     # roughly where a normally-lit picture in this set already sits, out of 255
MAX_BRIGHTEN = 4.0    # never amplify a near-black picture more than this, or it turns to grey noise

def even_out_brightness(img: Image.Image) -> Image.Image:
    mean = ImageStat.Stat(img.convert("L")).mean[0]
    if mean <= 0 or mean >= TARGET_MEAN:
        return img
    factor = min(TARGET_MEAN / mean, MAX_BRIGHTEN)
    return ImageEnhance.Brightness(img).enhance(factor)

def main():
    for path in sorted(BG_DIR.iterdir()):
        if not path.is_file() or path.suffix.lower() not in SUPPORTED_EXTS:
            continue

        before_kb = path.stat().st_size / 1024
        img = Image.open(path).convert("RGB")
        img = even_out_brightness(img)
        if img.width > MAX_WIDTH:
            ratio = MAX_WIDTH / img.width
            img = img.resize((MAX_WIDTH, round(img.height * ratio)), Image.LANCZOS)

        out_path = path.with_suffix(".webp")
        img.save(out_path, "WEBP", quality=WEBP_QUALITY, method=6)
        if out_path != path:
            path.unlink()

        after_kb = out_path.stat().st_size / 1024
        print(f"{path.name} -> {out_path.name}  {before_kb:.0f} KB -> {after_kb:.0f} KB")

if __name__ == "__main__":
    main()
