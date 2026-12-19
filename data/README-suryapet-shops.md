# Suryapet district fertiliser shops — genuine list (not mocked)

Collected: **2026-12-17**. Files: `suryapet-fertiliser-shops.csv` / `.json` (same records).
**Total: 272 records** after Google Maps enrichment (see bottom section) = 246 original (239 deduped NaPanta dealer listings + 7 cross-check additions) + 26 new Maps shops.

## Sources

1. **Primary — NaPanta licensed dealer directory**, mandal pages under
   `https://www.napanta.com/fertilizer-dealer/telangana/suryapet/<mandal>`
   (23 pages as listed on their district index). NaPanta states the source is
   "state agricultural department licensing records". This is a **secondary
   source** — the underlying licence records were not directly inspected.
   - Direct fetch is Cloudflare-blocked; pages were read via cached page text
     (crawl dates mostly Aug–Sep 2026, some older). A few mandals
     (Maddirala, Chivvemla, Nagaram, Munagal, Suryape) only had tables on the
     Hindi/Telugu variants (`/hi/`, `/te/`), with no phone column.
   - Raw rows extracted: **255**. Exact duplicates (same dealer + address,
     sometimes listed 2–3 times, incl. cross-mandal) removed: **16**.
     → **239 unique NaPanta listings**.
   - NaPanta's "dealer name" is usually a person; the shop/firm name is in
     the address field. Both are preserved (`name`/`address` = firm+address
     as listed, person in `notes`). Original spellings/typos kept.
2. **Cross-check — independent web search** (place listings, GST record,
   NCDC cooperative list, official mandal list). Findings:
   - Confirmed already in NaPanta: Vuppala Ramamurthy Fertilizers (Market
     Yard, Suryapet; active GSTIN, retail/wholesale) and Sri Sainath
     Pesticides, 1-6-122 Suryapet — good sign the list is real.
   - Found elsewhere, **not in NaPanta** (added, confidence `low`,
     licence unverified): Suresh Fertilizers & Pesticides (Neredcherla),
     Gowrishanker Fertilizer & Pesticides (Dirsenacherla), Vm Agro Traders
     (Huzurnagar), Godavari Agri Chemicals (Suryapet), RS Agritech
     (Suryapet), PACS Palakeedu, PACS Nereducherla.
   - **iFMS / e-Urvarak (dbtfert.nic.in)**: official retailer stock search
     exists (state/district/retailer filters) but is an interactive form —
     not bulk-extractable here and not scraped behind any login. It remains
     the authoritative cross-check for PoS retailers.
   - Telangana agriculture department site: no public district dealer list
     found via search.

## Mandal coverage — important gaps

Suryapet district officially has **23 mandals**: Ananthagiri, Atmakur (S),
Chilkur, Chinthalapalem (Mallareddygudem), Chivemla, Garidepally,
Huzurnagar, Jajireddygudem, Kodad, Maddirala, Mattampally, Mellachervu,
Mothey, Munagala, Nadigudem, Nagaram, **Nereducherla**, Nuthanakal,
**Palakeedu**, Penpahad, Suryapet, Thirumalagiri, Thungaturthy.

NaPanta's 23 "mandals" include two duplicates/artifacts — **Munagal**
(1 listing, address says Munagala mandal) and **Suryape** (1 listing,
Coromandel shop in Suryapet town) — and **miss Nereducherla and Palakeedu
entirely**. Dealers in those two mandals are therefore largely missing
(only the 4 cross-check rows above). **Chivvemla (2) and Nagaram (2)** look
under-counted vs neighbouring mandals (6–15); their English pages had no
table, so treat those counts as incomplete.

## Count per mandal (246 total)

| Mandal | Shops | | Mandal | Shops |
|---|---:|---|---|---:|
| Ananthagiri | 12 | | Mothey | 6 |
| Atmakur S | 7 | | Munagal (dup. of Munagala) | 1 |
| Chilkur | 14 | | Munagala | 15 |
| Chinthalapalem Mallareddygudem | 15 | | Nadigudem | 11 |
| Chivvemla (incomplete) | 2 | | Nagaram (incomplete) | 2 |
| Garide Pally | 14 | | Nereducherla (cross-check only) | 3 |
| Huzurnagar | 11 | | Nuthankal | 7 |
| Jaji Reddi Gudem Arvapally | 8 | | Palakeedu (cross-check only) | 1 |
| Kodad | 33 | | Penpahad | 6 |
| Maddirala | 5 | | Suryape (dup. of Suryapet) | 1 |
| Mattam Pally | 7 | | Suryapet | 25 |
| Mella Chervu | 15 | | Thirumalagiri | 19 |
| | | | Thungathurthi | 6 |

