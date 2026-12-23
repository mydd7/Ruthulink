# Release audit — Farmer + Shop — 2026-12-23

Audited from `main` at `59c01bb` (Merge PR #552), 2026-12-23 ~13:04 IST.
Farmer + Shop first; Delivery later (listed only where it shares config).
No AAB/APK was built for this audit, so there is **no** Android target-API,
manifest, signing or on-device proof here — those come from the first
approved build (#6) and must be recorded then.

## Packages and versions

| Package | Version | Notes |
|---|---|---|
| `rythulink` (root) | 1.0.0 | pnpm workspace, Node ≥22.13 |
| `@rythulink/farmer` | 1.0.0 | Expo ~58.1.4, React Native 0.88.2 |
| `@rythulink/shop` | 1.0.0 | Expo ~58.1.4, React Native 0.88.2 |
| `@rythulink/delivery` | 1.0.0 | Later submission |
| `@rythulink/admin` | 1.0.0 | Vite; GitHub Pages host for admin + (future) privacy/deletion pages |
| `@rythulink/api` / `i18n` / `ui` | 1.0.0 each | Shared packages |

| App | Package id | app.json version | versionCode | iOS buildNumber |
|---|---|---|---|---|
| Farmer | `in.rythulink.farmer` | 1.0.0 | 1 | 1 |
| Shop | `in.rythulink.shop` | 1.0.0 | 1 | 1 |
| Delivery | `in.rythulink.delivery` | 1.0.0 | 1 | 1 |

EAS (`apps/{farmer,shop,delivery}/eas.json`, identical shape):
`appVersionSource: remote`; `production` profile =
`android.buildType: app-bundle` with `autoIncrement: true` (versionCode is
managed remotely at build time, so the `1` in app.json is only the starting
value). `preview`/`development` produce APKs for internal use only — never
upload those to Play.

## Runtime defaults (production-safe)

- Demo mode defaults **off**: `DEMO_MODE` is true only when
  `EXPO_PUBLIC_DEMO_MODE === '1'` (`packages/api/src/client.ts`). A
  production EAS build must not set that variable.
- Live API is the default: `API_BASE` falls back to the live Cloudflare
  Workers API (`https://ruthulink.17211a04a5.workers.dev/api/v1`) unless
  `EXPO_PUBLIC_API_URL` overrides it. Production build must not override it
  to a dev/demo backend.
- Backend health at audit time: coordinator verified production `/health`
  200 on 2026-12-23 ~13:04 IST (92 products, 272 shops per the standing
  production counts). Re-verify at build and at each track promotion.

## Permissions (declared in app.json; manifest proof needs the AAB)

| | Farmer | Shop |
|---|---|---|
| Requested | `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` | `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` |
| Blocked | `RECORD_AUDIO`, `CAMERA` | `RECORD_AUDIO` |
| Image picker | camera/photos/microphone all off | camera + photos purpose strings (licence/bill), microphone off |
| Location plugins | when-in-use only, always/background off | when-in-use only, always/background off |
| Notifications | expo-notifications (order alerts) | expo-notifications (order alerts) |

Matches `data-safety.md` and `console-declarations.md`. Plugins may add
manifest entries at build time (e.g. notification/boot permissions from
expo-notifications) — diff the built manifest against the declarations
before first upload.

## Google sign-in state

- Farmer: web + iOS client ids present in `app.json`; **Android client id
  empty**. PR #371 (open, held) wires the provided farmer Android client;
  the Play App Signing SHA-1 client still has to be created/confirmed
  after first upload (see `release-runbook.md` step 2). Mobile + password
  works without it.
- Shop: all Google client ids empty; mobile + password is the sign-in
  path. No Google button should be promised for Shop.

## Support, privacy, deletion — blockers

- **Support contact is still a demo placeholder** in
  `packages/api/src/session.ts` (`SUPPORT` = demo phone/officer/example
  email). Real monitored contact needs Sathish (#4); removing the fake
  demo contact is tracked separately in #628. Do not submit with a demo
  or example contact anywhere (app, listing, policy).
- **Privacy + account-deletion URLs are not published** (GitHub Pages URLs
  returned 404 at audit time). Source pages are now prepared in
  `apps/admin/public/privacy.html` + `delete-account.html` with
  `TODO-SUPPORT-CONTACT` placeholders and draft banners; publishing needs
  #4 + Sathish's approval (#5) and an admin deploy. In-app deletion
  already exists (Profile → Delete account, server-confirmed, refused
  with live orders).
- App name finality ("RythuLink" is the temporary name) unconfirmed —
  confirm before first upload.

## Store assets

- Icons: shipped `apps/{farmer,shop}/assets/icon.png` are 1024×1024;
  Play 512×512 store icons generated to `docs/play-store/assets/`
  (farmer 31,638 bytes, shop 33,064 bytes) plus 1024×500 feature graphics
  (farmer 98,117 bytes, shop 101,306 bytes) via
  `scripts/generate-play-graphics.py`; visually inspected full size,
  English only, no price/rating/sales claims.
- Screenshots: **none yet** — must come from a real Android build
  (`screenshots.md`, #6/#7). No mock/web screenshots.
- Listing copy counts verified (see `console-declarations.md`); Telugu
  draft pending native review (#23).

## Open blockers before first upload (ranked)

1. #4 real support contact (+ remove demo contact, #628) — Sathish input.
2. #5 publish privacy/deletion URLs after #4 — Sathish approval + deploy.
3. App-name finality confirmation — Sathish input.
4. #6 AAB build approval (EAS quota), then manifest/target-API/signing
   inspection + screenshots from the build (#7).
5. Farmer Android Google client (PR #371) + Play-signing SHA-1 client
   after first upload; or ship password-only and declare it.
6. #23 Telugu review, or submit English-only listings first.
7. Closed-test testers: 15 names + exact Play Gmail addresses, willing to
   install/use for 14 days — Sathish/recruitment input.
8. Reviewer accounts for app access — created at submission with approval,
   credentials only in Console.
