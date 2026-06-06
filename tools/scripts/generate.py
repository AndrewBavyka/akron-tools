#!/usr/bin/env python3
"""Генератор drop-in инфраструктуры из каталога инструментов.

Читает:
  tools/installed.yml         — какие инструменты включены ({tools: [<slug>, ...]})
  tools/catalog/<slug>/tool.yml — манифест каждого инструмента из каталога

Пишет (оба артефакта в git не коммитятся):
  docker-compose.tools.yml    — сервисы включённых инструментов + Traefik-лейблы
  tools/registry.json         — реестр для портала (через API /api/v1/registry)

Запуск:
  uv run --project apps/api python tools/scripts/generate.py
  (или `just apply`, который вызывает генератор и поднимает контейнеры)

Зависит только от PyYAML (есть в venv apps/api) и stdlib. Сетевые/докер-вызовы
не делает — это чистая трансформация файлов.
"""

from __future__ import annotations

import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any

import yaml

# Корень репозитория = на два уровня выше этого файла (tools/scripts/generate.py).
REPO_ROOT = Path(__file__).resolve().parents[2]
CATALOG_DIR = REPO_ROOT / "tools" / "catalog"
INSTALLED_FILE = REPO_ROOT / "tools" / "installed.yml"
COMPOSE_OUT = REPO_ROOT / "docker-compose.tools.yml"
REGISTRY_OUT = REPO_ROOT / "tools" / "registry.json"
# Скриншоты копируются в public портала и отдаются по URL /tools/<slug>/<file>.
PORTAL_PUBLIC_TOOLS = REPO_ROOT / "apps" / "web" / "public" / "tools"

EDGE_NETWORK = "akron-tools-edge"


class GenerateError(RuntimeError):
    """Понятная ошибка генерации (битый манифест, отсутствующий инструмент)."""


def _env(name: str, default: str) -> str:
    value = os.environ.get(name, "").strip()
    return value or default


def load_installed() -> list[str]:
    if not INSTALLED_FILE.exists():
        raise GenerateError(f"Не найден {INSTALLED_FILE}")
    data = yaml.safe_load(INSTALLED_FILE.read_text(encoding="utf-8")) or {}
    tools = data.get("tools") or []
    if not isinstance(tools, list):
        raise GenerateError("installed.yml: поле `tools` должно быть списком slug'ов")
    return [str(slug) for slug in tools]


def load_manifest(slug: str) -> dict[str, Any]:
    manifest_path = CATALOG_DIR / slug / "tool.yml"
    if not manifest_path.exists():
        raise GenerateError(
            f"Инструмент '{slug}' включён в installed.yml, но манифест "
            f"{manifest_path.relative_to(REPO_ROOT)} не найден"
        )
    manifest = yaml.safe_load(manifest_path.read_text(encoding="utf-8")) or {}
    if not isinstance(manifest, dict):
        raise GenerateError(
            f"{manifest_path.relative_to(REPO_ROOT)}: ожидался YAML-объект"
        )
    if manifest.get("slug") != slug:
        raise GenerateError(
            f"{manifest_path.relative_to(REPO_ROOT)}: slug в манифесте "
            f"('{manifest.get('slug')}') не совпадает с папкой ('{slug}')"
        )
    return manifest


def list_catalog() -> list[str]:
    if not CATALOG_DIR.exists():
        return []
    return sorted(p.name for p in CATALOG_DIR.iterdir() if (p / "tool.yml").exists())


def host_for(
    manifest: dict[str, Any], *, embedded_prefix: str, base_domain: str
) -> str | None:
    """Полный хост embedded-инструмента или None для API-only (без subdomain)."""
    subdomain = manifest.get("subdomain")
    if not subdomain:
        return None
    return f"{embedded_prefix}{subdomain}.{base_domain}"


def url_for(host: str | None, *, tls_enabled: bool) -> str | None:
    if host is None:
        return None
    scheme = "https" if tls_enabled else "http"
    return f"{scheme}://{host}"


def build_service(
    manifest: dict[str, Any],
    *,
    host: str | None,
    entrypoint: str,
    tls_enabled: bool,
) -> dict[str, Any]:
    slug = manifest["slug"]
    docker = manifest.get("docker") or {}
    if "image" not in docker:
        raise GenerateError(f"{slug}: docker.image обязателен")

    service: dict[str, Any] = {
        "image": docker["image"],
        "container_name": f"at-tool-{slug}",
        "restart": "unless-stopped",
        "networks": [EDGE_NETWORK],
    }

    # Платформа образа (для amd64-only образов на arm-хостах — эмуляция через QEMU).
    if docker.get("platform"):
        service["platform"] = docker["platform"]

    # Команда запуска контейнера (например, rembg server mode: "s").
    if docker.get("command"):
        service["command"] = docker["command"]

    env = docker.get("env") or {}
    if env:
        # Значения приводим к строкам — docker-compose ждёт строковые env.
        service["environment"] = {k: str(v) for k, v in env.items()}

    volumes = docker.get("volumes") or []
    if volumes:
        service["volumes"] = [
            f"at-tool-{slug}-{v['name']}:{v['path']}" for v in volumes
        ]

    # Traefik-лейблы только для инструментов с UI (есть host). API-only — без роутинга.
    if host is not None:
        port = docker.get("port", 80)
        router = f"tool-{slug}"
        labels = [
            "traefik.enable=true",
            f"traefik.http.routers.{router}.rule=Host(`{host}`)",
            f"traefik.http.routers.{router}.entrypoints={entrypoint}",
            f"traefik.http.services.{router}.loadbalancer.server.port={port}",
        ]
        if tls_enabled:
            labels.append(f"traefik.http.routers.{router}.tls=true")
        service["labels"] = labels

    return service


