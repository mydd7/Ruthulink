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
