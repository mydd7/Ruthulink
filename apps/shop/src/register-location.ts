// Register-screen location payload (#446). A picked mandal is the mandal
// centre, not the shop: it must reach the backend labelled 'mandal' so
// farmers never see it as an exact pin. GPS is the only 'exact' source.
export interface ShopLocation {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'mandal';
}

export function registerLocationPayload(location: ShopLocation) {
  return {
    lat: location.lat,
    lng: location.lng,
    mandal: location.label,
    location_precision: location.source === 'gps' ? 'exact' : 'mandal',
  } as const;
}
