"""Admin outbox/DLQ visibility + replay + retention (#81)."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.events import emit, note, prune_done_events, relay_once
from app.models import AuditLog, OutboxEvent, ProcessedEvent

API = "/api/v1"


async def seed_events(ctx):
    """One done, one pending, one dead event (dead via direct status set)."""
    async with ctx["maker"]() as s:
        await emit(s, "order.placed.v1", "order", "o1",
                   notifications=[note("u-shop", "New order")])
        await emit(s, "order.accepted.v1", "order", "o1")
        await emit(s, "order.delivered.v1", "order", "o2")
        await s.commit()
    await relay_once(ctx["maker"], limit=1)  # oldest (placed) -> done
    async with ctx["maker"]() as s:
        dead = (await s.execute(select(OutboxEvent).where(
            OutboxEvent.event_type == "order.delivered.v1"))).scalars().one()
        dead.status = "dead"; dead.attempts = 5
        dead.last_error = "RuntimeError: boom"
        await s.commit()
        return dead.id


async def test_outbox_endpoints_are_admin_only(ctx, admin, farmer):
    await seed_events(ctx)
    for path in ("/admin/outbox/stats", "/admin/outbox", "/admin/outbox?status=dead"):
        assert (await ctx["client"].get(f"{API}{path}")).status_code == 401
        assert (await ctx["client"].get(f"{API}{path}", headers=farmer)).status_code == 403
        assert (await ctx["client"].get(f"{API}{path}", headers=admin)).status_code == 200


async def test_outbox_stats_counts_and_funnel(ctx, admin):
    await seed_events(ctx)
    r = await ctx["client"].get(f"{API}/admin/outbox/stats?days=7", headers=admin)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["by_status"] == {"pending": 1, "processing": 0, "done": 1, "dead": 1}
    funnel = {f["event_type"]: f["count"] for f in body["funnel"]}
    assert funnel == {"order.placed.v1": 1, "order.accepted.v1": 1,
                      "order.delivered.v1": 1}
    assert body["oldest_pending_at"] is not None
    assert body["retention_days"] >= 1
    assert (await ctx["client"].get(
        f"{API}/admin/outbox/stats?days=0", headers=admin)).status_code == 422


async def test_outbox_list_filters_and_never_returns_payload(ctx, admin):
    dead_id = await seed_events(ctx)
    rows = (await ctx["client"].get(
        f"{API}/admin/outbox?status=dead", headers=admin)).json()
    assert [r["id"] for r in rows] == [dead_id]
    assert rows[0]["last_error"] == "RuntimeError: boom"
    assert all("payload" not in r and "notifications" not in r for r in rows)
    assert (await ctx["client"].get(
        f"{API}/admin/outbox?status=bogus", headers=admin)).status_code == 422


async def test_replay_dead_event_requeues_and_audits(ctx, admin, farmer):
    dead_id = await seed_events(ctx)
    assert (await ctx["client"].post(
        f"{API}/admin/outbox/{dead_id}/replay", headers=farmer)).status_code == 403
    r = await ctx["client"].post(f"{API}/admin/outbox/{dead_id}/replay", headers=admin)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "pending" and r.json()["attempts"] == 0
    assert r.json()["last_error"] is None
    # Relay now delivers it (no notifications on this event: still done).
    await relay_once(ctx["maker"])
    async with ctx["maker"]() as s:
        ev = await s.get(OutboxEvent, dead_id)
        assert ev.status == "done"
        audits = (await s.execute(select(AuditLog).where(
            AuditLog.action == "admin.outbox_replay"))).scalars().all()
        assert len(audits) == 1 and audits[0].entity_id == str(dead_id)


async def test_replay_rejects_non_dead_and_missing(ctx, admin):
    await seed_events(ctx)
    rows = (await ctx["client"].get(f"{API}/admin/outbox", headers=admin)).json()
    pending = next(r for r in rows if r["status"] == "pending")
    assert (await ctx["client"].post(
        f"{API}/admin/outbox/{pending['id']}/replay", headers=admin)).status_code == 409
    assert (await ctx["client"].post(
        f"{API}/admin/outbox/999999/replay", headers=admin)).status_code == 404


async def test_prune_only_old_done_events_and_dedupe_rows(ctx):
    await seed_events(ctx)
    now = datetime.now(timezone.utc)
    async with ctx["maker"]() as s:
        done = (await s.execute(select(OutboxEvent).where(
            OutboxEvent.status == "done"))).scalars().one()
        done.processed_at = now - timedelta(days=31)
        await s.commit()
        done_event_id = done.event_id
    assert await prune_done_events(ctx["maker"], now=now, retention_days=30) == 1
    async with ctx["maker"]() as s:
        remaining = (await s.execute(select(OutboxEvent))).scalars().all()
        assert {e.status for e in remaining} == {"pending", "dead"}
        dedupe = (await s.execute(select(ProcessedEvent).where(
            ProcessedEvent.event_id == done_event_id))).scalars().all()
        assert dedupe == []
    # Nothing left to prune; recent done events survive.
    assert await prune_done_events(ctx["maker"], now=now, retention_days=30) == 0


async def test_last_error_redacted_in_admin_view(ctx, admin):
    """#153: rows written before redaction must not leak PII via the API."""
    dead_id = await seed_events(ctx)
    async with ctx["maker"]() as s:
        dead = await s.get(OutboxEvent, dead_id)
        dead.last_error = ("RuntimeError: push to 9000000011 / farmer@example.com "
                           "failed via https://push.example/send?token=abc123\n"
                           "second line with 9000000012")
        await s.commit()
    rows = (await ctx["client"].get(
        f"{API}/admin/outbox?status=dead", headers=admin)).json()
    err = rows[0]["last_error"]
    assert err.startswith("RuntimeError: push to [number] / [email]")
    assert "[url]" in err
    for leaked in ("9000000011", "9000000012", "farmer@example.com",
                   "token=abc123", "second line"):
        assert leaked not in err
