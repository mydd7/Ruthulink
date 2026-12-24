"""The farmer is told, in their own language, when an order needs them (#711)."""
import re
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app import farmer_alerts, services
from app.events import relay_once
from app.models import Notification, Order, OutboxEvent, User
from app.worker import run_timeouts
from tests.test_push_payload import sent  # noqa: F401  (fixture: captures Expo calls)
from tests.test_stuck_payments import Shopfloor, edit, resolve, timeouts

API = "/api/v1"
TOKEN = "ExponentPushToken[farmer]"


@pytest.fixture
def floor(ctx, farmer, shop): return Shopfloor(ctx, farmer, shop)


async def register(floor, **body):
    return await floor.c.post(f"{API}/me/push-token", headers=floor.farmer, json=body)


async def told(ctx, floor):
    """(title, body) the farmer has been sent, oldest first."""
    await relay_once(ctx["maker"])
    async with ctx["maker"]() as s:
        me = (await s.execute(select(User.id).where(User.phone == "9000000020", User.role == "farmer"))).scalar()
        rows = (await s.execute(select(Notification).where(Notification.user_id == me)
                                .order_by(Notification.created_at))).scalars().all()
    return [(n.title, n.body) for n in rows]


def titles(rows): return [t for t, _ in rows]
def title(key, lang="en"): return farmer_alerts.TEXT[key][lang][0]


# ---- the words ----

def test_every_alert_has_both_languages_and_the_same_blanks():
    for key, text in farmer_alerts.TEXT.items():
        assert set(text) == {"en", "te"}, key
        blanks = [sorted(re.findall(r"\{(\w+)\}", " ".join(text[lang]))) for lang in ("en", "te")]
        assert blanks[0] == blanks[1], key
        assert re.search(r"[\u0c00-\u0c7f]", " ".join(text["te"])), key
        for lang in ("en", "te"):
            t, b = farmer_alerts.render(key, lang, {"shop": "Sri Sai", "amount": "900", "time": "5:40 PM"})
            assert t and b and "{" not in t + b, key
            assert "awaiting" not in b and len(t) <= 60 and len(b) <= 160, key


def test_time_is_indian_time_and_money_is_grouped_like_the_app():
    assert farmer_alerts.clock(datetime(2026, 12, 23, 12, 10, tzinfo=timezone.utc)) == "5:40 PM"
    assert farmer_alerts.clock(datetime(2026, 12, 23, 18, 35)) == "12:05 AM"  # SQLite drops the zone
    assert [farmer_alerts.rupees(p) for p in (0, 90000, 135000, 12500000, 1234567800)] == [
        "0", "900", "1,350", "1,25,000", "1,23,45,678"]


# ---- the moment that matters most ----

async def test_accept_rings_with_the_amount_and_the_time_in_telugu(ctx, floor, sent):  # noqa: F811
    assert (await register(floor, token=TOKEN, lang="te")).status_code == 200
    await floor.upto("accepted")
    await relay_once(ctx["maker"]); await services.drain_pushes()
    mine = [m for _, batch in sent for m in batch if m["to"] == TOKEN]
    assert len(mine) == 1  # one alert, not one per internal step
    msg, seen = mine[0], await floor.seen()
    by = farmer_alerts.clock(datetime.fromisoformat(seen["payment_deadline"]))
    assert msg["title"] == title("pay_now", "te")
    assert by in msg["body"] and farmer_alerts.rupees(seen["item_total_paise"]) in msg["body"]
    assert (msg["priority"], msg["sound"], msg["channelId"]) == ("high", "default", "order_updates")
    assert msg["data"]["order_id"] == floor.id


async def test_the_whole_order_in_plain_words(ctx, floor):
    await floor.upto("ready")
    assert titles(await told(ctx, floor)) == [
        title("payment_confirmed"), title("ready_pickup")]  # pay_now is gone: paid before the relay ran


async def test_alerts_never_show_a_code_phone_or_address(ctx, floor):
    await floor.upto("accepted"); await told(ctx, floor)
    await floor.f("pay", method="upi"); await floor.s("confirm-payment"); await floor.s("ready")
    rows, seen = await told(ctx, floor), await floor.seen()
    assert len(rows) == 3
    text = " ".join(t + b for t, b in rows)
    for secret in (seen["pickup_code"], seen["delivery_otp"], seen["farmer_phone"], seen["shop_phone"]):
        assert not secret or secret not in text


