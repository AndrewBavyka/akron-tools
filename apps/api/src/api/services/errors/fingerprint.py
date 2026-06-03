import hashlib
import re


def _normalize_message(message: str) -> str:
    """Убирает изменчивые части сообщения, чтобы одинаковые ошибки совпадали.

    Гасим числа, UUID и hex-адреса (`0x...`) — иначе каждый инстанс ошибки давал бы
    свой fingerprint и группировка не работала бы.
    """
    msg = message.strip().lower()
    msg = re.sub(r"0x[0-9a-f]+", "0x?", msg)
    msg = re.sub(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", "<uuid>", msg)
    msg = re.sub(r"\d+", "N", msg)
    return msg


def compute_fingerprint(source: str, message: str, stack: str | None) -> str:
    """Стабильный отпечаток ошибки: source + нормализованное message + первые 3 строки stack.

    Одинаковые по сути ошибки → одинаковый fingerprint → группируются (count++).
    """
    head = ""
    if stack:
        lines = [line.strip() for line in stack.splitlines() if line.strip()]
        head = "\n".join(lines[:3])
    raw = f"{source}\n{_normalize_message(message)}\n{head}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:64]
