# API-образ: FastAPI + Celery + PDF-инструментарий.
# Build context — apps/api (где pyproject.toml / uv.lock / src).
#   docker build -f infra/docker/api/Dockerfile apps/api
#
# Размер ~1.5GB из-за LibreOffice — это ожидаемо (нужен для Office → PDF, задача 2.04).
FROM python:3.12-slim

# Системные пакеты для PDF-операций (ставим заранее под все PDF-задачи):
#   poppler-utils — растеризация (pdf2image), libreoffice — Office↔PDF,
#   ghostscript — сжатие, шрифты — корректный рендер.
RUN apt-get update && apt-get install -y --no-install-recommends \
    poppler-utils \
    libreoffice \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    ghostscript \
    jbig2dec \
    fonts-liberation \
    fonts-dejavu \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

RUN pip install --no-cache-dir uv

# Сначала зависимости (кэш-слой), затем код.
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project --no-dev

COPY src/ ./src/
RUN uv sync --frozen --no-dev

EXPOSE 8000

CMD ["uv", "run", "uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