async def test_a_late_alert_to_pay_is_dropped_once_paid(ctx, floor):
    await floor.upto("declared")
    assert await told(ctx, floor) == []


async def test_the_farmer_is_not_told_about_their_own_taps(ctx, floor):
    await floor.upto("accepted"); await told(ctx, floor)
    await floor.f("cancel")
    assert titles(await told(ctx, floor)) == [title("pay_now")]


# ---- running out of time ----

async def test_one_reminder_before_the_time_to_pay_ends(ctx, floor):
    await floor.upto("accepted"); await told(ctx, floor)
    assert (await timeouts(ctx, minutes=40))["pay_reminded"] == 0
    assert (await timeouts(ctx, minutes=46))["pay_reminded"] == 1
    assert (await timeouts(ctx, minutes=47))["pay_reminded"] == 0
    assert titles(await told(ctx, floor))[-1] == title("pay_soon")
    assert (await timeouts(ctx, minutes=61))["payment_expired"] == 1
    assert titles(await told(ctx, floor))[-1] == title("expired_payment")


async def test_no_reminder_after_i_have_paid(ctx, floor):
    await floor.upto("declared")
    assert (await timeouts(ctx, minutes=50))["pay_reminded"] == 0


async def test_a_fresh_window_gets_its_own_reminder(ctx, floor):
    await floor.upto("accepted")
    await edit(ctx, floor.id, pay_reminded_at=datetime.now(timezone.utc) - timedelta(minutes=5))
    await floor.f("pay", method="upi"); await floor.s("payment-not-received")
    assert (await timeouts(ctx, minutes=50))["pay_reminded"] == 1


async def test_the_reminder_does_not_reset_the_time_in_state(ctx, floor):
    await floor.upto("accepted")
    old = datetime.now(timezone.utc) - timedelta(minutes=44)
    await edit(ctx, floor.id, updated_at=old, payment_deadline=datetime.now(timezone.utc) + timedelta(minutes=10))
    assert (await timeouts(ctx))["pay_reminded"] == 1
    async with ctx["maker"]() as s:
        assert abs((services.aware((await s.get(Order, floor.id)).updated_at) - old).total_seconds()) < 1


# ---- the other moments ----

@pytest.mark.parametrize("act,key", [
    (lambda f: f.s("shop-cancel", reason="damaged"), "cancelled_refund"),
    (lambda f: edit(f.ctx, f.id, refund_status="due"), None),
])
async def test_cancel_after_payment_says_the_money_comes_back(ctx, floor, act, key):
    await floor.upto("paid"); before = await told(ctx, floor)
    await act(floor)
    after = titles(await told(ctx, floor))[len(before):]
    assert after == ([title(key)] if key else [])


async def test_refund_payment_refused_and_complaint(ctx, floor, admin):
    await floor.upto("declared"); await floor.s("payment-not-received")
    await floor.f("pay", method="upi"); await floor.f("dispute", reason="x")
    await resolve(floor, admin, outcome="refund"); await floor.s("refund-given", method="upi")
    rows = await told(ctx, floor)
    assert titles(rows) == [title("payment_refused"), title("report_refund"), title("refund_given")]
    assert farmer_alerts.rupees((await floor.seen())["item_total_paise"]) in rows[-1][1]


async def test_reject_and_no_answer(ctx, floor):
    await floor.upto("requested"); await floor.s("reject", reason="out_of_stock")
    await floor.upto("requested")
    async with ctx["maker"]() as s: await run_timeouts(s, datetime.now(timezone.utc) + timedelta(days=3))
    assert titles(await told(ctx, floor)) == [title("rejected"), title("expired_shop")]


