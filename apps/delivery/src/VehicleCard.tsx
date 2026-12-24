import React from 'react';
import { View } from 'react-native';
import { Body, Caption, Card, Icon, Row, SectionTitle, useTheme } from '@rythulink/ui';
import { useT, type TranslationKey } from '@rythulink/i18n';
import type { Driver } from '@rythulink/api';
import { VEHICLE_TYPES, type VehicleType } from './lib';

/** Localised label for each vehicle type the server stores (wire strings). */
const VEHICLE_LABEL_KEYS: Record<VehicleType, TranslationKey> = {
  'Tractor trolley': 'vehicleTractor',
  'Mini truck': 'vehicleMiniTruck',
  'Auto rickshaw': 'vehicleAuto',
  'Pickup van': 'vehiclePickup',
  'Two-wheeler': 'vehicleTwoWheeler',
};

/**
 * The registered vehicle on Profile (#627): offers are matched against this
 * type and capacity, and approval depends on the licence staying valid, so
 * the driver must be able to see what the system has for them. Unknown
 * fields are omitted, never invented; the licence number is not shown.
 */
/**
 * #713: the server stores licence expiry as a calendar date (YYYY-MM-DD).
 * Show it as a readable localised date, parsed as a calendar date so the
 * timezone never shifts the day; anything else is shown as-is, never
 * invented or silently dropped.
 */
function formatLicenceExpiry(lang: string, value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return value;
  const [, y, mo, d] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(mo) - 1
    || date.getDate() !== Number(d)) return value;
  try {
    return date.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  } catch { return value; }
}

export function VehicleCard({ driver, index }: {
  driver: Pick<Driver, 'vehicleType' | 'capacityKg' | 'vehicleNumber' | 'licenceExpiry'>;
  index?: number;
}) {
  const { t, lang } = useT();
  const theme = useTheme();
  const knownType = (VEHICLE_TYPES as readonly string[]).includes(driver.vehicleType);
  return (
    <Card {...(index !== undefined ? { index } : {})}>
      <Row>
        <View style={{
          width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
          backgroundColor: theme.tint,
        }}>
          <Icon name="truck-outline" size={28} color={theme.tintInk} />
        </View>
        <View style={{ flex: 1 }}>
          <SectionTitle>{t('vehicleType')}</SectionTitle>
          <Body bold>{knownType ? t(VEHICLE_LABEL_KEYS[driver.vehicleType as VehicleType]) : driver.vehicleType}</Body>
        </View>
      </Row>
      {driver.capacityKg > 0 ? (
        <Caption>{`${t('capacityKg')}: ${driver.capacityKg}`}</Caption>
      ) : null}
      {driver.vehicleNumber ? (
        <Caption>{`${t('vehicleNumber')}: ${driver.vehicleNumber}`}</Caption>
      ) : null}
      {driver.licenceExpiry ? (
        <Caption>{`${t('licenceValidUntil')}: ${formatLicenceExpiry(lang, driver.licenceExpiry)}`}</Caption>
      ) : null}
    </Card>
  );
}
