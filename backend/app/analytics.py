"""Delivery numbers for operations (#56), computed only from real records:
order rows and the audit log that transition() writes for every state
change. Pure functions so they are unit-testable without a database."""
from statistics import median

from .services import aware, haversine_km


def _minutes(a, b):
    return (aware(b) - aware(a)).total_seconds() / 60


def _first(rows, pred, after=None):
    for r in rows:
        if after is not None and aware(r.created_at) < aware(after):
            continue
        if pred(r):
            return r
    return None


def _med(values):
    return round(median(values), 1) if values else None


def delivery_stats(orders, audits_by_order, drivers_by_id, shops_by_id):
    """orders: delivery orders in the window. audits_by_order: {order_id:
    [AuditLog, oldest first]}. Returns totals, medians (minutes) and a row
    per driver. A median is None when there are no samples, never a guess."""
    accept_min, shop_wait_min, ride_min, km, fees = [], [], [], [], []
    per_driver = {}
    delivered = returned = released = 0
    cancelled_waiting = 0

    def drow(did):
        d = drivers_by_id.get(did)
        return per_driver.setdefault(did, {
            "driver_id": did, "name": d.name if d else "", "accepted": 0, "delivered": 0,
            "returned": 0, "released": 0, "rating": d.rating if d else None,
            "rating_count": (d.rating_count or 0) if d else 0})

    for o in orders:
        rows = audits_by_order.get(o.id, [])
        waiting = _first(rows, lambda r: r.action == "order.awaiting_driver")
        accepted = _first(rows, lambda r: (r.detail or "").startswith("driver accepted"),
                          after=waiting.created_at if waiting else None)
        if waiting and accepted:
            accept_min.append(_minutes(waiting.created_at, accepted.created_at))
        ready = _first(rows, lambda r: r.action == "order.ready")
        out = _first(rows, lambda r: r.action == "order.out_for_delivery")
        if ready and out and aware(out.created_at) >= aware(ready.created_at):
            shop_wait_min.append(_minutes(ready.created_at, out.created_at))
        done = _first(rows, lambda r: r.action == "order.delivered")
        if out and done:
            ride_min.append(_minutes(out.created_at, done.created_at))
        n_released = sum(1 for r in rows if (r.detail or "").startswith("driver released"))
        released += n_released
        went_back = any(r.action == "order.returning" for r in rows)
        if o.state == "delivered":
            delivered += 1
            fees.append(o.delivery_fee_paise or 0)
            shop = shops_by_id.get(o.shop_id)
            if shop and shop.lat and o.drop_lat is not None and o.drop_lng is not None:
                km.append(haversine_km(shop.lat, shop.lng, o.drop_lat, o.drop_lng))
        if went_back:
            returned += 1
        if o.state in ("cancelled", "expired") and accepted is None:
            cancelled_waiting += 1
        if o.driver_id:
            row = drow(o.driver_id)
            row["delivered"] += 1 if o.state == "delivered" else 0
            row["returned"] += 1 if went_back else 0
        for r in rows:
            detail = r.detail or ""
            if not r.actor_id or not (detail.startswith("driver accepted") or detail.startswith("driver released")):
                continue
            # The actor is the driver's user (or an admin for a release).
            # Count each accept on whoever accepted, so a trip a driver took
            # and handed back still counts for them (Muse's note on #108).
            did = next((d.id for d in drivers_by_id.values() if d.user_id == r.actor_id), None)
            if did:
                drow(did)["accepted" if detail.startswith("driver accepted") else "released"] += 1

    finished = delivered + returned
    return {
        "orders": len(orders),
        "delivered": delivered,
        "failed_deliveries": returned,
        "failed_rate": round(returned / finished, 3) if finished else None,
        "released": released,
        "cancelled_before_driver": cancelled_waiting,
        "median_minutes_to_accept": _med(accept_min),
        "median_minutes_wait_at_shop": _med(shop_wait_min),
        "median_minutes_on_road": _med(ride_min),
        "avg_km_per_trip": round(sum(km) / len(km), 1) if km else None,
        "avg_fee_paise": round(sum(fees) / len(fees)) if fees else None,
        "drivers": sorted(per_driver.values(), key=lambda r: (-r["delivered"], r["name"])),
    }
