import React from 'react';
import type { ShopWithDistance } from '@rythulink/api';
import { Notice } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';

/** Web fallback: react-native-maps is native-only; list stays nearest-first. */
export function ShopsMap(_props: {
  shops: ShopWithDistance[];
  centre: { lat: number; lng: number };
  farmerPoint: { lat: number; lng: number } | null;
  approximateFarmerPoint?: boolean;
  onOpenShop: (id: string) => void;
}) {
  const { t } = useT();
  return <Notice tone="info" icon="map-outline">{t('mapInAppOnly')}</Notice>;
}
