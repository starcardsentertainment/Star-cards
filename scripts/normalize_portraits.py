from io import BytesIO
from pathlib import Path
import subprocess

from PIL import Image

ROOT = Path("public/portraits")
TARGET = (1170, 1290)
# Read the untouched artwork from the commit before the first normalization.
# This prevents reprocessing the previously padded images.
SOURCE_REF = "595edfc4b6dbfffa2fde7b91f0a4a5a9f3f09da9"
SUITS = ("diamond", "heart", "club", "spade")


def is_card(path):
    name = path.name.lower()
    return name.endswith(".png") and any(name.endswith(f"-{suit}.png") for suit in SUITS)


def normalize(path):
    original_bytes = subprocess.check_output(
        ["git", "show", f"{SOURCE_REF}:{path.as_posix()}"]
    )
    with Image.open(BytesIO(original_bytes)) as source:
        original = source.convert("RGB")
    # Use the full, original artwork and map it to one exact card frame.
    # Resizing (rather than contain/letterbox) makes the visible card borders
    # occupy the same dimensions in every suit; no artwork or stats are cropped.
    standardized = original.resize(TARGET, Image.Resampling.LANCZOS)
    standardized.save(path, format="PNG", optimize=True, compress_level=6)
    return original.size


def main():
    files = sorted(p for p in ROOT.iterdir() if p.is_file() and is_card(p))
    if len(files) != 52:
        raise SystemExit(f"Expected 52 suit card PNGs, found {len(files)}")
    for path in files:
        before = normalize(path)
        print(f"{path.name}: original {before[0]}x{before[1]} -> {TARGET[0]}x{TARGET[1]}")
    print(f"Checked and standardized all {len(files)} card images to {TARGET[0]}x{TARGET[1]}.")


if __name__ == "__main__":
    main()
