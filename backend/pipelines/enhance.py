"""Optional finishing steps: sharper faces and higher resolution."""
import cv2
import numpy as np
import torch

from backend.models import registry
from backend.pipelines.colour import to_lab, to_rgb

UPSCALE_LIMIT = 2048   # photos already larger than this are left alone


def faces(rgb: np.ndarray, blend: float = 0.7) -> tuple[np.ndarray, list[str], dict]:
    helper, _ = registry.get("face_detect")
    helper.clean_all()
    helper.read_image(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
    side = min(rgb.shape[:2])
    helper.get_face_landmarks_5(resize=640 if side > 640 else None, eye_dist_threshold=5)
    helper.align_warp_face()
    found = len(helper.cropped_faces)
    if not found:
        return rgb, [], {"faces": 0}
    model, device = registry.get("gfpgan")
    for crop in helper.cropped_faces:
        x = torch.from_numpy(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)).permute(2, 0, 1)[None].float().to(device) / 255
        with torch.inference_mode():
            out = model.model(x * 2 - 1)
        out = out[0] if isinstance(out, (tuple, list)) else out
        out = ((out[0].clamp(-1, 1) + 1) * 127.5).permute(1, 2, 0).cpu().numpy().round().astype(np.uint8)
        helper.add_restored_face(cv2.cvtColor(out, cv2.COLOR_RGB2BGR))
    helper.get_inverse_affine(None)
    pasted = cv2.cvtColor(helper.paste_faces_to_input_image().astype(np.uint8), cv2.COLOR_BGR2RGB)
    # Take only detail (lightness) from the AI face, so skin keeps the restored colour.
    lab, new = to_lab(rgb), to_lab(pasted)
    lab[..., 0] = lab[..., 0] * (1 - blend) + new[..., 0] * blend
    return to_rgb(lab), [], {"faces": found}


def upscale(rgb: np.ndarray, tile: int = 384, pad: int = 16) -> tuple[np.ndarray, list[str], dict]:
    h, w = rgb.shape[:2]
    if max(h, w) > UPSCALE_LIMIT:
        return rgb, [f"Not enlarged: the photo is already {w} x {h}."], {}
    model, device = registry.get("upscale")
    out = np.zeros((h * 2, w * 2, 3), np.uint8)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            y0, x0 = max(y - pad, 0), max(x - pad, 0)
            y1, x1 = min(y + tile, h), min(x + tile, w)
            part = rgb[y0:min(y1 + pad, h), x0:min(x1 + pad, w)]
            t = torch.from_numpy(np.ascontiguousarray(part)).permute(2, 0, 1)[None].float().to(device) / 255
            with torch.inference_mode():
                r = model(t)[0].clamp(0, 1).permute(1, 2, 0).cpu().numpy()
            r = r[(y - y0) * 2:(y1 - y0) * 2, (x - x0) * 2:(x1 - x0) * 2]
            out[y * 2:y1 * 2, x * 2:x1 * 2] = (r * 255).round()
    return out, [], {"size": f"{w * 2} x {h * 2}"}
