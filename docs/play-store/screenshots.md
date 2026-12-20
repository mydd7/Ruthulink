# Screenshot capture checklist

Play requires 2–8 phone screenshots per app (PNG/JPEG, 16:9 or 9:16, each
side 320–3840px). Capture from a real Android build (#6) on a phone-sized
device/emulator — never mock screenshots, never web exports presented as the
app. Use real catalogue/shop data; do not show demo prices, demo support
contact, or personal phone numbers/addresses. English set first; repeat in
Telugu if feasible. Note device + build version with the captured set.

## Farmer (target 6)

1. Home with nearest shops + location banner state resolved.
2. Shop list/map toggle with honest exact/approximate pins.
3. Product page with branded bag visual, MRP cap and stock label.
4. Cart/checkout showing pickup vs delivery and fee before ordering.
5. Order tracking with driver accepted before payment step.
6. Telugu home screen.

## Shop (target 5)

1. Claim-your-shop search over the directory.
2. Stock screen with price-at-or-below-MRP editing.
3. New-order alert / order detail with accept-reject window.
4. Orders list with next-step states.
5. Sales summary (real data only; empty state if none).

## Delivery (target 5)

1. Trip offers with bags/weight/fee.
2. Active trip navigation to shop, then farmer.
3. Handover confirmation (delivery code entry).
4. Earnings from server records.
5. Profile with online toggle.

Store captured files under `docs/play-store/screenshots/<app>/` in the PR
that adds them, and tick issue #7's screenshot criterion only then.
