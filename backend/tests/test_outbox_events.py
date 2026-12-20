"""Event-driven phase 1 (#80): transactional outbox + relay + consumers."""
from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy import select, func
from app import events
from app.events import emit, relay_once, note
from app.models import Notification, Order, OutboxEvent, ProcessedEvent, User
from app.worker import run_timeouts


async def outbox(ctx):
    async with ctx["maker"]() as s:
        return (await s.execute(select(OutboxEvent).order_by(OutboxEvent.id))).scalars().all()


async def notif_count(ctx):
    async with ctx["maker"]() as s:
        return (await s.execute(select(func.count()).select_from(Notification))).scalar()


async def make_order(ctx, farmer):
    r = await ctx["client"].post("/api/v1/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "pickup",
        "items": [{"product_id": "p7", "qty": 1}]})
    assert r.status_code in (200, 201), r.text
    return r.json()


async def test_order_emits_event_and_push_waits_for_relay(ctx, farmer, shop):
    o = await make_order(ctx, farmer)
    evs = await outbox(ctx)
    assert [e.event_type for e in evs] == ["order.placed.v1"]
    assert evs[0].aggregate_id == o["id"] and evs[0].correlation_id == o["id"]
    assert evs[0].status == "pending"
    # Push is NOT sent in the request path: no Notification row yet.
    assert await notif_count(ctx) == 0
    counts = await relay_once(ctx["maker"])
    assert counts == {"done": 1, "retried": 0, "dead": 0}
    assert await notif_count(ctx) == 1  # shop owner "New order"
    assert (await outbox(ctx))[0].status == "done"


async def test_accept_emits_ordered_events(ctx, farmer, shop):
    o = await make_order(ctx, farmer)
    r = await ctx["client"].post(f"/api/v1/orders/{o['id']}/accept", headers=shop)
    assert r.status_code == 200, r.text
    types = [e.event_type for e in await outbox(ctx)]
    assert types == ["order.placed.v1", "order.accepted.v1",
                     "order.awaiting_payment.v1"]


async def test_rollback_emits_nothing(ctx):
    async with ctx["maker"]() as s:
        await emit(s, "order.placed.v1", "order", "ghost",
                   notifications=[note("u1", "t")])
        await s.rollback()
    assert await outbox(ctx) == []
    assert await relay_once(ctx["maker"]) == {"done": 0, "retried": 0, "dead": 0}


async def test_duplicate_delivery_deduped(ctx, farmer):
    o = await make_order(ctx, farmer)
    await relay_once(ctx["maker"])
    assert await notif_count(ctx) == 1
    # Simulate at-least-once redelivery: reset to pending, relay again.
    async with ctx["maker"]() as s:
        ev = (await s.execute(select(OutboxEvent))).scalars().one()
        ev.status = "pending"; ev.next_attempt_at = datetime.now(timezone.utc)
        await s.commit()
    counts = await relay_once(ctx["maker"])
    assert counts["done"] == 1
    assert await notif_count(ctx) == 1  # consumer deduped via processed_events
    async with ctx["maker"]() as s:
        rows = (await s.execute(select(ProcessedEvent))).scalars().all()
        assert len(rows) == 1 and rows[0].consumer_name == "notifications"


async def test_retry_backoff_then_dead_letter(ctx, monkeypatch):
    monkeypatch.setattr(events, "MAX_ATTEMPTS", 3)
    async with ctx["maker"]() as s:
        await emit(s, "order.placed.v1", "order", "o-fail")
        await s.commit()
    calls = []
    async def boom(session, event, payload):
        calls.append(event["event_id"]); raise RuntimeError("expo down")
    now = datetime.now(timezone.utc)
    c1 = await relay_once(ctx["maker"], now=now, consumers={"bad": boom})
    assert c1 == {"done": 0, "retried": 1, "dead": 0}
    ev = (await outbox(ctx))[0]
    assert ev.attempts == 1 and ev.status == "pending"
    assert ev.next_attempt_at.replace(tzinfo=timezone.utc) > now  # backoff
    assert "expo down" in ev.last_error
    # Not due yet: relay at same instant does nothing.
    assert await relay_once(ctx["maker"], now=now,
                            consumers={"bad": boom}) == {"done": 0, "retried": 0, "dead": 0}
    later = now + timedelta(hours=1)
    await relay_once(ctx["maker"], now=later, consumers={"bad": boom})
    c3 = await relay_once(ctx["maker"], now=later + timedelta(hours=1),
                          consumers={"bad": boom})
    assert c3 == {"done": 0, "retried": 0, "dead": 1}
    ev = (await outbox(ctx))[0]
    assert ev.status == "dead" and ev.attempts == 3 and len(calls) == 3


