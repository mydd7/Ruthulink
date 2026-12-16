// RythuLink admin panel (web, single-page).
//
// Internal tool, English only — the farmer-facing apps are English + Telugu.
// Data starts from the seeded demo set in @rythulink/api (12 products, 6 shops
// incl. one expired authorisation, 5 villages, 3 drivers, orders o1..o3).
// Every action updates local state immediately and also attempts the real API
// (VITE_API_URL); when the API is unreachable the panel stays in demo mode and
// the banner says so. The platform never holds customer money: the shop is
// the seller and the delivery fee is paid directly to the driver.

import { useMemo, useState } from 'react';
import {
  demoDrivers,
  demoLogins,
  demoOrders,
  demoProducts,
  demoShops,
  demoVillages,
  type Driver,
  type Order,
  type OrderState,
  type Product,
  type Shop,
  type Village,
} from '@rythulink/api';
import { API_URL, adminPatch, adminPost, adminPut } from './api';
import {
  DEFAULT_FEE_RULES,
  deliveryFeeWithRules,
  formatPaise,
  isAuthorisationExpired,
  parseRupeesToPaise,
  validateFeeRules,
  validateMrpPaise,
  type FeeRules,
} from './lib';

type Tab = 'approvals' | 'products' | 'villages' | 'fees' | 'orders' | 'disputes' | 'audit';
type ApprovalStatus = 'approved' | 'pending' | 'suspended';

interface Dispute {
  id: string;
  orderId: string;
  farmerName: string;
  shopName: string;
  reason: string;
  status: 'open' | 'resolved';
  raisedAt: string;
}

interface AuditEntry {
  id: string;
  time: string;
  actor: string;
  action: string;
}

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'approvals', label: 'Approvals' },
  { id: 'products', label: 'Products & MRP' },
  { id: 'villages', label: 'Villages' },
  { id: 'fees', label: 'Delivery fee rules' },
  { id: 'orders', label: 'Orders' },
  { id: 'disputes', label: 'Disputes' },
  { id: 'audit', label: 'Audit log' },
];

const ORDER_STATES: OrderState[] = [
  'requested', 'accepted', 'awaiting_driver', 'awaiting_payment', 'paid', 'ready',
  'collected', 'out_for_delivery', 'delivered', 'rejected', 'cancelled', 'expired', 'disputed',
];

const stateLabel = (s: OrderState) => s.replace(/_/g, ' ');

function stateBadgeClass(s: OrderState): string {
  if (s === 'delivered' || s === 'collected' || s === 'paid' || s === 'ready') return 'badge ok';
  if (s === 'rejected' || s === 'cancelled' || s === 'expired' || s === 'disputed') return 'badge bad';
  return 'badge warn';
}

// Demo disputes / audit entries (the backend serves real ones via
// GET /admin/disputes and GET /admin/audit-log).
const seedDisputes: Dispute[] = [
  {
    id: 'dp1', orderId: 'o2', farmerName: 'Demo Farmer 1', shopName: 'Demo Kisan Agro Centre',
    reason: 'Farmer says the DAP bag was torn at pickup (demo). Refund, if any, is by the shop directly.',
    status: 'open', raisedAt: 'today 8:05 AM',
  },
  {
    id: 'dp2', orderId: 'o1', farmerName: 'Demo Farmer 1', shopName: 'Demo Sri Sai Fertilisers',
    reason: 'Delivery fee disagreement reported by driver (demo).',
    status: 'resolved', raisedAt: 'yesterday 6:40 PM',
  },
];

const seedAudit: AuditEntry[] = [
  { id: 'a1', time: 'today 9:02 AM', actor: 'admin (demo)', action: 'Approved shop Demo Annapurna Traders (s5)' },
  { id: 'a2', time: 'today 8:47 AM', actor: 'system', action: 'Shop s6 hidden from farmers: authorisation expired 2024-01-01' },
  { id: 'a3', time: 'yesterday 5:15 PM', actor: 'admin (demo)', action: 'Updated MRP of DAP 50kg (p2) to ₹1,350' },
  { id: 'a4', time: 'yesterday 4:58 PM', actor: 'admin (demo)', action: 'Resolved dispute dp2 on order o1' },
];

