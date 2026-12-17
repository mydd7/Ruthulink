# RythuLink backend
FastAPI + async SQLAlchemy 2. SQLite by default; PostgreSQL+PostGIS via DATABASE_URL.
Redis optional (in-process fallback). Everything runs keyless via mocks.

    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
    .venv/bin/python -m app.seed
    .venv/bin/uvicorn app.main:app --port 8000   # /health, /docs, /openapi.json
    .venv/bin/python -m app.worker               # timers
    .venv/bin/pytest -q
    .venv/bin/alembic upgrade head

Demo logins (mock OTP 123456, development only): farmer 9000000020,
shop 9000000000, driver 9000000011, admin 9000000099.

Live deployment: see `docs/DEPLOY.md` (Render blueprint `render.yaml`, real seed by default, demo seed only with `SEED_DEMO=1`).
