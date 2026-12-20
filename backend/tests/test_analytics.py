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


def test_demand_report_buckets_by_ist_week_and_counts_real_orders_only():
    from datetime import date
    from app.analytics import demand_report
    # 2026-12-14 is a Monday. 19:00 UTC Sunday = 00:30 IST Monday, so the
    # late-UTC order belongs to the next IST week.
    def order(state, when, village="v1", fulfilment="delivery", total=10000):
        return NS(state=state, created_at=when, village_id=village,
                  fulfilment=fulfilment, item_total_paise=total)
    orders = [
        order("delivered", datetime(2026, 12, 15, 5, 0, tzinfo=timezone.utc)),
        order("cancelled", datetime(2026, 12, 16, 5, 0, tzinfo=timezone.utc), total=99900),
        order("collected", datetime(2026, 12, 20, 19, 0, tzinfo=timezone.utc),
              village=None, fulfilment="pickup", total=5000),
        order("returned", datetime(2026, 12, 21, 5, 0, tzinfo=timezone.utc)),
        order("paid", datetime(2026, 12, 21, 6, 0, tzinfo=timezone.utc)),
        order("disputed", datetime(2026, 12, 21, 7, 0, tzinfo=timezone.utc), total=77700),
    ]
    villages = {"v1": NS(name="Balemla", mandal="Suryapet")}
    r = demand_report(orders, villages, weeks=2, end_date=date(2026, 12, 23))
    assert [w["week_start"] for w in r["weeks"]] == ["2026-12-14", "2026-12-21"]
    assert r["weeks"][0] == {"week_start": "2026-12-14", "orders": 2, "completed": 1,
                             "cancelled": 1, "returned": 0, "disputed": 0, "in_progress": 0,
                             "completed_item_total_paise": 10000}  # cancelled value excluded
    assert r["weeks"][1]["orders"] == 4 and r["weeks"][1]["completed"] == 1
    assert r["weeks"][1]["returned"] == 1 and r["weeks"][1]["in_progress"] == 1
    # Disputed is its own bucket, not in-progress, and adds no completed value.
    assert r["weeks"][1]["disputed"] == 1
    assert r["weeks"][1]["completed_item_total_paise"] == 5000
    assert r["fulfilment"] == {"pickup": 1, "delivery": 5}
    assert r["villages"][0]["village"] == "Balemla" and r["villages"][0]["orders"] == 5
    assert r["villages"][1]["village"] == "No village recorded"
    assert r["mandals"][0] == {"mandal": "Suryapet", "orders": 5, "completed": 1}


def test_demand_report_zero_fills_empty_weeks():
    from datetime import date
    from app.analytics import demand_report
    r = demand_report([], {}, weeks=3, end_date=date(2026, 12, 23))
    assert r["orders"] == 0 and len(r["weeks"]) == 3
    assert all(w["orders"] == 0 for w in r["weeks"])
    assert r["villages"] == [] and r["mandals"] == []
