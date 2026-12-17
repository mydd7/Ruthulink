import json, csv, re

BASE = '/home/hatch/workspace/rythulink/data/'
rows = list(csv.DictReader(open(BASE + 'suryapet-fertiliser-shops.csv')))
places = json.load(open(BASE + 'enrichment/places-all.json'))
closed = json.load(open(BASE + 'enrichment/places-closed-all.json'))

for p in places:
    p['name'] = p['name'].split('|')[0].strip()

# Manual confident matches: place name -> (row index, exact/fuzzy)
MATCH = {
    'Godavari Agri Chemicals': (198, 'exact'),
    'Ravi Agro Trades': (203, 'fuzzy'),          # Ravi Agro Traders, VT Road Suryapet
    'Sainath Traders': (206, 'exact'),           # 1-6-122 matches NaPanta address
    'ShivaSai Agencies': (212, 'fuzzy'),         # Shiva sai Agencies, PSR Centre Suryapet
    'Vm Agro Traders': (74, 'exact'),
    'Hemadri Fertilizers and Pesticides': (223, 'exact'),
    'Sri Santhosh fertilizers': (232, 'exact'),
    'Sri Thirumala Fertilizers and GM': (233, 'exact'),
    'Balaji Fertilizers Pesticides Seeds and General Merchant': (229, 'fuzzy'),
    'Gowrishanker Fertilizer &Pesticides': (178, 'exact'),
    'Raithu Mithra Agencies': (136, 'exact'),
    'Vijayalakshmi Agencies Nadigudem': (82, 'fuzzy'),  # Vijaya Laxmi Agencies, Nadigudem
    'Madhu sri fertilizers, pesticides& seeds.': (12, 'exact'),
    'Swarna Fertilizer Pesticides and Seeds': (117, 'fuzzy'),  # two Swarna rows; town one
    'Suresh Fertilizers & Pesticides Shop': (180, 'exact'),
}
# Duplicate Places listings of same shop -> skip (already represented)
SKIP = {'Sri Sainath Pesticides & General Merchants',   # dup of Sainath Traders, same phone/address
        'Balaji Fertilizer Pesticides Seeds'}            # dup Balaji Thirumalagiri listing, no phone

MANDAL = {  # town_searched -> mandal label used in CSV
    'Suryapet': 'Suryapet', 'Kodad': 'Kodad', 'Huzurnagar': 'Huzurnagar',
    'Thirumalagiri': 'Thirumalagiri', 'Thungathurthi': 'Thungathurthi',
    'Garidepally': 'Garide Pally', 'Munagala': 'Munagala', 'Mellachervu': 'Mella Chervu',
    'Mattampally': 'Mattam Pally', 'Chilkur': 'Chilkur', 'Chinthalapalem': 'Chinthalapalem Mallareddygudem',
    'Nadigudem': 'Nadigudem', 'Nuthankal': 'Nuthankal', 'Penpahad': 'Penpahad',
    'Mothey': 'Mothey', 'Maddirala': 'Maddirala', 'Chivvemla': 'Chivvemla',
    'Nagaram': 'Nagaram', 'Ananthagiri': 'Ananthagiri', 'Atmakur': 'Atmakur S',
    'Arvapally': 'Jaji Reddi Gudem Arvapally', 'Nereducherla': 'Nereducherla',
    'Palakeedu': 'Palakeedu',
}
# Address-based mandal corrections for new shops
MANDAL_FIX = {'Skr Traders': 'Atmakur S', 'Gromore Fertilizer Shop': 'Munagala'}

NEW_COLS = ['latitude', 'longitude', 'google_place_id', 'rating', 'hours', 'maps_match']
for r in rows:
    for c in NEW_COLS:
        r[c] = ''
    r['maps_match'] = 'none'

def fill(r, p, kind):
    if p.get('phone') and not r['phone']:
        r['phone'] = p['phone']
    r['latitude'] = p.get('latitude') or ''
    r['longitude'] = p.get('longitude') or ''
    r['google_place_id'] = str(p['place_id'])
    r['rating'] = p.get('rating') or ''
    r['hours'] = p.get('hours') or ''
    r['maps_match'] = kind
    r['notes'] = (r['notes'] + f" Google Maps match ({kind}): {p['name']}, {p.get('address') or ''}").strip()

matched, new_shops = 0, []
for p in places:
    if p['name'] in SKIP:
        continue
    if p['name'] in MATCH:
        idx, kind = MATCH[p['name']]
        fill(rows[idx], p, kind)
        matched += 1
    else:
        r = {c: '' for c in rows[0].keys()}
        r.update({
            'name': p['name'],
            'mandal': MANDAL_FIX.get(p['name'], MANDAL.get(p['town_searched'], p['town_searched'])),
            'village_or_town': p['town_searched'],
            'address': p.get('address') or '',
            'phone': p.get('phone') or '',
            'source': 'Google Maps / Places',
            'source_url': f"https://www.google.com/maps/place/?q=place_id:{p['place_id']}",
            'confidence': 'medium',
            'notes': 'Found on Google Maps, not in NaPanta licensed list; licence unverified.'
                     + (' Temporarily closed on Maps.' if p.get('closed_status') == 'temporarily_closed' else ''),
            'latitude': p.get('latitude') or '', 'longitude': p.get('longitude') or '',
            'google_place_id': str(p['place_id']), 'rating': p.get('rating') or '',
            'hours': p.get('hours') or '', 'maps_match': 'exact',
        })
        new_shops.append(r)

# Closed flags on existing rows: row index -> note
CLOSED_FLAGS = {
    89: 'Google Maps shows Kanakadurga Seeds, Fertilizer and Pesticides, Kodad as PERMANENTLY CLOSED (verify; Kodad Maps data may be stale).',
    108: 'Google Maps shows Sri Lakshmi Srinivasa Fertilizers, Kodad as PERMANENTLY CLOSED (verify).',
    107: 'Google Maps shows Sri lakshmi Fertilizers, Kodad as PERMANENTLY CLOSED (verify; may be this or the 3-230/1 row).',
    64: 'Google Maps shows Mana Gromor, Huzurnagar as PERMANENTLY CLOSED (verify).',
    150: 'Google Maps has Mana Gromor Munagala PERMANENTLY CLOSED but also an active Gromore Fertilizer Shop listing in Munagala — conflicting, verify.',
}
for idx, note in CLOSED_FLAGS.items():
    rows[idx]['notes'] = (rows[idx]['notes'] + ' ' + note).strip()

all_rows = rows + new_shops
fields = list(rows[0].keys())
with open(BASE + 'suryapet-fertiliser-shops.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(all_rows)
json.dump(all_rows, open(BASE + 'suryapet-fertiliser-shops.json', 'w'), ensure_ascii=False, indent=1)

print('original', len(rows), 'matched', matched, 'new', len(new_shops), 'total', len(all_rows))
print('with phone', sum(1 for r in all_rows if r['phone']))
print('with coords', sum(1 for r in all_rows if r['latitude']))
print('unmatched original', sum(1 for r in rows if r['maps_match'] == 'none'))
import collections
print('new by mandal', dict(collections.Counter(r['mandal'] for r in new_shops)))
print('matched by mandal', dict(collections.Counter(r['mandal'] for r in rows if r['maps_match'] != 'none')))
for r in new_shops:
    print('NEW', r['mandal'], '|', r['name'], '|', r['phone'])
