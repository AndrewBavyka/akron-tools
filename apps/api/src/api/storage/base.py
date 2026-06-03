from datetime import timedelta
from typing import BinaryIO, Protocol, runtime_checkable


@runtime_checkable
class FileStorage(Protocol):
    """Абстракция файлового хранилища (DIP). Реализации: MinIO, in-memory (тесты)."""

    async def put(self, key: str, data: BinaryIO, content_type: str) -> None: ...

    async def get(self, key: str) -> bytes: ...

    async def delete(self, key: str) -> None: ...

    async def presigned_url(self, key: str, ttl: timedelta) -> str: ...

    async def exists(self, key: str) -> bool: ...
