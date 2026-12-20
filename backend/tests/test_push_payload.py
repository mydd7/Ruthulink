"""Expo push payload: sound, priority and Android channel (#27)."""
import json

import httpx
import pytest
from sqlalchemy import select

from app import services
from app.models import User, Notification


def test_payload_shape():
    assert services.expo_push_message("T", "Hi", "b", "o1") == {
        "to": "T", "title": "Hi", "body": "b", "data": {"order_id": "o1"}}
    loud = services.expo_push_message("T", "New order", "x", "o1", sound=True, channel_id="orders", kind="new_order")
    assert loud == {"to": "T", "title": "New order", "body": "x", "data": {"order_id": "o1", "kind": "new_order"},
                    "sound": "default", "priority": "high", "channelId": "orders"}


@pytest.fixture
def sent(monkeypatch):
    out = []

    def handler(request: httpx.Request):
        out.append((str(request.url), json.loads(request.read())))
        return httpx.Response(200, json={"data": {"status": "ok"}})

    real = httpx.AsyncClient
    monkeypatch.setattr(services.httpx, "AsyncClient",
                        lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    return out


async def _user(s, role, phone):
    u = User(phone=phone, role=role, name="U", push_token=f"ExponentPushToken[{role}]")
    s.add(u); await s.flush()
    return u


@pytest.mark.asyncio
async def test_shop_alerts_ring_on_orders_channel(ctx, sent):
    async with ctx["maker"]() as s:
        u = await _user(s, "shop", "9876500001")
        await services.notify(s, u.id, "New order", "New order request", "o9")
        await s.commit()
        n = (await s.execute(select(Notification).where(Notification.user_id == u.id))).scalars().one()
        assert n.channel == "expo"
    # Pushes go out after commit, batched (a list per request).
    await services.drain_pushes()
    url, batch = sent[0]
    msg = batch[0]
    assert url == services.EXPO_PUSH_URL
    assert msg["channelId"] == "orders" and msg["priority"] == "high" and msg["sound"] == "default"


@pytest.mark.asyncio
async def test_other_roles_get_no_channel_they_never_created(ctx, sent):
    # Expo drops a push whose channelId the app never created.
    async with ctx["maker"]() as s:
        f = await _user(s, "farmer", "9876500002")
        d = await _user(s, "driver", "9876500003")
        await services.notify(s, f.id, "Order update", "Order accepted", "o1")
        await services.notify(s, d.id, "New trip", "Trip nearby", "o2", sound=True, channel_id="trips", kind="trip_offer")
        await s.commit()
    await services.drain_pushes()
    assert len(sent) == 1  # one batched request for both
    farmer_msg, driver_msg = sent[0][1]
    assert "channelId" not in farmer_msg and "sound" not in farmer_msg
    assert driver_msg["channelId"] == "trips" and driver_msg["data"]["kind"] == "trip_offer"


@pytest.mark.asyncio
async def test_push_token_moves_to_latest_account(ctx):
    """A token identifies one app installation (#227): when a second account
    registers it on the same phone, the first account must stop receiving
    pushes there. Whitespace-only tokens are rejected, not stored."""
    from tests.conftest import login
    c = ctx["client"]
    h1 = await login(c, "9876500010", "farmer")
    h2 = await login(c, "9876500011", "farmer")
    tok = "ExponentPushToken[shared-phone]"
    r = await c.post("/api/v1/me/push-token", json={"token": f"  {tok}  "}, headers=h1)
    assert r.status_code == 200, r.text
    r = await c.post("/api/v1/me/push-token", json={"token": tok}, headers=h2)
    assert r.status_code == 200, r.text
    async with ctx["maker"]() as s:
        users = (await s.execute(select(User).where(
            User.phone.in_(["9876500010", "9876500011"])))).scalars().all()
        by_phone = {u.phone: u.push_token for u in users}
    assert by_phone == {"9876500010": None, "9876500011": tok}
    r = await c.post("/api/v1/me/push-token", json={"token": "   "}, headers=h2)
    assert r.status_code == 422, r.text
