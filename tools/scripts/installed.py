#!/usr/bin/env python3
"""Управление списком включённых drop-in инструментов (tools/installed.yml).

Подкоманды (вызываются из justfile):
  add <slug>     — добавить инструмент (должен быть в каталоге); идемпотентно
  remove <slug>  — убрать инструмент; идемпотентно
  list           — вывести включённые (по одному в строке)
  catalog        — вывести доступные в каталоге (по одному в строке)

Сам docker-compose/registry не генерит — это делает generate.py (`just apply`).
Зависит только от PyYAML (venv apps/api) и stdlib.
"""

from __future__ import annotations

import sys
from pathlib import Path

import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]
CATALOG_DIR = REPO_ROOT / "tools" / "catalog"
INSTALLED_FILE = REPO_ROOT / "tools" / "installed.yml"

_HEADER = """\
# Список drop-in инструментов, включённых в этом deployment.
#
# Управляется через just-команды:
#   just tool-install <slug>   — добавить (slug из tools/catalog/<slug>/tool.yml) + apply
#   just tool-remove  <slug>   — убрать + остановить контейнер + apply
#   just tool-status           — показать включённые
#   just tool-catalog          — показать доступные в каталоге
#
# Пустой список = ни одного embedded-инструмента (это решение разработчика —
# что именно включать). Заполняется явно, не автоматически.
"""


def read_installed() -> list[str]:
    if not INSTALLED_FILE.exists():
        return []
    data = yaml.safe_load(INSTALLED_FILE.read_text(encoding="utf-8")) or {}
    return [str(s) for s in (data.get("tools") or [])]


def write_installed(slugs: list[str]) -> None:
    body = yaml.safe_dump(
        {"tools": slugs}, allow_unicode=True, default_flow_style=False
    )
    INSTALLED_FILE.write_text(_HEADER + body, encoding="utf-8")


def catalog_slugs() -> list[str]:
    if not CATALOG_DIR.exists():
        return []
    return sorted(p.name for p in CATALOG_DIR.iterdir() if (p / "tool.yml").exists())


def cmd_add(slug: str) -> int:
    if slug not in catalog_slugs():
        print(
            f"✗ Инструмент '{slug}' не найден в каталоге (tools/catalog/{slug}/tool.yml)"
        )
        return 1
    slugs = read_installed()
    if slug in slugs:
        print(f"• '{slug}' уже включён")
        return 0
    slugs.append(slug)
    write_installed(slugs)
    print(f"✓ '{slug}' добавлен в installed.yml")
    return 0


def cmd_remove(slug: str) -> int:
    slugs = read_installed()
    if slug not in slugs:
        print(f"• '{slug}' не был включён")
        return 0
    slugs.remove(slug)
    write_installed(slugs)
    print(f"✓ '{slug}' убран из installed.yml")
    return 0


def main(argv: list[str]) -> int:
    if not argv:
        print("usage: installed.py {add|remove|list|catalog} [slug]", file=sys.stderr)
        return 2
    cmd, *rest = argv
    if cmd == "list":
        print("\n".join(read_installed()))
        return 0
    if cmd == "catalog":
        print("\n".join(catalog_slugs()))
        return 0
    if cmd in {"add", "remove"}:
        if not rest:
            print(f"✗ {cmd}: укажите slug", file=sys.stderr)
            return 2
        return cmd_add(rest[0]) if cmd == "add" else cmd_remove(rest[0])
    print(f"✗ неизвестная команда: {cmd}", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
