// About and privacy. Apple asks every app to show its privacy policy inside the app.

import React from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Nav } from '../nav';
import { Button, Header, styles } from '../ui';

// The published privacy policy (live on shanecrum.com since Dec 23, 2026).
export const PRIVACY_POLICY_URL = 'https://shanecrum.com/privacy.html';

export default function AboutScreen({ nav }: { nav: Nav }) {
  return (
    <View style={styles.screen}>
      <Header title="About" onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        <View style={[styles.card, { gap: 8 }]}>
          <Text style={styles.h2}>DIY Project Supply List App</Text>
          <Text style={[styles.body, { lineHeight: 21 }]}>
            Plan your home projects ahead of time. Pick the materials you'll need, note your measurements, and
            check items off at the store so you don't have to make a second trip.
          </Text>
        </View>
        <View style={[styles.card, { gap: 8 }]}>
          <Text style={styles.h2}>Privacy</Text>
          <Text style={[styles.body, { lineHeight: 21 }]}>
            Your projects, lists, measurements and notes are stored only on this phone. The app has no account,
            doesn't collect or send any personal data, has no ads and no tracking. Deleting a project, or the app,
            removes that data. Files you open to bring in sizes are read on this phone and not sent anywhere. If you use
            Share, the list goes only where you choose to send it.
          </Text>
          {PRIVACY_POLICY_URL ? (
            <Button label="Read the full privacy policy" kind="secondary" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
          ) : null}
        </View>
        <Text style={[styles.muted, { fontSize: 12 }]}>
          Quantity tips are rough guides. Check the product label and your local building rules before you buy.
        </Text>
      </ScrollView>
    </View>
  );
}
