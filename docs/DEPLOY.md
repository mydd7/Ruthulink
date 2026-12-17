# RythuLink live deployment checklist

Backend is deployment-ready; demo data is OFF by default. Real seed:
272 Suryapet shops (unclaimed, `status=pending`, not orderable until claimed +
licence-verified + admin-approved), 23 mandals, 302 villages, 10-product
generic catalogue (MRP null = to be confirmed). No demo farmers/drivers/orders.

## 1. Host (Render, primary)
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
| MSG91_AUTH_KEY / MSG91_TEMPLATE_ID | from MSG91 (below) |
| PAYMENT_ADAPTER | off (platform never holds money) |

Startup fails loud if JWT is weak, DB is not Postgres, admin phones missing/
demo, SEED_DEMO=1, or CORS is `*`. SMS unconfigured does NOT block startup:
guest browsing goes live first; OTP login errors per-request until MSG91 is set.

## 3. SMS OTP (MSG91 primary)
1. Create MSG91 account; complete DLT registration (entity + header/sender ID
   + OTP template approval — required for Indian SMS, takes days).
2. Dashboard → Auth Key → `MSG91_AUTH_KEY`; template ID → `MSG91_TEMPLATE_ID`.
3. Alternative: Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
   `TWILIO_FROM_NUMBER`) — adapter implemented, MSG91 preferred for India.
Mock OTP exists only when APP_ENV != production.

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
- Push notifications need dev/production builds (not Expo Go).

## Local prod-like run
`docker compose up` (PostGIS + Redis + backend + admin). Without Docker:
`cd backend && .venv/bin/alembic upgrade head && .venv/bin/python -m app.seed
&& .venv/bin/uvicorn app.main:app --port 8000` (SQLite dev only).
