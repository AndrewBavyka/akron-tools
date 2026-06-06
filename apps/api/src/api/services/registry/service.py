"""Сервис реестра drop-in инструментов.

Читает JSON, сгенерированный tools/scripts/generate.py, и кэширует его в памяти.
`reload()` сбрасывает кэш (вызывается из /internal/registry/reload после `just apply`).

SRP: единственная ответственность — предоставить порталу актуальный реестр из файла.
Никакой генерации (это делает generate.py) и сетевых вызовов здесь нет.
"""

from __future__ import annotations

import json
from pathlib import Path

from ...logging import get_logger
from ...schemas.registry import RegistryResponse

logger = get_logger("api.registry")


class RegistryService:
    def __init__(self, registry_path: str) -> None:
        self._path = Path(registry_path)
        self._cache: RegistryResponse | None = None

    def _read_file(self) -> RegistryResponse:
        if not self._path.exists():
            # Реестр ещё не сгенерирован (не запускали `just apply`) — пустой, не падаем.
            logger.warning("registry.file_missing", path=str(self._path))
            return RegistryResponse()
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            logger.error("registry.read_failed", path=str(self._path), error=str(exc))
            return RegistryResponse()
        return RegistryResponse.model_validate(raw)

    def get(self) -> RegistryResponse:
        """Реестр из кэша (читает файл при первом обращении)."""
        if self._cache is None:
            self._cache = self._read_file()
        return self._cache

    def reload(self) -> RegistryResponse:
        """Сбросить кэш и перечитать файл. Возвращает свежий реестр."""
        self._cache = self._read_file()
        logger.info("registry.reloaded", count=len(self._cache.tools))
        return self._cache
