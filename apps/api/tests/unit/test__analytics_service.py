from uuid import uuid4

from api.schemas.analytics import EventIn
from api.services.analytics import AnalyticsService, InMemorySink


async def test_log_events_enriches_and_writes_to_sink() -> None:
    sink = InMemorySink()
    service = AnalyticsService(sink)
    session_id = uuid4()
    user_id = uuid4()
    request_id = uuid4()

    events = [
        EventIn(type="page_viewed", session_id=session_id, metadata={"path": "/"}),
        EventIn(
            type="tool_completed",
            session_id=session_id,
            tool_slug="pdf-merge",
            duration_ms=3450,
            success=True,
            metadata={"files_count": 3, "total_size_kb": 1024},
        ),
    ]

    accepted = await service.log_events(events, user_id=user_id, request_id=request_id)

    assert accepted == 2
    assert len(sink.events) == 2
    # user_id и request_id подставлены на бэке, не из тела.
    assert all(e.user_id == user_id for e in sink.events)
    assert all(e.request_id == request_id for e in sink.events)
    completed = sink.events[1]
    assert completed.event_type == "tool_completed"
    assert completed.tool_slug == "pdf-merge"
    assert completed.duration_ms == 3450
    assert completed.metadata == {"files_count": 3, "total_size_kb": 1024}


async def test_log_events_without_user() -> None:
    sink = InMemorySink()
    service = AnalyticsService(sink)
    accepted = await service.log_events([EventIn(type="session_started", session_id=uuid4())])
    assert accepted == 1
    assert sink.events[0].user_id is None
