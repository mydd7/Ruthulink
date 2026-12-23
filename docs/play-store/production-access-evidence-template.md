# Production-access evidence — TEMPLATE (Farmer + Shop)

For the Play Console "apply for production access" questionnaire after the
closed test. Fill from the real closed-test log
(`closed-test-log-template.md`); do not invent tester counts, feedback or
usage. Placeholders only until a real test has run.

## Facts to have ready (per app)

- Package / app name: <in.rythulink.farmer | in.rythulink.shop>
- Closed-test window: <start> → <end> (≥14 continuous days)
- Testers opted in for the full window: <count, must meet Play's minimum>
- Installs / active testers: <counts from Console>
- VersionCodes tested: <list> · crashes/ANRs: <Console figures>
- Feedback summary + changes shipped because of it: <from log>
- Support contact shown in listing: <TODO-SUPPORT-CONTACT, issue #4>
- Privacy policy + account-deletion URLs (live, verified): <TODO, issue #5>

## Draft answers (rewrite with real evidence)

**What is the app, who is it for?**
RythuLink Farmer helps farmers in Suryapet district, Telangana order
fertiliser from local licensed shops in English or Telugu; RythuLink Shop
lets licensed shop owners claim their shop, set stock/prices (never above
MRP) and receive farmer orders. The shop is the seller; farmers pay the
shop directly and any delivery fee directly to the driver — the platform
never holds money. Target audience is adults (18+).

**How did you test?**
<TODO: how testers were recruited, how many, what flows they exercised,
over what dates, on what kinds of devices — from the closed-test log.>

**What feedback did you get and what did you change?**
<TODO: specific feedback themes, bugs filed/fixed with versionCodes, UX
changes made. Google expects evidence the feedback loop was real.>

**Why is the app ready for production?**
<TODO: stability figures from Console, core flows verified, support
contact monitored, privacy/deletion pages live, data-safety declarations
match the build.>

**How will you keep improving / supporting users?**
<TODO: support route and response habit, update cadence, how farmer/shop
feedback will be collected after launch.>

## Pre-submit checklist

- [ ] Closed test met Play's tester-count + 14-day rule continuously
- [ ] Listing, graphics, screenshots, declarations match the tested build
- [ ] Privacy + deletion URLs live and placeholder-free (#4/#5 done)
- [ ] App-access reviewer accounts verified on the production candidate
- [ ] Sathish approves applying for production access
