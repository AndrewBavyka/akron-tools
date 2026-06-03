import asyncio
import io
from datetime import timedelta
from typing import BinaryIO

from minio import Minio
from minio.error import S3Error

from ..config import Settings
from .exceptions import ObjectNotFoundError, StorageError


class MinioStorage:
    """Реализация FileStorage поверх MinIO/S3. Синхронный SDK обёрнут в потоки."""

    def __init__(self, settings: Settings) -> None:
        self._client = Minio(
            settings.minio_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_secure,
        )
        self._bucket = settings.minio_bucket

    async def ensure_bucket(self) -> None:
        def _ensure() -> None:
            if not self._client.bucket_exists(self._bucket):
                self._client.make_bucket(self._bucket)

        await asyncio.to_thread(_ensure)

    async def put(self, key: str, data: BinaryIO, content_type: str) -> None:
        payload = data.read()

        def _put() -> None:
            self._client.put_object(
                self._bucket,
                key,
                io.BytesIO(payload),
                length=len(payload),
                content_type=content_type,
            )

        await asyncio.to_thread(_put)

    async def get(self, key: str) -> bytes:
        def _get() -> bytes:
            response = None
            try:
                response = self._client.get_object(self._bucket, key)
                data: bytes = response.read()
                return data
            except S3Error as exc:
                raise ObjectNotFoundError(key) from exc
            finally:
                if response is not None:
                    response.close()
                    response.release_conn()

        return await asyncio.to_thread(_get)

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self._client.remove_object, self._bucket, key)

    async def presigned_url(self, key: str, ttl: timedelta) -> str:
        def _url() -> str:
            url: str = self._client.presigned_get_object(self._bucket, key, expires=ttl)
            return url

        return await asyncio.to_thread(_url)

    async def exists(self, key: str) -> bool:
        def _exists() -> bool:
            try:
                self._client.stat_object(self._bucket, key)
                return True
            except S3Error as exc:
                if exc.code == "NoSuchKey":
                    return False
                raise StorageError(str(exc)) from exc

        return await asyncio.to_thread(_exists)
