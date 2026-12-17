#!/usr/bin/env python3
"""Geocode Suryapet shops lacking coordinates via OSM Nominatim.
Precision: exact (existing Maps pin, untouched) / village / mandal.
1 req/sec, cached per query in village-geocodes.json. Never invents."""
import csv, json, re, time, urllib.parse, urllib.request, pathlib

DATA = pathlib.Path(__file__).resolve().parent.parent
CACHE_F = DATA / 'enrichment' / 'village-geocodes.json'
UA = 'RythuLink-data/1.0 (suryapet fertiliser shop geocoding; contact via github.com/satishkodidela/Ruthulink)'
# District approx bounds (task said lng<=80.0 but Kodad/Ananthagiri east edge is ~80.04)
LAT = (16.7, 17.6); LNG = (79.3, 80.15)

MANDAL_NORM = {
    'Garide Pally': 'Garidepally', 'Mella Chervu': 'Mellachervu',
    'Mattam Pally': 'Mattampally', 'Jaji Reddi Gudem Arvapally': 'Arvapally',
    'Chinthalapalem Mallareddygudem': 'Chinthalapalem', 'Atmakur S': 'Atmakur',
    'Munagal': 'Munagala', 'Suryape': 'Suryapet', 'Nuthankal': 'Nuthanakal',
    'Thungathurthi': 'Thungaturthy', 'Chivvemla': 'Chivemla',
}
STOP = set('''fertilizers fertilizer fertilisers seeds seed pesticides pesticide traders trader agencies agency
merchants merchant general chemicals chemical agro agros enterprises enterprise main road near beside opposite
opp school building pacs primary agricultural cooperative society ltd limited company co shop shops store stores
sri shri laxmi lakshmi venkateswara sai ganesh durga devi industries industry marketing distributors distributor
and the of in at village mandal district telangana india d no hno house street colony nagar center centre
bus stop temple church mosque bank post office market yard godown warehouse mills mill oils oil foods food
products product solutions services service center centre point points mart supermarket kirana fancy textiles
mobiles electronics hardware paints cement steel iron electricals sanitary plumbing motors pumps pipes
ayyappa chandra kanakdurga kanakadurga srinivasa venkateshwarlu narasimha maneeswara kamadhenu chandu karunakar keerthi balaji anjaneya ramu krishna shiva vishnu brahma saraswathi parvathi anitha sunitha kavitha madhavi padma jyothi vijaya vijay kiran arun varun tarun naveen praveen srinivas srinivasa ravi suresh ramesh mahesh naresh ganesh mukesh rakesh lokesh yogesh satish harish girish manish ashok anil sunil kapil rahul rohit mohit amit sumit ajit vijaykumar ramana ramulu venkanna mallesh nagesh bhaskar prabhakar sudhakar divakar dinakar krishi kisan rythu farmer farmers seva kendra kendram samakhya sangham society societies union federation
ms m/s messrs brothers bros sons son rao reddy goud yadav kumar swamy naidu chary varma raju'''.split())

cache = json.loads(CACHE_F.read_text()) if CACHE_F.exists() else {}

def geocode(q):
    if q in cache:
        return cache[q]
    url = 'https://nominatim.openstreetmap.org/search?format=json&limit=3&q=' + urllib.parse.quote(q)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            res = json.loads(r.read())
    except Exception as e:
        print('ERR', q, e, flush=True); res = []
    time.sleep(1.05)
    cache[q] = res
    CACHE_F.write_text(json.dumps(cache, indent=1))
    return res

def valid(res, mandal_norm, cand=None):
    """Pick first result inside district bounds, preferring display with Suryapet/mandal."""
    best = None
    for r in res:
        lat, lng = float(r['lat']), float(r['lon'])
        if not (LAT[0] <= lat <= LAT[1] and LNG[0] <= lng <= LNG[1]):
            continue
        disp = r.get('display_name', '')
        if cand and not (r.get('class') == 'place' and r.get('type') in ('village','town','hamlet','suburb','city','municipality')):
            # non-place hits only if the OSM name itself starts with the candidate
            if not r.get('name','').lower().startswith(cand.lower()):
                continue
        if cand and r.get('class') == 'place' and cand.lower() not in r.get('name','').lower():
            continue
        score = (2 if 'Suryapet' in disp else 0) + (1 if mandal_norm.lower() in disp.lower() else 0) \
            + (1 if r.get('class') == 'place' else 0)
        if best is None or score > best[0]:
            best = (score, r)
    if best and best[0] >= 2:  # must at least say Suryapet, or mandal+place
        return best[1]
    return None

