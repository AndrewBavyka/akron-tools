from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ErrorBody(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorBody


class FileRef(BaseModel):
    key: str
    url: str | None = None


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    name: str
    department: str | None = None


class JobStatusResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: str
    status: str
    result_key: str | None = None
    result_url: str | None = None
    result_meta: dict[str, Any] = {}
    error: dict[str, Any] | None = None
    created_at: datetime
    completed_at: datetime | None = None
