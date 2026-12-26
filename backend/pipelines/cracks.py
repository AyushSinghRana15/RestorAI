"""Find cracks and scratches, then fill them in."""
import logging

import cv2
import numpy as np
import torch

from backend.models import registry

log = logging.getLogger("restorai.cracks")

REPAIR_SIDE = 1280   # LaMa runs at up to this size; only damaged pixels are pasted back


def _scratch_score(gray: np.ndarray, short_side: int) -> np.ndarray:
    """How much each pixel looks like a pale scratch, 0 to 1."""
    model, device = registry.get("cracks")
    h, w = gray.shape
    scale = short_side / min(h, w)
    size = tuple(max(32, round(v * scale / 16) * 16) for v in (w, h))
    small = cv2.resize(gray, size, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)
    x = torch.from_numpy(small).float()[None, None].to(device) / 127.5 - 1
    with torch.inference_mode():
        score = torch.sigmoid(model(x))[0, 0].cpu().numpy()
    return cv2.resize(score, (w, h), interpolation=cv2.INTER_LINEAR)


def detect(rgb: np.ndarray, sensitivity: int = 40) -> np.ndarray:
    """Return a 0/255 mask of likely damage. Higher sensitivity marks more."""
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    limit = float(np.interp(sensitivity, (0, 40, 100), (0.95, 0.6, 0.15)))
    try:
        # The larger view finds hairlines, the smaller one finds wide cracks.
        pale = np.maximum(_scratch_score(gray, 256), _scratch_score(gray, 144))
        # The network only learned pale scratches. In a negative, dark cracks turn pale. This view
        # makes more mistakes, so it has to be surer.
        dark = _scratch_score(255 - gray, 144)
    except registry.ModelUnavailable as exc:
        log.warning("Used the basic crack finder. %s", exc)
        return detect_with_rules(rgb, sensitivity)
    return ((pale > limit) | (dark > limit + (1 - limit) * 0.625)).astype(np.uint8) * 255


def detect_with_rules(rgb: np.ndarray, sensitivity: int = 40) -> np.ndarray:
    """Backup for when the crack model is missing. It makes many more mistakes.

    Cracks are thin lines that differ sharply from what is around them, are long for
    their width, sit in otherwise smooth areas, and show bare paper (pale and colourless) or
    deep shadow (nearly black). Each step below checks one of those.
    """
    h, w = rgb.shape[:2]
    scale = min(1.0, 1400 / max(h, w))
    small = cv2.resize(rgb, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) if scale < 1 else rgb
    gray = cv2.cvtColor(small, cv2.COLOR_RGB2GRAY)
    side = max(gray.shape)

    size = max(7, round(side * 0.011)) | 1
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))
    smooth = cv2.GaussianBlur(gray, (3, 3), 0)
    contrast = 62 - 0.48 * float(np.clip(sensitivity, 0, 100))   # 62 (strict) to 14 (loose)

    # Bare paper is pale in every colour channel; a dark crack is dark in every channel.
    ease = float(np.clip(sensitivity, 0, 100)) / 100
    low, high = np.percentile(gray, (1, 99))
    span = max(high - low, 40)
    blurred = cv2.GaussianBlur(small, (3, 3), 0)
    pale = blurred.min(axis=2) > low + span * (0.80 - 0.45 * ease)
    dark = blurred.max(axis=2) < low + span * (0.12 + 0.40 * ease)

    mask = np.zeros_like(gray)
    for op, extreme in ((cv2.MORPH_BLACKHAT, dark), (cv2.MORPH_TOPHAT, pale)):
        response = cv2.morphologyEx(smooth, op, kernel).astype(np.float32)
        # Busy texture (hair, leaves) responds everywhere, so demand more contrast there.
        texture = cv2.GaussianBlur(response, (0, 0), side * 0.03)
        limit = np.maximum(contrast, texture * 3.2)
        strong = ((response > limit) & extreme).astype(np.uint8)
        weak = (response > limit * 0.5).astype(np.uint8)

        count, labels, stats, _ = cv2.connectedComponentsWithStats(weak, connectivity=8)
        has_strong = np.zeros(count, bool)
        has_strong[np.unique(labels[strong > 0])] = True
        length = np.hypot(stats[:, cv2.CC_STAT_WIDTH], stats[:, cv2.CC_STAT_HEIGHT])
        width = stats[:, cv2.CC_STAT_AREA] / np.maximum(length, 1)
        keep = has_strong & (length > side * 0.05) & (length > width * 4)
        # Most of a real crack looks like paper or shadow, not just one glint on it.
        extreme_share = np.bincount(labels.ravel(), weights=(strong > 0).ravel(), minlength=count)
        keep &= extreme_share > stats[:, cv2.CC_STAT_AREA] * 0.22
        keep[0] = False
        mask |= keep[labels].astype(np.uint8)

    grow = max(3, round(side * 0.004)) | 1
    mask = cv2.dilate(mask * 255, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow, grow)))
    return mask if scale == 1 else cv2.resize(mask, (w, h), interpolation=cv2.INTER_NEAREST)


def _lama(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    model, device = registry.get("lama")
    h, w = rgb.shape[:2]
    pad = ((0, -h % 8), (0, -w % 8))
    image = np.pad(rgb, (*pad, (0, 0)), mode="symmetric")
    hole = np.pad(mask, pad, mode="symmetric")
    x = torch.from_numpy(image).permute(2, 0, 1)[None].float().to(device) / 255
    m = (torch.from_numpy(hole)[None, None].to(device) > 0).float()
    with torch.inference_mode():
        out = model(x, m)[0].permute(1, 2, 0).clamp(0, 1).cpu().numpy()
    return (out[:h, :w] * 255).round().astype(np.uint8)


def repair(rgb: np.ndarray, mask: np.ndarray) -> tuple[np.ndarray, list[str]]:
    """Fill the masked pixels plus a thin margin. Everything else keeps its original value."""
    if not mask.any():
        return rgb, []
    h, w = rgb.shape[:2]
    # Scanning and JPEG leave a faint halo beside each crack. If it stays visible, the AI
    # copies it into the repair as a dark line, so the margin has to cover it.
    margin = max(5, round(max(h, w) * 0.0125)) | 1
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (margin, margin)))
    scale = min(1.0, REPAIR_SIDE / max(h, w))
    warnings = []
    try:
        if scale < 1:
            size = (round(w * scale), round(h * scale))
            small = cv2.resize(rgb, size, interpolation=cv2.INTER_AREA)
            small_mask = (cv2.resize(mask, size, interpolation=cv2.INTER_AREA) > 0).astype(np.uint8) * 255
            filled = cv2.resize(_lama(small, small_mask), (w, h), interpolation=cv2.INTER_CUBIC)
        else:
            filled = _lama(rgb, mask)
    except registry.ModelUnavailable as exc:
        warnings.append(f"Used the basic crack filler instead of LaMa. {exc}")
        filled = cv2.inpaint(rgb, mask, 5, cv2.INPAINT_TELEA)

    alpha = np.maximum(cv2.GaussianBlur(mask, (5, 5), 0), mask).astype(np.float32)[..., None] / 255
    alpha[cv2.dilate(mask, np.ones((5, 5), np.uint8)) == 0] = 0
    return (rgb * (1 - alpha) + filled * alpha).round().astype(np.uint8), warnings