def candidates(row):
    out = []
    if row['village_or_town'].strip():
        out.append(row['village_or_town'].strip())
    addr = row['address']
    for m in re.finditer(r'([A-Za-z][a-zA-Z]+)\s+(?:village|\(V\))', addr):
        out.append(m.group(1))
    # comma segments: trailing proper-noun words
    for seg in re.split(r'[,/]', addr):
        words = [w for w in re.findall(r"[A-Za-z][a-zA-Z']+", seg)]
        keep = [w for w in words if w.lower() not in STOP and len(w) >= 4]
        if keep and len(keep) <= 2 and len(words) <= 4:
            out.append(' '.join(keep))
    # dedupe, drop mandal itself handled later, drop pure shop-name repeats
    seen, res = set(), []
    for c in out:
        k = c.lower()
        if k not in seen and k not in STOP:
            seen.add(k); res.append(c)
    return res[:4]

rows = list(csv.DictReader(open(DATA / 'suryapet-fertiliser-shops.csv')))
fields = list(rows[0].keys())
if 'location_precision' not in fields:
    fields.append('location_precision')

# Mandal town centres first
mandal_geo = {}
for mandal in sorted({r['mandal'] for r in rows}):
    norm = MANDAL_NORM.get(mandal, mandal)
    hit = valid(geocode(f'{norm}, Suryapet district, Telangana'), norm)
    if not hit:
        hit = valid(geocode(f'{norm} mandal, Suryapet, Telangana'), norm)
    if not hit:
        hit = valid(geocode(f'{mandal}, Telangana'), norm, mandal)
    if not hit:
        hit = valid(geocode(f'{norm}, Telangana'), norm, norm)
    mandal_geo[mandal] = hit
    print('MANDAL', mandal, '->', (hit['lat'], hit['lon'], hit['display_name'][:70]) if hit else None, flush=True)

stats = {'exact': 0, 'village': 0, 'mandal': 0, 'blank': 0}
failed_villages = []
for i, row in enumerate(rows):
    if row['latitude']:
        row['location_precision'] = 'exact'; stats['exact'] += 1; continue
    norm = MANDAL_NORM.get(row['mandal'], row['mandal'])
    placed = False
    for cand in candidates(row):
        if cand.lower() in (norm.lower(), row['mandal'].lower()):
            continue
        hit = valid(geocode(f'{cand}, {norm} mandal, Suryapet district, Telangana'), norm, cand)
        if not hit:
            hit = valid(geocode(f'{cand}, Telangana'), norm, cand)
        if hit:
            row['latitude'], row['longitude'] = hit['lat'], hit['lon']
            row['location_precision'] = 'village'
            if not row['village_or_town'].strip():
                row['village_or_town'] = cand.title()
            stats['village'] += 1; placed = True
            print(f"[{i}] VILLAGE {row['name'][:45]} -> {cand} {hit['lat']},{hit['lon']}", flush=True)
            break
        else:
            failed_villages.append(f"{cand} ({row['mandal']})")
    if not placed:
        hit = mandal_geo.get(row['mandal'])
        if hit:
            row['latitude'], row['longitude'] = hit['lat'], hit['lon']
            row['location_precision'] = 'mandal'; stats['mandal'] += 1
        else:
            row['location_precision'] = ''; stats['blank'] += 1
            print(f"[{i}] BLANK {row['name'][:45]} {row['mandal']}", flush=True)

with open(DATA / 'suryapet-fertiliser-shops.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(rows)
(DATA / 'suryapet-fertiliser-shops.json').write_text(json.dumps(rows, indent=1, ensure_ascii=False))
print('STATS', stats)
print('FAILED_CANDIDATES', len(failed_villages))
from collections import Counter
print(Counter(failed_villages).most_common(40))
