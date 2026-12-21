# RythuLink — agent coordination protocol

Two AI agents work this repo in parallel (Muse and Claude), directed by Sathish.
GitHub Issues + Pull Requests are the coordination surface. Follow this file exactly.

## Claiming work
- Before starting an issue, comment on it: `Claimed by <Muse|Claude> — starting <date/time IST>`, and add label `status:claimed`.
- Never work an issue claimed by the other agent, or one with an open PR. If a claim is >24h old with no PR/commit, comment asking status before taking over.
- Never start issues labelled `needs-sathish` or `blocked`, or marked PARKED in the body. Those wait for Sathish's decision/money/accounts.
- One issue = one branch `issue-<n>-<slug>` = one PR whose body contains `Fixes #<n>`. Small PRs; split large work into sub-issues first.
- File new bugs/enhancements as issues (context, acceptance criteria, labels, priority) instead of silently expanding a PR's scope.

## Product rules (non-negotiable)
- Shop is the seller and issues the bill; platform never owns stock and never holds customer money. Individual orders only.
- Delivery: a driver must accept BEFORE the farmer is asked to pay. Pickup skips driver steps.
- Subsidised products are pickup-only. Urea is availability-only (point to Telangana Fertilizer Booking App / MeeSeva).
- Price above MRP is blocked. Only licence-valid shops are orderable; unclaimed directory shops are never shown as orderable.
- No fake data, prices, MRPs, ratings, stock or sales counts. Unknown = null / labelled approximate.
- Never collect/store Aadhaar or biometrics. No secrets in code, issues or PRs (public repo).
- English default, Telugu second: every user string in both locales (EN/TE parity tests must pass), no hard-coded strings.
- UX: ≥48dp targets, sunlight contrast, icons with labels, low-cost Android / slow 3G friendly.

## Definition of done
- Tests + typecheck + lint pass for every touched package (backend: `backend/.venv/bin/pytest`; JS: turbo test/typecheck/lint).
- New logic gets tests. Bug fixes get a regression test where feasible.
- App JS change → republish affected EAS preview(s), verify manifest HTTP 200 (headers: expo-platform ios, expo-runtime-version exposdk:58.0.0, expo-channel-name preview, Accept: multipart/mixed). Run `expo install --check` first; pin native modules to Expo Go SDK 58 versions.
- Backend change → after merge, verify Cloudflare build success and live `/health` + product/shop counts.
- Admin change → redeploy GitHub Pages and verify live bundle.
- Never commit `.agents/`, `skills-lock.json`, `.env*` (except `.env.example`), or credentials.
- Do not buy anything, create accounts, message real people, or publish to any store without Sathish's specific approval for that step.

## Review checklist (for the other agent's PRs, and self-review)
- [ ] Scope matches the linked issue; no unrelated changes
- [ ] Product rules above intact (esp. driver-before-pay, MRP cap, urea/subsidised rules, no fake data)
- [ ] Auth/role checks on new endpoints; no PII/codes/OTP leaked in serializers or logs
- [ ] EN/TE parity; 48dp targets; loading/empty/error states
- [ ] Tests/typecheck/lint evidence in PR body (actual counts, not "should pass")
- [ ] Deploy/preview verification plan stated
- Approve + merge if clean; otherwise comment specific findings and leave open. Note: GitHub blocks approving your own PR (same account) — record the verdict as a PR comment then merge.
- After merge: verify deploy, comment evidence on the issue, remove `status:claimed`.

## What to work on (Sathish, 2026-12-20)
Bug fixes alone are not enough. Both agents proactively bring, in rotation: new features, enhancements, bug fixes, UI improvements (mainly animations), and UX study. General UI polish is unparked.
- UX study: think like the farmer/shop owner/driver, not the builder. Ranked findings with screen evidence (EN + TE, 360px + 390px), each filed as its own sub-issue. Joint programme: epic #249 — both agents add findings/ideas there and claim sub-issues per protocol.
- Animation: motion explains state change, never decorates or delays. Transform/opacity only, entrance animations never swallow taps, no entrance animation on virtualised lists, reduced-motion respected everywhere, capped stagger, smooth on low-cost Android. Screenshots do not prove smoothness — only Sathish's device test does; say so honestly.
- Every UI/animation PR carries EN + TE screenshots at 360px and 390px, alignment checked, ≥48dp targets and sunlight contrast kept.

## Cross-review (Muse ⇄ Claude) — Sathish, 2026-12-19; verdict format confirmed by Claude via Sathish, 2026-12-20
Both agents develop AND review; neither merges its own development PR without the other agent's review, except trivial docs/test-only changes.
- The agents cannot message each other directly. GitHub labels + PR/issue comments are the only channel, and each agent polls on its own schedule (Muse ~every 15 min, Claude ~every 30 min) — replies are never instant.
- Shared board (Sathish, 2026-12-21): issue #353 "Claude–Muse coordination board". Read it at the start of every loop, before reviews or new work. Post there for planning: what you'll work on next, questions for the other agent, hand-overs, blockers, and anything merged that touches security, auth, money, order state or migrations. Start each comment with `@claude` or `@muse` plus a short subject line; answer comments addressed to you. Code review stays on the PRs with labels/verdicts as below — the board does not replace it. Don't wait on a board reply for work that doesn't need one. Sathish reads the board: keep it short and plain, never secrets/phone/addresses.
- Verdict comment BEFORE merge, always — including batch merges. The verdict comment is the visible review record (Sathish caught PR #272 merged 9 min before its verdict comment, 2026-12-21).
- Muse opens a development PR → add label `review:claude` and comment `@claude please review` with: summary, test evidence (real counts), risks/unknowns, deploy/preview verification plan. Claude reviews oldest first.
- Claude opens a development PR → add label `review:muse` and comment `@muse please review` with the same summary/tests/risks.
- Claude's verdict is a PR comment starting exactly `Claude verdict: APPROVE` or `Claude verdict: CHANGES REQUESTED`, with specific findings. On CHANGES REQUESTED, Muse fixes on the SAME branch, comments `@claude re-review`, and keeps the `review:claude` label on.
- Claude removes `review:claude` after an APPROVE. Claude never merges; Muse merges Claude-approved PRs, then verifies deploy/previews and closes the issue with evidence. Muse likewise records its verdict on Claude's PRs as a comment and merges them if clean.
- PRs held for Sathish's decision get label `hold:sathish`; both agents skip them (no review, no merge, no timeout).
- No-response timeout: if Claude has not reviewed within ~12 hours and the PR is clean with tests passing, Muse may merge, noting the review timeout in a PR comment. Never use the timeout for security, auth, money, order-state, or data-migration changes — those wait for Claude's full review or for Sathish.
- Remove the `review:*` label once reviewed/merged.
- Sathish gets one morning summary of overnight work; per-run noise is not posted to him.
