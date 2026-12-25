import io
import time

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from backend.models import registry
from backend.monitoring import store
from tests.test_pipeline import crack, fade, scene

ADMIN = {"Authorization": "Bearer test-token"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def no_models(monkeypatch):
    """These tests cover the app, not the AI, so the fast built-in fallbacks are used."""
    def unavailable(key):
        raise registry.ModelUnavailable("not installed")
    monkeypatch.setattr(registry, "get", unavailable)


def png(pixels):
    out = io.BytesIO()
    Image.fromarray(pixels).save(out, "PNG")
    return out.getvalue()


def upload(client):
    r = client.post("/api/jobs", files={"file": ("old.png", png(crack(fade(scene()))[0]), "image/png")})
    assert r.status_code == 201, r.text
    return r.json()


def finish(client, job_id):
    for _ in range(200):
        job = client.get(f"/api/jobs/{job_id}").json()
        if job["status"] in ("done", "failed"):
            return job
        time.sleep(0.05)
    raise AssertionError("job did not finish")


def test_full_restore(client):
    job = upload(client)
    assert job["status"] == "new" and job["damage"] > 0
    assert client.post(f"/api/jobs/{job['id']}/restore", json={}).status_code == 202
    done = finish(client, job["id"])
    assert done["status"] == "done" and set(done["images"]) == {"original", "mask", "repaired", "coloured", "final"}
    image = client.get(done["images"]["final"])
    assert image.headers["content-type"] == "image/png"
    assert Image.open(io.BytesIO(image.content)).size == (480, 360)


def test_optional_step_failure_keeps_the_photo(client):
    job = upload(client)
    client.post(f"/api/jobs/{job['id']}/restore", json={"faces": True, "upscale": True})
    done = finish(client, job["id"])
    assert done["status"] == "done"
    assert any("Face sharpening was skipped" in w for w in done["warnings"])


def test_failure_is_reported_and_can_be_retried(client, monkeypatch):
    from backend.pipelines import cracks

    job = upload(client)
    real = cracks.repair
    monkeypatch.setattr(cracks, "repair", lambda *a: (_ for _ in ()).throw(ValueError("broken")))
    client.post(f"/api/jobs/{job['id']}/restore", json={})
    assert finish(client, job["id"])["error"] == "broken"
    detail = client.get(f"/api/admin/jobs/{job['id']}", headers=ADMIN).json()
    assert detail["spans"][-1]["status"] == "failed"
    assert any(line["level"] == "ERROR" for line in detail["logs"])
    monkeypatch.setattr(cracks, "repair", real)
    assert client.post(f"/api/admin/jobs/{job['id']}/retry", headers=ADMIN).status_code == 202
    assert finish(client, job["id"])["status"] == "done"


def test_mask_can_be_replaced(client):
    job = upload(client)
    url = f"/api/jobs/{job['id']}/mask"
    assert client.put(url, content=png(crack(scene())[1] * 0)).json()["damage"] == 0
    assert client.put(url, content=png(scene()[:100])).status_code == 422
    assert client.put(url, content=b"nope").status_code == 422


@pytest.mark.parametrize("name,data,code", [
    ("a.gif", b"GIF89a", 415), ("a.jpg", b"not a photo", 422), ("a.png", b"", 422), ("a.png", b"\x89PNG\r\n\x1a\n123", 422)])
def test_bad_uploads_are_refused(client, name, data, code):
    assert client.post("/api/jobs", files={"file": (name, data)}).status_code == code


def test_unknown_jobs_and_names(client):
    assert client.get("/api/jobs/..%2F..%2Fadmin_token").status_code == 404
    assert client.get(f"/api/jobs/{'0' * 32}").status_code == 404
    job = upload(client)
    assert client.get(f"/api/jobs/{job['id']}/images/admin_token").status_code == 404
    assert client.post(f"/api/jobs/{job['id']}/restore", json={"colour_strength": 500}).status_code == 422


def test_delete_removes_everything(client):
    job = upload(client)
    assert client.delete(f"/api/jobs/{job['id']}").status_code == 204
    assert client.get(f"/api/jobs/{job['id']}").status_code == 404


@pytest.mark.parametrize("path", ["overview", "system", "models", "jobs", "logs", f"jobs/{'0' * 32}"])
def test_admin_needs_the_token(client, path):
    assert client.get(f"/api/admin/{path}").status_code == 401
    assert client.get(f"/api/admin/{path}", headers={"Authorization": "Bearer wrong"}).status_code == 401


def test_admin_numbers(client):
    client.post(f"/api/jobs/{upload(client)['id']}/exported")
    data = client.get("/api/admin/overview?hours=1", headers=ADMIN).json()
    assert data["totals"]["exports"] == 1
    assert data["totals"]["done"] == sum(p["done"] for p in data["series"]) > 0
    assert data["totals"]["requests"] == sum(p["requests"] for p in data["series"])
    assert {"method", "route", "count", "errors", "median", "p95"} <= set(data["routes"][0])
    assert "/api/jobs/{job_id}" in {r["route"] for r in data["routes"]}
    for path in ("system", "jobs?status=done", "logs?level=WARNING&q=skipped"):
        assert client.get(f"/api/admin/{path}", headers=ADMIN).status_code == 200


def test_monitoring_never_stores_photo_ids_in_routes(client):
    job = upload(client)
    client.get(f"/api/jobs/{job['id']}")
    assert not store.query("SELECT 1 FROM requests WHERE route LIKE ?", (f"%{job['id']}%",))
