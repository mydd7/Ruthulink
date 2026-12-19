#!/usr/bin/env python3
"""Generate data/suryapet-villages.json + packages/api/src/suryapet.ts.

Villages: JaaGa Suryapet land-records village list (279 villages, 23 mandals,
https://www.jaaga.ai/telangana/villages/suryapet, fetched at generation time),
merged with mandal towns and villages named in the shop data. Note LGD lists
353 revenue villages; JaaGa's land-records list is smaller, so coverage is
partial -- stated in the JSON. Shops: data/suryapet-fertiliser-shops.json.
Mandal centres: modal mandal-precision shop coordinate per mandal
(Nereducherla: median of its exact/village pins).
"""
import collections
import html
import json
import re
import statistics
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JAAGA = "https://www.jaaga.ai/telangana/villages/suryapet"

MANDAL_NORM = {
    "Garide Pally": "Garidepally", "Garidepalli": "Garidepally",
    "Mella Chervu": "Mellachervu", "Mattam Pally": "Mattampally",
    "Mattampalli": "Mattampally",
    "Jaji Reddi Gudem Arvapally": "Jajireddygudem",
    "Jajireddigudem": "Jajireddygudem",
    "Chinthalapalem Mallareddygudem": "Chinthalapalem",
    "Chinthala palem": "Chinthalapalem",
    "Atmakur S": "Atmakur (S)", "Atmakur_S": "Atmakur (S)",
    "Munagal": "Munagala", "Suryape": "Suryapet",
    "Chivvemla": "Chivemla", "Nuthankal": "Nuthanakal",
    "Noothankal": "Nuthanakal", "Thungathurthi": "Thungaturthy",
    "Thungathurthy": "Thungaturthy", "Tirumalagiri": "Thirumalagiri",
    "Huzur nagar": "Huzurnagar",
}
OFFICIAL = ["Ananthagiri", "Atmakur (S)", "Chilkur", "Chinthalapalem",
            "Chivemla", "Garidepally", "Huzurnagar", "Jajireddygudem",
            "Kodad", "Maddirala", "Mattampally", "Mellachervu", "Mothey",
            "Munagala", "Nadigudem", "Nagaram", "Nereducherla",
            "Nuthanakal", "Palakeedu", "Penpahad", "Suryapet",
            "Thirumalagiri", "Thungaturthy"]


def norm_mandal(name):
    return MANDAL_NORM.get(name.strip(), name.strip())


def clean_village(name):
    name = re.sub(r"\s+", " ", name).strip()
    # Fix JaaGa camel-case joins e.g. MakthaKotha -> Maktha Kotha
    name = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", name)
    return name.title().replace("Palle", "palle").replace("Gudem", "gudem")


def fetch_villages():
    req = urllib.request.Request(JAAGA, headers={"User-Agent": "Mozilla/5.0"})
    page = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "ignore")
    text = re.sub(r"<script.*?</script>", "", page, flags=re.S)
    text = re.sub(r"<style.*?</style>", "", text, flags=re.S)
    text = re.sub(r"<[^>]+>", "\n", text)
    lines = [html.unescape(l.strip()) for l in text.splitlines() if l.strip()]
    villages = {}
    i = 0
    while i < len(lines):
        m = re.match(r"^(.+?) mandal$", lines[i])
        if m and i + 1 < len(lines) and re.match(r"^\d+ villages$", lines[i + 1]):
            mandal = norm_mandal(m.group(1))
            count = int(lines[i + 1].split()[0])
            villages[mandal] = [clean_village(v) for v in lines[i + 2:i + 2 + count]]
            i += 2 + count
        else:
            i += 1
    return villages


