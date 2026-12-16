import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { AppText,
  AppHeader, Badge, Body, Card, Notice, PrimaryButton, Row, Screen,
  Stepper, TextField, Title, ToggleRow, Caption, ProductArt, StockBar, tokens,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  demoProducts, priceWithinMrp, rupees, type Product, type ShopStock,
} from '@rythulink/api';
import { syncAction } from '../src/lib';
import { useShop } from '../src/store';

interface DraftRow {
  product: Product;
  qty: number;
  priceText: string;
  outOfStock: boolean;
}

export default function Stock() {
  const { t, lang } = useT();
  const stock = useShop((s) => s.stock);
  const setStock = useShop((s) => s.setStock);
  const [message, setMessage] = useState('');
  const [rows, setRows] = useState<DraftRow[]>(() => demoProducts.map((product) => {
    const entry = stock.find((s) => s.productId === product.id);
    return {
      product,
      qty: entry?.qty ?? 0,
      priceText: String(Math.round((entry?.pricePaise ?? product.mrpPaise) / 100)),
      outOfStock: entry?.outOfStock ?? false,
    };
  }));

  const pricePaise = (row: DraftRow) => Math.round((Number(row.priceText) || 0) * 100);
  const invalid = useMemo(
    () => rows.some((row) => !priceWithinMrp(pricePaise(row), row.product)),
    [rows],
  );

  const patch = (productId: string, change: Partial<DraftRow>) => {
    setMessage('');
    setRows((prev) => prev.map((r) => (r.product.id === productId ? { ...r, ...change } : r)));
  };

  const save = () => {
    if (invalid) { setMessage(t('errorGeneric')); return; }
    const next: ShopStock[] = rows.map((row) => ({
      shopId: stock[0]?.shopId ?? 's1',
      productId: row.product.id,
      qty: row.qty,
      pricePaise: pricePaise(row),
      outOfStock: row.outOfStock || row.qty === 0,
      updatedAt: 'today',
    }));
    setStock(next);
    void Promise.all(next.map((entry) => syncAction(
      `/shops/me/stock/${entry.productId}`,
      'PUT',
      { qty: entry.qty, price_paise: entry.pricePaise, out_of_stock: entry.outOfStock },
    ))).then((queued) => setMessage(queued.some(Boolean) ? t('queuedAction') : t('saved')));
  };

  return (
    <Screen scroll={false} bottom={<PrimaryButton label={t('save')} icon="content-save-outline" onPress={save} />}>
      <AppHeader title={t('stock')} subtitle={t('stockReminder')} />
      {message ? <Notice tone="ok" icon="check-circle-outline">{message}</Notice> : null}
      <View style={{ flex: 1, marginHorizontal: -16 }}>
        <FlashList
          data={rows}
          keyExtractor={(row) => row.product.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item: row, index }) => {
            const aboveMrp = !priceWithinMrp(pricePaise(row), row.product);
            const pastel = tokens.pastels[index % tokens.pastels.length]!;
            return (
              <Card index={Math.min(index, 5)}>
                <Row>
                  <View style={{
                    width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: pastel.bg,
                  }}>
                    <ProductArt category={row.product.category} seed={index} size={52} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Title>{lang === 'te' ? row.product.nameTe : row.product.name}</Title>
                    <Caption>{row.qty > 0 && !row.outOfStock
                      ? t('inStock', { count: row.qty }) : t('outOfStock')}</Caption>
                  </View>
                  <Badge label={t('mrp', { price: rupees(row.product.mrpPaise) })} tone="amber" icon="tag-outline" />
                </Row>
                <StockBar qty={row.outOfStock ? 0 : row.qty} label={t('stockLevel')} />
                {row.product.availabilityOnly ? <Body muted>{t('ureaAvailabilityOnly')}</Body> : null}
                {row.product.subsidised && !row.product.availabilityOnly
                  ? <Body muted>{t('subsidisedPickupOnly')}</Body> : null}
                <Row>
                  <View style={{ flex: 1 }}>
                    <Body bold>{t('quantity')}</Body>
                    <Caption>{t('bags', { count: row.qty })}</Caption>
                  </View>
                  <Stepper value={row.qty} onChange={(qty) => patch(row.product.id, { qty })} />
                </Row>
                <TextField
                  label={t('pricePerBag')} icon="currency-inr"
                  value={row.priceText}
                  onChangeText={(priceText) => patch(row.product.id, { priceText })}
                  keyboardType="numeric"
                  error={aboveMrp ? t('priceAboveMrp', { mrp: rupees(row.product.mrpPaise) }) : undefined}
                />
                <ToggleRow
                  label={t('markOutOfStock')}
                  value={row.outOfStock}
                  onChange={(outOfStock) => patch(row.product.id, { outOfStock })}
                />
              </Card>
            );
          }}
        />
      </View>
    </Screen>
  );
}
