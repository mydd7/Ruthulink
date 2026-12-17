import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from .config import settings
from .db import init_db
from .routes import router

_hits = defaultdict(deque)

@asynccontextmanager
async def lifespan(app):
    settings.validate()
    await init_db()
    yield

app = FastAPI(title="RythuLink API", version="1.0.0", lifespan=lifespan,
              openapi_url="/openapi.json", docs_url="/docs")
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.middleware("http")
async def rate_limit(request: Request, call_next):
    # Simple in-process rate limiting (per IP, sliding minute). Use Redis in prod scale-out.
    ip = request.client.host if request.client else "unknown"
    now = time.time(); q = _hits[ip]
    while q and q[0] < now - 60: q.popleft()
    if len(q) >= settings.rate_limit_per_minute:
        return JSONResponse({"detail": "Rate limit exceeded"}, status_code=429)
    q.append(now)
    return await call_next(request)

@app.get("/health")
async def health(): return {"status": "ok", "env": settings.app_env}

@app.get("/api/v1/health")
async def health_v1(): return {"status": "ok", "env": settings.app_env}

app.include_router(router)
