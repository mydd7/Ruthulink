# RythuLink fertiliser catalogue (data/products.json)

57 products: straight 11, complex 13, water-soluble 9, micronutrient 11,
organic 8, biofertiliser 5. Compiled 2026-12-17 for Telangana retail.

## Rules encoded
- Urea only: `availability_only` (book via Telangana Fertilizer Booking App / MeeSeva).
- `subsidised` = central subsidy (urea price-controlled; DAP/MAP/TSP/SSP/MOP,
  granular NPK complexes and ammonium sulphate under Nutrient Based Subsidy).
  Subsidised products are pickup-only in the app. Water-soluble grades,
  micronutrients, organics and biofertilisers are generally unsubsidised.
- MRP is set ONLY where a statutory/verifiable 2026 price exists:
  urea 45kg ₹266.50 and DAP 50kg ₹1,350. All other MRPs vary by company
  and state under NBS decontrol, so `mrp_paise` is null and the shop price
  must not exceed the printed bag MRP. Indicative 2026 ranges seen in
  sources (not encoded): MOP ~₹1,600–1,975, NPK 10:26:26 ~₹1,470–2,450,
  12:32:16 ~₹1,470–1,712, 20:20:0:13 ~₹1,250–1,450, SSP ~₹420–605 per 50kg.

## Sources
- Ministry of Chemicals & Fertilizers / PIB 2026 releases via
  https://www.bighaat.com/kisan-vedika/blogs/dap-price-per-bag
  (DAP ₹1,350, urea ₹266.50, NPK/MOP average retail prices 2025-26)
- Department of Fertilizers NBS Kharif 2026 order summary:
  https://www.kisansubsidy.com/money (subsidised product list incl. MAP,
  TSP, ammonium sulphate, 15:15:15, 20:20:0:13)
- Fertiliser Association of India sales table via Indian Express:
  https://indianexpress.com/article/explained/explained-economics/deregulating-non-subsidised-fertilisers-9447888/lite/
  (~29 subsidised fertilisers; top complex grades 20:20:0:13, 10:26:26,
  12:32:16, 15:15:15, 28:28:0)
- Complex/water-soluble grade lists: https://kisanpe.com/blog/npk-fertilizer/
  and https://kisanpe.com/blog/complex-fertilizer-guide/
- Price variance by company/state: https://thefourthplate.com/2026/11/04/fertiliser-subsidy-india-guide/

Telugu names are transliterations/standard terms; native-speaker review
still pending (existing project caveat).

## Branded shelf products (added 2026-12-19)

92 products total: the 57 generic grades plus 35 branded variants farmers
ask for by brand. Every brand+grade combination below was verified from a
manufacturer/official source on 2026-12-19; pack sizes are the standard
retail pack for the grade and should be confirmed from a physical bag at
shop onboarding. Branded MRP is null except statutory urea (₹266.50/45kg)
and DAP (₹1,350/50kg), which carry over to branded variants; P&K MRPs are
decontrolled under NBS, so shops price at/below the printed bag MRP.

**Bharat overlay:** since 24 Aug 2022 (PMBJP / One Nation One Fertilizer)
subsidised urea, DAP, MOP and NPKS are sold under the common "BHARAT"
brand with the company name/logo on one-third of the bag — hence names
like "Gromor Bharat DAP". Source: PIB
https://www.pib.gov.in/PressReleasePage.aspx?PRID=2294272&reg=48&lang=2

Brand sources (manufacturer pages):
- Coromandel Gromor/Godavari (HQ Secunderabad; strong Telangana):
  urea https://www.coromandel.biz/gromar-urea/ ·
  DAP https://www.coromandel.biz/gromor-godavari-dap/ ·
  28:28:0 https://www.coromandel.biz/gromor-28-28-0/ ·
  20:20:0:13 https://www.coromandel.biz/gromor-20-20-0-13/ ·
  MOP https://www.coromandel.biz/gromor-mop/ ·
  SSP https://www.coromandel.biz/gromor-ssp/ ·
  range incl. Paramfos 16:20:0:13, 12:32:16, 15:15:15:9S, Gromor
  Power/Spray WSF https://www.coromandel.biz/products-services/fertiliser-3/
  and https://www.coromandel.biz/products-services/speciality-nutrients-2/ ·
  10:26:26 via TN Govt Form-O listing
  https://tnagriculture.in/femis/femis/app/webroot/uploads/FormO/15851854936383.pdf
- IFFCO: urea https://www.iffco.in/en/urea-fertilizer · DAP/NPK range
  https://www.iffco.in/en/primary-nutrients · 12:32:16
  http://www.iffco.in/en/npk-12-32-16 · zinc sulphate 33%
  https://www.iffco.in/en/zinc-sulphate-monohydrate-33
- SPIC: range https://www.spic.in/products/primary-nutrients/ · DAP
  https://www.spic.in/productcms/spic-dap-indigenous/ · 20:20:0:13
  https://www.spic.in/productcms/spic-20-20-0-13/ · SPIC Super SSP
  https://www.spic.in/productcms/spic-super/
- Paradeep Phosphates Jai Kisaan Navratna (DAP, 28:28:0, 14:35:14):
  https://jaikisaan.online/fertilizer and FY25 investor deck
  https://www.paradeepphosphates.com/uploads/content/paradeep-phosphates-earnings-ppt-q3-fy25-04022025-final1047pm.pdf
- FACT FACTAMFOS 20:20:0:13 + ammonium sulphate (FACT claims >30% South
  India share in 20:20:0:13 incl. Telangana):
  https://fact.co.in/home/Dynamicpages?MenuId=13
- Indian Potash MOP: https://indianpotash.org/fertilisers.html
- Mahadhan Smartek 10:26:26 (Deepak Fertilisers group, not Zuari):
  https://mahadhan.co.in/smartek-npk-fertiliser/
- Yara WSF (Krista K, Deltaspray): https://int.yara.in/crop-nutrition/fertiliser-choices/

Deliberately NOT seeded: Tata/Paras (Tata exited fertilisers 2018; Paras
sold to Indorama, east-weighted), Nagarjuna NFCL (plants stopped June
2024, operations discontinued — do not list as orderable), NFL Kisan /
Chambal Uttam / GNFC Narmada / RCF Suphala (north/west-weighted; add only
if a Suryapet shop actually stocks them), Gromor 14:35:14 (no current
manufacturer page found — Paradeep's verified 14:35:14 is seeded instead).
Mangalore Chemicals merged into Paradeep Phosphates Oct 2025.
No district-level brand availability source exists; which brands each
shop stocks comes from shop onboarding.
