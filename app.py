"""
Memora classifier API.

POST /v1/classify   multipart form, field "files" (1-32 small JPEGs)
                    header X-API-Key: <MEMORA_API_KEY>, if that secret is set
                    -> {"version": "...", "results": [{"tags": [{"id": "food", "score": 0.81}]}]}
GET  /v1/labels     every keyword the server can return
GET  /health        for the host's health check
POST /chat          required by Maritime's container contract; just says hello

Privacy: images are read in memory, tagged and dropped. Nothing is written to
disk or logged.
"""

from __future__ import annotations

import io
import os
import secrets

from fastapi import FastAPI, File, Header, HTTPException, Request, UploadFile
from PIL import Image, UnidentifiedImageError

from core import Classifier
from labels import GROUPS

MAX_FILES = 32
MAX_BYTES = 2 * 1024 * 1024  # thumbnails are ~30 KB; this is just a guard
API_KEY = os.environ.get("MEMORA_API_KEY", "")

app = FastAPI(title="Memora classifier")
classifier = Classifier()


def check_key(key: str | None) -> None:
    if API_KEY and not (key and secrets.compare_digest(key, API_KEY)):
        raise HTTPException(status_code=401, detail="Bad or missing API key")


@app.get("/health")
def health() -> dict:
    return {"ok": True, "version": classifier.version}


@app.post("/chat")
async def chat(request: Request) -> dict:
    """Maritime's container contract asks every agent to answer POST /chat
    (it's what `maritime chat <agent> "hello"` calls). This service isn't a
    chatbot, so it just says what it is and whether the model is loaded."""
    return {
        "reply": "Memora classifier is running. POST images to /v1/classify to get keywords.",
        "version": classifier.version,
    }


@app.get("/v1/labels")
def labels(x_api_key: str | None = Header(default=None)) -> dict:
    check_key(x_api_key)
    return {
        "version": classifier.version,
        "labels": [{"id": l.id, "group": g.id} for g in GROUPS for l in g.labels if l.emit],
    }


# A plain "def" (not async): FastAPI runs it in a worker thread, so the model
# doesn't block other requests from being accepted.
@app.post("/v1/classify")
def classify(files: list[UploadFile] = File(...), x_api_key: str | None = Header(default=None)) -> dict:
    check_key(x_api_key)
    if not 1 <= len(files) <= MAX_FILES:
        raise HTTPException(status_code=400, detail=f"Send between 1 and {MAX_FILES} images")

    images: list[Image.Image | None] = []
    for f in files:
        data = f.file.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            images.append(None)
            continue
        try:
            img = Image.open(io.BytesIO(data))
            img.load()
            images.append(img)
        except (UnidentifiedImageError, OSError):
            images.append(None)

    good = [img for img in images if img is not None]
    tagged = iter(classifier.classify(good) if good else [])
    results = []
    for img in images:
        if img is None:
            results.append({"error": "unreadable", "tags": []})
        else:
            results.append({"tags": [{"id": t.id, "score": t.score} for t in next(tagged)]})
    return {"version": classifier.version, "results": results}
