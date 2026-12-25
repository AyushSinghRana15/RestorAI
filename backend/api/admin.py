"""Private API behind the admin dashboard. Every route needs the admin token."""
import logging
import os
import platform
import secrets
import time
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query

from backend.api import routes
from backend.config import DATA_DIR
from backend.models import registry
from backend.monitoring import collect, store
from backend.pipelines import worker

log = logging.getLogger("restorai.admin")
TOKEN_FILE = DATA_DIR / "admin_token"


def load_token() -> str:
    if token := os.getenv("RESTORAI_ADMIN_TOKEN", "").strip():
        return token
    if not TOKEN_FILE.exists():
        fd = os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(secrets.token_urlsafe(24))
    return TOKEN_FILE.read_text().strip()


_failures: list[float] = []


def require_admin(authorization: str = Header("")):
    now = time.time()
    _failures[:] = [t for t in _failures if now - t < 60]
    given = authorization.removeprefix("Bearer ").strip()
    if secrets.compare_digest(given.encode(), load_token().encode()):
        return
    if len(_failures) >= 20:
        raise HTTPException(429, "Too many wrong tokens. Wait a minute and try again.")
    _failures.append(now)
    if given:
        log.warning("Admin sign-in refused: wrong token")
    raise HTTPException(401, "That admin token is not correct.")


router = APIRouter(dependencies=[Depends(require_admin)])
Hours = Query(24, ge=1, le=24 * 14)


def percentile(values: list[float], p: float):
    if not values:
        return None
    ordered = sorted(values)
    return round(ordered[min(len(ordered) - 1, int(p * len(ordered)))], 1)


def alerts(now: float) -> list[dict]:
    out = []

    def add(level, title, detail):
        out.append({"level": level, "title": title, "detail": detail})

    for m in registry.status():
        if m["state"] in ("missing", "error"):
            add("critical", f"{m['label']} is not available", m["error"] or "Run scripts/download_models.py to get it.")
    recent = store.query("SELECT status FROM jobs WHERE finished>? AND status IN ('done','failed')", (now - 3600,))
    failed = sum(r["status"] == "failed" for r in recent)
    if failed and failed / len(recent) >= 0.2:
        add("critical", f"{failed} of {len(recent)} restorations failed in the last hour", "Open Logs to see why.")
    errors = store.query("SELECT COUNT(*) n FROM requests WHERE ts>? AND status>=500", (now - 3600,))[0]["n"]
    if errors:
        add("warning", f"{errors} server error{'s' * (errors != 1)} in the last hour", "See the request table below.")
    sample = store.query("SELECT * FROM samples ORDER BY ts DESC LIMIT 1")
    if sample:
        s = sample[0]
        if now - s["ts"] > 120:
            add("warning", "Machine readings have stopped", "The numbers on this page may be out of date.")
        if s["disk_free_gb"] < 5:
            add("critical", f"Only {s['disk_free_gb']} GB of disk space left", "Delete old jobs to free space.")
        if s["memory"] > 92:
            add("warning", f"Memory is {s['memory']:.0f}% full", "Restorations may slow down.")
    oldest = store.query("SELECT MIN(queued) q FROM jobs WHERE status='queued'")[0]["q"]
    if oldest and now - oldest > 300:
        add("warning", f"A photo has waited {round((now - oldest) / 60)} minutes", f"{worker.waiting()} in the queue.")
    return out


