"""Private document storage: local dir + signed-token download.
S3 env vars (S3_BUCKET etc., see .env.example) documented; mock/local when unset."""
import os, pathlib
from .config import settings
from .security import sign_file

def is_s3_configured(): return bool(os.getenv("S3_BUCKET") and os.getenv("S3_ACCESS_KEY_ID"))

def upload_urls(upload_id):
    token = sign_file(upload_id)
    return (f"/api/v1/uploads/{upload_id}/content?token={token}",
            f"/api/v1/files/{upload_id}?token={token}")

def save_local(upload_id, filename, data: bytes):
    d = pathlib.Path(settings.upload_dir); d.mkdir(parents=True, exist_ok=True)
    safe = "".join(c for c in filename if c.isalnum() or c in "._-") or "file"
    path = d / f"{upload_id}_{safe}"
    path.write_bytes(data)
    return str(path)
