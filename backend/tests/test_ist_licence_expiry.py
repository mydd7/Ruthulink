"""#191: licence expiry is an India-local date. On the UTC production
container date.today() lags IST by a day between 00:00-05:29 IST, so a
shop whose authorisation expired yesterday IST stayed orderable."""
from datetime import date, datetime, timezone
from types import SimpleNamespace

from app import services
from app.services import ist_today, shop_orderable, shop_visible

# 19:00 UTC on 20 Dec = 00:30 IST on 21 Dec.
JUST_AFTER_MIDNIGHT_IST = datetime(2026, 12, 20, 19, 0, tzinfo=timezone.utc)


def _shop(expiry):
    return SimpleNamespace(status="approved", authorisation_expiry=expiry,
                           owner_id="owner-1", is_open=True)


def test_ist_today_uses_india_calendar():
    assert ist_today(JUST_AFTER_MIDNIGHT_IST) == date(2026, 12, 21)
    # 18:29 UTC = 23:59 IST same day; 18:30 UTC flips the IST date.
    assert ist_today(datetime(2026, 12, 20, 18, 29, tzinfo=timezone.utc)) == date(2026, 12, 20)
    assert ist_today(datetime(2026, 12, 20, 18, 30, tzinfo=timezone.utc)) == date(2026, 12, 21)


def test_expired_yesterday_ist_not_visible_or_orderable():
    today = ist_today(JUST_AFTER_MIDNIGHT_IST)
    assert not shop_visible(_shop(date(2026, 12, 20)), today)
    assert not shop_orderable(_shop(date(2026, 12, 20)), today)
    # Expiring today IST is still valid through the day.
    assert shop_visible(_shop(date(2026, 12, 21)), today)
    assert shop_orderable(_shop(date(2026, 12, 21)), today)


def test_shop_visible_default_today_is_ist(monkeypatch):
    monkeypatch.setattr(services, "ist_today", lambda now=None: date(2026, 12, 21))
    assert not shop_visible(_shop(date(2026, 12, 20)))
    assert shop_visible(_shop(date(2026, 12, 21)))
