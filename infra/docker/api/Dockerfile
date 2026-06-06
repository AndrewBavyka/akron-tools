# API-образ: FastAPI + Celery (registry, аналитика, auth).
# Build context — apps/api (где pyproject.toml / uv.lock / src).
#   docker build -f infra/docker/api/Dockerfile apps/api
#
# Обработка документов вынесена в drop-in приложения (Stirling-PDF и др.) за reverse
# proxy — тяжёлый PDF/Office-инструментарий (LibreOffice/poppler/ghostscript) здесь не нужен.
FROM python:3.12-slim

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
