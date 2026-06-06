"""Unit-тесты реестра drop-in инструментов (без БД/Docker).

RegistryService читает JSON, сгенерированный generate.py; эндпоинты отдают его
порталу в camelCase и перечитывают по /internal/registry/reload.
"""

import json
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from api.routers import registry as registry_router
from api.services.registry import RegistryService

_SAMPLE = {
    "tools": [
        {
            "type": "embedded",
            "slug": "stirling-pdf",
            "url": "http://tools-pdf.localhost",
            "openMode": "navigate",
            "category": "documents",
            "names": {"ru": "PDF", "en": "PDF"},
            "descriptions": {"ru": "60+ операций", "en": "60+ ops"},
            "icon": "FileText",
            "tags": ["pdf", "merge"],
            "subTools": [
                {"slug": "merge", "path": "/merge", "names": {"ru": "Объединить", "en": "Merge"}}
            ],
        }
    ]
}


def _client(registry_path: str) -> TestClient:
    app = FastAPI()
    app.state.registry = RegistryService(registry_path)
    app.include_router(registry_router.router)
    return TestClient(app)


def test_registry_empty_when_file_missing(tmp_path: Path) -> None:
    client = _client(str(tmp_path / "nope.json"))
    resp = client.get("/api/v1/registry")
    assert resp.status_code == 200
    assert resp.json() == {"tools": []}


def test_registry_returns_tools_in_camel_case(tmp_path: Path) -> None:
    path = tmp_path / "registry.json"
    path.write_text(json.dumps(_SAMPLE), encoding="utf-8")
    client = _client(str(path))

    body = client.get("/api/v1/registry").json()
    assert len(body["tools"]) == 1
    tool = body["tools"][0]
    # Портал получает camelCase (openMode/subTools), как в registry.json.
    assert tool["slug"] == "stirling-pdf"
    assert tool["openMode"] == "navigate"
    assert tool["url"] == "http://tools-pdf.localhost"
    assert tool["subTools"][0]["path"] == "/merge"


def test_reload_picks_up_file_changes(tmp_path: Path) -> None:
    path = tmp_path / "registry.json"
    path.write_text(json.dumps({"tools": []}), encoding="utf-8")
    client = _client(str(path))

    assert client.get("/api/v1/registry").json()["tools"] == []

    # Файл перегенерирован (например, после `just tool-install`).
    path.write_text(json.dumps(_SAMPLE), encoding="utf-8")
    reload_resp = client.post("/internal/registry/reload")
    assert reload_resp.status_code == 200
    assert reload_resp.json() == {"reloaded": True, "count": 1}

    assert len(client.get("/api/v1/registry").json()["tools"]) == 1
