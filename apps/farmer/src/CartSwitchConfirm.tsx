import React, { useState } from 'react';
import { Modal, View } from 'react-native';
import { Body, PrimaryButton, SecondaryButton, Title, tokens } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { cartSwitchClears, useFarmer, type CartLine } from './store';

interface PendingAdd {
  shopId: string;
  shopName: string;
  currentShopName: string;
  line: CartLine;
  onAdded?: () => void;
}

/**
 * #452: one shop per order — but adding from a different shop used to
 * silently clear the farmer's whole cart, with only a success toast.
 * Every add site goes through requestAdd: same-shop / empty-cart adds
 * happen immediately; a shop switch first asks, naming both shops.
 * Keeping the cart adds nothing and runs no toast/navigation.
 */
export function useCartSwitchConfirm() {
  const { t } = useT();
  const [pending, setPending] = useState<PendingAdd | null>(null);

  const requestAdd = (
    shopId: string, shopName: string, line: CartLine, onAdded?: () => void,
  ) => {
    const s = useFarmer.getState();
    if (cartSwitchClears(s, shopId)) {
      setPending({ shopId, shopName, currentShopName: s.cartShopName, line, onAdded });
      return;
    }
    s.addToCart(shopId, shopName, line);
    onAdded?.();
  };

  const cartSwitchDialog = pending ? (
    <Modal transparent visible animationType="fade" onRequestClose={() => setPending(null)}>
      <View
        accessibilityViewIsModal
        style={{
          position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
          backgroundColor: 'rgba(26,46,31,0.55)', alignItems: 'center',
          justifyContent: 'center', padding: 22,
        }}>
        <View style={{
          backgroundColor: tokens.surface, borderRadius: 30, padding: 24,
          gap: 12, width: '100%', maxWidth: 420, ...tokens.shadowLg,
        }}>
          <Title>{t('replaceCartTitle')}</Title>
          <Body muted>
            {t('replaceCartBody', { current: pending.currentShopName, next: pending.shopName })}
          </Body>
          <PrimaryButton
            label={t('replaceCartConfirm')} icon="cart-outline"
            onPress={() => {
              const p = pending;
              setPending(null);
              useFarmer.getState().addToCart(p.shopId, p.shopName, p.line);
              p.onAdded?.();
            }} />
          <SecondaryButton
            label={t('keepCart')} icon="arrow-left"
            onPress={() => setPending(null)} />
        </View>
      </View>
    </Modal>
  ) : null;

  return { requestAdd, cartSwitchDialog };
}
