# Closed-test tester + feedback log — TEMPLATE (Farmer + Shop)

Copy this file per test round (e.g. `closed-test-log-2026-..-farmer.md`)
outside the public repo if it will contain real names/emails — tester
personal details must never be committed here. This template holds
placeholders only; no tester has been recruited by this pack.

Play's personal-account requirement (re-check at submission): at least 12
testers opted in to the closed test continuously for 14 days before
applying for production access. Plan for more than 12 (15 was the earlier
tester-pack target) so dropouts do not reset the clock. Each tester needs
the exact Gmail address on their Play Store account and must actually
install and use the app.

## Round header

- App: <Farmer | Shop> · Package: <in.rythulink.farmer | in.rythulink.shop>
- Track: closed testing · Release/versionCode: <TODO>
- Opt-in link shared on: <date> · Test window: <start> → <start + 14 days>
- Build source: EAS production AAB, commit <TODO>, internal-test verified
  on <date/device>

## Tester roster (keep the filled copy private)

| # | Tester (initials only here) | Play Gmail collected? | Opted in (date) | Installed (date) | Used app (dates) | Still opted in day 14? |
|---|---|---|---|---|---|---|
| 1 | <TODO> | ☐ | | | | ☐ |
| 2 | <TODO> | ☐ | | | | ☐ |
| … | … | … | … | … | … | … |
| 15 | <TODO> | ☐ | | | | ☐ |

Daily check (one line per day): date · opted-in count · installs ·
crashes/ANRs in Console · action taken. The 14-day clock needs the minimum
count **continuously** — record any dip the day it happens.

## Feedback log

Ask each tester to actually do the core flow (Farmer: browse → cart →
pickup order; Shop: sign in → stock → accept/reject a test order) in
English and, if they read it, Telugu.

| Date | Tester | App/version | What they did | Issue/feedback (their words) | Severity | Issue # filed | Fixed in versionCode |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Round summary (feeds production-access application)

- Testers opted in ≥14 days: <count> · installs: <count>
- Core flows completed by testers: <summary>
- Bugs found / fixed / still open: <counts + issue links>
- Changes made because of feedback: <list — Google asks what you changed>
- What testers liked / asked for next: <summary>
