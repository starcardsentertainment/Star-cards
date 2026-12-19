from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

ROOT = Path("public/portraits")
TARGET = (1170, 1290)  # Star Cards master canvas ratio
PADDING = 24
SUITS = ("diamond", "heart", "club", "spade")

def is_card(path):
    name = path.name.lower()
    return name.endswith(".png") and any(name.endswith(f"-{suit}.png") for suit in SUITS)

def normalize(path):
    with Image.open(path) as source:
        original = source.convert("RGBA")
    # Fill the master canvas with a softened, darkened extension of the same artwork.
    bg = Image.new("RGBA", TARGET, (10, 8, 20, 255))
    cover = ImageOps.fit(original.convert("RGB"), TARGET, method=Image.Resampling.LANCZOS)
    cover = cover.filter(ImageFilter.GaussianBlur(radius=34))
    cover = ImageEnhance.Brightness(cover).enhance(0.34).convert("RGBA")
    bg.alpha_composite(cover)
    # Keep the complete original card visible, including its frame and all five stats.
    foreground = original.copy()
    foreground.thumbnail((TARGET[0] - 2 * PADDING, TARGET[1] - 2 * PADDING), Image.Resampling.LANCZOS)
    x = (TARGET[0] - foreground.width) // 2
    y = (TARGET[1] - foreground.height) // 2
    bg.alpha_composite(foreground, (x, y))
    bg.convert("RGB").save(path, format="PNG", optimize=True, compress_level=9)
    return original.size

def main():
    files = sorted(p for p in ROOT.iterdir() if p.is_file() and is_card(p))
    if not files:
        raise SystemExit("No suit card PNGs found in public/portraits")
    changed = 0
    for path in files:
        with Image.open(path) as im:
            if im.size == TARGET:
                continue
        before = normalize(path)
        changed += 1
        print(f"{path.name}: {before[0]}x{before[1]} -> {TARGET[0]}x{TARGET[1]}")
    print(f"Checked {len(files)} card images; normalized {changed}. Target: {TARGET[0]}x{TARGET[1]}.")

if __name__ == "__main__":
    from PIL import ImageOps
    main()

# Trigger normalization workflow after it is installed.