def clean_hours(hours):
    if not hours:
        return ""
    pairs = re.findall(r"'open_time': '(\d{2})(\d{2})'.*?}|(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{2}):(\d{2})-(\d{2}):(\d{2})", hours)
    times = []
    for m in re.finditer(r"'open_time': '(\d{4})'|'close_time': '(\d{4})'", hours):
        pass
    opens = re.findall(r"'open_time': '(\d{2})(\d{2})'", hours)
    closes = re.findall(r"'close_time': '(\d{2})(\d{2})'", hours)
    if opens and closes:
        o, c = opens[0], closes[0]
    else:
        m = re.search(r"(\d{2}):(\d{2})-(\d{2}):(\d{2})", hours)
        if not m:
            return ""
        o, c = (m.group(1), m.group(2)), (m.group(3), m.group(4))
    def fmt(t):
        h, mi = int(t[0]), int(t[1])
        suffix = "AM" if h < 12 else "PM"
        h12 = h % 12 or 12
        return f"{h12}:{mi:02d} {suffix}" if mi else f"{h12} {suffix}"
    return f"{fmt(o)} – {fmt(c)}"


def title_name(name):
    name = re.sub(r"\s+", " ", name).strip(" ,")
    # Cut address tails glued into the name field
    name = re.split(r",?\s*D\.?\s*no\.?\s*[\d\-]", name, flags=re.I)[0].strip(" ,")
    name = re.split(r",\s*(?:Near|Opp\.?|Beside|Main Road|Bus Stand)\b", name, flags=re.I)[0].strip(" ,")
    name = re.split(r"\s+H\.?\s*no\.?\s*[\d\-]", name, flags=re.I)[0].strip(" ,")
    name = re.split(r"\s+\d+-\d+/\d+\s", name)[0].strip(" ,")
    # Repeated tail: "X Kotapahad Village Athmakurs Mandal Kotapahad Village..."
    m = re.search(r"\b(.{12,}?)\s+\1\b", name, flags=re.I)
    if m:
        name = name[:m.start()].strip(" ,") or m.group(1)
    name = re.sub(r"\s+\S+ Village \S+ Mandal$", "", name, flags=re.I).strip(" ,")
    if len(name) > 64:
        name = name[:64].rsplit(" ", 1)[0].strip(" ,")
    if not name or re.match(r"^(pacs building|building)$", name, re.I):
        name = "PACS"
    # "PACS Building, Khanapuram" -> "PACS Khanapuram"
    name = re.sub(r"\bPACS Building,?\s*", "PACS ", name, flags=re.I)
    half = len(name) // 2
    if name[:half].strip(" ,").lower() == name[half:].strip(" ,").lower() and half > 8:
        name = name[:half].strip(" ,")
    words = []
    for w in name.split(" "):
        words.append(w if w.isupper() and len(w) <= 4 else w.capitalize())
    return " ".join(words).replace("M/S.", "M/s").replace("Pacs", "PACS")


