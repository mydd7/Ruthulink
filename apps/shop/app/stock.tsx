import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {
  AppHeader, Badge, Body, Card, ErrorState, Notice, PrimaryButton, Row,
  Screen, SkeletonCard, Stepper, TextField, Title, ToggleRow, Caption,
  ProductArt, StockBar, tokens,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import {
  DEMO_MODE, demoProducts, fetchMyStock, fetchProducts, priceWithinMrp,
  rupees, useSession, type Product, type ShopStock,
} from '@rythulink/api';
import { syncAction } from '../src/lib';
import { useShop } from '../src/store';

interface DraftRow {
  product: Product;
  qty: number;
  priceText: string;
  outOfStock: boolean;
  /** Snapshot at load, so Save only PUTs rows the shop actually changed. */
  initial: { qty: number; priceText: string; outOfStock: boolean };
}

const buildRows = (products: Product[], stock: ShopStock[]): DraftRow[] =>
  products.map((product) => {
    const entry = stock.find((s) => s.productId === product.id);
    const priceText = entry
      ? String(Math.round(entry.pricePaise / 100))
      : product.mrpPaise !== null ? String(Math.round(product.mrpPaise / 100)) : '';
    const row = {
      product,
      qty: entry?.qty ?? 0,
      priceText,
      outOfStock: entry?.outOfStock ?? false,
    };
    return { ...row, initial: { qty: row.qty, priceText, outOfStock: row.outOfStock } };
  });

export default function Stock() {
  const { t, lang } = useT();
  const stock = useShop((s) => s.stock);
  const setStock = useShop((s) => s.setStock);
  const loggedIn = useSession((s) => s.loggedIn);
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [rows, setRows] = useState<DraftRow[]>(() =>
    DEMO_MODE ? buildRows(demoProducts, stock) : []);
  const [refreshing, setRefreshing] = useState(false);

  // Live: real catalogue (57 products, mostly null MRP) + this shop's stock.
  const query = useQuery({
    queryKey: ['shop-stock'],
    enabled: loggedIn && !DEMO_MODE,
    queryFn: async () => {
      const [products, myStock] = await Promise.all([fetchProducts(), fetchMyStock()]);
      return { products, myStock };
    },
  });
  useEffect(() => {
    if (query.data) {
      setRows(buildRows(query.data.products, query.data.myStock));
      setStock(query.data.myStock);
    }
  }, [query.data, setStock]);

  const pricePaise = (row: DraftRow) => Math.round((Number(row.priceText) || 0) * 100);
  const changed = useMemo(
    () => rows.filter((r) => r.qty !== r.initial.qty
      || r.priceText !== r.initial.priceText
      || r.outOfStock !== r.initial.outOfStock),
    [rows],
  );
  // Only changed rows need a valid price; untouched zero rows must not
  // block saving (previously every demo row was PUT with a price).
  const invalid = changed.some((row) => !priceWithinMrp(pricePaise(row), row.product));

  const patch = (productId: string, change: Partial<DraftRow>) => {
    setMessage('');
    setRows((prev) => prev.map((r) => (r.product.id === productId ? { ...r, ...change } : r)));
  };

  const save = async () => {
    if (savingRef.current) return;
    if (invalid) { setMessage(t('errorGeneric')); setMessageError(true); return; }
    if (changed.length === 0) { setMessage(t('saved')); setMessageError(false); return; }
    savingRef.current = true;
    setSaving(true);
    const entries: ShopStock[] = changed.map((row) => ({
      shopId: stock[0]?.shopId ?? '',
      productId: row.product.id,
      qty: row.qty,
      pricePaise: pricePaise(row),
      outOfStock: row.outOfStock || row.qty === 0,
      updatedAt: new Date().toISOString(),
    }));
    const results = await Promise.all(entries.map((entry) => syncAction(
      `/shops/me/stock/${entry.productId}`,
      'PUT',
      { qty: entry.qty, price_paise: entry.pricePaise, out_of_stock: entry.outOfStock },
    )));
    savingRef.current = false;
    setSaving(false);
    if (results.some((r) => r === 'error')) {
      setMessage(t('errorGeneric'));
      setMessageError(true);
      return; // keep drafts so the shop can retry
    }
    setStock([
      ...stock.filter((s) => !entries.some((e) => e.productId === s.productId)),
      ...entries,
    ]);
    setRows((prev) => prev.map((r) => ({
      ...r,
      initial: { qty: r.qty, priceText: r.priceText, outOfStock: r.outOfStock },
    })));
    setMessage(results.some((r) => r === 'queued') ? t('queuedAction') : t('saved'));
    setMessageError(false);
  };

  return (
    <Screen
      refreshing={refreshing || query.isRefetching}
      onRefresh={!DEMO_MODE ? () => {
        setRefreshing(true);
        query.refetch().finally(() => setRefreshing(false));
      } : undefined}
      bottom={(
        <PrimaryButton
          label={saving ? t('loading') : t('save')}
          icon="content-save-outline" disabled={saving} onPress={save} />
      )}>
      <AppHeader title={t('stock')} subtitle={t('stockReminder')} />
      {message ? (
        <Notice tone={messageError ? 'warn' : 'ok'}
          icon={messageError ? 'alert-circle-outline' : 'check-circle-outline'}>
          {message}
        </Notice>
      ) : null}
      {!DEMO_MODE && query.isLoading ? (
        <><Notice tone="info" icon="cloud-outline">{t('serverWaking')}</Notice>
        <SkeletonCard /><SkeletonCard /></>
      ) : null}
      {!DEMO_MODE && query.isError ? (
        <ErrorState message={t('networkError')} onRetry={() => { void query.refetch(); }} />
      ) : null}
      {rows.map((row, index) => {
        const aboveMrp = row.priceText !== '' && !priceWithinMrp(pricePaise(row), row.product);
        const pastel = tokens.pastels[index % tokens.pastels.length]!;
        return (
          <Card key={row.product.id} index={Math.min(index, 5)}>
            <Row>
              <View style={{
                width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                backgroundColor: pastel.bg,
              }}>
                <ProductArt category={row.product.category} seed={index} size={52} />
              </View>
              <View style={{ flex: 1 }}>
                <Title>{lang === 'te' ? (row.product.nameTe || row.product.name) : row.product.name}</Title>
                <Caption>{row.qty > 0 && !row.outOfStock
                  ? t('inStock', { count: row.qty }) : t('outOfStock')}</Caption>
              </View>
              {row.product.mrpPaise !== null ? (
                <Badge label={t('mrp', { price: rupees(row.product.mrpPaise) })} tone="amber" icon="tag-outline" />
              ) : (
                <Badge label={t('mrpOnBag')} tone="amber" icon="tag-outline" />
              )}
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
              <Stepper value={row.qty} min={0} max={999}
                onChange={(qty) => patch(row.product.id, { qty })} />
            </Row>
            <TextField
              label={t('pricePerBag')} icon="currency-inr"
              value={row.priceText}
              onChangeText={(priceText) => patch(row.product.id, {
                priceText: priceText.replace(/[^0-9.]/g, ''),
              })}
              keyboardType="numeric"
              error={aboveMrp && row.product.mrpPaise !== null
                ? t('priceAboveMrp', { mrp: rupees(row.product.mrpPaise) })
                : aboveMrp ? t('requiredField') : undefined}
            />
            <ToggleRow
              label={t('markOutOfStock')}
              value={row.outOfStock}
              onChange={(outOfStock) => patch(row.product.id, { outOfStock })}
            />
          </Card>
        );
      })}
    </Screen>
  );
}
