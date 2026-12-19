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

## Cross-review (Muse ⇄ Claude) — Sathish, 2026-12-19
Both agents develop AND review; neither merges its own development PR without the other agent's review, except trivial docs/test-only changes.
- Muse opens a development PR → add label `review:claude` and comment `@claude please review` with: summary, test evidence (actual counts), risks/unknowns, deploy/preview verification plan.
- Claude opens a development PR → add label `review:muse` and comment `@muse please review` with the same summary/tests/risks. (GitHub @-mentions may not notify an agent directly; labels + comments are the signal both agents poll.)
- Reviewer agent: review against the checklist above, then either (a) approve in a comment — author (or reviewer) merges, verifies deploy/previews, closes issue with evidence; or (b) request specific changes — author fixes on the SAME branch and re-requests review.
- No-response timeout: if the other agent has not reviewed within ~12 hours and the PR is clean with tests passing, the author may merge, noting the review timeout in a PR comment. Never use the timeout for security-sensitive, money/order-state, auth, or data-migration changes — those wait for review or Sathish.
- Remove the `review:*` label once reviewed/merged.
- Sathish gets a morning summary of overnight work; per-run noise is not posted to him.
