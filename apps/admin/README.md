# RythuLink Admin

Web admin panel: React 19.3 + Vite 8 + TypeScript (strict), slate accent
`#263238`, large text and ≥48px targets, usable at 360px wide.

Internal tool, **English only** — the farmer-facing apps are English + Telugu.
Hosted on GitHub Pages (`satishkodidela.github.io/Ruthulink`); `base: './'`
in `vite.config.ts` keeps asset paths relative so the project subpath works.

## Run

From the repo root (pnpm workspace):

```sh
npx -y pnpm@10 install
npx -y pnpm@10 --filter @rythulink/admin dev   # http://localhost:5173
```

Scripts: `dev`, `build`, `preview`, `typecheck`, `lint`, `test` (vitest,
fee-rule logic in `src/lib.ts`).

## Login / live vs demo mode

- **Live login (default):** admin mobile number + password, checked against
  `POST /auth/login` with role `admin`. The backend only accepts phones in
  its `ADMIN_PHONES` allowlist, and the account must already be registered
  with that number + password. The JWT is kept in `sessionStorage` and sent
  as a Bearer token on every call. A wrong password / non-admin number is
  reported as such — it never silently falls back to demo.
- **Demo mode:** the "Continue in demo mode" button (no password; the old
  `9000000099` / `123456` demo code is not a live credential). Public live
  data still loads read-only — the approval queue shows the real pending
  shop directory, plus live products/villages — while drivers/orders/
  disputes/audit show seeded demo data. Actions stay on the device and the
  banner/status line say so; demo ids are never sent to the live API.
- **API unreachable:** if the public endpoints cannot be loaded either,
  every section falls back to seeded demo data, labelled in the banner.
  Note the free-tier backend cold-starts: first load/login can take up to
  ~a minute (client timeout is 45s).

`VITE_API_URL` defaults to the live backend
(`https://rythulink-api.onrender.com/api/v1`, see `src/api.ts` and
`.env.example`) so the Pages build works with no build-time env; set it to
`http://localhost:8000/api/v1` only for local backend dev. Production CORS
on the backend already allows the Pages origin. No secrets are hard-coded.

## Data

Live collections and their endpoints: shops (`GET /admin/shops` when logged
in, else public `GET /shops/directory?limit=500` — all listings incl.
unclaimed/pending, UPI/document fields stripped), products
(`GET /products?limit=200`), villages (`GET /villages?limit=500`), and
admin-only drivers/orders/disputes/audit-log/fee-rules. Unclaimed shops
have no licence number/expiry, village or phone yet: they show as pending
with "No licence on file" and cannot be approved until claimed + verified.

Actions (live mode only; demo mode applies them locally): shop/driver
approve+suspend, product MRP patch (full `ProductIn` body — the backend
PATCH is a full replace), village create, fee-rules update
(`PATCH /admin/fee-rules/{id}`, fields `base_paise`/`per_km_paise`/
`round_to_paise`), dispute resolve (`{resolution}`). A failed live action
is reported and NOT applied locally. See `docs/API_CONTRACT.md`.

Sections: Approvals (search + status filter, paged rendering, expired/
missing licence highlighted and un-approvable), Products & MRP (validated
MRP editing, subsidised/urea badges), Villages (search + add form),
Delivery fee rules (base/per-km/rounding with live example quote), Orders
(state badges + filter), Disputes (resolve), Audit log.

## Docker

Build context must be the **repo root** (workspace dependency):

```sh
docker build -f apps/admin/Dockerfile -t rythulink-admin .
docker run -p 8080:80 rythulink-admin
```

In docker-compose: `build: { context: ., dockerfile: apps/admin/Dockerfile }`.
`VITE_API_URL` is a build arg (baked into the static bundle), defaulting to
the live backend.
