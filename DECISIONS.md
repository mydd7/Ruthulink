# Decisions

Simplest safe option chosen where the spec was open. Date: 2026-12-16.

1. Driver accepts before farmer pays (delivery); pickup skips driver steps;
   subsidised pickup-only; urea availability-only; delivery fee paid directly
   to driver. Platform never holds money; shop is seller. (User decision.)
2. Backend runs without Docker for local dev/tests: SQLite (aiosqlite) by
   default, PostgreSQL+PostGIS via DATABASE_URL / Docker Compose in production.
   PostGIS used when available; distance falls back to haversine in Python so
   SQLite demo behaves the same. Redis optional: in-process timer/notification
   fallback when REDIS_URL unset; worker uses Redis when present.
3. No Docker/pnpm on this machine's PATH: pnpm via `npx -y pnpm@10`, pinned in
   packageManager. docker-compose.yml authored but not run here (no docker).
4. Demo/offline mode: apps ship with seeded demo data (same 12/6/5/3/10 set)
   used when EXPO_PUBLIC_DEMO_MODE=1 or the API is unreachable, so screens,
   screenshots and phone preview work keyless. Real API used when configured.
   Language deep link `?lang=te|en` on web for screenshots; persisted in app.
5. Mock OTP is 123456, returned/shown only when APP_ENV=development and in
   __DEV__ builds. Production requires a real SMS provider key.
6. Money as integer paise everywhere; prices displayed in rupees.
7. Payment adapter (Razorpay Route / Cashfree Easy Split) present behind
   PAYMENT_ADAPTER=off; v1 is direct UPI to shop + cash, fee to driver.
8. Push: Expo push when tokens exist; mock logger otherwise. Live updates:
   polling via TanStack Query refetch (5s on tracking) instead of websockets
   for v1 simplicity on slow networks; state change also writes a notification
   row + push attempt.
9. Offline queue: mutations attempted offline are queued (persisted on web via
   localStorage, in-memory + SecureStore-backed on native) and retried.
10. Admin is a single-page React+Vite app with demo data fallback, same API.
11. Icons/splash are generated placeholders (solid accent + initial letter).
12. Telugu translations written for all UI strings; product/shop proper nouns
    stay as names. Needs native-speaker review before launch.
13. Screenshots taken from web exports at 360px in EN and TE (no device/
    emulator in this environment); Maestro flows written, not run on device.
14. React pinned exactly 19.3.0 and react-dom 19.3.0 in every app: a
    19.3.0/19.3.1 mix renders a blank web export (React error #527).
15. TypeScript ~5.9.3 (not the SDK 58 template's 6.0) for tooling stability;
    strict mode on everywhere.
16. pnpm via npx in this sandbox (no pnpm/docker on PATH; workspace FS forbids
    chown, so lockfile updates need a fresh lockfile here — normal machines
    are unaffected). `packageManager: pnpm@10.34.10` pinned for Turborepo,
    with `manage-package-manager-versions=false` in .npmrc.
17. Screenshots from web exports in headless Chromium at 360x800, demo mode,
    `?lang=en|te`; cart/checkout show their empty/demo states. Maestro flows
    written, not run (no device/emulator).
18. Admin panel UI is English-only (internal tool); farmer/shop/delivery are
    fully English + Telugu.
19. UI v2 "warm harvest" redesign (2026-12-16, user feedback: v1 looked
    standard/basic; wanted top Indian consumer-app polish, own agri identity,
    no copied branding). Warm cream canvas #FFFBF3, per-app gradients
    (farmer leaf #0B5D2E->#0E7A38->#17A34A, shop teal #065F56->#087F6F->
    #0A9B84, delivery burnt orange #B93A0A->#C94F0C->#F06414), turmeric
    amber #FFB020 for ADD/accents, coral reserved for alerts, pastel
    category tints, radius 24 cards, soft warm shadows. Contrast: white on
    accents + both button-gradient stops >=4.5:1, ink on canvas 14:1,
    muted >=4.5:1 (tokens.test.ts); bright gradient ends are decoration
    behind large display text only (>=3:1).
20. Animation via react-native-reanimated (already installed, now used):
    spring press scale 0.97 + haptic, staggered FadeInDown entrances,
    morphing ADD->stepper, sliding segmented indicator, spring toggle,
    shimmer skeletons, animated progress fill + pulsing current step.
    Transform/opacity only, useReducedMotion respected, no blur/big images
    for low-cost Android. Added expo-linear-gradient ~58.0.4 and
    @expo/vector-icons ^15.1.1 (SDK 58 aligned); icons always with labels.
    Jest: apps use react-native-reanimated/jest/resolver.
21. Demo mode seeds a small farmer cart (Neem Cake x2 + Vermicompost x1
    from demo shop, delivery preselected) so cart/checkout show real items
    and totals in demo/screenshots; real mode starts empty. Product
    descriptions localised (descriptionTe), demo times localised
    (today/yesterday/AM/PM) via i18n localiseTime.
22. UI v3 polish pass (2026-12-16, user chose "push polish even further").
    Typography: Plus Jakarta Sans (Latin) + Noto Sans Telugu via expo-font
    and @expo-google-fonts packages, weights 400/600/700/800 only; splash
    held until fonts load (3s safety timeout, graceful system-font fallback).
    All text goes through packages/ui AppText, which picks Latin vs Telugu
    family from active language + requested weight. Admin uses Fontsource
    (variable Jakarta + Noto Telugu 400/600/700/800).
23. Illustrations: react-native-svg bespoke product art per category
    (fertiliser bag, organic sack, seed packet, spray bottle, sprayer),
    SVG empty states, harvest field motif in heroes, animated shop->village
    route on order tracking, animated 7-day bar charts (shop sales, delivery
    earnings, admin orders), order-placed success overlay (spring check +
    confetti-lite). App icons/splash regenerated programmatically
    (scripts/generate-icons.py): bag+leaf / storefront / truck marks on
    per-app gradients with amber sun + field rows.
24. Navigation/motion: animated bottom tab bars (farmer Home/Orders/Cart/
    Profile with bouncing cart badge; shop Home/Orders/Stock/Profile with
    new-order badge; delivery Home/Trips/Earnings/Profile with offer badge;
    new delivery /trips route). Tab bar shows only on main routes and stacks
    below screen bottom actions, so checkout/order CTAs never fight it;
    redundant bottom "Home" buttons removed from tab routes. Motion tokens
    in tokens.motion; Expo Router slide transitions; farmer-home parallax/
    shrink hero; swipeable promo carousel (auto-advance pauses on
    interaction/reduced motion); pull-to-refresh; add-to-cart toast.
25. Density/truncation audit: stat values wrap instead of shrink-ellipsis
    (fixes "Sales today ₹6,…"), badges/chips/prices flex-shrink and wrap,
    farmer home denser (compact hero/reorder, products visible sooner),
    savings-vs-MRP badges, stock-level bars (amber/red when low), rating
    pills on shop cards. Contrast/target/i18n constraints unchanged;
    token tests extended for font/motion tokens.
