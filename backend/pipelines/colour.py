"""Bring colour back, using whatever faded colour the photo still has."""
import cv2
import numpy as np
import torch

from backend.models import registry

MODES = ("auto", "faithful", "ai")
NET_SIDE = 256


def to_lab(rgb: np.ndarray) -> np.ndarray:
    return cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)   # L 0..100, ab about -110..110


def to_rgb(lab: np.ndarray) -> np.ndarray:
    return (np.clip(cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2RGB), 0, 1) * 255).round().astype(np.uint8)


def surviving_colour(rgb: np.ndarray) -> float:
    """How much real colour is left. A plain grey or evenly sepia photo scores near 0."""
    lab = to_lab(cv2.resize(rgb, (128, 128), interpolation=cv2.INTER_AREA)).reshape(-1, 3)
    # Sepia is one tint that follows lightness. Fit that tint, then measure what it can't explain.
    light = lab[:, 0] / 100
    fit = np.stack([np.ones_like(light), light, light**2], axis=1)
    coef, *_ = np.linalg.lstsq(fit, lab[:, 1:], rcond=None)
    return float(np.sqrt(((lab[:, 1:] - fit @ coef) ** 2).sum(1).mean()))


def is_monochrome(rgb: np.ndarray, left: float) -> bool:
    """True if the photo never had colour, or has none left worth keeping."""
    if left < 0.9:
        return True
    # A tintype's uneven brown varnish can pass for faint colour. The plate is dark all over: no
    # bright whites, but blacks still deep. A faded colour print is the reverse, with pale blacks.
    black, white = np.percentile(rgb.mean(axis=2), (1, 95))
    return bool(left < 2.6 and black < 60 and white < 150)


def unfade(rgb: np.ndarray, strength: float) -> np.ndarray:
    """Undo fading. Aged paper lifts the blacks, dulls the whites and tints both.

    Stretching each colour channel back to its full range fixes all three. How much of the
    tint is removed depends on how faded the photo is, so a healthy sunset keeps its glow.
    """
    x = rgb.astype(np.float32)
    low, high = np.percentile(x.reshape(-1, 3), (0.5, 99.5), axis=0)
    fadedness = float(np.clip((low.mean() + 255 - high.mean()) / 90, 0.2, 1))
    low = fadedness * low + (1 - fadedness) * low.min()
    high = fadedness * high + (1 - fadedness) * high.max()
    stretched = np.clip((x - low) / np.maximum(high - low, 40) * 245 + 5, 0, 255)
    amount = max(strength, fadedness)
    return (x * (1 - amount) + stretched * amount).round().astype(np.uint8)


def _predict(light: np.ndarray, hints: np.ndarray, known: np.ndarray) -> np.ndarray:
    model, device = registry.get("colour")
    size = (NET_SIDE, NET_SIDE)
    small_l = cv2.resize(light, size, interpolation=cv2.INTER_AREA)
    small_ab = cv2.resize(hints, size, interpolation=cv2.INTER_AREA)
    small_known = cv2.resize(known, size, interpolation=cv2.INTER_AREA)
    # The network was trained on scattered hint points, so give it a grid of them.
    points = np.zeros(size, np.float32)
    points[4::8, 4::8] = 1
    points *= small_known > 0.6
    tensor = lambda a: torch.from_numpy(np.ascontiguousarray(a)).float().to(device)  # noqa: E731
    with torch.inference_mode():
        out = model(tensor(small_l)[None, None], tensor((small_ab * points[..., None]).transpose(2, 0, 1))[None],
                    tensor(points)[None, None])[0].cpu().numpy().transpose(1, 2, 0)
    return cv2.resize(out, (light.shape[1], light.shape[0]), interpolation=cv2.INTER_CUBIC)


def _bridge(ab: np.ndarray, repaired: np.ndarray) -> np.ndarray:
    """Take colour for repaired cracks from either side, so their outline doesn't show up later."""
    side = max(ab.shape[:2])
    size = max(5, round(side * 0.012)) | 1
    hole = cv2.dilate((repaired > 0).astype(np.float32), np.ones((size, size)))
    good = 1 - hole
    sigma = side * 0.012
    weight = cv2.GaussianBlur(good, (0, 0), sigma)[..., None]
    around = cv2.GaussianBlur(ab * good[..., None], (0, 0), sigma) / np.maximum(weight, 1e-3)
    blend = cv2.GaussianBlur(hole, (0, 0), side * 0.003)[..., None] * np.clip(weight * 20, 0, 1)
    return ab * (1 - blend) + around * blend


def restore(rgb: np.ndarray, mode: str = "auto", strength: float = 0.8,
            repaired: np.ndarray | None = None) -> tuple[np.ndarray, list[str], dict]:
    """auto: keep surviving colour, let AI fill the rest. faithful: no AI. ai: ignore old colour.

    `repaired` is the crack mask, when cracks were filled in before this step."""
    left = surviving_colour(rgb)
    mono = is_monochrome(rgb, left)
    base = unfade(rgb, strength)
    lab = to_lab(base)
    info = {"surviving_colour": round(left, 1), "black_and_white": mono}
    warnings = []

    if mono or mode == "ai":
        own = np.zeros_like(lab[..., 1:])
        hinted = known = np.zeros(lab.shape[:2], np.float32)
    else:
        own = cv2.GaussianBlur(lab[..., 1:], (0, 0), max(rgb.shape[:2]) * 0.002)   # calm colour noise first
        if repaired is not None and repaired.any():
            own = _bridge(own, repaired)
        chroma = np.hypot(own[..., 0], own[..., 1])
        gain = float(np.clip(38 / max(np.percentile(chroma, 95), 1), 1, 3))
        own = own * (1 + (gain - 1) * strength)
        soft = cv2.GaussianBlur(np.hypot(own[..., 0], own[..., 1]), (0, 0), max(rgb.shape[:2]) * 0.004)
        known = np.clip((soft - 5) / 9, 0, 1)
        known = known * known * (3 - 2 * known)
        info["colour_kept_percent"] = round(float(known.mean()) * 100)
        # Grey areas in a photo that still has colour are usually truly grey, so AI only nudges them.
        hinted, known = known, 0.6 + 0.4 * known

    if mode == "faithful":
        if mono:
            warnings.append("This photo has no colour left to restore, so it stays black and white.")
        ab = own
    else:
        try:
            guess = _predict(lab[..., 0], own, hinted) * (0.6 + 0.5 * strength)
            ab = own * known[..., None] + guess * (1 - known[..., None])
            if mono:
                warnings.append("This photo has no colour left, so all of its colours are AI guesses.")
        except registry.ModelUnavailable as exc:
            warnings.append(f"Only the existing colour was strengthened. {exc}")
            ab = own
    return to_rgb(np.dstack([lab[..., 0], ab])), warnings, info
