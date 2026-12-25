import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
load_dotenv(ROOT_DIR / ".env")

DATA_DIR = Path(os.getenv("RESTORAI_DATA_DIR", BASE_DIR / "data"))
JOBS_DIR = DATA_DIR / "jobs"
DB_PATH = DATA_DIR / "restorai.db"
WEIGHTS_DIR = Path(os.getenv("RESTORAI_WEIGHTS_DIR", ROOT_DIR / "weights"))
JOBS_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_FILE_SIZE = 20 * 1024 * 1024
MAX_PIXELS = 60_000_000          # refuse "decompression bombs"
MAX_SIDE = 2400                  # larger photos are scaled down to this
MAX_WAITING_JOBS = int(os.getenv("RESTORAI_MAX_QUEUE", "20"))

HOST = os.getenv("RESTORAI_HOST", "127.0.0.1")
PORT = int(os.getenv("RESTORAI_PORT", "8000"))
CORS_ORIGINS = [o for o in os.getenv("RESTORAI_CORS_ORIGINS", "http://localhost:3000").split(",") if o]

DEVICE_SETTING = os.getenv("RESTORAI_DEVICE", "auto")   # auto, cpu, mps or cuda
TELEMETRY_DAYS = int(os.getenv("RESTORAI_TELEMETRY_DAYS", "14"))
SAMPLE_SECONDS = int(os.getenv("RESTORAI_SAMPLE_SECONDS", "10"))
