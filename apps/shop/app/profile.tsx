import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import {
  Body, Caption, Card, Notice, PrimaryButton, Row, Stepper, TextField, Title, ToggleRow,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { DEMO_MODE, useSession } from '@rythulink/api';
import { syncAction, syncActionDetailed } from '../src/lib';
import { ProfileScreen } from '../src/common-screens';
import { MY_SHOP } from '../src/lib';
import { useShop } from '../src/store';
import { useLiveShopProfile } from '../src/hooks';
import {
  daysUntil, hourLabel, openSyncOutcome, openingHoursText, parseOpeningHours, syncErrorKey, UPI_PATTERN,
} from '../src/orders';

export default function Profile() {
  const { t } = useT();
  const isOpen = useShop((s) => s.isOpen);
  const setOpen = useShop((s) => s.setOpen);
  const shopName = useShop((s) => s.shopName);
  const setOrders = useShop((s) => s.setOrders);
  const profile = useShop((s) => s.profile);
  const setProfile = useShop((s) => s.setProfile);
  const sessionName = useSession((s) => s.name);
  const [openNotice, setOpenNotice] = useState<{ text: string; tone: 'warn' | 'info' } | null>(null);
  const openSyncingRef = useRef(false);
  useLiveShopProfile();

  const shop = profile ?? (DEMO_MODE ? MY_SHOP : null);
  const [upi, setUpi] = useState(shop?.upiId ?? '');
  const [openHour, setOpenHour] = useState(() => parseOpeningHours(shop?.openingHours)[0]);
  const [closeHour, setCloseHour] = useState(() => parseOpeningHours(shop?.openingHours)[1]);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ text: string; tone: 'ok' | 'warn' | 'info' } | null>(null);

  // When the server profile arrives (or changes), refresh the form unless the owner is editing.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!shop || touched) return;
    setUpi(shop.upiId);
    const [o, c] = parseOpeningHours(shop.openingHours);
    setOpenHour(o); setCloseHour(c);
  }, [shop?.upiId, shop?.openingHours, touched]);

  const hoursText = openingHoursText(openHour, closeHour);
  const dirty = !!shop && (upi.trim() !== shop.upiId || hoursText !== shop.openingHours);
  const upiBad = upi.trim().length > 0 && !UPI_PATTERN.test(upi.trim());
  const expiryDays = shop?.authorisationExpiry ? daysUntil(shop.authorisationExpiry) : null;

  const saveDetails = async () => {
    if (!shop || upiBad || !upi.trim()) return;
    setSaving(true); setSaveMsg(null);
    const body = { upi_id: upi.trim(), opening_hours: hoursText, open_hour: openHour, close_hour: closeHour };
    const out = await syncActionDetailed('/shops/me', 'PATCH', body);
    setSaving(false);
    if (out.result === 'error') {
      setSaveMsg({ text: t(syncErrorKey(out.status, out.message)), tone: 'warn' });
      return;
    }
    setProfile({ ...shop, upiId: upi.trim(), openingHours: hoursText });
    setTouched(false);
    setSaveMsg(out.result === 'queued'
      ? { text: t('queuedAction'), tone: 'info' }
      : { text: t('saved'), tone: 'ok' });
  };

  return (
    <ProfileScreen
      titleKey="appShop"
      displayName={shopName || sessionName || (DEMO_MODE ? MY_SHOP.name : t('appShop'))}
      onLogout={() => setOrders([])}
    >
      <Card index={2}>
        <ToggleRow
          label={isOpen ? t('openForOrders') : t('closedForOrders')}
          sub={isOpen ? t('shopOpen') : t('shopClosed')}
          value={isOpen}
          onChange={(open) => {
            // One sync at a time (#474): parallel PATCHes can land out of
            // order and leave the server opposite to the switch.
            if (openSyncingRef.current) return;
            openSyncingRef.current = true;
            setOpen(open);
            setOpenNotice(null);
            void syncAction('/shops/me', 'PATCH', { is_open: open }).then((result) => {
              openSyncingRef.current = false;
              const outcome = openSyncOutcome(result);
              if (outcome.revert) setOpen(!open); // server rejected: revert the toggle
              if (outcome.messageKey) {
                setOpenNotice({
                  text: t(outcome.messageKey),
                  tone: outcome.revert ? 'warn' : 'info',
                });
              }
            });
          }}
        />
        {openNotice ? (
          <Notice tone={openNotice.tone}
            icon={openNotice.tone === 'warn' ? 'alert-circle-outline' : 'cloud-upload-outline'}>
            {openNotice.text}
          </Notice>
        ) : null}
      </Card>

      {shop ? (
        <Card index={3}>
          <Title>{t('shopDetails')}</Title>
          {shop.authorisationNo ? <Body>{t('licenceNo', { no: shop.authorisationNo })}</Body> : null}
          {shop.authorisationExpiry ? (
            <Caption>{`${t('authorisationExpiry')}: ${shop.authorisationExpiry}`}</Caption>
          ) : null}
          {expiryDays !== null && expiryDays < 0 ? (
            <Notice tone="warn" icon="shield-alert-outline">{t('licenceExpiredRenew')}</Notice>
          ) : expiryDays !== null && expiryDays <= 30 ? (
            <Notice tone="warn" icon="shield-alert-outline">{t('licenceExpiresSoon', { days: expiryDays })}</Notice>
          ) : null}
          {shop.phone ? <Caption>{shop.phone}</Caption> : null}

          <TextField
            label={t('upiId')}
            value={upi}
            onChangeText={(v) => { setUpi(v); setTouched(true); setSaveMsg(null); }}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="shop@okbank"
            error={upiBad || (touched && !upi.trim()) ? t('upiInvalid') : undefined}
          />

          <Body bold>{t('openingHours')}</Body>
          <Row>
            <View style={{ flex: 1 }}>
              <Body>{t('opensAt')}</Body>
              <Caption>{hourLabel(openHour)}</Caption>
            </View>
            <Stepper value={openHour} min={0} max={Math.min(23, closeHour - 1)}
              onChange={(v) => { setOpenHour(v); setTouched(true); setSaveMsg(null); }} compact />
          </Row>
          <Row>
            <View style={{ flex: 1 }}>
              <Body>{t('closesAt')}</Body>
              <Caption>{hourLabel(closeHour)}</Caption>
            </View>
            <Stepper value={closeHour} min={openHour + 1} max={24}
              onChange={(v) => { setCloseHour(v); setTouched(true); setSaveMsg(null); }} compact />
          </Row>

          {saveMsg ? (
            <Notice tone={saveMsg.tone} icon={saveMsg.tone === 'warn' ? 'alert-circle-outline' : 'check-circle-outline'}>
              {saveMsg.text}
            </Notice>
          ) : null}
          <PrimaryButton
            label={saving ? t('loading') : dirty ? t('saveShopDetails') : t('noChanges')}
            icon="content-save-outline"
            disabled={!dirty || saving || upiBad || !upi.trim()}
            onPress={() => { void saveDetails(); }}
          />
        </Card>
      ) : null}
    </ProfileScreen>
  );
}
