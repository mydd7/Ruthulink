# RythuLink (temporary name)

Farmers in Telangana find nearby licensed fertiliser shops, compare price and
stock, order, pay the shop directly, and collect or get delivery. The shop is
the seller and issues the bill. The platform never owns stock and never holds
customer money. For delivery orders a driver must accept **before** the farmer
pays. Pickup orders skip driver steps. Subsidised products are pickup-only;
urea is availability-only. The delivery fee is shown before ordering and paid
directly to the driver.

See `SPEC.md` (spec), `docs/UX_FLOW.md` (design), `docs/API_CONTRACT.md`
(API), `DECISIONS.md` (choices), `DELIVERY.md` (what works / mocked / untested).

## Layout

- `apps/farmer`, `apps/shop`, `apps/delivery` — Expo SDK 58 (React Native
  0.88, React 19.3), TypeScript strict, Expo Router. Own name/icon/package ID
  (`in.rythulink.farmer` / `.shop` / `.delivery`).
- `apps/admin` — React + Vite web panel.
- `packages/ui` design system, `packages/i18n` English + Telugu,
  `packages/api` typed client + demo data + business rules.
- `backend/` — FastAPI, async SQLAlchemy 2, Alembic, PostgreSQL+PostGIS
  (SQLite for local dev/tests), Redis optional worker.
- `docker-compose.yml` — backend + PostGIS + Redis + admin.
- `maestro/` — end-to-end flows per app. `screenshots/` — every screen at
  360px in English and Telugu (web export, demo mode).

## Prerequisites

Node >= 22.13 (24 recommended), Python 3.12, pnpm 10
(`npm i -g pnpm@10`, or use `npx -y pnpm@10 ...` everywhere below).
Docker optional (only for the compose stack).

## Quick start (no API keys needed)

```bash
cp .env.example .env        # defaults run everything with mocks + demo data
npx -y pnpm@10 install

# Backend (SQLite demo DB)
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
DATABASE_URL=sqlite+aiosqlite:///./rythulink.db .venv/bin/python -m app.seed
DATABASE_URL=sqlite+aiosqlite:///./rythulink.db .venv/bin/uvicorn app.main:app --port 8000
# API docs: http://localhost:8000/docs   Health: http://localhost:8000/health
```

Worker (timeouts/notifications; Redis if `REDIS_URL` set, else in-process):

```bash
cd backend && .venv/bin/python -m app.worker
```

Admin panel:

```bash
npx -y pnpm@10 --filter @rythulink/admin dev   # http://localhost:5173
```

## Run each app on your phone

Demo mode is on by default (`EXPO_PUBLIC_DEMO_MODE=1`): the apps run with
seeded demo data and need no backend. Set `EXPO_PUBLIC_DEMO_MODE=0` and
`EXPO_PUBLIC_API_URL=http://<your-computer-LAN-IP>:8000/api/v1` to use the
real backend (phone and computer on the same Wi-Fi).

```bash
npx -y pnpm@10 --filter @rythulink/farmer start    # scan QR with Expo Go / dev build
npx -y pnpm@10 --filter @rythulink/shop start
npx -y pnpm@10 --filter @rythulink/delivery start
```

Note: SDK 58 Expo Go availability depends on store rollout; if Expo Go
rejects the SDK, use a development build (EAS profile `development` below).

## Demo logins (obviously fake data, mock OTP `123456`)

| Role   | Phone        | OTP    |
|--------|--------------|--------|
| Farmer | `9000000020` | 123456 |
| Shop   | `9000000000` | 123456 |
| Driver | `9000000011` | 123456 |
| Admin  | `9000000099` | 123456 |

Seed: 12 products, 6 shops (one with expired licence, hidden), 5 villages,
3 drivers, 10 farmers.

## Tests

```bash
cd backend && .venv/bin/pytest -q                 # backend
npx -y pnpm@10 run typecheck                      # all TS packages/apps (turbo)
npx -y pnpm@10 run lint
npx -y pnpm@10 run test                           # jest + vitest
# Web exports + screenshots (360px, EN+TE):
for a in farmer shop delivery; do (cd apps/$a && npx expo export --platform web); done
node scripts/screenshots.mjs   # needs playwright-core + a Chromium binary (CHROME=...)
# Maestro (needs a device/emulator + dev build):
maestro test maestro/farmer/order-pickup.yaml
```

## Docker Compose (PostgreSQL + PostGIS + Redis)

```bash
cp .env.example .env   # set POSTGRES_PASSWORD and JWT_SECRET for anything real
docker compose up --build
# backend http://localhost:8000, admin http://localhost:5173
```

> Authored but **not run on the build machine** (no Docker there). Verify on
> a Docker host before relying on it. Database backups: schedule
> `pg_dump` (e.g. `docker compose exec db pg_dump -U rythulink rythulink >
> backup-$(date +%F).sql`), keep 14 daily copies off-host, and test a restore
> (`psql < backup.sql`) before launch. Uploads volume `uploads` must be
> backed up with the database.

## Build Android files with EAS

Each app has `eas.json` (development / preview / production profiles) and a
placeholder `extra.eas.projectId` in `app.json` — replace it after creating
your own Expo account/project (no accounts were created for this build).

```bash
npm i -g eas-cli
cd apps/farmer
eas login                 # your Expo account
eas init                  # creates/links the EAS project, writes projectId
eas build --platform android --profile preview     # APK for testing
eas build --platform android --profile production  # AAB for Play Store
# repeat in apps/shop and apps/delivery (separate projects/package IDs)
```

Set production env in EAS (`EXPO_PUBLIC_DEMO_MODE=0`,
`EXPO_PUBLIC_API_URL=https://your-api.example.com/api/v1`). Never put secrets
in the apps; SMS/push/payment keys live only on the backend (`.env.example`
lists every key and where to get it).

## Play Store note

A personal developer account created after 13 November 2023 needs a closed
test with 12 testers for 14 days before going public. With three apps, start
that early or register as an organisation. Also replace placeholder
icons/splash, privacy/terms text, support contacts, and get the Telugu
translations reviewed by a native speaker before launch.

Live deployment: see `docs/DEPLOY.md` (Render blueprint `render.yaml`, real seed by default, demo seed only with `SEED_DEMO=1`).
