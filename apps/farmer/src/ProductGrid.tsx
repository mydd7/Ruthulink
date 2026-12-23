import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Badge, ProductCard, showToast } from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  demoShops, demoStock, rupees, shopVisible, DEMO_MODE, type Product,
} from '@rythulink/api';
import { useFarmer } from './store';
import { useCartSwitchConfirm } from './CartSwitchConfirm';
import { productCardAction } from './productGridAction';
import { productCardName } from './productCardName';
import { productCardA11yLabel } from './productCardA11y';
import { pastelFor, seedFor } from './visuals';
import { unitLabelKeys } from './unitLabel';

/** Two-column product grid shared by home sections and the products screen. */
export function ProductGrid({ products }: { products: Product[] }) {
  const { t, lang } = useT();
  const router = useRouter();
  const cart = useFarmer((s) => s.cart);
  const { requestAdd, cartSwitchDialog } = useCartSwitchConfirm();
  const setQty = useFarmer((s) => s.setQty);

  const visibleShops = demoShops.filter((s) => shopVisible(s.authorisationExpiry, s.approved));
  const bestOffer = (productId: string) => {
    if (!DEMO_MODE) return null;
    const offers = demoStock
      .filter((st) => st.productId === productId && !st.outOfStock && st.qty > 0 &&
        visibleShops.some((s) => s.id === st.shopId))
      .sort((a, b) => a.pricePaise - b.pricePaise);
    if (!offers.length) return null;
    const stock = offers[0]!;
    return { stock, shop: visibleShops.find((s) => s.id === stock.shopId)! };
  };

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
      {products.map((p, index) => {
        const offer = bestOffer(p.id);
        const price = offer?.stock.pricePaise ?? null;
        const cartQty = cart.find((l) => l.productId === p.id)?.qty ?? 0;
        const action = productCardAction({
          availabilityOnly: p.availabilityOnly, hasPrice: price !== null, cartQty,
        });
        const savings = price !== null && p.mrpPaise !== null && price < p.mrpPaise
          ? t('saveVsMrp', { amount: rupees(p.mrpPaise - price) }) : undefined;
        // Caption is best-price only: "per bag · Best nearby" ellipsised at
        // 360px; bag weight is in the name/visual, and product/shop screens
        // still state per-bag beside the price (#284).
        const priceLabel = price !== null ? `₹${rupees(price)}`
          : p.mrpPaise !== null ? t('mrp', { price: rupees(p.mrpPaise) }) : t('priceAtShop');
        const perLabel = price !== null ? t('bestPrice')
          : p.weightKg > 0 ? t('weightKg', { kg: p.weightKg }) : t(unitLabelKeys(p.unit).per);
        const badgeLabel = p.availabilityOnly ? t('availabilityShort')
          : p.subsidised ? t('pickupOnlyShort') : undefined;
        return (
          <View key={p.id} style={{ width: '50%', padding: 4 }}>
            <ProductCard
              index={index}
              name={productCardName(lang === 'te' ? p.nameTe : p.name, p.weightKg)}
              // #575: announce what the card shows (price/MRP, caption,
              // savings, availability/pickup badge, cart qty), not name only.
              accessibilityLabel={productCardA11yLabel({
                name: lang === 'te' ? p.nameTe : p.name,
                priceLabel, perLabel, savingsLabel: savings, badgeLabel,
                quantityLabel: t('quantity'), cartQty: action.qty,
              })}
              brand={p.brand} grade={p.grade} weightKg={p.weightKg}
              category={p.category}
              seed={seedFor(p)}
              pastel={pastelFor(p.id)}
              priceLabel={priceLabel}
              {...(price !== null && p.mrpPaise !== null && price < p.mrpPaise
                ? { mrpLabel: `₹${rupees(p.mrpPaise)}` } : {})}
              {...(savings ? { savingsLabel: savings } : {})}
              perLabel={perLabel}
              badge={p.availabilityOnly
                ? <Badge compact label={badgeLabel!} tone="amber" icon="information-outline" />
                : p.subsidised
                  ? <Badge compact label={badgeLabel!} tone="neutral" icon="storefront-outline" />
                  : undefined}
              qty={action.qty}
              addLabel={action.kind === 'view' ? t('viewShop') : t('add')}
              disabled={false}
              onAdd={() => {
                if (price === null || p.availabilityOnly || !offer) {
                  router.push(`/product/${p.id}`);
                  return;
                }
                // #452: confirm before a different shop clears the cart.
                requestAdd(offer.shop.id, offer.shop.name, {
                  productId: p.id, productName: p.name, productNameTe: p.nameTe, qty: 1,
                  pricePaise: offer.stock.pricePaise, weightKg: p.weightKg,
                  subsidised: p.subsidised, stockQty: offer.stock.qty,
                }, () => showToast(
                  t('addedToCart', { name: lang === 'te' ? p.nameTe : p.name }), 'cart-check'));
              }}
              onQtyChange={(q) => setQty(p.id, q)}
              onPress={() => router.push(`/product/${p.id}`)}
            />
          </View>
        );
      })}
      {cartSwitchDialog}
    </View>
  );
}
