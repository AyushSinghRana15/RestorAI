"""Reading, checking and saving photos."""
import io
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from backend.config import JOBS_DIR, MAX_PIXELS, MAX_SIDE

NAMES = ("original", "mask", "repaired", "coloured", "final")


def path(job_id: str, name: str) -> Path:
    return JOBS_DIR / job_id / f"{name}.png"


def decode(data: bytes) -> np.ndarray:
    """Turn uploaded bytes into an RGB array, upright and no larger than MAX_SIDE."""
    try:
        with Image.open(io.BytesIO(data), formats=("JPEG", "PNG", "WEBP")) as img:
            if img.width * img.height > MAX_PIXELS:
                raise ValueError("This photo has too many pixels. The limit is 60 megapixels.")
            if min(img.size) < 32:
                raise ValueError("This photo is too small. Each side must be at least 32 pixels.")
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGBA")
                img = Image.alpha_composite(Image.new("RGBA", img.size, "white"), img)
            img = img.convert("RGB")
            img.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
            return np.array(img)
    except ValueError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("This file could not be read as a photo.") from exc


def load(job_id: str, name: str) -> np.ndarray:
    with Image.open(path(job_id, name)) as img:
        return np.array(img)


def save(job_id: str, name: str, pixels: np.ndarray) -> None:
    dest = path(job_id, name)
    dest.parent.mkdir(parents=True, exist_ok=True)
    partial = dest.with_suffix(".tmp")
    Image.fromarray(pixels).save(partial, format="PNG", compress_level=3)
    partial.replace(dest)   # readers never see a half-written file


def decode_mask(data: bytes, shape: tuple[int, int]) -> np.ndarray:
    try:
        with Image.open(io.BytesIO(data), formats=("PNG",)) as img:
            if img.size != (shape[1], shape[0]):
                raise ValueError("The crack mask must be the same size as the photo.")
            return (np.array(img.convert("L")) > 127).astype(np.uint8) * 255
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValueError("The crack mask could not be read.") from exc
