"""Download the AI model files RestorAI needs into ./weights (about 1.4 GB).

Run:  python scripts/download_models.py
Files that are already complete are skipped, so it is safe to run again.
"""
import io
import shutil
import sys
import time
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.models.catalog import CATALOG, WEIGHTS_DIR  # noqa: E402


class RemoteFile(io.RawIOBase):
    """Reads parts of a file on a website, so one item can be taken out of a huge zip."""

    def __init__(self, url):
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60) as response:
            self.url, self.size, self.at = response.url, int(response.headers["Content-Length"]), 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.at

    def seek(self, offset, whence=0):
        self.at = (0, self.at, self.size)[whence] + offset
        return self.at

    def readinto(self, buffer):
        if self.at >= self.size:
            return 0
        end = min(self.size, self.at + len(buffer)) - 1
        request = urllib.request.Request(self.url, headers={"Range": f"bytes={self.at}-{end}"})
        with urllib.request.urlopen(request, timeout=60) as response:
            if response.status != 206:
                raise OSError("the website does not support partial downloads")
            data = response.read()
        buffer[:len(data)] = data
        self.at += len(data)
        return len(data)


def open_source(item):
    if not item.member:
        return urllib.request.urlopen(item.url, timeout=60)
    # zipfile also checks that the extracted file is undamaged.
    return zipfile.ZipFile(io.BufferedReader(RemoteFile(item.url), 8 << 20)).open(item.member)


def fetch(item) -> str:
    dest = WEIGHTS_DIR / item.filename
    if dest.exists() and dest.stat().st_size == item.size:
        return f"ok       {item.filename} (already downloaded)"
    partial = dest.with_suffix(dest.suffix + ".part")
    for attempt in range(1, 5):
        try:
            with open_source(item) as source, open(partial, "wb") as out:
                shutil.copyfileobj(source, out, 1 << 20)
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
