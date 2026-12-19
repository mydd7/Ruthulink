"""Expo push payload carries sound, high priority and the Android channel (#27)."""
import httpx
import pytest

from app import services
from app.models import User, Notification
from sqlalchemy import select


def test_payload_shape():
    msg = services.expo_push_message("ExponentPushToken[x]", "New order", "New order request", "o1")
    assert msg == {"to": "ExponentPushToken[x]", "title": "New order", "body": "New order request",
                   "data": {"order_id": "o1"}, "sound": "default", "priority": "high",
                   "channelId": "orders"}


@pytest.mark.asyncio
async def test_notify_posts_payload(ctx, monkeypatch):
    sent = []

    def handler(request: httpx.Request):
        sent.append((str(request.url), request.read()))
        return httpx.Response(200, json={"data": {"status": "ok"}})

    real = httpx.AsyncClient
    monkeypatch.setattr(services.httpx, "AsyncClient",
                        lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    async with ctx["maker"]() as s:
        u = User(phone="9876500001", role="shop", name="S", push_token="ExponentPushToken[abc]")
        s.add(u); await s.flush()
        await services.notify(s, u.id, "New order", "New order request", "o9")
        await s.commit()
        n = (await s.execute(select(Notification).where(Notification.user_id == u.id))).scalars().one()
        assert n.channel == "expo"
    assert len(sent) == 1
    url, body = sent[0]
    assert url == services.EXPO_PUSH_URL
    import json
    assert json.loads(body)["channelId"] == "orders" and json.loads(body)["priority"] == "high"
