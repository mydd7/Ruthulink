# Data safety form answers (cross-checked 2026-12-20)

Sources checked: `apps/{farmer,shop,delivery}/app.json` (permissions/plugins)
and `backend/app/models.py`. Re-check against Play Console definitions at
submission time. Declare per app; differences are noted.

## Permissions actually requested (all three apps)

- `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` (expo-location).
- `RECORD_AUDIO` is explicitly blocked in all three apps; no microphone use.
- Camera/photos: farmer app requests neither (`CAMERA` blocked, image-picker
  camera/photos permissions off — #129); shop (licence/bill photos) and
  delivery (handover/report photos) request camera + photo access with
  purpose strings.
- Plugins: expo-router, expo-notifications, expo-location, expo-image-picker,
  expo-secure-store, expo-font (farmer also expo-web-browser for Google
  sign-in). No ads SDK, no analytics SDK, no crash-reporting SDK in the apps.

## Answers common to all three apps

- Collects user data: **Yes**. Data encrypted in transit: **Yes** (HTTPS).
- Account creation: **Yes** (mobile + password; farmer also Google sign-in).
- Account deletion: **Yes** — in-app (Profile → Delete account) plus a web
  request page once published (#5).
- Data sold: **No**. Ads: **No**.
- Never collected: Aadhaar numbers, biometrics, bank/card details. The
  platform never holds customer money; farmers pay the shop directly and the
  delivery fee directly to the driver.

## Data types collected (declare: collected, app functionality; shared only
## with the shop/driver fulfilling the user's own order)

| Play data type | Farmer | Shop | Delivery | Notes |
|---|---|---|---|---|
| Name | Yes | Yes | Yes | Account/profile name |
| Email address | Yes (Google sign-in) | No | No | Only when farmer uses Google |
| Phone number | Yes | Yes | Yes | Login + order contact |
| Address | Yes | Yes | No | Farmer delivery address; shop address |
| Precise location | Yes | Yes | Yes | See location notes below |
| Approximate location | Yes | Yes | Yes | Coarse permission also declared |
| Photos | No | Yes | Yes | Farmer app has no photo upload (camera/photos off, #129); shop/delivery only user-chosen uploads (bill, licence, handover/report/loading photos). A farmer seeing the driver's handover photo is viewing another user's data, not collection from the farmer |
| App activity (orders, ratings, disputes) | Yes | Yes | Yes | Order history, ratings, dispute/report notes |
| Device or other IDs | Yes | Yes | Yes | Expo push token, if notifications allowed |
| Other financial info | No | Yes | No | Shop UPI ID, shown so farmers pay the shop directly |
| Other info | No | Yes | Yes | Shop authorisation no./expiry; driver vehicle no., licence no./expiry. Purpose: identity and eligibility checks by admin |

## Location notes (declare honestly per app)

- **Farmer:** location only when the user taps to use it (nearest shops, drop
  pin). No background tracking. The drop point is shared with the assigned
  driver/shop for that order.
- **Shop:** location only when the owner sets/captures the shop pin at
  claim/registration. No background tracking.
- **Delivery:** precise location is sent while a trip is active (foreground,
  app open) so the farmer/shop/admin can see the assigned driver approaching;
  offers to unassigned drivers do not include farmer details, and the last
  point is cleared when the trip ends. Handover GPS point is stored with the
  delivery proof. No background-location permission is requested — if a
  future build adds background location, this form and the privacy policy
  must be updated before submission, and Play's background-location
  declaration will apply.

## Sharing

Order details are shared with the shop (and assigned driver) fulfilling that
order, at the user's direction. Data is processed by our hosting/database
providers (Cloudflare, Neon) to run the service. Nothing is sold or shared
for advertising. If Play's "shared" definition at submission time treats
user-directed order sharing as sharing, declare it that way in Console.