@router.get("/overview")
def overview(hours: int = Hours):
    now = time.time()
    since = now - hours * 3600
    buckets = 24
    width = hours * 3600 / buckets
    slot = lambda ts: min(buckets - 1, max(0, int((ts - since) / width)))  # noqa: E731

    uploads = store.query("SELECT COUNT(*) n, COALESCE(SUM(exports),0) e FROM jobs WHERE created>?", (since,))[0]
    finished = store.query(
        "SELECT status, started, finished FROM jobs WHERE finished>? AND status IN ('done','failed')", (since,))
    requests = store.query("SELECT ts, method, route, status, ms FROM requests WHERE ts>?", (since,))
    spans = store.query("SELECT name, ms, status FROM spans WHERE started>?", (since,))
    series = [{"ts": since + i * width, "done": 0, "failed": 0, "requests": 0, "errors": 0} for i in range(buckets)]
    for j in finished:
        series[slot(j["finished"])][j["status"]] += 1
    times: list[list[float]] = [[] for _ in range(buckets)]
    routes_seen: dict = {}
    for r in requests:
        point = series[slot(r["ts"])]
        point["requests"] += 1
        point["errors"] += r["status"] >= 500
        times[slot(r["ts"])].append(r["ms"])
        routes_seen.setdefault((r["method"], r["route"]), []).append(r)
    for point, values in zip(series, times):
        point["p95"] = percentile(values, 0.95)

    stages = []
    for name in ("detect", "repair", "colour", "faces", "upscale"):
        rows = [s for s in spans if s["name"] == name]
        ms = [s["ms"] for s in rows if s["status"] == "ok"]
        stages.append({"name": name, "runs": len(rows), "failed": sum(s["status"] != "ok" for s in rows),
                       "median": percentile(ms, 0.5), "p95": percentile(ms, 0.95)})
    done = [j["finished"] - j["started"] for j in finished if j["status"] == "done" and j["started"]]
    return {
        "now": now, "since": since, "bucket_seconds": width,
        "totals": {"uploads": uploads["n"], "exports": uploads["e"], "done": len(done),
                   "failed": sum(j["status"] == "failed" for j in finished), "median_seconds": percentile(done, 0.5),
                   "p95_seconds": percentile(done, 0.95), "waiting": worker.waiting(),
                   "running": store.query("SELECT COUNT(*) n FROM jobs WHERE status='running'")[0]["n"],
                   "requests": len(requests), "server_errors": sum(r["status"] >= 500 for r in requests)},
        "series": series, "stages": stages,
        "routes": sorted(({"method": m, "route": p, "count": len(v),
                           "errors": sum(r["status"] >= 400 for r in v),
                           "median": percentile([r["ms"] for r in v], 0.5),
                           "p95": percentile([r["ms"] for r in v], 0.95)}
                          for (m, p), v in routes_seen.items()), key=lambda r: -r["count"]),
        "alerts": alerts(now),
    }


@router.get("/system")
def system(hours: int = Hours):
    since = time.time() - hours * 3600
    group = max(1, hours * 3600 / 180)   # at most about 180 points per chart
    points = store.query(
        """SELECT MIN(ts) ts, ROUND(AVG(cpu),1) cpu, ROUND(AVG(memory),1) memory, ROUND(AVG(app_mb)) app_mb,
           ROUND(AVG(gpu_mb)) gpu_mb, MIN(disk_free_gb) disk_free_gb, MAX(waiting) waiting
           FROM samples WHERE ts>? GROUP BY CAST((ts-?)/? AS INTEGER) ORDER BY ts""", (since, since, group))
    latest = store.query("SELECT * FROM samples ORDER BY ts DESC LIMIT 1")
    return {"points": points, "latest": latest[0] if latest else None, "device": registry.DEVICE,
            "platform": f"{platform.system()} {platform.machine()}", "python": platform.python_version(),
            "uptime_seconds": round(time.time() - collect.STARTED)}


@router.get("/models")
def models():
    return registry.status()


@router.get("/jobs")
def jobs(hours: int = Hours, status: Literal["", "new", "queued", "running", "done", "failed"] = "",
         limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0)):
    where, args = "WHERE created>?", [time.time() - hours * 3600]
    if status:
        where += " AND status=?"
        args.append(status)
    total = store.query(f"SELECT COUNT(*) n FROM jobs {where}", args)[0]["n"]
    return {"total": total, "jobs": store.jobs(f"{where} ORDER BY created DESC LIMIT ? OFFSET ?", (*args, limit, offset))}


@router.get("/jobs/{job_id}")
def job_detail(job_id: str):
    return {"job": routes.find(job_id),
            "spans": store.query("SELECT * FROM spans WHERE job_id=? ORDER BY started", (job_id,)),
            "logs": store.query("SELECT * FROM logs WHERE job_id=? ORDER BY ts LIMIT 200", (job_id,))}


@router.post("/jobs/{job_id}/retry", status_code=202)
def retry(job_id: str):
    job = routes.idle(job_id)
    if not job["options"]:
        raise HTTPException(409, "This photo was uploaded but never restored, so there is nothing to retry.")
    worker.submit(job_id, job["options"])
    log.info("Admin restarted job %s", job_id[:8])
    return routes.find(job_id)


@router.delete("/jobs/{job_id}", status_code=204)
def remove(job_id: str):
    routes.delete(job_id)
    log.info("Admin deleted job %s", job_id[:8])


@router.get("/logs")
def logs(hours: int = Hours, level: Literal["", "INFO", "WARNING", "ERROR"] = "", q: str = Query("", max_length=100),
         limit: int = Query(200, ge=1, le=500)):
    where, args = "WHERE ts>?", [time.time() - hours * 3600]
    if level:
        where += " AND level=?"
        args.append(level)
    if q:
        where += " AND (instr(lower(message), lower(?)) OR job_id LIKE ? || '%')"
        args += [q, q]
    return store.query(f"SELECT * FROM logs {where} ORDER BY ts DESC, id DESC LIMIT ?", (*args, limit))
