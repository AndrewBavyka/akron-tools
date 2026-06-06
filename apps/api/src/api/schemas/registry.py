"""Схемы реестра drop-in инструментов (отдаётся порталу через /api/v1/registry).

Формат соответствует tools/registry.json, который генерит tools/scripts/generate.py
из tools/installed.yml + tools/catalog/*/tool.yml. Здесь — только embedded-инструменты
(API-only без subdomain в реестр портала не попадают).

JSON использует camelCase (openMode/subTools) — поля валидируются и сериализуются
по alias'ам, чтобы порталу отдавать ровно тот же формат, что лежит в registry.json.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

LocalizedString = dict[str, str]


class RegistryModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class SubTool(RegistryModel):
    slug: str
    path: str = "/"
    names: LocalizedString = {}
    tags: list[str] = []


class EmbeddedTool(RegistryModel):
    type: str = "embedded"
    slug: str
    url: str
    open_mode: str = "navigate"
    category: str = "utilities"
    names: LocalizedString = {}
    descriptions: LocalizedString = {}
    long_descriptions: LocalizedString | None = None
    icon: str = "FileText"
    tags: list[str] = []
    screenshots: list[str] = []
    beta: bool | None = None
    hidden: bool | None = None
    is_featured: bool | None = None
    is_favorite: bool | None = None
    added_at: str | None = None
    sub_tools: list[SubTool] = []


class RegistryResponse(RegistryModel):
    tools: list[EmbeddedTool] = []


class ReloadResponse(BaseModel):
    reloaded: bool
    count: int