async def test_delivery_steps(ctx, farmer, shop, driver):
    c = ctx["client"]; f = Shopfloor(ctx, farmer, shop)
    o = (await c.post(f"{API}/orders", headers=farmer, json={
        "shop_id": "s1", "fulfilment": "delivery", "village_id": "v1", "address": "x",
        "items": [{"product_id": "p7", "qty": 1}]})).json()
    f.id = o["id"]
    async def d(path, **body):
        r = await c.post(f"{API}/orders/{o['id']}/{path}", headers=driver, json=body or None)
        assert r.status_code == 200, (path, r.text)
    await f.s("accept"); assert titles(await told(ctx, f)) == [title("finding_driver")]
    await c.patch(f"{API}/drivers/me", headers=driver, json={"is_online": True})
    await d("driver-accept"); await told(ctx, f)
    await d("driver-release", reason="tyre"); await told(ctx, f)
    await d("driver-accept"); await told(ctx, f)
    await f.f("pay", method="upi"); await f.s("confirm-payment")
    await d("driver-release", reason="tyre"); await d("driver-accept"); await f.s("ready")
    await f.s("collect", code=(await f.seen())["pickup_code"])
    await d("arriving"); await d("report", kind="farmer_unavailable")
    await d("deliver", otp=o["delivery_otp"])
    # The driver's own alerts are sent at once, the rest through the relay.
    got = titles(await told(ctx, f))
    assert sorted(got) == sorted(title(k) for k in (
        "finding_driver", "driver_found", "driver_left", "driver_found", "payment_confirmed", "driver_left",
        "new_driver", "on_the_way", "driver_close", "driver_waiting", "delivered"))


# ---- registering ----

async def test_language_can_come_before_the_phone_has_a_token(ctx, floor):
    assert (await register(floor, lang="te")).status_code == 200
    await floor.upto("accepted")
    assert titles(await told(ctx, floor)) == [title("pay_now", "te")]


async def test_old_apps_that_send_only_a_token_still_work(ctx, floor, sent):  # noqa: F811
    assert (await register(floor, token=TOKEN)).status_code == 200
    await floor.upto("accepted"); await relay_once(ctx["maker"]); await services.drain_pushes()
    msg = next(m for _, batch in sent for m in batch if m["to"] == TOKEN)
    assert "channelId" not in msg  # never name a channel the app may not have


async def test_turning_alerts_off_stops_pushes(ctx, floor, sent):  # noqa: F811
    await register(floor, token=TOKEN, lang="en")
    assert (await register(floor, off=True)).status_code == 200
    await floor.upto("accepted"); await relay_once(ctx["maker"]); await services.drain_pushes()
    assert not [m for _, batch in sent for m in batch if m["to"] == TOKEN]


async def test_bad_registrations_are_refused(ctx, floor):
    for body in ({}, {"token": "  "}, {"token": ""}, {"lang": "hi"}):
        assert (await register(floor, **body)).status_code == 422, body


async def test_my_alerts_lists_only_mine_newest_first(ctx, floor, shop):
    await register(floor, lang="te")
    await floor.upto("accepted"); await told(ctx, floor)
    await floor.f("pay", method="upi"); await floor.s("confirm-payment"); await told(ctx, floor)
    rows = (await floor.c.get(f"{API}/me/alerts", headers=floor.farmer)).json()
    assert [r["title"] for r in rows] == [title("payment_confirmed", "te"), title("pay_now", "te")]
    assert rows[0]["order_id"] == floor.id and rows[0]["pushed"] is False
    theirs = (await floor.c.get(f"{API}/me/alerts", headers=shop)).json()
    assert not {r["id"] for r in rows} & {r["id"] for r in theirs}
    assert (await floor.c.get(f"{API}/me/alerts")).status_code == 401


async def test_old_events_without_the_new_fields_are_still_delivered(ctx, floor):
    # Events queued by the version before this one carry only title and body.
    from app.events import emit, note
    async with ctx["maker"]() as s:
        me = (await s.execute(select(User.id).where(User.phone == "9000000020", User.role == "farmer"))).scalar()
        await emit(s, "order.accepted.v1", "order", "o", notifications=[note(me, "Order update", "Order accepted", "o")])
        await s.commit()
    assert await told(ctx, floor) == [("Order update", "Order accepted")]
    async with ctx["maker"]() as s:
        assert {e.status for e in (await s.execute(select(OutboxEvent))).scalars()} == {"done"}
