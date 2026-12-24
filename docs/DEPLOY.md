# RythuLink live deployment checklist

> **Current production (2026-12-23): Cloudflare Containers is primary**
> (Worker `ruthulink`, Neon Postgres); Render is fallback only. Workers
> Builds deploys from `main` only (root `cloudflare`, build `npm run build`,
> deploy `npx wrangler deploy`); **preview builds are intentionally
> disabled** after PR-branch preview deploys failed Cloudflare auth
> (10000/9109) with an invalid preview token. See
> `cloudflare/README-cloudflare.md`. The Render steps below are the original
> fallback setup record, not the primary path.

Backend is deployment-ready; demo data is OFF by default. Real seed:
272 Suryapet shops (unclaimed, `status=pending`, not orderable until claimed +
licence-verified + admin-approved), 23 mandals, 373 villages, 92-product
catalogue (only urea/DAP seed MRPs verified; others null = to be confirmed).
No demo farmers/drivers/orders.

## 1. Host (Render, fallback)
1. Create a Render account (render.com) — Sathish's account, card may be
   required even for free tier.
2. New → Blueprint → connect GitHub repo `satishkodidela/Ruthulink`.
   `render.yaml` creates web service `rythulink-api` (Docker, repo-root
   context). Database is the already-seeded Neon Postgres — no Render DB.
3. Free-tier limits: service sleeps when idle (first request slow).
   Enable Neon backups / schedule `pg_dump` exports before real launch.
4. On deploy the container runs `alembic upgrade head && python -m app.seed`
   (real seed, idempotent) then uvicorn on `$PORT`. Health: `GET /health`.

## 2. Environment variables (Render dashboard)
| Var | Value |
|---|---|
| APP_ENV | production |
| SEED_DEMO | 0 (never 1 in prod; startup refuses) |
| DATABASE_URL | Neon pooled connection string (Neon console → Connect) |
| JWT_SECRET | auto-generated in blueprint (32+ chars) |
| ADMIN_PHONES | Sathish's real mobile (comma-separated) |
| CORS_ORIGINS | https://satishkodidela.github.io (+ custom domain later) |
| FAST2SMS_* or TWOFACTOR_* (or MSG91_*) | SMS OTP provider (below) |
| PAYMENT_ADAPTER | off (platform never holds money) |

Startup fails loud if JWT is weak, DB is not Postgres, admin phones missing/
demo, SEED_DEMO=1, or CORS is `*`. SMS unconfigured does NOT block startup:
guest browsing goes live first; OTP login errors per-request until an SMS provider is set.

## 3. SMS OTP (Fast2SMS recommended; MSG91 not working for us)
Priority: Fast2SMS > 2Factor.in > MSG91 > Twilio. Force one with
`SMS_PROVIDER=fast2sms|2factor|msg91|twilio`.
1. **Fast2SMS** (cheapest, quick signup): fast2sms.com → Dev API key →
   `FAST2SMS_API_KEY`; DLT sender ID → `FAST2SMS_SENDER_ID`; DLT OTP
   template ID → `FAST2SMS_TEMPLATE_ID`. DLT registration (entity + header
   + template) is still required for Indian SMS and takes days.
2. **2Factor.in** (OTP-specialised): 2factor.in API key →
   `TWOFACTOR_API_KEY`; optional template name → `TWOFACTOR_TEMPLATE`.
3. MSG91 (`MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`) and Twilio
   (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`)
   adapters remain as fallbacks.
Mock OTP exists only when APP_ENV != production; in production an
unconfigured/failing provider raises per-request.

## 4. Point apps + admin at live API (after host URL known)
- Farmer/shop/delivery EAS env: `EXPO_PUBLIC_API_URL=https://<host>/api/v1`,
  `EXPO_PUBLIC_DEMO_MODE=0`, republish previews / rebuild.
- Admin: rebuild with `VITE_API_URL=https://<host>/api/v1`, redeploy GitHub
  Pages. Admin login = ADMIN_PHONES number + real SMS OTP.
- Defaults are NOT flipped yet — parent decision once host is live.

## 5. Before real orders
- Shop onboarding/claim flow + licence verification (272 shops are pending).
- Confirm product MRPs (currently null) from official lists; set via admin.
- Custom domain + HTTPS (Render provides HTTPS on its subdomain).
- Paid DB + backups; Redis optional (in-process fallback works single-instance).
- Push notifications need dev/production builds (not Expo Go) and the
  Firebase setup in `docs/PUSH_SETUP.md`.

## Local prod-like run
`docker compose up` (PostGIS + Redis + backend + admin). Without Docker:
`cd backend && .venv/bin/alembic upgrade head && .venv/bin/python -m app.seed
&& .venv/bin/uvicorn app.main:app --port 8000` (SQLite dev only).
