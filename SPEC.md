# RythuLink — build specification (from Sathish, 2026-12-16)

Temporary name. Three release-quality mobile apps, a backend and a web admin
panel. Work start to finish without waiting. When unsure, pick the simplest
safe option and record it in DECISIONS.md. Do not buy anything, create
accounts, message real people, or publish to any store.

## Product
Farmers in Telangana find nearby licensed fertiliser shops, compare price and
stock, order, pay the shop, and collect or get delivery. The shop is the seller
and issues the bill. The platform never owns stock and never holds customer
money. Individual orders only: no group orders.

Key decision: for delivery orders a driver must accept BEFORE the farmer pays,
because money goes straight to the shop and otherwise the farmer would chase
the shop for a refund if no driver is found. Pickup orders skip driver steps;
farmer shows a pickup code. Subsidised products are pickup-only (farmer must
verify at shop). Urea shows availability only. Delivery fee is shown before
ordering and paid directly to the driver at handover.

## Stack
- Monorepo: pnpm workspaces + Turborepo
- Mobile: Expo SDK 58 (React Native 0.88), TypeScript strict, Expo Router.
  Read current Expo docs before using any API; do not rely on memory for SDK 58.
- apps/farmer, apps/shop, apps/delivery: separate name/icon/package ID
- packages/ui, packages/api (typed client generated from OpenAPI), packages/i18n
- TanStack Query, Zustand, react-hook-form + zod, FlashList, Reanimated,
  expo-notifications, expo-location, expo-image-picker
- Backend: FastAPI, async SQLAlchemy 2, Alembic, PostgreSQL + PostGIS,
  Redis + worker for timers/notifications
- apps/admin: React + Vite
- Docker Compose for backend, database, Redis, admin
- Android first, iOS-compatible

## Language
English default, Telugu second, selectable on first screen and in settings.
No hard-coded strings. Every screen fits both languages without cut-off.

## Order flow (exact)
1. Farmer searches, compares, chooses pickup/delivery, sends order request.
2. Shop accepts/rejects within 30 min of opening hours. Accepting reserves stock.
3. Delivery only: delivery partner must accept BEFORE farmer is asked to pay.
   If nobody accepts in 30 min, offer pickup or cancel.
4. Farmer pays shop: UPI to shop's own UPI ID, or cash at shop for pickup.
   60 minutes to pay by UPI.
5. Shop confirms payment, packs, uploads bill photo, marks ready.
6. Pickup: farmer shows pickup code, shop enters it. Delivery: driver shows
   code, shop enters it, driver confirms bag count.
7. Delivery: driver hands over, enters farmer OTP. Farmer pays delivery fee
   directly to driver by UPI or cash.
States: requested, accepted, awaiting_driver, awaiting_payment, paid, ready,
collected, out_for_delivery, delivered, rejected, cancelled, expired, disputed.
Every timeout releases reserved stock. Two orders must never take same stock.
Every state change sends push + live screen update.

## Apps
Farmer: language > phone OTP > name/village (GPS or list) > home (search,
categories, nearby shops, reorder) > product page (shops, price, stock,
distance, updated time) > shop page (licence, hours, call) > cart one shop >
pickup/delivery > summary (item total + delivery fee) > live tracking > pay >
rate/report > history > profile/addresses/help/delete account.

Shop: register (details, authorisation no., expiry, document photo, UPI ID,
hours) > waiting approval > home (new orders + sound, daily stock reminder) >
stock (+/- large, price, out-of-stock switch) > order (accept, reject+reason,
confirm payment, upload bill, mark ready, enter pickup code) > history/sales
summary > open/closed switch.

Delivery: register (name, vehicle, load capacity, licence photo) > approval >
online/offline > trip offers (shop, village, bags, weight, distance, fee) >
accept > navigate (Google Maps) > pickup code + bag count > handover OTP >
mark fee received > report damage / farmer not available > history/earnings.

Admin: approve/suspend shops+drivers; products, MRPs, villages, delivery fee
rules; orders; disputes; audit log.

## Rules
- Only shops with valid unexpired authorisation shown
- Block price above MRP
- Urea: availability only, no ordering; point to Telangana Fertilizer Booking
  App or MeeSeva
- Other subsidised: pickup only + verify-at-shop notice
- Delivery only non-subsidised, only when vehicle capacity fits weight
- Never collect/store Aadhaar or biometrics
- Refunds by shop directly; app tracks dispute
- No platform fee v1; keep shop subscription field
- Razorpay Route / Cashfree Easy Split adapter, switched OFF

## UX/UI (top priority)
Design screen map + design system BEFORE screens: docs/UX_FLOW.md. One main
action per screen, fixed bottom thumb reach. Large text, >=48dp targets,
strong sunlight contrast, icons with labels. First order <2 min; shop stock
update <1 min. Skeletons, friendly empty states, clear errors+retry. Small
low-cost Android, slow 3G, cached offline, queued retry actions. 60fps,
light haptics. Permissions only when needed with plain reason. Calm,
trustworthy, consistent, different accent per app.

## Release readiness
Icons/splash placeholders, versions, EAS profiles (dev/preview/production),
privacy/terms screens, in-app account deletion, support/grievance screen,
forced-update check, crash reporting, rate limits, role checks every API,
private document storage, input validation, audit log, backups documented.

## API keys
Every key in .env.example with where to get it: SMS OTP, Firebase/Expo push,
maps, file storage, crash reporting, payment adapter, EAS project IDs.
Everything runs WITHOUT keys via mocks. Mock OTP on screen in dev builds only.
No secrets in code/apps.

## Demo data
12 products, 6 shops, 5 villages, 3 drivers, 10 farmers, obviously fake
names/phones/licence numbers/UPI IDs.

## Build order
1 UX_FLOW/design system/data model/state machine; 2 backend+tests;
3 farmer; 4 shop; 5 admin approvals; 6 delivery; 7 release+docs.

## Test before finishing
Backend tests: states, timeouts, stock reservation, MRP, role access, OTP.
Type-check, lint, component tests all apps. Export each app for web,
screenshots every screen 360px EN+TE, inspect and fix cut-off/overlap/
contrast/confusion. Maestro flows each app; say plainly if not run on device.
Start everything from clean copy using only README.

## Deliver
Source, README, .env.example, DECISIONS.md, docs/UX_FLOW.md, demo logins,
screenshots, run-on-phone steps, EAS Android build steps, plain list of what
works / mocked / not tested on real device. Do not call anything complete
unless you ran it.

## Play Store note
Personal developer account created after 13 Nov 2023 needs closed test with
12 testers for 14 days before public. With three apps, start early or register
as organisation. (Document this; do not create accounts.)
