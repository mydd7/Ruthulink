# RythuLink UX flow and design system

Designed before screens. Temporary name. Android first, 360px baseline,
English default, Telugu selectable on first screen and in settings.

## Principles
- One main action per screen, fixed bottom, min height 56dp, thumb reach.
- Touch targets >=48dp, body text >=16sp, headings >=22sp, line-height >=1.35
  (Telugu glyphs need the extra leading; never fixed-height text containers).
- Sunlight contrast: ink #14201A on #FFFFFF / #F4F7F2; accents dark enough for
  white text (all >=4.5:1). Status never by colour alone: icon + label.
- Icons always with text labels. No icon-only actions except back/call with label.
- Skeleton loaders, friendly empty states, errors with retry on every list.
- Permissions asked only at point of need with a plain reason (location on
  village pick, camera on document/bill photo, notifications after first order).
- Offline: last data shown with an "offline, showing saved data" banner;
  actions queue and retry automatically.
- Light haptics on primary actions; lists virtualised (FlashList).

## Design system v2 — "warm harvest" (2026-12-16)
Consumer-app polish with RythuLink's own agri identity (no copied branding):
warm cream canvas, vibrant per-app gradients, turmeric amber, pastel tiles,
generous radius, soft warm shadows, spring motion everywhere.

### Palette
- Canvas #FFFBF3, warm section #FFF6E9, surface #FFFFFF, ink #1A2E1F
  (14:1 on canvas), muted #4F6152 (>=4.5:1), border #F0E4D3.
- Farmer: leaf gradient #0B5D2E -> #0E7A38 -> #17A34A; amber #FFB020 ADD.
- Shop: teal-emerald #065F56 -> #087F6F -> #0A9B84.
- Delivery: burnt orange #B93A0A -> #C94F0C -> #F06414.
- Admin: deep green #1E4634 -> #256B4A -> #2E8B5E (same system, CSS).
- Coral #FF6B35 only for alerts/offers. Pastel tints (mint, butter, peach,
  sky, lavender, rose) for category tiles, badges, icon wells; each pastel
  ink passes 4.5:1 on its tint (tokens.test.ts).
- White text on accents and both button-gradient stops >=4.5:1; bright
  gradient ends sit behind large display text only (>=3:1).
- Radius 24 cards / 18 buttons / pill chips; spacing 4/8/12/16/20/28;
  shadows tinted warm (#7A5A2E at 8-16% opacity), never grey.

### Typography
Display 30/800, hero title 27/800, section 20/800, title 20/800, body
16/24, caption 14/600 muted, eyebrow 12.5/800 letterspaced uppercase.
Prices heavy (19-27/800) with MRP struck through beside them.

### Components (packages/ui)
Screen (floating bottom bar over gradient fade), AppHeader/HeroHeader
(gradient + harvest circles), AnimatedPressable (spring 0.97 + haptic),
FadeInView (staggered entrances), PrimaryButton (gradient pill),
SecondaryButton, Card, Chip, CategoryTile, SearchBar (pill, overlaps hero),
ProductCard (pastel visual, price, morphing ADD->stepper), ShopCard,
PriceTag, StatCard, SegmentedControl (sliding indicator), Stepper (number
bounce), AddButton, ToggleRow (spring switch), Badge, Notice, Banner
(gradient promo/reassurance), ProgressStepper (animated fill, pulsing
current step), TicketCard (dashed pickup/delivery code), BottomActionBar
(total + action), TextField, OtpInput (6 boxes), LanguagePicker (big
language cards), EmptyState, ErrorState, SkeletonCard (shimmer),
OfflineBanner, PulseDot. Icons: MaterialCommunityIcons, always with labels.

### Motion rules
Transform/opacity only; springs (damping 18-20); entrances FadeInDown
staggered <=60ms steps, capped; layout transitions on ADD morph;
useReducedMotion disables entrances/loops; no blur, no big images —
60fps target on low-cost Android. Screenshot script waits 1.8s so
entrances settle before capture.

## Design system v3 — typography, illustration, navigation (2026-12-16)
- Typography: Plus Jakarta Sans (Latin) + Noto Sans Telugu, 400/600/700/800,
  loaded with expo-font (splash held, graceful fallback). AppText in
  packages/ui selects family by language + weight; admin uses Fontsource.
- Illustration: react-native-svg product art per category (bag/sack/seed
  packet/bottle/sprayer on pastel field scenes), SVG empty states, field-row
  hero motif, animated route (shop->village, moving driver dot), animated
  7-day bar charts, success overlay. Icons/splash: scripts/generate-icons.py.
- Navigation: animated bottom tab bar on main routes only (sliding pill,
  labels, bouncing badges); stacks below flow CTAs. Farmer Home/Orders/Cart/
  Profile; shop Home/Orders/Stock/Profile; delivery Home/Trips/Earnings/
  Profile. Stack slide transitions; parallax home hero; promo carousel with
  dots; pull-to-refresh; add-to-cart toast. Motion tokens in tokens.motion.
- Density: compact hero/reorder so products show above the fold; stat values
  wrap (never ellipsis); savings-vs-MRP badges; stock-level bars.

## Farmer screen map
Language -> Phone OTP -> Name+village (GPS or list) -> Home (search,
categories, nearby shops, reorder) -> Product (shops: price/stock/distance/
updated) -> Shop (licence, hours, call) -> Cart (one shop) -> Pickup/Delivery
-> Summary (items + delivery fee shown upfront) -> Send request -> Live
tracking (state timeline) -> Pay shop (UPI to shop / cash pickup; only after
driver accepts for delivery) -> Pickup code / delivery OTP -> Rate + report
-> Orders/history -> Profile, addresses, help, privacy, terms, support,
delete account.
Urea product page: availability only + pointer to Telangana Fertilizer
Booking App / MeeSeva, no order button. Subsidised: pickup-only notice.

## Shop screen map
Language -> Phone OTP -> Register (shop, authorisation no., expiry, document
photo, UPI ID, hours) -> Waiting for approval -> Home (new orders with sound
alert banner, daily stock reminder, open/closed switch) -> Stock (large +/-
steppers, price with MRP guard, out-of-stock switch; all stock <1 min) ->
Orders -> Order detail (accept / reject with reason / confirm payment /
upload bill photo / mark ready / enter pickup or driver code) -> History +
sales summary -> Profile/settings, privacy, terms, support, delete account.

## Delivery screen map
Language -> Phone OTP -> Register (name, vehicle, load capacity kg, licence
photo) -> Waiting approval -> Home (online/offline switch, trip offers: shop,
village, bags, weight, distance, fee) -> Trip (accept -> navigate via Google
Maps -> at shop show code, confirm bag count -> handover, enter farmer OTP ->
mark fee received -> report damage / farmer not available) -> History +
earnings -> Profile/settings, privacy, terms, support, delete account.

## Admin (web)
Login (demo) -> Approvals (shops/drivers approve/suspend) -> Products & MRP
-> Villages -> Delivery fee rules -> Orders -> Disputes -> Audit log.

## Order timeline shown to all parties
requested -> accepted -> (delivery) awaiting_driver -> awaiting_payment ->
paid -> ready -> collected | out_for_delivery -> delivered.
Side states: rejected, cancelled, expired, disputed. Farmer copy explains
"driver is confirmed before you pay" at summary and tracking.
