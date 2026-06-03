from slowapi import Limiter
from slowapi.util import get_remote_address

from .config import settings

# Лимитер на IP. Хранилище — in-memory (по-процессный счётчик): достаточно для dev и
# единичного воркера. Для prod с несколькими воркерами переключим на общий Redis-backend
# (storage_uri=settings.redis_url) — Phase 8. enabled управляется конфигом (off в unit-тестах).
limiter = Limiter(key_func=get_remote_address, enabled=settings.rate_limit_enabled)
