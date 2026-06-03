"""Приватность: схема событий не должна пропускать PII-поля.

Закрытая metadata (extra='forbid') + закрытый EventIn гарантируют, что случайно
протащить имя файла, содержимое или произвольный ключ нельзя — валидация падает.
"""

from uuid import uuid4

import pytest
from pydantic import ValidationError

from api.schemas.analytics import EventIn, EventMetadata


def test_metadata_rejects_filename() -> None:
    with pytest.raises(ValidationError):
        EventMetadata(filename="секретный_договор.pdf")  # type: ignore[call-arg]


def test_metadata_rejects_arbitrary_key() -> None:
    with pytest.raises(ValidationError):
        EventMetadata(user_input="пароль 1234")  # type: ignore[call-arg]


def test_event_rejects_unknown_top_level_field() -> None:
    with pytest.raises(ValidationError):
        EventIn(
            type="tool_completed",
            session_id=uuid4(),
            ip_address="10.0.0.1",  # type: ignore[call-arg]
        )


def test_metadata_allows_privacy_safe_fields() -> None:
    md = EventMetadata(files_count=3, total_size_kb=1024, file_type="application/pdf")
    assert md.files_count == 3
    assert md.file_type == "application/pdf"


def test_metadata_allows_section_and_category() -> None:
    md = EventMetadata(section="favorites", category="documents")
    assert md.section == "favorites"
    assert md.category == "documents"


def test_home_section_and_category_events_accepted() -> None:
    expanded = EventIn(
        type="home_section_expanded",
        session_id=uuid4(),
        metadata=EventMetadata(section="newcomers"),
    )
    assert expanded.metadata.section == "newcomers"

    opened = EventIn(
        type="category_opened",
        session_id=uuid4(),
        metadata=EventMetadata(category="documents"),
    )
    assert opened.metadata.category == "documents"
