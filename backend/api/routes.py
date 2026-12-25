"""Public API used by the restore dashboard."""
import re
import shutil
import time
import uuid
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from backend.config import ALLOWED_EXTENSIONS, JOBS_DIR, MAX_FILE_SIZE, MAX_WAITING_JOBS
from backend.monitoring import store
from backend.pipelines import cracks, images, worker

router = APIRouter()


class RestoreOptions(BaseModel):
    repair: bool = True
    colour: bool = True
    colour_mode: Literal["auto", "faithful", "ai"] = "auto"
    colour_strength: int = Field(80, ge=0, le=100)
    faces: bool = False
    upscale: bool = False


class DetectOptions(BaseModel):
    sensitivity: int = Field(40, ge=0, le=100)


def find(job_id: str) -> dict:
    job = store.job(job_id) if re.fullmatch(r"[0-9a-f]{32}", job_id) else None
    if not job:
        raise HTTPException(404, "This photo was not found. It may have been deleted.")
    return job


def idle(job_id: str) -> dict:
    job = find(job_id)
    if job["status"] in ("queued", "running"):
        raise HTTPException(409, "This photo is still being restored.")
    return job


def view(job: dict) -> dict:
    ready = {n: f"/api/jobs/{job['id']}/images/{n}?v={int(images.path(job['id'], n).stat().st_mtime * 1000)}"
             for n in images.NAMES if images.path(job["id"], n).exists()}
    ahead = 0
    if job["status"] == "queued":
        ahead = store.query("SELECT COUNT(*) n FROM jobs WHERE status='running' OR (status='queued' AND queued<?)",
                            (job["queued"],))[0]["n"]
    keep = ("id", "status", "stage", "progress", "width", "height", "damage", "options", "warnings", "details", "error")
    seconds = round(job["finished"] - job["started"], 1) if job["finished"] and job["started"] else None
    return {**{k: job[k] for k in keep}, "ahead": ahead, "seconds": seconds, "images": ready}


def _detect(job_id: str, rgb, sensitivity: int) -> None:
    mask = worker.record(job_id, "detect", lambda: cracks.detect(rgb, sensitivity))
    images.save(job_id, "mask", mask)
    store.update_job(job_id, damage=round(float((mask > 0).mean()) * 100, 2))


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/jobs", status_code=201)
async def create_job(file: UploadFile = File(...)):
    if Path(file.filename or "").suffix.lower() not in ALLOWED_EXTENSIONS:
        raise HTTPException(415, "Please choose a JPG, PNG or WEBP photo.")
    data = await file.read(MAX_FILE_SIZE + 1)
    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(413, "This photo is larger than 20 MB.")

    def build():
        try:
            rgb = images.decode(data)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        job_id = uuid.uuid4().hex
        images.save(job_id, "original", rgb)
        store.insert("jobs", id=job_id, created=time.time(), status="new", bytes=len(data),
                     width=rgb.shape[1], height=rgb.shape[0])
        _detect(job_id, rgb, 40)
        return view(find(job_id))

    return await run_in_threadpool(build)


@router.get("/jobs/{job_id}")
def get_job(job_id: str):
    return view(find(job_id))


@router.get("/jobs/{job_id}/images/{name}")
def get_image(job_id: str, name: str):
    find(job_id)
    if name not in images.NAMES or not images.path(job_id, name).exists():
        raise HTTPException(404, "That image is not ready.")
    return FileResponse(images.path(job_id, name), media_type="image/png",
                        headers={"Cache-Control": "private, max-age=3600"})


@router.post("/jobs/{job_id}/detect")
def detect(job_id: str, options: DetectOptions):
    idle(job_id)
    _detect(job_id, images.load(job_id, "original"), options.sensitivity)
    return view(find(job_id))


@router.put("/jobs/{job_id}/mask")
async def put_mask(job_id: str, request: Request):
    job = idle(job_id)
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_FILE_SIZE:
            raise HTTPException(413, "The crack mask is too large.")
    try:
        mask = await run_in_threadpool(images.decode_mask, bytes(data), (job["height"], job["width"]))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    await run_in_threadpool(images.save, job_id, "mask", mask)
    store.update_job(job_id, damage=round(float((mask > 0).mean()) * 100, 2))
    return view(find(job_id))


@router.post("/jobs/{job_id}/restore", status_code=202)
def restore(job_id: str, options: RestoreOptions):
    idle(job_id)
    if not (options.repair or options.colour or options.faces or options.upscale):
        raise HTTPException(422, "Turn on at least one step.")
    if worker.waiting() >= MAX_WAITING_JOBS:
        raise HTTPException(503, "Too many photos are waiting. Please try again in a few minutes.")
    worker.submit(job_id, options.model_dump())
    return view(find(job_id))


@router.post("/jobs/{job_id}/exported", status_code=204)
def exported(job_id: str):
    find(job_id)
    store.execute("UPDATE jobs SET exports=exports+1 WHERE id=?", (job_id,))


@router.delete("/jobs/{job_id}", status_code=204)
def delete(job_id: str):
    if find(job_id)["status"] == "running":
        raise HTTPException(409, "Wait for this restoration to finish before deleting it.")
    shutil.rmtree(JOBS_DIR / job_id, ignore_errors=True)
    store.delete_job(job_id)