def main():
    shops = json.load(open(ROOT / "data/suryapet-fertiliser-shops.json"))
    villages = fetch_villages()
    assert set(villages) == set(OFFICIAL), set(OFFICIAL) ^ set(villages)
    jaaga_count = sum(len(v) for v in villages.values())

    # Merge mandal towns + villages named in shop data.
    for mandal in OFFICIAL:
        town = mandal.replace(" (S)", "")
        if town.lower() not in [v.lower() for v in villages[mandal]]:
            villages[mandal].append(town)
    for s in shops:
        v = (s.get("village_or_town") or "").strip()
        mandal = norm_mandal(s["mandal"])
        if (v and norm_mandal(v) not in OFFICIAL
                and v.lower() not in [x.lower() for x in villages[mandal]]):
            villages[mandal].append(clean_village(v))
    for mandal in villages:
        villages[mandal] = sorted(set(villages[mandal]), key=str.lower)

    # Mandal centres from shop coordinates.
    centres = {}
    for mandal in OFFICIAL:
        pts = [(float(s["latitude"]), float(s["longitude"])) for s in shops
               if norm_mandal(s["mandal"]) == mandal
               and s["location_precision"] == "mandal"]
        if pts:
            centres[mandal] = collections.Counter(pts).most_common(1)[0][0]
        else:  # Nereducherla: median of exact/village pins
            pts = [(float(s["latitude"]), float(s["longitude"])) for s in shops
                   if norm_mandal(s["mandal"]) == mandal]
            centres[mandal] = (statistics.median(p[0] for p in pts),
                               statistics.median(p[1] for p in pts))

    out = {
        "district": "Suryapet",
        "state": "Telangana",
        "source": JAAGA,
        "sourceNote": ("JaaGa land-records village list (279 villages) merged with "
                       "mandal towns and villages named in shop data. LGD lists 353 "
                       "revenue villages, so coverage is partial, not official-complete. "
                       "Village coordinates are not included; manual village pick uses "
                       "the mandal centre until GPS/onboarding captures exact points."),
        "mandals": [{"name": m, "centre": {"lat": centres[m][0], "lng": centres[m][1]},
                     "villages": villages[m]} for m in OFFICIAL],
    }
    (ROOT / "data/suryapet-villages.json").write_text(json.dumps(out, indent=1))

    real = []
    for i, s in enumerate(shops, 1):
        real.append({
            "id": f"rl-{i:03d}", "name": title_name(s["name"]),
            "mandal": norm_mandal(s["mandal"]),
            "village": clean_village(s["village_or_town"]) if s.get("village_or_town") else "",
            "address": s.get("address", ""), "phone": s.get("phone", ""),
            "lat": float(s["latitude"]), "lng": float(s["longitude"]),
            "precision": s["location_precision"],
            "hours": clean_hours(s.get("hours", "")),
        })

    ts = ["// GENERATED by scripts/generate-suryapet-data.py — do not edit by hand.",
          "// Real Suryapet shops (272) + mandals/villages. See data/README-suryapet-shops.md.",
          "export type LocationPrecision = 'exact' | 'village' | 'mandal';",
          "export interface RealShop { id: string; name: string; mandal: string; village: string;",
          "  address: string; phone: string; lat: number; lng: number;",
          "  precision: LocationPrecision; hours: string; }",
          "export interface MandalInfo { name: string; lat: number; lng: number; villages: string[]; }",
          "export const SURYAPET_CENTRE = { lat: 17.1405328, lng: 79.6225105 };",
          "export const SURYAPET_MANDALS: MandalInfo[] = ["]
    for m in OFFICIAL:
        ts.append(f"  {{ name: {json.dumps(m)}, lat: {centres[m][0]}, lng: {centres[m][1]},"
                  f" villages: {json.dumps(villages[m])} }},")
    ts.append("];")
    ts.append("export const REAL_SHOPS: RealShop[] = [")
    for s in real:
        ts.append("  " + json.dumps(s) + ",")
    ts.append("];")
    ts.append("""
export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371; const dLat = (bLat - aLat) * Math.PI / 180;
  const dLng = (bLng - aLng) * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export interface ShopWithDistance extends RealShop { distanceKm: number; }
const PRECISION_RANK: Record<LocationPrecision, number> = { exact: 0, village: 1, mandal: 2 };
/**
 * Nearest first. Distances within 0.5 km are treated as tied (a
 * mandal-centre point is uncertain by several km, so it must not beat a
 * shop whose exact pin is a few hundred metres farther); ties break by
 * location precision exact > village > mandal, then real distance, then
 * name so ordering is stable and never looks arbitrary.
 */
export function compareShopsByDistance(
  a: ShopWithDistance, b: ShopWithDistance,
): number {
  const bucket = (d: number) => Math.round(d * 2) / 2;
  return bucket(a.distanceKm) - bucket(b.distanceKm)
    || PRECISION_RANK[a.precision] - PRECISION_RANK[b.precision]
    || a.distanceKm - b.distanceKm
    || a.name.localeCompare(b.name);
}
export function shopsByDistance(lat: number, lng: number): ShopWithDistance[] {
  return REAL_SHOPS
    .map((s) => ({ ...s, distanceKm: haversineKm(lat, lng, s.lat, s.lng) }))
    .sort(compareShopsByDistance);
}
export function nearestMandal(lat: number, lng: number): MandalInfo {
  return [...SURYAPET_MANDALS]
    .sort((a, b) => haversineKm(lat, lng, a.lat, a.lng) - haversineKm(lat, lng, b.lat, b.lng))[0]!;
}
""")
    (ROOT / "packages/api/src/suryapet.ts").write_text("\n".join(ts))
    print(f"jaaga villages={jaaga_count} merged={sum(len(v) for v in villages.values())} "
          f"mandals={len(villages)} shops={len(real)}")


if __name__ == "__main__":
    main()
