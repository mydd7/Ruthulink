import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import MapView, { Marker, UrlTile } from 'react-native-maps';
import type { ShopWithDistance } from '@rythulink/api';
import { Caption } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { distanceLabel } from './location';
import { shouldRecentreMap, type MapCentre } from './mapCentre';

/**
 * Shop map on OpenStreetMap tiles (no Google Maps API key/billing; tiles
 * © OpenStreetMap contributors). react-native-maps is bundled in Expo Go.
 * Honesty rules: exact pins are green; village pins amber; mandal-centre
 * shops get a grey pin and an "approximate area" callout — an approximate
 * point must never look like the shop's real location. Capped at the
 * nearest 50 for low-cost phones.
 */
export function ShopsMap({ shops, centre, farmerPoint, approximateFarmerPoint, onOpenShop }: {
  shops: ShopWithDistance[];
  centre: { lat: number; lng: number };
  farmerPoint: { lat: number; lng: number } | null;
  approximateFarmerPoint?: boolean;
  onOpenShop: (id: string) => void;
}) {
  const { t } = useT();
  const shown = shops.slice(0, 50);
  const mapRef = useRef<MapView>(null);
  const centredOn = useRef<MapCentre>(centre);
  // initialRegion is mount-only (#538): when the farmer sets GPS/village
  // while this map is mounted, follow the new point so the re-sorted
  // nearest pins are actually in view. Material moves only — a panned
  // map is never yanked back by a re-render or GPS jitter.
  useEffect(() => {
    if (!shouldRecentreMap(centredOn.current, centre)) return;
    centredOn.current = centre;
    mapRef.current?.animateToRegion({
      latitude: centre.lat, longitude: centre.lng,
      latitudeDelta: 0.35, longitudeDelta: 0.35,
    }, 600);
  }, [centre]);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ height: 420, borderRadius: 24, overflow: 'hidden' }}>
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          initialRegion={{
            latitude: centre.lat, longitude: centre.lng,
            latitudeDelta: 0.35, longitudeDelta: 0.35,
          }}
          showsUserLocation={Boolean(farmerPoint)}
          showsMyLocationButton={false}
          loadingEnabled
        >
          <UrlTile
            urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maximumZ={18}
            flipY={false}
          />
          {shown.map((s) => (
            <Marker
              key={s.id}
              coordinate={{ latitude: s.lat, longitude: s.lng }}
              pinColor={s.precision === 'exact' ? '#0B5D2E'
                : s.precision === 'village' ? '#D97706' : '#6B7280'}
              opacity={s.precision === 'mandal' ? 0.75 : 1}
              title={s.name}
              description={s.precision === 'exact'
                ? distanceLabel(t, s, approximateFarmerPoint)
                : `${distanceLabel(t, s, approximateFarmerPoint)} · ${t('approxAreaPin')}`}
              onCalloutPress={() => onOpenShop(s.id)}
            />
          ))}
        </MapView>
      </View>
      <Caption>{t('mapNearestNote', { count: shown.length })}</Caption>
      <Caption>© OpenStreetMap contributors</Caption>
    </View>
  );
}
