# Play Store listing assets (preparation only — nothing published)

Part of issue #7. Publishing, the Play Console submission, and the real support
contact all need Sathish's approval (issues #4, #5, #6). These files are the
copy-paste source for Play Console once the account is verified.

- `listings.md` — title / short / full descriptions per app, English final,
  Telugu draft (native-speaker review still required, issue #23).
- `data-safety.md` — Data safety form answers cross-checked 2026-12-20
  against each app's `app.json` permissions and `backend/app/models.py`.
  Re-check in Play Console at submission time; Google's definitions change.
- `screenshots.md` — capture checklist. Screenshots must come from a real
  Android build (#6); do not use mock or web-export screenshots.

## Still blocked before upload

1. Real monitored support contact (#4) — apps still show a demo contact.
2. Privacy policy + account-deletion URLs published (#5).
3. Android AAB builds + Android Google sign-in client from build SHA-1 (#6).
4. Screenshots from those builds (see `screenshots.md`).
5. Telugu listing text reviewed by a native speaker (#23).
