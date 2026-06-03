from datetime import timedelta
from typing import BinaryIO

from .exceptions import ObjectNotFoundError


class InMemoryStorage:
    """Реализация FileStorage в памяти — для unit-тестов (подменяет MinIO)."""

    def __init__(self) -> None:
        self._data: dict[str, bytes] = {}

    async def put(self, key: str, data: BinaryIO, content_type: str) -> None:
        self._data[key] = data.read()

    async def get(self, key: str) -> bytes:
        if key not in self._data:
            raise ObjectNotFoundError(key)
        return self._data[key]

    async def delete(self, key: str) -> None:
        self._data.pop(key, None)

    async def presigned_url(self, key: str, ttl: timedelta) -> str:
        return f"memory://{self._bucket_label}/{key}"

    @property
    def _bucket_label(self) -> str:
        return "inmemory"

    async def exists(self, key: str) -> bool:
        return key in self._data
