import React from 'react';
import { Redirect } from 'expo-router';

/** Guest-first entry: splash -> home. Login is asked only at checkout. */
export default function Index() {
  return <Redirect href="/home" />;
}
