"""Every model file the app uses, in one place."""
from dataclasses import dataclass

from backend.config import WEIGHTS_DIR


@dataclass(frozen=True)
class ModelFile:
    key: str
    label: str
    purpose: str
    filename: str
    size: int
    url: str
    member: str = ""   # set when the file sits inside a large zip; only that part is downloaded

    @property
    def path(self):
        return WEIGHTS_DIR / self.filename

    @property
    def present(self) -> bool:
        return self.path.exists() and self.path.stat().st_size == self.size


_GH = "https://github.com"
CATALOG = [
    ModelFile("cracks", "Scratch detector", "Finds cracks", "scratch-detector.pt", 451663663,
              f"{_GH}/microsoft/Bringing-Old-Photos-Back-to-Life/releases/download/v1.0/global_checkpoints.zip",
              member="checkpoints/detection/FT_Epoch_latest.pt"),
    ModelFile("lama", "LaMa", "Fills in cracks", "big-lama.pt", 205803670,
              f"{_GH}/enesmsahin/simple-lama-inpainting/releases/download/v0.1.0/big-lama.pt"),
    ModelFile("colour", "SIGGRAPH17", "Restores colour from faded shades", "siggraph17-df00044c.pth", 136787426,
              "https://colorizers.s3.us-east-2.amazonaws.com/siggraph17-df00044c.pth"),
    ModelFile("gfpgan", "GFPGAN v1.3", "Sharpens faces", "GFPGANv1.3.pth", 348632874,
              f"{_GH}/TencentARC/GFPGAN/releases/download/v1.3.0/GFPGANv1.3.pth"),
    ModelFile("face_detect", "RetinaFace", "Finds faces", "detection_Resnet50_Final.pth", 109497761,
              f"{_GH}/xinntao/facexlib/releases/download/v0.1.0/detection_Resnet50_Final.pth"),
    ModelFile("face_parse", "ParseNet", "Blends repaired faces", "parsing_parsenet.pth", 85331193,
              f"{_GH}/xinntao/facexlib/releases/download/v0.2.2/parsing_parsenet.pth"),
    ModelFile("upscale", "Real-ESRGAN x2", "Doubles the resolution", "RealESRGAN_x2plus.pth", 67061725,
              f"{_GH}/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth"),
]
BY_KEY = {m.key: m for m in CATALOG}
