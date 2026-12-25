"""Download the AI model files RestorAI needs into ./weights (about 950 MB).

Run:  python scripts/download_models.py
Files that are already complete are skipped, so it is safe to run again.
"""
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.models.catalog import CATALOG, WEIGHTS_DIR  # noqa: E402


def fetch(item) -> str:
    dest = WEIGHTS_DIR / item.filename
    if dest.exists() and dest.stat().st_size == item.size:
        return f"ok       {item.filename} (already downloaded)"
    partial = dest.with_suffix(dest.suffix + ".part")
    for attempt in range(1, 5):
        try:
            with urllib.request.urlopen(item.url, timeout=60) as response, open(partial, "wb") as out:
                while chunk := response.read(1 << 20):
                    out.write(chunk)
            break
        except OSError:   # dropped connection: wait a little, then start this file again
            if attempt == 4:
                raise
            time.sleep(attempt * 3)
    if partial.stat().st_size != item.size:
        raise RuntimeError(f"{item.filename}: incomplete download, please run again")
    partial.replace(dest)
    return f"saved    {item.filename} ({item.size / 1e6:.0f} MB)"


def main() -> int:
    WEIGHTS_DIR.mkdir(exist_ok=True)
    failed = 0
    with ThreadPoolExecutor(max_workers=3) as pool:
        for item, future in [(i, pool.submit(fetch, i)) for i in CATALOG]:
            try:
                print(future.result(), flush=True)
            except Exception as exc:
                failed += 1
                print(f"FAILED   {item.filename}: {exc}", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
