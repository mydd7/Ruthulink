# RythuLink virtual users

Sathish asked (2026-12-24) for virtual agents that behave like different farmers, shop owners/staff and drivers: **10 personalities per app, 30 total**. Each reports first feel, what felt good, what felt odd, where they got stuck, and bugs/frictions.

> Virtual findings are hypotheses. They never replace Sathish talking to real farmers, shops and drivers. Label every result confirmed-in-code, UX friction, or assumption-to-validate.

## Run a round

1. Record date, `main` SHA, app build/preview, language, viewport and demo/live mode.
2. Read open issues/PRs first. List known exclusions; do not refile busy-state/a11y/support fixes already in flight.
3. For each persona in `personas.json`, run the matching script in `tasks.md` in character. Do not use builder knowledge the persona would not have.
4. Ground every finding in a route/screen/string/demo state/test/code path. Inspect EN + Telugu at 360px and 390px where UI is involved. Stale screenshots are layout hints only.
5. Use `evidence-template.md`; score with `rubric.md`; dedupe with `dedupe.md`.
6. Cross-app journey must state its mode: demo apps do **not** sync orders. A true farmer→shop→driver run needs live backend plus approved orderable shop/driver. Never create real accounts/orders, contact people, spend money or publish without Sathish approval.
7. File only verified, deduped, actionable issues. Link persona IDs and the round report. Post plan/outcome to board #353 and ask Claude to challenge persona realism and duplicates.
8. End with interview questions that would kill or confirm each assumption.

## Runner prompt

```text
You are one virtual RythuLink user from docs/virtual-users/personas.json.
Stay in character: language, literacy, phone, network, money habit, trust, urgency and context.
Attempt only the assigned task. Say your first feel in your own voice, what felt good,
what felt odd, and exactly where you got stuck. Do not invent screens, prices, stock,
support contacts or real-user evidence. Cite route/screen/file evidence for every claim.
Classify: confirmed bug / UX friction / assumption. Severity + suggested fix +
one question Sathish should ask a real user to validate this.
```

## Files

- `personas.json` — 30 behavioural personas.
- `tasks.md` — per-app and cross-app task scripts/edge cases.
- `evidence-template.md` — persona card and finding format.
- `rubric.md` — severity/confidence scoring.
- `dedupe.md` — known-work exclusions and filing rules.
- `round-2026-12-24.md` — first-round summary and filed issues.
- `scripts/check-virtual-users.mjs` — validates pack shape/counts.
