"""Integration-тесты отзывов на реальном PG (testcontainers). Требуют Docker."""

import pytest
from httpx import AsyncClient


@pytest.mark.integration
async def test_submit_and_list_review(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/tools/cyberchef/reviews",
        json={"rating": 5, "text": "Отличный инструмент"},
    )
    assert resp.status_code == 201, resp.text
    assert resp.json()["rating"] == 5

    got = await client.get("/api/v1/tools/cyberchef/reviews")
    assert got.status_code == 200
    body = got.json()
    assert body["summary"]["count"] == 1
    assert body["summary"]["average"] == 5.0
    assert body["summary"]["histogram"]["5"] == 1
    assert len(body["reviews"]) == 1
    assert body["reviews"][0]["text"] == "Отличный инструмент"


@pytest.mark.integration
async def test_resubmit_updates_existing_review(client: AsyncClient) -> None:
    # Один отзыв на пользователя: повторная отправка обновляет, не плодит.
    await client.post("/api/v1/tools/drawio/reviews", json={"rating": 3, "text": "ок"})
    await client.post("/api/v1/tools/drawio/reviews", json={"rating": 5, "text": "передумал"})

    body = (await client.get("/api/v1/tools/drawio/reviews")).json()
    assert body["summary"]["count"] == 1
    assert body["summary"]["average"] == 5.0
    assert body["reviews"][0]["text"] == "передумал"


@pytest.mark.integration
async def test_rating_out_of_range_rejected(client: AsyncClient) -> None:
    resp = await client.post("/api/v1/tools/excalidraw/reviews", json={"rating": 6, "text": ""})
    assert resp.status_code == 422


@pytest.mark.integration
async def test_summary_empty_for_unknown_tool(client: AsyncClient) -> None:
    body = (await client.get("/api/v1/tools/nope/reviews")).json()
    assert body["summary"]["count"] == 0
    assert body["summary"]["average"] == 0.0
    assert body["reviews"] == []


@pytest.mark.integration
async def test_delete_own_review(client: AsyncClient) -> None:
    created = await client.post(
        "/api/v1/tools/minipaint/reviews", json={"rating": 4, "text": "норм"}
    )
    review_id = created.json()["id"]

    deleted = await client.delete(f"/api/v1/tools/minipaint/reviews/{review_id}")
    assert deleted.status_code == 204

    body = (await client.get("/api/v1/tools/minipaint/reviews")).json()
    assert body["summary"]["count"] == 0
