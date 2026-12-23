# Play Console declarations pack — Farmer + Shop (prepared 2026-12-23)

Copy-paste source for Play Console. Farmer + Shop first; Delivery later
(its listing/data-safety rows stay in `listings.md` / `data-safety.md` for
that later submission). Nothing here is submitted yet. Re-check every answer
against the live Console wording at submission time — Google's definitions
change. Open inputs that still need Sathish: real support contact (#4),
publishing privacy/deletion URLs (#5), AAB builds (#6), screenshots from a
real Android build (#7), Telugu native review (#23), whether the temporary
name "RythuLink" is final.

## Listing copy check (character counts verified 2026-12-23)

Limits: title ≤30, short description ≤80, full description ≤4000.
Counts below were measured from `listings.md` by
`scripts/check-play-pack.py`; re-run it after any copy edit.

| Field | Farmer (`in.rythulink.farmer`) | Shop (`in.rythulink.shop`) |
|---|---|---|
| Category | Shopping | Business |
| Title | `RythuLink Farmer` — 16/30 | `RythuLink Shop` — 14/30 |
| Short EN | 68/80 | 72/80 |
| Short TE (draft, #23) | 58/80 | 79/80 |
| Full EN | 962/4000 | 665/4000 |
| Full TE (draft, #23) | 555/4000 | 398/4000 |
| Store icon | `assets/farmer-icon-512.png` (512×512) | `assets/shop-icon-512.png` (512×512) |
| Feature graphic | `assets/farmer-feature-graphic-1024x500.png` | `assets/shop-feature-graphic-1024x500.png` |
| Phone screenshots | Not yet — real Android build required (#6/#7, see `screenshots.md`) | Not yet — same |
| Privacy policy URL | Not published yet (#5); source `apps/admin/public/privacy.html` | Same URL |
| Support email/phone | **TODO — Sathish to supply (#4); do not enter a demo/example contact** | Same |
| App name final? | **TODO — Sathish to confirm "RythuLink" is final before first upload** (package ids/titles are hard to change after) | Same |

Claims check: listing copy promises no ratings, sales counts or prices;
urea is availability-only, subsidised products pickup-only, prices above
MRP blocked, platform never holds money — all match shipped behaviour.
English copy is final-ready; Telugu stays draft until #23 review — submit
English-only listings rather than unreviewed Telugu if #23 is still open.

## Content rating questionnaire (both apps)

Answer honestly; expected outcome is a low age rating, but target audience
below is still 18+ because the apps are for adult farmers/shop owners.

| Question theme | Answer (Farmer) | Answer (Shop) |
|---|---|---|
| Violence, sexual content, profanity, horror | No | No |
| Gambling / simulated gambling | No | No |
| Alcohol, tobacco, drugs references | No (fertiliser retail only) | No |
| User-generated content / user interaction | Limited: ratings and dispute/report text shared with the fulfilling shop/driver; no public feed, no open chat, no location sharing with strangers | Limited: order/dispute text with the ordering farmer; no public feed or open chat |
| Shares user location with other users | Only the delivery point with the assigned shop/driver for the user's own order | Shop pin is a business location shown to farmers browsing shops |
| Digital purchases | No in-app purchases; payment is direct to shop/driver outside the app (see Financial features) | No |
| Ads | No ads | No ads |

If the questionnaire offers a category choice, pick the shopping/business
app category that matches the listing category above.

## Target audience and content

- Target age group: **18 and over** only (both apps). Do not tick any
  under-18 group; the apps are not directed at children and collect account,
  location and order data from adults.
- "Appeals to children" / designed-for-families: **No**.
- Teacher-approved / family programme: not applicable.

## Ads, government, health, news declarations

| Declaration | Farmer | Shop | Why |
|---|---|---|---|
| Contains ads | No | No | No ads SDK; nothing advertised |
| Government app | No | No | Private service; not a government entity. Urea booking is handed off to the Telangana Fertilizer Booking App / MeeSeva — do not imply government affiliation in listing or graphics |
| Health app / health features | No | No | No health data or medical features |
| News app | No | No | No news content |
| COVID-19 / contact tracing | No | No | Not applicable |

## Financial features declaration

Reasoning (apply the same logic to whatever options Console shows):

- The platform **never holds customer money**, has no wallet, no stored
  balance, no lending/credit, no investment, no crypto, no insurance, and
  takes no platform fee in this version.
- Farmers pay the **shop directly** (UPI to the shop's own UPI ID, or cash
  as the shop accepts) and pay any delivery fee **directly to the driver**.
  The shop is the seller and issues its own bill.
- The apps collect no bank/card details. The only financial datum stored is
  the shop's UPI ID, displayed so farmers can pay the shop (Data Safety:
  "Other financial info" for Shop only).
- There are **no in-app purchases** and no digital goods; fertiliser is a
  physical good sold by the shop, so Play Billing does not apply.
- Therefore declare **no financial features** of the regulated kinds
  (banking, lending, payments processing, money transfer, trading). If
  Console forces a "payments" style answer because money changes hands
  between users, answer with the direct-to-shop/driver explanation above
  and re-check policy at submission time; do not claim to be a payment
  service.

## Data Safety cross-check (2026-12-23)

Source of truth: `data-safety.md` (cross-checked 2026-12-20 against
`app.json` permissions + `backend/app/models.py`), re-verified against the
current `apps/farmer/app.json` and `apps/shop/app.json` for this pack:

- Farmer permissions: coarse + fine location only; `RECORD_AUDIO` and
  `CAMERA` blocked; image-picker camera/photos/microphone all off.
- Shop permissions: coarse + fine location; `RECORD_AUDIO` blocked;
  camera + photos purpose strings for licence/bill uploads.
- Plugins (both): expo-router, expo-notifications, expo-location,
  expo-image-picker, expo-secure-store, expo-font; Farmer also
  expo-web-browser (Google sign-in). No ads/analytics/crash SDK.
- Declare per `data-safety.md` table: Name, Phone, Address, Precise +
  Approximate location, App activity, Device IDs (push token) for both;
  Email only Farmer (Google sign-in); Photos, Other financial info (UPI ID)
  and Other info (licence no./expiry) only Shop.
- Collected: yes. Shared: only with the shop/driver fulfilling the user's
  own order, at the user's direction; processed by Cloudflare/Neon hosting.
  Sold: no. Encrypted in transit: yes (HTTPS). Account creation: yes.
  Account deletion: yes — in-app (Profile → Delete account) plus web page
  once published (#5).
- The privacy policy source (`apps/admin/public/privacy.html`) says the
  same things in user language; keep the two in sync if either changes.

## Permission justifications (Console / review notes)

- **Precise + approximate location (Farmer):** only when the user taps to
  find nearest shops or set a delivery point; village picker works without
  GPS; no background location.
- **Precise + approximate location (Shop):** only when the owner taps to
  place the shop's exact map pin at claim/registration; no background
  location, no tracking.
- **Camera + photos (Shop only):** owner-chosen uploads of the shop
  authorisation (licence) and order bills for approval/verification.
  Farmer requests neither.
- **Notifications:** order alerts (new order, driver accepted, payment
  step, handover). Optional; app works without them.
- No microphone, contacts, SMS, call-log, background-location or
  all-files access in either app. If a future build adds any of these,
  update this pack, `data-safety.md` and the privacy policy before upload.

## App access (reviewer instructions)

Use `app-access-template.md`. Reviewer credentials must be created by/for
Sathish at submission time — this pack contains placeholders only, never
real credentials (public repo).
