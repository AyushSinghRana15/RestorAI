"""Runs restorations one at a time in the background, recording every step."""
import logging
import queue
import threading
import time

import numpy as np

from backend.models.registry import ModelUnavailable
from backend.monitoring import store
from backend.monitoring.collect import current_job
from backend.pipelines import colour, cracks, enhance, images

log = logging.getLogger("restorai.worker")
_queue: queue.Queue[str | None] = queue.Queue()


def waiting() -> int:
    return store.query("SELECT COUNT(*) n FROM jobs WHERE status='queued'")[0]["n"]


def submit(job_id: str, options: dict) -> None:
    store.update_job(job_id, status="queued", stage=None, progress=0, options=options, warnings=[], details={},
                     error=None, queued=time.time(), started=None, finished=None)
    _queue.put(job_id)


def record(job_id: str, name: str, work):
    """Run one step and store how long it took and whether it worked."""
    started, clock, status, detail = time.time(), time.perf_counter(), "ok", ""
    try:
        return work()
    except Exception as exc:
        status, detail = "failed", str(exc)[:500]
        raise
    finally:
        store.insert("spans", job_id=job_id, name=name, started=started,
                     ms=round((time.perf_counter() - clock) * 1000, 1), status=status, detail=detail)


def _process(job_id: str, options: dict) -> tuple[list[str], dict]:
    rgb = images.load(job_id, "original")
    mask, warnings, details = None, [], {}
    steps = [s for s in ("repair", "colour", "faces", "upscale") if options.get(s)]

    for number, step in enumerate(steps):
        store.update_job(job_id, stage=step, progress=round(100 * number / len(steps)))
        if step == "repair":
            mask = images.load(job_id, "mask")
            rgb, notes = record(job_id, step, lambda: cracks.repair(rgb, mask))
            images.save(job_id, "repaired", rgb)
        elif step == "colour":
            rgb, notes, info = record(job_id, step, lambda: colour.restore(
                rgb, options["colour_mode"], options["colour_strength"] / 100, mask))
            details.update(info)
            images.save(job_id, "coloured", rgb)
        else:   # optional finishing steps: a problem here must not lose the restored photo
            try:
                rgb, notes, info = record(job_id, step, lambda: getattr(enhance, step)(rgb))
                details.update(info)
            except (ModelUnavailable, RuntimeError) as exc:
                log.exception("Optional step '%s' was skipped", step)
                label = "Face sharpening" if step == "faces" else "Enlarging"
                notes = [f"{label} was skipped. {exc if isinstance(exc, ModelUnavailable) else 'It ran into a problem.'}"]
        for note in notes:
            log.warning(note)
        warnings += notes
    images.save(job_id, "final", np.ascontiguousarray(rgb))
    return warnings, details


def _run(job_id: str) -> None:
    job = store.job(job_id)
    if not job or job["status"] != "queued":
        return   # deleted while waiting
    token = current_job.set(job_id)
    started = time.time()
    store.update_job(job_id, status="running", started=started)
    try:
        for name in ("repaired", "coloured", "final"):
            images.path(job_id, name).unlink(missing_ok=True)
        warnings, details = _process(job_id, job["options"])
        store.update_job(job_id, status="done", stage=None, progress=100, warnings=warnings, details=details,
                         finished=time.time())
        log.info("Restoration finished in %.1fs", time.time() - started)
    except Exception as exc:
        log.exception("Restoration failed")
        store.update_job(job_id, status="failed", error=str(exc)[:500] or type(exc).__name__, finished=time.time())
    finally:
        current_job.reset(token)


def start() -> threading.Thread:
    for job in store.jobs("WHERE status='running'"):
        store.update_job(job["id"], status="failed", error="The server stopped during this restoration.",
                         finished=time.time())
    for job in store.jobs("WHERE status='queued' ORDER BY queued"):
        _queue.put(job["id"])

    def loop():
        while (job_id := _queue.get()) is not None:
            try:
                _run(job_id)
            except Exception:
                log.exception("Worker error")

    thread = threading.Thread(target=loop, daemon=True, name="worker")
    thread.start()
    return thread


def stop() -> None:
    _queue.put(None)
