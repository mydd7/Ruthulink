import React from 'react';
import { ProfileScreen } from '../src/common-screens';
import { MY_DRIVER } from '../src/lib';

export default function Profile() {
  return <ProfileScreen titleKey="appDelivery" displayName={MY_DRIVER.name} />;
}
