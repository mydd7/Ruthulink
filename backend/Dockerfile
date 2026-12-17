# Build context = repo root (needs data/ for real seed):
#   docker build -f backend/Dockerfile .
FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY backend/alembic ./alembic
COPY backend/alembic.ini .
COPY data/suryapet-fertiliser-shops.json data/suryapet-villages.json data/products.json ./data/
ENV SEED_DATA_DIR=/app/data UPLOAD_DIR=/app/uploads
RUN mkdir -p /app/uploads
EXPOSE 8000
# Render/Railway inject $PORT; default 8000 locally.
CMD ["sh", "-c", "alembic upgrade head && python -m app.seed && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
