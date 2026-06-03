#!/bin/sh
set -e

mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"

mc mb --ignore-existing local/browserytools-files
mc mb --ignore-existing local/browserytools-temp

# Lifecycle: temp-объекты удаляются (минимальная гранулярность ILM — 1 день).
# Точный TTL 2 часа обеспечивает cleanup-job приложения, не MinIO.
mc ilm rule add --expire-days 1 local/browserytools-temp || true

echo "MinIO buckets initialized: browserytools-files, browserytools-temp"
