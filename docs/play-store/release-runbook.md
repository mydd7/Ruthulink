# Release runbook — Farmer + Shop (prepared 2026-12-23)

Sequence only; each gated step needs Sathish's specific approval. Delivery
follows the same runbook later. Nothing in this file authorises a build,
upload or publish by itself.

## 0. Inputs from Sathish (blockers, in order)

1. Real monitored support email/phone (#4) — replaces every
   `TODO-SUPPORT-CONTACT` placeholder (privacy/deletion source, listing,
   app-access text) and the demo support contact still in the apps.
2. Confirm "RythuLink" is the final app name (titles/package ids are hard
   to change after first upload).
3. Approval to publish privacy + account-deletion pages (#5): fill
   placeholders in `apps/admin/public/privacy.html` +
   `delete-account.html`, remove draft banners/`noindex`, set effective
   date, deploy admin to GitHub Pages, verify both URLs return 200 at
   phone width. Expected URLs once deployed with the admin site:
   `https://satishkodidela.github.io/Ruthulink/privacy.html` and
   `.../delete-account.html` (verify, do not assume).
4. Approval to start Android AAB builds (#6, EAS quota).
5. Telugu listing review (#23) or decision to submit English-only first.
6. Tester list: 15 people with exact Play Store Gmail addresses who will
   install and use the apps (closed test needs ≥12 opted in for 14
   continuous days — re-check Play's current rule).

## 1. AAB build (after approval #6)

- Confirm production profile per app: `apps/{farmer,shop}/eas.json`
  `production` = `android.buildType: app-bundle`, `autoIncrement: true`,
  `appVersionSource: remote`. No demo env: `EXPO_PUBLIC_DEMO_MODE` unset
  (demo defaults off in `packages/api/src/client.ts`), live API default.
- Build Farmer, then Shop. Record commit, version, versionCode, EAS build
  id for each in the release audit/log.
- Inspect the AABs (bundletool/Console): package id, versionCode,
  target API level as built (do not claim a level before the build exists),
  permissions actually in the manifest vs `data-safety.md`, signing key.
- Capture phone screenshots from these builds per `screenshots.md`
  (real data, no demo contact/prices, EN first, TE if feasible).

## 2. Play App Signing SHA-1 → Google sign-in update

- After first upload, Play App Signing gives the app signing certificate
  SHA-1 (Console → Setup → App signing). The upload-key SHA-1 from EAS is
  not the one end users' builds are signed with.
- Create/confirm Android OAuth clients with package id + **Play signing
  SHA-1** for Farmer (and Shop if Google sign-in is added there; Shop
  currently has no Google client ids and mobile+password is its path).
  Farmer's Android client id is currently empty in `app.json` (PR #371
  wires the provided farmer Android client — check its state first).
- Put the client id(s) in `app.json` `extra.googleClientIds.android`,
  rebuild AAB (versionCode auto-increments), re-verify Google sign-in on
  the internal track before closed testing. Backend already accepts
  web/iOS/Android audiences.
- If Google sign-in cannot be verified in time, ship mobile+password only
  and say so in app-access notes; do not leave a broken Google button.

## 3. Internal test track

- Upload AABs to internal testing; complete listing (copy from
  `listings.md`, graphics from `assets/`, screenshots from step 1),
  declarations from `console-declarations.md`, Data Safety from
  `data-safety.md`, app access from `app-access-template.md` with real
  reviewer accounts entered only in Console.
- Install from the internal track on a real Android phone: sign-in,
  guest browse (Farmer), claim/stock (Shop), order to payment step,
  delete-account screen, privacy/support links, EN + TE, low-end device
  if available. Fix blockers with new versionCodes; never reuse one.

## 4. Closed test (14 days)

- Promote the verified build to closed testing; invite testers by exact
  Play Gmail; share opt-in link; confirm each tester opts in, installs
  and uses the core flow.
- Keep the log (`closed-test-log-template.md`) daily: opted-in count must
  stay at/above Play's minimum continuously for 14 days.
- Triage feedback into issues; ship fixes as new versionCodes to the same
  closed track; note every change for the production-access application.

## 5. Production access application

- Fill `production-access-evidence-template.md` from the real log.
- Sathish approves applying. Answer Console questionnaire honestly;
  expect questions on testing, feedback, changes and readiness.

## 6. Production release

- After access is granted: staged rollout (start small, e.g. 20%),
  monitor Console crashes/ANRs, backend `/health`, order flow and support
  inbox daily; halt rollout on a blocker.
- Verify store listing live: icon, feature graphic, screenshots, privacy
  URL, support contact, data-safety section all render as declared.
- Record final version/versionCode, rollout dates and evidence on the
  release issue; then repeat this runbook for Delivery.