## What's missing / honest limits

- **Phones**: NaPanta masks numbers (`9XXXXXXX67`); full numbers are only in
  their app. `phone` is blank except 3 cross-check rows. Masked form kept in
  `notes`. Do not invent the rest.
- **Licence number & expiry**: not shown anywhere in the source. `licence`
  is blank for all rows. RythuLink's "only valid unexpired authorisation
  shown" rule **cannot be enforced from this data yet** — needs verification
  per shop (licence copy from shop, or District Agriculture Officer /
  iFMS retailer record).
- **Coordinates**: none. Village/town only where the address states it
  (mostly embedded in `address`; `village_or_town` filled only for
  cross-check rows). Geocoding still needed.
- **Freshness**: cached pages crawled Aug–Sep 2026 (some Jan 2026);
  shops may have opened/closed/changed since. Confidence is `medium` for
  NaPanta rows, `low` for variant-page and cross-check rows.
- Duplicates flagged: 16 exact duplicate listings removed; a few same-firm
  different-person rows kept (e.g. two PACS contacts) as they may be
  distinct counters/branches — verify before onboarding.

## How to refresh / verify

1. Re-read NaPanta mandal pages (browser; curl is Cloudflare-blocked) and
   diff against this CSV.
2. Authoritative check: District Agriculture Officer, Suryapet — licensed
   fertiliser dealer list with licence validity; and/or iFMS
   (dbtfert.nic.in) retailer search per mandal.
3. For RythuLink onboarding, each shop still needs: licence copy + expiry,
   UPI ID, phone, GPS pin, and owner consent — collect at signup, don't
   scrape.

## Google Maps / Places enrichment (2026-12-17)

Method: `browser.search` per mandal town (23 towns, multiple query variants)
→ numeric place IDs → `/opt/hatch/bin/places details --summary` for phone,
coordinates, address, hours, closure status. Raw batch files and the matching
script are in `enrichment/` (`places-batch1..4.json`, `match_places.py`,
pre-enrichment CSV backup). Matching to NaPanta rows was by name + town,
manually reviewed; only confident matches filled. New columns:
`latitude, longitude, google_place_id, rating, hours, maps_match`
(exact/fuzzy/none). Places returned no ratings for any shop, so `rating`
is blank throughout.

Results:
- **272 records total** (246 original + **26 new shops found on Maps**,
  source `Google Maps / Places`, confidence `medium`, licence unverified).
- **15 original rows matched** to a Maps listing (11 exact, 4 fuzzy);
  231 original rows have no Maps match (`maps_match=none`).
- **27 shops now have a phone number** (was 3); **41 have coordinates**
  (15 matched + 26 new). The rest still have masked/no phone and no pin —
  Google Maps coverage of rural fertiliser shops in Suryapet is thin:
  Kodad, Mattampally, Chinthalapalem, Ananthagiri, Palakeedu, Penpahad,
  Mothey and Nagaram returned **zero** active in-town listings despite
  NaPanta showing many licensed dealers there. Absence on Maps ≠ closed.
- New shops by mandal: Garidepally 5, Huzurnagar 4, Mellachervu 3,
  Suryapet 2, Munagala 2, Chilkur 2, and 1 each in Thirumalagiri,
  Thungathurthi, Nuthankal, Atmakur S, Maddirala, Chivvemla,
  Jajireddygudem/Arvapally, Nereducherla.
- **Closed on Maps (13 listings, not added):** Kodad — Kanakadurga Seeds,
  Sri Lakshmi Srinivasa Fertilizers, Sri lakshmi Fertilizers (all
  permanently closed; Kodad Maps data looks stale since NaPanta/Justdial
  still list Kodad shops operating — verify before removing anything);
  Huzurnagar — Mana Gromor; Garidepally — Laxmi Ganapathi Fertilizers;
  Munagala — Mana Gromor Munagala + Mana Gromor Kanagal; Chinthalapalem —
  Lakshmi Tirupatamma Fertilizers (permanent), Shiva Ganga Pesticides
  (temporary); Ananthagiri — Laxmi Pesticides; Arvapally — Sai Durga
  Fertilizer and Seeds + Sai Durga Pesticides (likely one shop, two pins);
  Palakeedu — Sree Setarama Fertilizers. Matching CSV rows (Kodad ×3,
  Huzurnagar Mana Gromor, Munagala Mana Gromore) are flagged in `notes`,
  not deleted.
