import io
import os
import uuid
from pathlib import Path
from typing import Tuple

import httpx
from fastapi import HTTPException, UploadFile
from PIL import Image

from app.core.config import get_settings

settings = get_settings()

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png"}


def validate_image_upload(file: UploadFile, content: bytes) -> str:
    """Validate image extension, MIME type, size limit, and binary integrity."""
    ext = Path(file.filename or "upload.jpg").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Only JPG, JPEG, and PNG files are allowed.",
        )
    if file.content_type and file.content_type.lower() not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid content type. Please upload a valid JPG or PNG image.",
        )
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(content) == 0 or len(content) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"Image size must be between 1 byte and {settings.MAX_UPLOAD_MB} MB.",
        )
    try:
        img = Image.open(io.BytesIO(content))
        img.verify()
    except Exception:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image.")
    return ext


async def store_file(
    folder: str,
    filename: str,
    content: bytes,
    content_type: str = "application/octet-stream",
) -> Tuple[str, str]:
    """
    Persist file to Supabase Storage if configured; otherwise save to local uploads folder.
    Returns (public_or_relative_url, storage_backend).
    """
    safe_ext = Path(filename).suffix.lower() or ".bin"
    object_name = f"{folder}/{uuid.uuid4().hex}{safe_ext}"

    if settings.STORAGE_URL and (settings.STORAGE_SECRET_KEY or settings.STORAGE_ACCESS_KEY):
        token = settings.STORAGE_SECRET_KEY or settings.STORAGE_ACCESS_KEY
        base_url = settings.STORAGE_URL.rstrip("/")
        upload_url = f"{base_url}/storage/v1/object/{settings.STORAGE_BUCKET}/{object_name}"
        headers = {
            "apikey": token,
            "Content-Type": content_type,
            "x-upsert": "true",
        }
        if token.count(".") == 2:
            headers["Authorization"] = f"Bearer {token}"
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(upload_url, content=content, headers=headers)
                if resp.status_code in (200, 201):
                    public_url = f"{base_url}/storage/v1/object/public/{settings.STORAGE_BUCKET}/{object_name}"
                    return public_url, "supabase_storage"
        except Exception:
            pass

    local_root = Path(settings.LOCAL_UPLOAD_DIR)
    target_path = local_root / object_name
    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(content)
    return f"/uploads/{object_name}", "local_fallback"