def build_compose(manifests: list[dict[str, Any]], **opts: Any) -> dict[str, Any]:
    services: dict[str, Any] = {}
    named_volumes: dict[str, Any] = {}

    for manifest in manifests:
        slug = manifest["slug"]
        host = host_for(
            manifest,
            embedded_prefix=opts["embedded_prefix"],
            base_domain=opts["base_domain"],
        )
        services[slug] = build_service(
            manifest,
            host=host,
            entrypoint=opts["entrypoint"],
            tls_enabled=opts["tls_enabled"],
        )
        for vol in manifest.get("docker", {}).get("volumes") or []:
            named_volumes[f"at-tool-{slug}-{vol['name']}"] = None

    compose: dict[str, Any] = {
        "name": "akron-tools",
        "services": services,
        "networks": {EDGE_NETWORK: {"name": EDGE_NETWORK, "external": True}},
    }
    if named_volumes:
        compose["volumes"] = named_volumes
    return compose


def _collect_screenshots(slug: str, names: list[str]) -> list[str]:
    """Копирует скриншоты инструмента в public портала, возвращает их URL.

    Файлы лежат в tools/catalog/<slug>/screenshots/<name>; копируются в
    apps/web/public/tools/<slug>/<name> → доступны порталу по URL /tools/<slug>/<name>.
    Отсутствующие файлы пропускаются (деталка не падает на битой ссылке).
    """
    if not names:
        return []
    src_dir = CATALOG_DIR / slug / "screenshots"
    dest_dir = PORTAL_PUBLIC_TOOLS / slug
    urls: list[str] = []
    for name in names:
        src = src_dir / name
        if not src.exists():
            print(f"  ⚠ скриншот не найден, пропущен: {src.relative_to(REPO_ROOT)}")
            continue
        dest_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest_dir / name)
        urls.append(f"/tools/{slug}/{name}")
    return urls


def _sub_tool_entry(st: dict[str, Any]) -> dict[str, Any]:
    entry: dict[str, Any] = {
        "slug": st["slug"],
        "path": st.get("path", "/"),
        "names": st.get("names", {}),
    }
    if st.get("tags"):
        entry["tags"] = st["tags"]
    return entry


def build_registry(manifests: list[dict[str, Any]], **opts: Any) -> dict[str, Any]:
    tools: list[dict[str, Any]] = []
    for manifest in manifests:
        host = host_for(
            manifest,
            embedded_prefix=opts["embedded_prefix"],
            base_domain=opts["base_domain"],
        )
        url = url_for(host, tls_enabled=opts["tls_enabled"])
        # API-only инструменты (без subdomain/url) в реестр портала не попадают.
        if url is None:
            continue
        # urlParams — query-параметры запуска инструмента (напр. drawio ?lang=ru).
        url_params = manifest.get("urlParams") or {}
        if url_params:
            query = "&".join(f"{k}={v}" for k, v in url_params.items())
            url = f"{url}?{query}"
        entry: dict[str, Any] = {
            "type": "embedded",
            "slug": manifest["slug"],
            "url": url,
            "openMode": manifest.get("openMode", "navigate"),
            "category": manifest.get("category", "utilities"),
            "names": manifest.get("names", {}),
            "descriptions": manifest.get("descriptions", {}),
            "icon": manifest.get("icon", "FileText"),
            "tags": manifest.get("tags", []),
        }
        # Опциональные метаданные витрин главной — пробрасываем только если заданы.
        for key in (
            "longDescriptions",
            "beta",
            "hidden",
            "isFeatured",
            "isFavorite",
            "addedAt",
        ):
            if key in manifest and manifest[key] is not None:
                entry[key] = manifest[key]
        screenshots = _collect_screenshots(
            manifest["slug"], manifest.get("screenshots") or []
        )
        if screenshots:
            entry["screenshots"] = screenshots
        sub_tools = manifest.get("subTools")
        if sub_tools:
            entry["subTools"] = [_sub_tool_entry(st) for st in sub_tools]
        tools.append(entry)
    return {"tools": tools}


def write_compose(compose: dict[str, Any]) -> None:
    header = (
        "# АВТОГЕНЕРИРОВАННЫЙ ФАЙЛ — не редактировать вручную.\n"
        "# Источник: tools/installed.yml + tools/catalog/*/tool.yml\n"
        "# Перегенерировать: `just apply` (или tools/scripts/generate.py)\n"
    )
    body = yaml.safe_dump(
        compose, allow_unicode=True, sort_keys=False, default_flow_style=False
    )
    COMPOSE_OUT.write_text(header + body, encoding="utf-8")


def write_registry(registry: dict[str, Any]) -> None:
    REGISTRY_OUT.write_text(
        json.dumps(registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main() -> int:
    opts = {
        "base_domain": _env("BASE_DOMAIN", "localhost"),
        "embedded_prefix": _env("EMBEDDED_PREFIX", "tools-"),
        "entrypoint": _env("TRAEFIK_ENTRYPOINT", "web"),
        "tls_enabled": _env("TLS_ENABLED", "false").lower() == "true",
    }

    try:
        installed = load_installed()
        manifests = [load_manifest(slug) for slug in installed]
    except GenerateError as exc:
        print(f"✗ {exc}", file=sys.stderr)
        return 1

    compose = build_compose(manifests, **opts)
    registry = build_registry(manifests, **opts)
    write_compose(compose)
    write_registry(registry)

    embedded = len(registry["tools"])
    print(
        f"✓ Сгенерировано: {len(manifests)} инструмент(ов) "
        f"({embedded} embedded в реестре) → "
        f"{COMPOSE_OUT.name}, {REGISTRY_OUT.relative_to(REPO_ROOT)}"
    )
    if not manifests:
        print("  (installed.yml пуст — compose без сервисов, реестр пуст)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
