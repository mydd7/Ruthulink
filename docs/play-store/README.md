# Play Store submission pack (preparation only — nothing published)

Sathish approved Play preparation on 2026-12-23: **Farmer + Shop first,
Delivery later.** Publishing, the Play Console submission, AAB builds and
the real support contact all still need Sathish's approval/inputs (issues
#4, #5, #6). These files are the copy-paste source for Play Console once
those inputs land. Pack prepared in issue #629.

## Farmer + Shop pack

- `listings.md` — title / short / full descriptions per app, English final,
  Telugu draft (native-speaker review still required, issue #23).
- `data-safety.md` — Data safety form answers cross-checked 2026-12-20
  against each app's `app.json` permissions and `backend/app/models.py`.
  Re-check in Play Console at submission time; Google's definitions change.
- `console-declarations.md` — listing character counts (verified),
  category, content-rating answers, target audience 18+, ads/government/
  health/news, financial-features reasoning, Data Safety cross-check and
  permission justifications for Farmer + Shop.
- `assets/farmer-icon-512.png`, `assets/shop-icon-512.png` — 512x512 store
  icons from the shipped app icons.
- `assets/farmer-feature-graphic-1024x500.png`,
  `assets/shop-feature-graphic-1024x500.png` — 1024x500 feature graphics,
  English only, no price/rating/sales claims. Regenerate with
  `scripts/generate-play-graphics.py`.
- `app-access-template.md` — reviewer instructions template (credential
  placeholders only; real accounts created at submission, Console only).
- `closed-test-log-template.md` — tester roster + feedback log template
  (filled copies with real tester details stay out of this public repo).
- `production-access-evidence-template.md` — production-access application
  evidence template, filled from the real closed-test log.
- `release-runbook.md` — AAB approval, internal test, closed test
  14 days, production access, staged rollout, including the Play App
  Signing SHA-1 OAuth update.
- `release-audit-2026-12-23.md` — dated audit from `main` `59c01bb`:
  versions, EAS profiles, demo/API defaults, permissions, Google client
  state, blockers. No Android/target-API/device proof until a build exists.
- `screenshots.md` — capture checklist. Screenshots must come from a real
  Android build (#6); do not use mock or web-export screenshots.
- Privacy + account-deletion page **source**:
  `apps/admin/public/privacy.html` and
  `apps/admin/public/delete-account.html`. Vite copies `public/` into the
  admin build root, so an approved GitHub Pages deploy (#5) serves them
  beside admin. They carry `TODO-SUPPORT-CONTACT` placeholders and draft
  banners — **not publishable** until the real support contact (#4) is
  filled in and Sathish approves publishing. Their deletion wording states
  current code accurately: login identity is cleared, but past orders are
  not anonymised and may retain delivery address/drop pin/photos/dispute
  records; clearing/coarsening those fields is tracked separately in #644.

Verify the pack any time: `python3 scripts/check-play-pack.py` (listing
counts, graphic dimensions, placeholder/link and deletion-wording checks).

## Checklist — Farmer + Shop

Done in preparation:

- [x] Listing copy EN final + counts verified; TE draft (#23 for review)
- [x] Data Safety answers + console declarations pack
- [x] Store icons 512x512 + feature graphics 1024x500 (visually inspected)
- [x] Privacy + deletion page source (placeholder contact, unpublished)
- [x] App-access, closed-test log, production-access templates
- [x] Release runbook + dated release audit

Still blocked before upload (needs Sathish / build):

1. Real monitored support contact (#4) — apps still show a demo contact
   (removal tracked in #628); fill every `TODO-SUPPORT-CONTACT`.
2. Confirm "RythuLink" is the final app name.
3. Privacy policy + account-deletion URLs published (#5, after #4).
4. Android AAB builds approved + built (#6), manifest/target-API/signing
   inspected, screenshots captured from those builds (#7).
5. Farmer Android Google client (PR #371) + Play-signing SHA-1 client
   after first upload, or ship password-only.
6. Telugu listing text reviewed by a native speaker (#23), or submit
   English-only first.
7. Closed-test testers (15, exact Play Gmail, will install/use 14 days)
   and reviewer accounts created with approval.

## Delivery (later)

Delivery (`in.rythulink.delivery`) repeats this pack after Farmer + Shop:
its listing/data-safety rows already exist in `listings.md` /
`data-safety.md`; icons, feature graphic, declarations, screenshots and
closed test are still to prepare then.
