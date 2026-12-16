# RythuLink Admin

Web admin panel: React 19.3 + Vite 8 + TypeScript (strict), slate accent
`#263238`, large text and ≥48px targets, usable at 360px wide.

Internal tool, **English only** — the farmer-facing apps are English + Telugu.

## Run

From the repo root (pnpm workspace):

```sh
npx -y pnpm@10 install
npx -y pnpm@10 --filter @rythulink/admin dev   # http://localhost:5173
```

Demo login: phone `9000000099`, OTP `123456` (shown on the login screen).

Scripts: `dev`, `build`, `preview`, `typecheck`, `lint`, `test` (vitest,
fee-rule logic in `src/lib.ts`).

## Data / demo mode

Seeded demo data comes from `@rythulink/api` (12 products, 6 shops — s6 has an
expired authorisation and is highlighted/hidden from farmers — 5 villages,
3 drivers, orders o1–o3, plus sample disputes/audit entries).

Every action updates local state immediately and also attempts the real API at
`VITE_API_URL` (default `http://localhost:8000/api/v1`, see `.env.example` and
`docs/API_CONTRACT.md`): shop/driver approve+suspend, product MRP patch,
village create, fee-rules update, dispute resolve. If the API is unreachable
the banner says so and changes stay local — that is the demo mode. No secrets
are hard-coded; a real deployment must attach the admin JWT in `src/api.ts`
and replace the demo login with backend SMS OTP.

Sections: Approvals (shops + drivers, authorisation no./expiry, expired
highlighted, expired shops cannot be approved), Products & MRP (validated MRP
editing, subsidised/urea badges), Villages (list + add form), Delivery fee
rules (base/per-km/rounding with live example quote), Orders (state badges +
filter), Disputes (resolve), Audit log (session actions + samples).

## Docker

Build context must be the **repo root** (workspace dependency):

```sh
docker build -f apps/admin/Dockerfile -t rythulink-admin .
docker run -p 8080:80 rythulink-admin
```

In docker-compose: `build: { context: ., dockerfile: apps/admin/Dockerfile }`.
`VITE_API_URL` is a build arg (baked into the static bundle).