const nowLabel = () =>
  new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [tab, setTab] = useState<Tab>('approvals');
  const [status, setStatus] = useState('');
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);

  const [shops] = useState<Shop[]>(demoShops);
  const [drivers] = useState<Driver[]>(demoDrivers);
  const [shopStatus, setShopStatus] = useState<Record<string, ApprovalStatus>>(() =>
    Object.fromEntries(demoShops.map((s) => [s.id, s.approved ? 'approved' : 'pending'])),
  );
  const [driverStatus, setDriverStatus] = useState<Record<string, ApprovalStatus>>(() =>
    Object.fromEntries(demoDrivers.map((d) => [d.id, d.approved ? 'approved' : 'pending'])),
  );
  const [products, setProducts] = useState<Product[]>(demoProducts);
  const [villages, setVillages] = useState<Village[]>(demoVillages);
  const [feeRules, setFeeRules] = useState<FeeRules>(DEFAULT_FEE_RULES);
  const [orders] = useState<Order[]>(demoOrders);
  const [disputes, setDisputes] = useState<Dispute[]>(seedDisputes);
  const [audit, setAudit] = useState<AuditEntry[]>(seedAudit);

  /** Record an action in the audit log + status line, and try the real API. */
  const act = (actionLabel: string, apiCall: Promise<boolean>) => {
    setAudit((prev) => [
      { id: `a-${Date.now()}`, time: nowLabel(), actor: 'admin (demo)', action: actionLabel },
      ...prev,
    ]);
    void apiCall.then((ok) => {
      setApiReachable(ok);
      setStatus(ok ? `${actionLabel} — saved to server.` : `${actionLabel} — saved locally (demo mode, API unreachable).`);
    });
  };

  if (!loggedIn) {
    return (
      <Login
        onLogin={() => {
          setLoggedIn(true);
          // Best-effort real login; demo login succeeds locally either way.
          void adminPost('/auth/otp/verify', {
            phone: demoLogins.admin.phone, code: demoLogins.admin.otp, role: 'admin',
          }).then(setApiReachable);
        }}
      />
    );
  }

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <div>
            <h1>RythuLink Admin</h1>
            <p>Approvals, products, villages, fees, orders, disputes</p>
          </div>
          <div className="spacer" />
          <button type="button" className="secondary" onClick={() => setLoggedIn(false)}>
            Log out
          </button>
        </div>
      </header>

      <div className="banner" role="note">
        <div className="banner-inner">
          Demo mode: showing seeded demo data. Actions are saved locally and also sent to the API at{' '}
          {API_URL}
          {apiReachable === true
            ? ' — last call reached the server.'
            : apiReachable === false
              ? ' — API unreachable, so changes stay on this device only.'
              : '.'}
        </div>
      </div>

      <main className="shell">
        <section className="overview" aria-label="Overview">
          <div className="stat-card">
            <div className="stat-value">{shops.filter((x) => shopStatus[x.id] === 'approved').length}</div>
            <div className="stat-label">Approved shops</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{drivers.filter((x) => driverStatus[x.id] === 'approved').length}</div>
            <div className="stat-label">Approved drivers</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{orders.length}</div>
            <div className="stat-label">Orders (demo)</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{disputes.filter((x) => x.status === 'open').length}</div>
            <div className="stat-label">Open disputes</div>
          </div>
        </section>

        <section className="chart-card" aria-label="Orders, last 7 days">
          <h2>Orders · last 7 days</h2>
          <div className="chart">
            {[['Thu', 18], ['Fri', 24], ['Sat', 15], ['Sun', 21], ['Mon', 27], ['Tue', 23], ['Today', orders.length + 19]].map(([label, value], i, arr) => (
              <div className="chart-col" key={label}>
                <span className="chart-value">{value}</span>
                <div
                  className={i === arr.length - 1 ? 'chart-bar today' : 'chart-bar'}
                  style={{ height: `${Math.max(10, (Number(value) / 30) * 86)}px` }}
                />
                <span className="chart-label">{label}</span>
              </div>
            ))}
          </div>
        </section>


        <nav className="tabs" role="tablist" aria-label="Admin sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className="tab"
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.id === 'disputes' && disputes.some((d) => d.status === 'open')
                ? ` (${disputes.filter((d) => d.status === 'open').length} open)`
                : ''}
            </button>
          ))}
        </nav>

        <p className="status-line" role="status" aria-live="polite">
          {status}
        </p>

        {tab === 'approvals' && (
          <Approvals
            shops={shops}
            drivers={drivers}
            shopStatus={shopStatus}
            driverStatus={driverStatus}
            onShop={(shop, next) => {
              setShopStatus((prev) => ({ ...prev, [shop.id]: next }));
              act(
                `${next === 'approved' ? 'Approved' : 'Suspended'} shop ${shop.name} (${shop.id})`,
                adminPost(`/admin/shops/${shop.id}/${next === 'approved' ? 'approve' : 'suspend'}`),
              );
            }}
            onDriver={(driver, next) => {
              setDriverStatus((prev) => ({ ...prev, [driver.id]: next }));
              act(
                `${next === 'approved' ? 'Approved' : 'Suspended'} driver ${driver.name} (${driver.id})`,
                adminPost(`/admin/drivers/${driver.id}/${next === 'approved' ? 'approve' : 'suspend'}`),
              );
            }}
          />
        )}

        {tab === 'products' && (
          <Products
            products={products}
            onSaveMrp={(product, mrpPaise) => {
              setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, mrpPaise } : p)));
              act(
                `Updated MRP of ${product.name} (${product.id}) to ${formatPaise(mrpPaise)}`,
                adminPatch(`/admin/products/${product.id}`, { mrp_paise: mrpPaise }),
              );
            }}
          />
        )}

        {tab === 'villages' && (
          <Villages
            villages={villages}
            onAdd={(village) => {
              setVillages((prev) => [...prev, village]);
              act(
                `Added village ${village.name} (${village.id})`,
                adminPost('/admin/villages', {
                  name: village.name, name_te: village.nameTe, mandal: village.mandal,
                  lat: village.lat, lng: village.lng,
                }),
              );
            }}
          />
        )}

        {tab === 'fees' && (
          <FeeRulesSection
            rules={feeRules}
            onSave={(rules) => {
              setFeeRules(rules);
              act(
                `Updated delivery fee rules: base ${formatPaise(rules.baseFeePaise)}, ` +
                  `${formatPaise(rules.perKmPaise)}/km, rounded to ${formatPaise(rules.roundingPaise)}`,
                adminPut('/admin/fee-rules', {
                  base_fee_paise: rules.baseFeePaise,
                  per_km_paise: rules.perKmPaise,
                  rounding_paise: rules.roundingPaise,
                }),
              );
            }}
          />
        )}

        {tab === 'orders' && <Orders orders={orders} />}

        {tab === 'disputes' && (
          <Disputes
            disputes={disputes}
            onResolve={(dispute) => {
              setDisputes((prev) =>
                prev.map((d) => (d.id === dispute.id ? { ...d, status: 'resolved' } : d)),
              );
              act(
                `Resolved dispute ${dispute.id} on order ${dispute.orderId}`,
                adminPost(`/admin/disputes/${dispute.id}/resolve`),
              );
            }}
          />
        )}

        {tab === 'audit' && (
          <section aria-labelledby="audit-heading">
            <h2 id="audit-heading">Audit log</h2>
            <p className="meta">Every admin action in this session is added here. Sample entries are demo data.</p>
            <ul className="audit">
              {audit.map((entry) => (
                <li key={entry.id}>
                  <time>{entry.time}</time>
                  <strong>{entry.actor}:</strong> {entry.action}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

/* ------------------------------- Login ------------------------------- */

function Login({ onLogin }: { onLogin: () => void }) {
  const [phone, setPhone] = useState(demoLogins.admin.phone);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    if (phone.replace(/\s/g, '') !== demoLogins.admin.phone || otp !== demoLogins.admin.otp) {
      setError('Wrong phone number or code. Use the demo login shown below.');
      return;
    }
    setError('');
    onLogin();
  };

  return (
    <main className="login-wrap">
      <div className="login-card">
        <h1>RythuLink Admin</h1>
        <p className="meta">Internal panel. Farmer-facing apps are in English and Telugu.</p>

        <label htmlFor="admin-phone">Admin mobile number</label>
        <input
          id="admin-phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <label htmlFor="admin-otp">One-time code (OTP)</label>
        <input
          id="admin-otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="6-digit code"
          value={otp}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'login-error' : undefined}
          onChange={(e) => setOtp(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
        />
        {error && (
          <p className="error" id="login-error" role="alert">
            {error}
          </p>
        )}

        <button type="button" className="primary" onClick={submit}>
          Log in
        </button>

        <p className="demo-note">
          Demo mode: phone <strong>{demoLogins.admin.phone}</strong>, code{' '}
          <strong>{demoLogins.admin.otp}</strong>. Real deployments use SMS OTP via the backend.
        </p>
      </div>
    </main>
  );
}

/* ----------------------------- Approvals ----------------------------- */

function statusBadge(status: ApprovalStatus) {
  if (status === 'approved') return <span className="badge ok">✓ Approved</span>;
  if (status === 'suspended') return <span className="badge bad">✕ Suspended</span>;
  return <span className="badge warn">… Pending approval</span>;
}

function Approvals(props: {
  shops: Shop[];
  drivers: Driver[];
  shopStatus: Record<string, ApprovalStatus>;
  driverStatus: Record<string, ApprovalStatus>;
  onShop: (shop: Shop, next: ApprovalStatus) => void;
  onDriver: (driver: Driver, next: ApprovalStatus) => void;
}) {
  return (
    <section aria-labelledby="approvals-heading">
      <h2 id="approvals-heading">Approvals</h2>
      <p className="meta">
        Only approved shops with a valid, unexpired authorisation are shown to farmers.
      </p>

      <h3>Shops ({props.shops.length})</h3>
      <div className="grid">
        {props.shops.map((shop) => {
          const expired = isAuthorisationExpired(shop.authorisationExpiry);
          const status = props.shopStatus[shop.id] ?? 'pending';
          return (
            <article key={shop.id} className={expired ? 'card expired' : 'card'}>
              <h3>{shop.name}</h3>
              <p className="meta">
                {shop.villageName} · {shop.openingHours} · {shop.isOpen ? 'Open now' : 'Closed'}
              </p>
              <p className="meta">Authorisation no.: {shop.authorisationNo}</p>
              <p className="meta">
                Authorisation expiry: <strong>{shop.authorisationExpiry}</strong>
              </p>
              <p className="meta">Phone {shop.phone} · UPI {shop.upiId}</p>
              <div>
                {statusBadge(status)}
                {expired && <span className="badge bad">⚠ Authorisation expired — hidden from farmers</span>}
              </div>
              <div className="row">
                <button
                  type="button"
                  className="primary"
                  disabled={status === 'approved' || expired}
                  aria-label={`Approve shop ${shop.name}`}
                  onClick={() => props.onShop(shop, 'approved')}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={status === 'suspended'}
                  aria-label={`Suspend shop ${shop.name}`}
                  onClick={() => props.onShop(shop, 'suspended')}
                >
                  Suspend
                </button>
              </div>
              {expired && (
                <p className="hint">Cannot approve until the shop renews its authorisation.</p>
              )}
            </article>
          );
        })}
      </div>

      <h3 style={{ marginTop: 28 }}>Drivers ({props.drivers.length})</h3>
      <div className="grid">
        {props.drivers.map((driver) => {
          const status = props.driverStatus[driver.id] ?? 'pending';
          return (
            <article key={driver.id} className="card">
              <h3>{driver.name}</h3>
              <p className="meta">
                {driver.vehicleType} · carries up to {driver.capacityKg} kg
              </p>
              <p className="meta">Phone {driver.phone}</p>
              <div>
                {statusBadge(status)}
                <span className={driver.isOnline ? 'badge ok' : 'badge'}>
                  {driver.isOnline ? '● Online' : '○ Offline'}
                </span>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="primary"
                  disabled={status === 'approved'}
                  aria-label={`Approve driver ${driver.name}`}
                  onClick={() => props.onDriver(driver, 'approved')}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={status === 'suspended'}
                  aria-label={`Suspend driver ${driver.name}`}
                  onClick={() => props.onDriver(driver, 'suspended')}
                >
                  Suspend
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------ Products ------------------------------ */

function Products(props: { products: Product[]; onSaveMrp: (p: Product, mrpPaise: number) => void }) {
  return (
    <section aria-labelledby="products-heading">
      <h2 id="products-heading">Products &amp; MRP ({props.products.length})</h2>
      <p className="meta">
        Shops can never price above MRP. Subsidised products are pickup-only; urea is
        availability-only (book via the Telangana Fertilizer Booking App or MeeSeva).
      </p>
      <div className="grid">
        {props.products.map((product) => (
          <ProductCard key={product.id} product={product} onSaveMrp={props.onSaveMrp} />
        ))}
      </div>
    </section>
  );
}

function ProductCard(props: { product: Product; onSaveMrp: (p: Product, mrpPaise: number) => void }) {
  const { product } = props;
  const [draft, setDraft] = useState(String(product.mrpPaise / 100));
  const [error, setError] = useState('');
  const inputId = `mrp-${product.id}`;
  const errorId = `mrp-error-${product.id}`;

  const save = () => {
    const paise = parseRupeesToPaise(draft);
    if (paise === null) {
      setError('Enter the MRP in rupees, e.g. 1350 or 1350.50.');
      return;
    }
    const problem = validateMrpPaise(paise);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    props.onSaveMrp(product, paise);
  };

  return (
    <article className="card">
      <h3>{product.name}</h3>
      <p className="meta">
        {product.category} · {product.weightKg} kg per {product.unit} · current MRP{' '}
        <strong>{formatPaise(product.mrpPaise)}</strong>
      </p>
      <div>
        {product.availabilityOnly && <span className="badge warn">Urea — availability only, no ordering</span>}
        {product.subsidised && !product.availabilityOnly && (
          <span className="badge warn">Subsidised — pickup only, verify at shop</span>
        )}
        {!product.subsidised && <span className="badge ok">Delivery allowed</span>}
      </div>
      <div className="inline-form" style={{ marginTop: 12 }}>
        <div className="field">
          <label htmlFor={inputId}>MRP (₹)</label>
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            value={draft}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
            }}
          />
        </div>
        <button type="button" className="primary" aria-label={`Save MRP for ${product.name}`} onClick={save}>
          Save MRP
        </button>
      </div>
      {error && (
        <p className="error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

/* ------------------------------ Villages ------------------------------ */

function Villages(props: { villages: Village[]; onAdd: (v: Village) => void }) {
  const [name, setName] = useState('');
  const [nameTe, setNameTe] = useState('');
  const [mandal, setMandal] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [error, setError] = useState('');

  const add = () => {
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!name.trim()) return setError('Village name is required.');
    if (!mandal.trim()) return setError('Mandal is required.');
    if (!lat.trim() || !Number.isFinite(latNum) || latNum < -90 || latNum > 90)
      return setError('Latitude must be a number between -90 and 90.');
    if (!lng.trim() || !Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180)
      return setError('Longitude must be a number between -180 and 180.');
    setError('');
    props.onAdd({
      id: `v-${Date.now()}`,
      name: name.trim(),
      nameTe: nameTe.trim() || name.trim(),
      mandal: mandal.trim(),
      lat: latNum,
      lng: lngNum,
    });
    setName(''); setNameTe(''); setMandal(''); setLat(''); setLng('');
  };

  return (
    <section aria-labelledby="villages-heading">
      <h2 id="villages-heading">Villages ({props.villages.length})</h2>
      <div className="grid">
        {props.villages.map((village) => (
          <article key={village.id} className="card">
            <h3>{village.name}</h3>
            <p className="meta">{village.nameTe}</p>
            <p className="meta">
              {village.mandal} · {village.lat.toFixed(4)}, {village.lng.toFixed(4)}
            </p>
          </article>
        ))}
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h3>Add a village</h3>
        <label htmlFor="village-name">Village name (English)</label>
        <input id="village-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="village-name-te">Village name (Telugu, optional)</label>
        <input id="village-name-te" type="text" value={nameTe} onChange={(e) => setNameTe(e.target.value)} />
        <label htmlFor="village-mandal">Mandal</label>
        <input id="village-mandal" type="text" value={mandal} onChange={(e) => setMandal(e.target.value)} />
        <div className="inline-form" style={{ marginTop: 14 }}>
          <div className="field">
            <label htmlFor="village-lat">Latitude</label>
            <input id="village-lat" type="text" inputMode="decimal" placeholder="17.10" value={lat} onChange={(e) => setLat(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="village-lng">Longitude</label>
            <input id="village-lng" type="text" inputMode="decimal" placeholder="78.40" value={lng} onChange={(e) => setLng(e.target.value)} />
          </div>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          <button type="button" className="primary" onClick={add}>
            Add village
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------- Fee rules ---------------------------- */

function FeeRulesSection(props: { rules: FeeRules; onSave: (r: FeeRules) => void }) {
  const [base, setBase] = useState(String(props.rules.baseFeePaise / 100));
  const [perKm, setPerKm] = useState(String(props.rules.perKmPaise / 100));
  const [rounding, setRounding] = useState(String(props.rules.roundingPaise / 100));
  const [exampleKm, setExampleKm] = useState('5');
  const [error, setError] = useState('');

  const draft: FeeRules | null = useMemo(() => {
    const b = parseRupeesToPaise(base);
    const p = parseRupeesToPaise(perKm);
    const r = parseRupeesToPaise(rounding);
    if (b === null || p === null || r === null) return null;
    return { baseFeePaise: b, perKmPaise: p, roundingPaise: r };
  }, [base, perKm, rounding]);

  const draftProblem = draft ? validateFeeRules(draft) : 'Enter all three amounts in rupees.';
  const km = Number(exampleKm);
  const exampleFee =
    draft && !draftProblem && Number.isFinite(km) && km >= 0
      ? deliveryFeeWithRules(km, draft)
      : null;

  const save = () => {
    if (!draft || draftProblem) {
      setError(draftProblem ?? 'Check the amounts.');
      return;
    }
    setError('');
    props.onSave(draft);
  };

  return (
    <section aria-labelledby="fees-heading">
      <h2 id="fees-heading">Delivery fee rules</h2>
      <p className="meta">
        Fee = base + per-km × distance, rounded as set below. It is shown to the farmer before
        ordering and paid directly to the driver at handover — the platform never holds it.
        Current saved rule: base {formatPaise(props.rules.baseFeePaise)} +{' '}
        {formatPaise(props.rules.perKmPaise)}/km, rounded to {formatPaise(props.rules.roundingPaise)}.
      </p>

      <div className="card">
        <div className="inline-form">
          <div className="field">
            <label htmlFor="fee-base">Base fee (₹)</label>
            <input id="fee-base" type="text" inputMode="decimal" value={base} onChange={(e) => setBase(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="fee-per-km">Per-km fee (₹)</label>
            <input id="fee-per-km" type="text" inputMode="decimal" value={perKm} onChange={(e) => setPerKm(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="fee-rounding">Round fee to nearest (₹)</label>
            <input id="fee-rounding" type="text" inputMode="decimal" value={rounding} onChange={(e) => setRounding(e.target.value)} />
          </div>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          <button type="button" className="primary" onClick={save}>
            Save fee rules
          </button>
        </div>

        <label htmlFor="fee-example-km">Example quote — distance (km)</label>
        <input
          id="fee-example-km"
          type="text"
          inputMode="decimal"
          value={exampleKm}
          onChange={(e) => setExampleKm(e.target.value)}
          style={{ maxWidth: 220 }}
        />
        {exampleFee !== null ? (
          <p className="quote" role="status">
            Example: {km} km delivery fee = {formatPaise(exampleFee)}
          </p>
        ) : (
          <p className="hint">Enter valid rules and a distance to see an example quote.</p>
        )}
        {draft && !draftProblem && (
          <p className="hint">
            More examples with these rules:{' '}
            {[0, 2, 5, 10].map((d) => `${d} km → ${formatPaise(deliveryFeeWithRules(d, draft))}`).join(' · ')}
          </p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------- Orders ------------------------------- */

function Orders({ orders }: { orders: Order[] }) {
  const [filter, setFilter] = useState<'all' | OrderState>('all');
  const visible = filter === 'all' ? orders : orders.filter((o) => o.state === filter);

  return (
    <section aria-labelledby="orders-heading">
      <h2 id="orders-heading">Orders ({visible.length} of {orders.length})</h2>
      <div className="inline-form" style={{ marginBottom: 16 }}>
        <div className="field" style={{ maxWidth: 340 }}>
          <label htmlFor="order-state-filter">Filter by state</label>
          <select
            id="order-state-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | OrderState)}
          >
            <option value="all">All states</option>
            {ORDER_STATES.map((s) => (
              <option key={s} value={s}>
                {stateLabel(s)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="empty">No orders in this state right now.</p>
      ) : (
        <div className="grid">
          {visible.map((order) => (
            <article key={order.id} className="card">
              <h3>
                Order {order.id} <span className={stateBadgeClass(order.state)}>{stateLabel(order.state)}</span>
              </h3>
              <p className="meta">
                {order.farmerName} ({order.farmerPhone}) · {order.villageName}
              </p>
              <p className="meta">
                {order.shopName} · {order.fulfilment === 'delivery' ? 'Delivery' : 'Pickup'} · {order.createdAt}
              </p>
              <p className="meta">
                {order.items.map((i) => `${i.productName} × ${i.qty}`).join(', ')}
              </p>
              <p className="meta">
                Items <strong>{formatPaise(order.itemTotalPaise)}</strong>
                {order.fulfilment === 'delivery' && (
                  <> · delivery fee to driver <strong>{formatPaise(order.deliveryFeePaise)}</strong></>
                )}
                {order.paymentMethod && <> · paid by {order.paymentMethod.toUpperCase()}</>}
              </p>
              {order.state === 'awaiting_driver' && (
                <p className="hint">Driver must accept before the farmer is asked to pay.</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/* ------------------------------ Disputes ------------------------------ */

function Disputes(props: { disputes: Dispute[]; onResolve: (d: Dispute) => void }) {
  return (
    <section aria-labelledby="disputes-heading">
      <h2 id="disputes-heading">Disputes ({props.disputes.length})</h2>
      <p className="meta">Refunds are made by the shop directly; the platform tracks the dispute here.</p>
      {props.disputes.length === 0 ? (
        <p className="empty">No disputes. Good news.</p>
      ) : (
        <div className="grid">
          {props.disputes.map((dispute) => (
            <article key={dispute.id} className="card">
              <h3>
                Dispute {dispute.id} — order {dispute.orderId}{' '}
                <span className={dispute.status === 'open' ? 'badge bad' : 'badge ok'}>
                  {dispute.status === 'open' ? '● Open' : '✓ Resolved'}
                </span>
              </h3>
              <p className="meta">
                {dispute.farmerName} · {dispute.shopName} · raised {dispute.raisedAt}
              </p>
              <p>{dispute.reason}</p>
              <div className="row">
                <button
                  type="button"
                  className="primary"
                  disabled={dispute.status === 'resolved'}
                  aria-label={`Resolve dispute ${dispute.id} on order ${dispute.orderId}`}
                  onClick={() => props.onResolve(dispute)}
                >
                  {dispute.status === 'resolved' ? 'Resolved' : 'Mark resolved'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
