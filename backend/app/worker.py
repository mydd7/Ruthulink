"""Timer + outbox-relay worker: shop accept 30min (opening hours), driver 30min -> offer
pickup/cancel flag, UPI pay 60min. Expiry releases reserved stock.
Run: python -m app.worker  (Redis if REDIS_URL set, else in-process loop)."""
import asyncio, logging, os
from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from .config import settings
from .db import SessionLocal, init_db
from .models import Order
from .services import release_stock, audit, aware
from .events import emit_order, note, relay_once

log = logging.getLogger("rythulink.worker")

async def run_timeouts(session, now=None):
    """Testable: apply all timeouts as of `now`. Commits. Returns counts."""
    now = aware(now) or datetime.now(timezone.utc)
    counts = {"shop_expired": 0, "driver_timeout": 0, "payment_expired": 0}
    orders = (await session.execute(select(Order).where(
        Order.state.in_(["requested", "awaiting_driver", "awaiting_payment"])))).scalars().all()
    for o in orders:
        if o.state == "requested" and o.shop_deadline and aware(o.shop_deadline) <= now:
            await release_stock(session, o); o.state = "expired"
            await audit(session, None, "order.expired", "order", o.id, "shop accept timeout")
            await emit_order(session, o, "order.expired.v1", reason="shop_accept_timeout",
                             notifications=[note(o.farmer_id, "Order expired", "Shop did not accept in time", o.id)])
            counts["shop_expired"] += 1
        elif o.state == "awaiting_driver" and o.driver_deadline and aware(o.driver_deadline) <= now:
            if o.driver_timeout_offer and o.payment_declared:
                pass  # paid trip handed back: never expire paid goods; admin reassigns
            elif o.driver_timeout_offer and aware(o.driver_deadline) + timedelta(hours=24) <= now:
                # Farmer ignored pickup/cancel offer for a day: release stock.
                await release_stock(session, o); o.state = "expired"
                await audit(session, None, "order.expired", "order", o.id, "driver timeout, no farmer choice")
                await emit_order(session, o, "order.expired.v1", reason="driver_timeout_no_choice",
                             notifications=[note(o.farmer_id, "Order expired", "No driver found", o.id)])
                counts["driver_timeout"] += 1
            elif not o.driver_timeout_offer:
                o.driver_timeout_offer = True  # offer pickup or cancel; stock stays reserved
                await audit(session, None, "order.driver_timeout", "order", o.id, "offer pickup/cancel")
                await emit_order(session, o, "order.driver_timeout.v1",
                             notifications=[note(o.farmer_id, "No driver yet", "Choose pickup or cancel", o.id)])
                counts["driver_timeout"] += 1
        elif o.state == "awaiting_payment" and o.payment_deadline and aware(o.payment_deadline) <= now \
                and not o.payment_declared:
            # Never expire a declared payment: farmer may already have paid
            # UPI while the shop is slow to confirm. Cash-undeclared expires
            # too, else reserved stock is locked forever.
            await release_stock(session, o); o.state = "expired"
            await audit(session, None, "order.expired", "order", o.id, "UPI payment timeout")
            await emit_order(session, o, "order.expired.v1", reason="payment_timeout",
                             notifications=[note(o.farmer_id, "Order expired", "Payment not completed in 60 minutes", o.id)])
            counts["payment_expired"] += 1
    await session.commit()
    return counts

async def main():
    logging.basicConfig(level=logging.INFO)
    await init_db()
    if settings.redis_url:
        try:
            import redis.asyncio as aioredis
            r = aioredis.from_url(settings.redis_url)
            await r.ping(); log.info("Worker connected to Redis")
        except Exception as e:
            log.warning("Redis unavailable (%s); in-process loop fallback", e)
    else:
        log.info("REDIS_URL unset; in-process timer loop")
    interval = int(os.getenv("WORKER_INTERVAL_SECONDS", "30"))
    while True:
        async with SessionLocal() as session:
            counts = await run_timeouts(session)
            if any(counts.values()): log.info("Timeouts: %s", counts)
        relayed = await relay_once(SessionLocal)
        if any(relayed.values()): log.info("Outbox relay: %s", relayed)
        await asyncio.sleep(interval)

if __name__ == "__main__":
    asyncio.run(main())
