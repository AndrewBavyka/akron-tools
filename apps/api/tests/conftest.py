import pytest

from api.storage.inmemory import InMemoryStorage


def docker_available() -> bool:
    """True, если доступен Docker daemon (нужен для integration-тестов)."""
    try:
        import docker

        docker.from_env().ping()
        return True
    except Exception:
        return False


@pytest.fixture
def storage() -> InMemoryStorage:
    return InMemoryStorage()
