"""Integration-тесты аналитики на реальном PG (testcontainers). Требуют Docker."""

from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import ErrorLog, EventLog


@pytest.mark.integration
async def test_events_batch_is_stored(client: AsyncClient, db_session: AsyncSession) -> None:
    session_id = str(uuid4())
    payload = {
        "events": [
            {"type": "page_viewed", "session_id": session_id, "metadata": {"path": "/"}},
            {
                "type": "tool_completed",
                "session_id": session_id,
                "tool_slug": "pdf-merge",
                "duration_ms": 1200,
                "success": True,
                "metadata": {"files_count": 2, "total_size_kb": 50},
                "platform": "web",
            },
        ]
    }

    response = await client.post("/api/v1/analytics/events", json=payload)

    assert response.status_code == 202
    assert response.json()["accepted"] == 2

    stored = (await db_session.execute(select(EventLog))).scalars().all()
    assert len(stored) == 2
    completed = next(e for e in stored if e.event_type == "tool_completed")
    assert completed.tool_slug == "pdf-merge"
    assert completed.duration_ms == 1200
    assert completed.metadata_ == {"files_count": 2, "total_size_kb": 50}
    # user_id проставлен из stub-пользователя (не из тела).
    assert completed.user_id is not None


@pytest.mark.integration
async def test_event_rejects_pii_metadata(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/analytics/events",
        json={
            "events": [
                {
                    "type": "tool_completed",
                    "session_id": str(uuid4()),
                    "metadata": {"filename": "секрет.pdf"},
                }
            ]
        },
    )
    assert response.status_code == 422  # extra='forbid' → валидация падает


@pytest.mark.integration
async def test_errors_grouped_by_fingerprint(client: AsyncClient, db_session: AsyncSession) -> None:
    body = {
        "source": "frontend",
        "level": "error",
        "message": "TypeError: x is undefined",
        "stack": "at a\nat b\nat c",
        "context": {"url": "/tools/pdf-merge", "tool_slug": "pdf-merge"},
    }

    r1 = await client.post("/api/v1/analytics/errors", json=body)
    r2 = await client.post("/api/v1/analytics/errors", json=body)
    assert r1.status_code == 202
    assert r2.status_code == 202

    rows = (await db_session.execute(select(ErrorLog))).scalars().all()
    assert len(rows) == 1  # схлопнулись в одну группу
    assert rows[0].count == 2
    assert rows[0].source == "frontend"


@pytest.mark.integration
async def test_top_tools_report(client: AsyncClient) -> None:
    session_id = str(uuid4())
    await client.post(
        "/api/v1/analytics/events",
        json={
            "events": [
                {"type": "tool_completed", "session_id": session_id, "tool_slug": "pdf-merge"},
                {"type": "tool_completed", "session_id": session_id, "tool_slug": "pdf-merge"},
                {"type": "tool_completed", "session_id": session_id, "tool_slug": "pdf-split"},
            ]
        },
    )

    response = await client.get("/api/v1/admin/reports/top-tools", params={"days": 7})
    assert response.status_code == 200
    data = response.json()
    top = {row["tool_slug"]: row["count"] for row in data}
    assert top.get("pdf-merge") == 2
    assert top.get("pdf-split") == 1


@pytest.mark.integration
async def test_errors_rate_limited(client: AsyncClient, db_session: AsyncSession) -> None:
    # Лимит errors = 50/min. 50 проходят, 51-й → 429.
    body = {"source": "frontend", "level": "error", "message": "boom"}
    statuses = [
        (await client.post("/api/v1/analytics/errors", json=body)).status_code for _ in range(51)
    ]
    assert statuses.count(202) == 50
    assert statuses[-1] == 429

    # Несмотря на 51 запрос — одна группа (одинаковый fingerprint), 51-й отбит лимитом.
    count = await db_session.scalar(select(func.count()).select_from(ErrorLog))
    assert count == 1
