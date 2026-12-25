import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api import admin, routes
from backend.config import CORS_ORIGINS
from backend.models.registry import DEVICE
from backend.monitoring import collect
from backend.pipelines import worker


@asynccontextmanager
async def lifespan(app: FastAPI):
    collect.setup_logging()
    log = logging.getLogger("restorai")
    admin.load_token()
    worker.start()
    stop = collect.start_sampler(worker.waiting)
    log.info("RestorAI started on %s", DEVICE)
    if not admin.os.getenv("RESTORAI_ADMIN_TOKEN"):
        print(f"Admin token is stored in {admin.TOKEN_FILE}")
    yield
    stop.set()
    worker.stop()


app = FastAPI(title="RestorAI", description="Repair and recolour old photos", version="2.0.0", lifespan=lifespan)
app.add_middleware(collect.RequestTimer)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])
app.include_router(routes.router, prefix="/api")
app.include_router(admin.router, prefix="/api/admin")
