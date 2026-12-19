"""Pure checks for the delivery numbers (#56)."""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace as NS
from app.analytics import delivery_stats

T0 = datetime(2026, 12, 19, 8, 0, tzinfo=timezone.utc)


def audit(action, minutes, detail="", actor=None):
    return NS(action=action, created_at=T0 + timedelta(minutes=minutes), detail=detail, actor_id=actor)


def test_medians_come_from_audit_timestamps():
    o1 = NS(id="o1", state="delivered", driver_id="d1", delivery_fee_paise=15000, shop_id="s1",
            drop_lat=17.1, drop_lng=79.0)
    o2 = NS(id="o2", state="delivered", driver_id="d1", delivery_fee_paise=17000, shop_id="s1",
            drop_lat=None, drop_lng=None)
    audits = {
        "o1": [audit("order.awaiting_driver", 0), audit("order.awaiting_payment", 4, "driver accepted before payment"),
               audit("order.ready", 30), audit("order.out_for_delivery", 40), audit("order.delivered", 70)],
        "o2": [audit("order.awaiting_driver", 0), audit("order.awaiting_payment", 10, "driver accepted before payment"),
               audit("order.ready", 30), audit("order.out_for_delivery", 50), audit("order.delivered", 110)],
    }
    drivers = {"d1": NS(id="d1", name="Raju", rating=None, rating_count=None, user_id="u1")}
    shops = {"s1": NS(lat=17.0, lng=79.0)}
    s = delivery_stats([o1, o2], audits, drivers, shops)
    assert s["median_minutes_to_accept"] == 7.0
    assert s["median_minutes_wait_at_shop"] == 15.0
    assert s["median_minutes_on_road"] == 45.0
    assert s["avg_fee_paise"] == 16000
    assert s["avg_km_per_trip"] == 11.1  # only the order with a drop pin counts
    assert s["failed_rate"] == 0.0
    assert s["drivers"][0]["rating"] is None


def test_no_orders_gives_no_numbers():
    s = delivery_stats([], {}, {}, {})
    assert s["orders"] == 0 and s["failed_rate"] is None and s["avg_fee_paise"] is None


def test_a_handed_back_trip_still_counts_as_accepted_for_that_driver():
    o = NS(id="o", state="delivered", driver_id="d2", delivery_fee_paise=15000, shop_id="s1",
           drop_lat=None, drop_lng=None)
    audits = {"o": [
        audit("order.awaiting_driver", 0),
        audit("order.awaiting_payment", 2, "driver accepted before payment", actor="u1"),
        audit("order.awaiting_driver", 20, "driver released: breakdown", actor="u1"),
        audit("order.awaiting_payment", 25, "driver accepted before payment", actor="u2"),
        audit("order.delivered", 90),
    ]}
    drivers = {"d1": NS(id="d1", name="Raju", rating=None, rating_count=None, user_id="u1"),
               "d2": NS(id="d2", name="Imran", rating=None, rating_count=None, user_id="u2")}
    rows = {r["driver_id"]: r for r in delivery_stats([o], audits, drivers, {})["drivers"]}
    assert rows["d1"]["accepted"] == 1 and rows["d1"]["released"] == 1 and rows["d1"]["delivered"] == 0
    assert rows["d2"]["accepted"] == 1 and rows["d2"]["delivered"] == 1