- Possible duplicates kept with notes: PACS Chilkur warehouse pin vs PACS
  Chilkur NaPanta rows; Gromore Fertilizer Shop (active) vs MANA GROMORE
  Munagala (closed) — conflicting Maps data. Two duplicate Maps listings
  (Sainath, Balaji Thirumalagiri) were merged into single matches.
- One new shop (Sri Anjaneya Agro Traders, Huzurnagar) is temporarily
  closed on Maps; noted in its row.

Remaining gaps: 245 shops without phone, 231 without coordinates, licence
number/expiry still unknown for all. Next enrichment options: Justdial /
IndiaMART / magicpin listings (phones, but scraping terms apply), NaPanta
app numbers, or collect phone + GPS + licence at shop onboarding (still
the reliable path).

## Map locations for all 272 shops (2026-12-17)

New column `location_precision` — precision is explicit, never disguised:
- **`exact` (41)** — Google Maps pin from Places enrichment, untouched.
- **`village` (26)** — OpenStreetMap/Nominatim geocode of the village named
  in the shop's address (village centre, not the shop door).
- **`mandal` (205)** — mandal town centre fallback.
- **Still blank: 0.** Every shop now has latitude/longitude.

Method: village name extracted from address, geocoded via Nominatim
(1 req/sec, proper User-Agent, cached in `enrichment/village-geocodes.json`,
script `enrichment/geocode_shops.py`). Accepted only if the result is inside
Suryapet district bounds and its display name confirms Suryapet district —
same-named villages in Khammam/Nalgonda/etc. were rejected (e.g. Khanapuram,
Bopparam). Village hits >25 km from their mandal centre were demoted to
`mandal` (Nadigudem-as-village for Arvapally shops, Velishala for
Thirumalagiri shops — likely wrong-village matches). OSM village coverage in
rural Suryapet is thin, which is why most shops are `mandal` precision:
many addresses name a real village OSM doesn't have, or name no village at all.
Sample cross-check: Pillalamarri OSM 17.168,79.583 vs Wikipedia temple
coords 17.170,79.582 ✓; Ponugodu OSM 16.924,79.733 vs Maps of India
16.940,79.717 (same village area) ✓.

**Caveat:** `village`/`mandal` points are for distance estimation, sorting
and delivery-radius checks only — they are NOT navigation pins. Exact GPS
must be captured at shop onboarding (owner drops pin / field visit) before
driver navigation relies on them. App UI should label approximate locations
as e.g. "in Kodad area" rather than showing a precise-looking pin.

## Villages + app loading (2026-12-17)

- `suryapet-villages.json`: 23 mandals, **379 villages** = JaaGa land-records
  list (279 villages, https://www.jaaga.ai/telangana/villages/suryapet)
  merged with mandal towns, villages named in shop data, and the LGD
  revenue-village list (353 villages, per-mandal LGD-coded pages at
  https://www.voiceofvillage.com/india/telangana/suryapet/<mandal>, fetched
  2026-12-20; generator asserts the 353 total). LGD villages already listed
  under a spelling variant (normalised fuzzy match ≥0.85, e.g.
  Nemmikal/Nammikal) were not re-added — 77 genuinely missing villages
  (mostly thandas) were added; the 379 total exceeds 353 because the
  pre-existing list also carries mandal towns and shop-data villages that
  are not LGD revenue villages. Existing display names were kept (no
  renames, so seeded village ids are stable).
  Regenerate with `scripts/generate-suryapet-data.py` (also regenerates
  `packages/api/src/suryapet.ts`, the typed module the farmer app loads:
  272 real shops + mandals/villages + haversine distance sorting).
- Village coordinates are not included; a manual village pick sets the
  farmer point to the mandal centre. GPS pick stores exact coordinates.
  Distance labels stay honest: exact/village shops show km,
  mandal-precision shops show "in <Mandal> area · ~km".