async def test_per_order_ordering_and_dead_does_not_block(ctx, monkeypatch):
    monkeypatch.setattr(events, "MAX_ATTEMPTS", 1)
    async with ctx["maker"]() as s:
        await emit(s, "order.placed.v1", "order", "o1")
        await emit(s, "order.accepted.v1", "order", "o1")
        await emit(s, "order.placed.v1", "order", "o2")
        await s.commit()
    seen = []
    async def flaky(session, event, payload):
        seen.append(event["event_type"])
        if event["event_type"] == "order.placed.v1" and len(seen) == 1:
            raise RuntimeError("first fails")
    counts = await relay_once(ctx["maker"], consumers={"c": flaky})
    # o1 placed dead-letters (max 1); o1 accepted may then proceed, o2 too.
    assert counts == {"done": 2, "retried": 0, "dead": 1}
    assert seen == ["order.placed.v1", "order.accepted.v1", "order.placed.v1"]


async def test_later_event_waits_for_earlier_same_order(ctx):
    async with ctx["maker"]() as s:
        await emit(s, "order.placed.v1", "order", "o1")
        await emit(s, "order.accepted.v1", "order", "o1")
        await s.commit()
        # Park the first event in the future (backoff): second must wait.
        ev = (await s.execute(select(OutboxEvent).order_by(OutboxEvent.id))).scalars().first()
        ev.next_attempt_at = datetime.now(timezone.utc) + timedelta(hours=1)
        await s.commit()
    seen = []
    async def rec(session, event, payload): seen.append(event["event_type"])
    counts = await relay_once(ctx["maker"], consumers={"c": rec})
    assert counts == {"done": 0, "retried": 0, "dead": 0} and seen == []


async def test_expired_lease_reclaimed(ctx):
    async with ctx["maker"]() as s:
        ev = await emit(s, "shop.claimed.v1", "shop", "sX")
        await s.commit()
        ev.status = "processing"  # crashed mid-dispatch / container slept
        ev.lease_until = datetime.now(timezone.utc) - timedelta(minutes=5)
        await s.commit()
    counts = await relay_once(ctx["maker"])
    assert counts["done"] == 1
    assert (await outbox(ctx))[0].status == "done"


async def test_timeout_worker_emits_once(ctx, farmer, shop):
    o = await make_order(ctx, farmer)
    async with ctx["maker"]() as s:
        order = await s.get(Order, o["id"])
        order.shop_deadline = datetime.now(timezone.utc) - timedelta(minutes=1)
        await s.commit()
    async with ctx["maker"]() as s:
        counts = await run_timeouts(s)
    assert counts["shop_expired"] == 1
    async with ctx["maker"]() as s:  # rerun: state already expired, no re-emit
        counts2 = await run_timeouts(s)
    assert counts2["shop_expired"] == 0
    types = [e.event_type for e in await outbox(ctx)]
    assert types == ["order.placed.v1", "order.expired.v1"]
    await relay_once(ctx["maker"])
    # New-order (shop) + expired (farmer) notifications, exactly once each.
    assert await notif_count(ctx) == 2


async def test_every_order_state_has_an_event_type():
    # #34 added returning/returned after this catalogue was written;
    # transition() must never KeyError on a state (Claude review of #85).
    for state in ("requested", "awaiting_driver", "awaiting_payment", "paid",
                  "ready", "collected", "out_for_delivery", "delivered",
                  "cancelled", "expired", "returning", "returned"):
        assert events.ORDER_EVENTS[state] == f"order.{state}.v1" or state in events.ORDER_EVENTS
    assert events.ORDER_EVENTS["returning"] == "order.returning.v1"
    assert events.ORDER_EVENTS["returned"] == "order.returned.v1"


async def test_consumer_error_stored_redacted(ctx):
    """#153: PII inside a consumer exception never reaches last_error."""
    async with ctx["maker"]() as s:
        await emit(s, "order.placed.v1", "order", "o-pii")
        await s.commit()
    async def boom(session, event, payload):
        raise RuntimeError(
            "sms to +91 90000 00011 failed for farmer@example.com " + "x" * 300)
    await relay_once(ctx["maker"], consumers={"bad": boom})
    ev = (await outbox(ctx))[0]
    assert ev.last_error.startswith("RuntimeError: sms to [number]")
    assert "[email]" in ev.last_error
    assert "90000" not in ev.last_error and "farmer@example.com" not in ev.last_error
    assert len(ev.last_error) <= 200
