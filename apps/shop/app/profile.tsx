import React from 'react';
import { ProfileScreen } from '../src/common-screens';
import { MY_SHOP } from '../src/lib';

export default function Profile() {
  return <ProfileScreen titleKey="appShop" displayName={MY_SHOP.name} />;
}
