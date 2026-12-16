import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Controller, useForm, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AppHeader, Body, Notice, PrimaryButton, Screen, SecondaryButton, TextField, Banner,
  type IconName,
} from '@rythulink/ui';
import { useT, type TranslationKey } from '@rythulink/i18n';
import { useSession } from '@rythulink/api';
import { MY_SHOP, pickPhoto, syncAction } from '../src/lib';

const schema = z.object({
  shopName: z.string().min(2),
  authorisationNo: z.string().min(3),
  authorisationExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => new Date(`${d}T23:59:59`) >= new Date()),
  upiId: z.string().regex(/^[\w.\-]{2,}@[a-zA-Z]{2,}$/),
  openingHours: z.string().min(3),
});
type Values = z.infer<typeof schema>;

function Field({ control, name, labelKey, placeholder, error, icon }: {
  control: Control<Values>;
  name: keyof Values;
  labelKey: TranslationKey;
  placeholder?: string;
  error?: string;
  icon?: IconName;
}) {
  const { t } = useT();
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <TextField
        label={t(labelKey)} icon={icon}
        value={field.value}
        onChangeText={field.onChange}
        placeholder={placeholder}
        error={error}
      />
    )} />
  );
}

export default function Register() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [photo, setPhoto] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      shopName: MY_SHOP.name,
      authorisationNo: MY_SHOP.authorisationNo,
      authorisationExpiry: MY_SHOP.authorisationExpiry,
      upiId: MY_SHOP.upiId,
      openingHours: MY_SHOP.openingHours,
    },
  });
  const err = (name: keyof Values) => (formState.errors[name] ? t('requiredField') : undefined);

  const submit = (values: Values) => {
    void syncAction('/shops/register', 'POST', {
      name: values.shopName,
      authorisation_no: values.authorisationNo,
      authorisation_expiry: values.authorisationExpiry,
      upi_id: values.upiId,
      opening_hours: values.openingHours,
      document_url: photo ?? undefined,
    });
    session.set({ name: values.shopName, role: 'shop', loggedIn: true });
    router.replace('/waiting');
  };

  return (
    <Screen bottom={<PrimaryButton label={t('submitForApproval')} icon="send-outline" onPress={handleSubmit(submit)} />}>
      <AppHeader eyebrow={t('welcome')} title={t('shopRegisterTitle')} subtitle={t('shopHomeSub')} />
      <Banner index={1} icon="storefront-outline" title={t('promoTitle')} subtitle={t('promoSub')} />
      <Field control={control} name="shopName" labelKey="shopName" icon="storefront-outline" error={err('shopName')} />
      <Field control={control} name="authorisationNo" labelKey="authorisationNo" icon="shield-check-outline" error={err('authorisationNo')} />
      <Field
        control={control}
        name="authorisationExpiry"
        labelKey="authorisationExpiry"
        placeholder="YYYY-MM-DD" icon="calendar-outline"
        error={err('authorisationExpiry')}
      />
      <Notice tone="info" icon="camera-outline">{t('cameraReason')}</Notice>
      <SecondaryButton
        label={`${t('documentPhoto')}: ${t('uploadPhoto')}`} icon="camera-outline"
        onPress={() => { void pickPhoto().then(setPhoto); }}
      />
      {photo ? <Body muted>{`${t('documentPhoto')}: ${photo}`}</Body> : null}
      <Field control={control} name="upiId" labelKey="upiId" placeholder={MY_SHOP.upiId} icon="cellphone-check" error={err('upiId')} />
      <Field control={control} name="openingHours" labelKey="openingHours" placeholder={MY_SHOP.openingHours} icon="clock-outline" error={err('openingHours')} />
    </Screen>
  );
}
