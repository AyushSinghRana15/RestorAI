"""Loads each AI model once, on first use, and records how it is doing."""
import logging
import threading
import time

import torch

from backend.config import DEVICE_SETTING, WEIGHTS_DIR
from backend.models.catalog import BY_KEY, CATALOG

log = logging.getLogger("restorai.models")


def pick_device() -> str:
    if DEVICE_SETTING != "auto":
        return DEVICE_SETTING
    if torch.cuda.is_available():
        return "cuda"
    return "mps" if torch.backends.mps.is_available() else "cpu"


DEVICE = pick_device()


class ModelUnavailable(RuntimeError):
    pass


def _load_lama():
    # LaMa uses Fourier transforms that are only dependable on CPU or CUDA.
    device = DEVICE if DEVICE == "cuda" else "cpu"
    return torch.jit.load(str(BY_KEY["lama"].path), map_location=device).eval(), device


def _load_cracks():
    from backend.models.scratch_unet import ScratchUNet

    # Runs on the processor so that finding cracks never collides with a restoration on the graphics chip.
    device = DEVICE if DEVICE == "cuda" else "cpu"
    net = ScratchUNet()
    saved = torch.load(BY_KEY["cracks"].path, map_location="cpu", weights_only=True)["model_state"]
    net.load_state_dict({name.removeprefix("module."): value for name, value in saved.items()})
    return net.eval().to(device), device


def _load_colour():
    from backend.models.siggraph17 import Siggraph17

    net = Siggraph17()
    net.load_state_dict(torch.load(BY_KEY["colour"].path, map_location="cpu", weights_only=True))
    return net.eval().to(DEVICE), DEVICE


def _load_spandrel(key):
    from spandrel import ModelLoader

    return ModelLoader(device=DEVICE).load_from_file(BY_KEY[key].path).eval(), DEVICE


def _load_faces():
    from facexlib.utils.face_restoration_helper import FaceRestoreHelper

    helper = FaceRestoreHelper(1, face_size=512, use_parse=True, device=torch.device("cpu"),
                               model_rootpath=str(WEIGHTS_DIR))
    return helper, "cpu"


_LOADERS = {
    "cracks": (_load_cracks, ["cracks"]),
    "lama": (_load_lama, ["lama"]),
    "colour": (_load_colour, ["colour"]),
    "gfpgan": (lambda: _load_spandrel("gfpgan"), ["gfpgan"]),
    "face_detect": (_load_faces, ["face_detect", "face_parse"]),
    "upscale": (lambda: _load_spandrel("upscale"), ["upscale"]),
}

_lock = threading.RLock()
_loaded: dict = {}
_info: dict = {m.key: {"load_seconds": None, "device": None, "error": None, "uses": 0} for m in CATALOG}


def get(key: str):
    """Return (model, device). Raises ModelUnavailable with a readable reason."""
    with _lock:
        loader, files = _LOADERS[key]
        if key not in _loaded:
            missing = [BY_KEY[f].filename for f in files if not BY_KEY[f].present]
            if missing:
                message = f"Model file missing: {', '.join(missing)}. Run scripts/download_models.py"
                for f in files:
                    _info[f]["error"] = message
                raise ModelUnavailable(message)
            start = time.perf_counter()
            try:
                _loaded[key] = loader()
            except Exception as exc:
                for f in files:
                    _info[f]["error"] = f"Could not load: {exc}"
                raise ModelUnavailable(f"{BY_KEY[key].label} could not load: {exc}") from exc
            seconds = round(time.perf_counter() - start, 2)
            for f in files:
                _info[f].update(load_seconds=seconds, device=_loaded[key][1], error=None)
            log.info("%s loaded on %s in %.2fs", BY_KEY[key].label, _loaded[key][1], seconds)
        for f in files:
            _info[f]["uses"] += 1
        return _loaded[key]


def status() -> list[dict]:
    rows = []
    for m in CATALOG:
        info = _info[m.key]
        if not m.present:
            state = "missing"
        elif info["error"]:
            state = "error"
        else:
            state = "loaded" if info["device"] else "ready"
        rows.append({"key": m.key, "label": m.label, "purpose": m.purpose, "file": m.filename,
                     "size": m.size, "state": state, **info})
    return rows
