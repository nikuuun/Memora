FROM python:3.11-slim

ENV PIP_NO_CACHE_DIR=1 \
    PYTHONUNBUFFERED=1 \
    HF_HOME=/models
WORKDIR /app

# CPU-only PyTorch is ~5x smaller than the default GPU build.
RUN pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY labels.py core.py app.py ./
# Bake the model weights into the image so start-up doesn't download them.
RUN python -c "from core import download; download()"

ENV PORT=8080
EXPOSE 8080
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT} --workers 1"]
