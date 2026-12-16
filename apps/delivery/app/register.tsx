import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AppHeader, Body, Chip, Notice, PrimaryButton, Screen, SecondaryButton,
  SectionTitle, TextField, Banner,
} from '@rythulink/ui';
import { useT } from '@rythulink/i18n';
import { useSession, vehicleFits } from '@rythulink/api';
import { MY_DRIVER, pickPhoto, syncAction, VEHICLE_TYPES } from '../src/lib';

const schema = z.object({
  name: z.string().min(2),
  capacityKg: z.string().refine((v) => vehicleFits(Number(v) || 0, 1)),
});
type Values = z.infer<typeof schema>;

export default function Register() {
  const { t } = useT();
  const router = useRouter();
  const session = useSession();
  const [vehicleType, setVehicleType] = useState(MY_DRIVER.vehicleType);
  const [photo, setPhoto] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: MY_DRIVER.name, capacityKg: String(MY_DRIVER.capacityKg) },
  });

  const submit = (values: Values) => {
    void syncAction('/drivers/register', 'POST', {
      name: values.name,
      vehicle_type: vehicleType,
      capacity_kg: Number(values.capacityKg),
      licence_photo_url: photo ?? undefined,
    });
    session.set({ name: values.name, role: 'driver', loggedIn: true });
    router.replace('/waiting');
  };

  return (
    <Screen bottom={<PrimaryButton label={t('submitForApproval')} icon="send-outline" onPress={handleSubmit(submit)} />}>
      <AppHeader eyebrow={t('welcome')} title={t('driverRegisterTitle')} subtitle={t('deliveryHomeSub')} />
      <Banner index={1} icon="truck-delivery-outline" title={t('promoTitle')} subtitle={t('deliveryHomeSub')} />
      <Controller control={control} name="name" render={({ field }) => (
        <TextField
          label={t('yourName')} icon="account-outline"
          value={field.value}
          onChangeText={field.onChange}
          placeholder={t('namePlaceholder')}
          error={formState.errors.name ? t('requiredField') : undefined}
        />
      )} />
      <SectionTitle>{t('vehicleType')}</SectionTitle>
      <View style={{ gap: 10 }}>
        {VEHICLE_TYPES.map((vehicle) => (
          <Chip
            key={vehicle}
            label={vehicle} icon="truck-outline"
            selected={vehicleType === vehicle}
            onPress={() => setVehicleType(vehicle)}
          />
        ))}
      </View>
      <Controller control={control} name="capacityKg" render={({ field }) => (
        <TextField
          label={t('capacityKg')} icon="weight-kilogram"
          value={field.value}
          onChangeText={field.onChange}
          keyboardType="numeric"
          error={formState.errors.capacityKg ? t('requiredField') : undefined}
        />
      )} />
      <Notice tone="info" icon="camera-outline">{t('cameraReason')}</Notice>
      <SecondaryButton
        label={`${t('licencePhoto')}: ${t('uploadPhoto')}`} icon="camera-outline"
        onPress={() => { void pickPhoto().then(setPhoto); }}
      />
      {photo ? <Body muted>{`${t('licencePhoto')}: ${photo}`}</Body> : null}
    </Screen>
  );
}
