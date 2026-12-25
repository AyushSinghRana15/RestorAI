"""Collects logs, request timings and machine health while the app runs."""
import contextvars
import logging
import shutil
import threading
import time

import psutil

from backend.config import DATA_DIR, SAMPLE_SECONDS
from backend.monitoring import store

current_job: contextvars.ContextVar[str | None] = contextvars.ContextVar("current_job", default=None)
STARTED = time.time()


class StoreHandler(logging.Handler):
    def emit(self, record):
        try:
            message = record.getMessage()
            if record.exc_info:
                message += "\n" + logging.Formatter().formatException(record.exc_info)
            store.insert("logs", ts=record.created, level=record.levelname, source=record.name,
                         message=message[:8000], job_id=current_job.get())
        except Exception:
            self.handleError(record)


def setup_logging() -> None:
    logger = logging.getLogger("restorai")
    if logger.handlers:
        return
    logger.setLevel(logging.INFO)
    logger.propagate = False
    console = logging.StreamHandler()
    console.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    logger.addHandler(console)
    logger.addHandler(StoreHandler())


class RequestTimer:
    """Times every API request, except the admin dashboard's own polling."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith("/api") or scope["path"].startswith("/api/admin"):
            return await self.app(scope, receive, send)
        start, code = time.perf_counter(), 500

        async def capture(message):
            nonlocal code
            if message["type"] == "http.response.start":
                code = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, capture)
        except Exception:
            logging.getLogger("restorai.api").exception("%s %s crashed", scope["method"], self.route(scope))
            raise
        finally:
            store.insert("requests", ts=time.time(), method=scope["method"], route=self.route(scope),
                         status=code, ms=round((time.perf_counter() - start) * 1000, 1))

    @staticmethod
    def route(scope) -> str:
        """The path pattern, e.g. /api/jobs/{job_id}, so photo ids are not recorded."""
        path = scope["path"]
        for name, value in (scope.get("path_params") or {}).items():
            if name != "name":
                path = path.replace(str(value), "{" + name + "}")
        return path if scope.get("route") or scope.get("path_params") else "(unknown path)"


def gpu_mb() -> float:
    import torch

    if torch.cuda.is_available():
        return torch.cuda.memory_allocated() / 1e6
    if torch.backends.mps.is_available():
        return torch.mps.driver_allocated_memory() / 1e6
    return 0.0


def sample(waiting: int) -> dict:
    return {"ts": time.time(), "cpu": psutil.cpu_percent(), "memory": psutil.virtual_memory().percent,
            "app_mb": round(psutil.Process().memory_info().rss / 1e6), "gpu_mb": round(gpu_mb()),
            "disk_free_gb": round(shutil.disk_usage(DATA_DIR).free / 1e9, 1), "waiting": waiting}


def start_sampler(waiting) -> threading.Event:
    stop = threading.Event()

    def loop():
        psutil.cpu_percent()
        ticks = 0
        while not stop.wait(1 if ticks == 0 else SAMPLE_SECONDS):
            try:
                store.insert("samples", **sample(waiting()))
                if ticks % 360 == 0:
                    store.prune()
            except Exception:
                logging.getLogger("restorai.monitor").exception("Could not record machine health")
            ticks += 1

    threading.Thread(target=loop, daemon=True, name="sampler").start()
    return stop
