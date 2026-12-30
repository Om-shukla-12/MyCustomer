import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';

import { SectionCard } from '@/components/ui';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { useLanguage } from '@/contexts/LanguageContext';

export default function PrivacyPolicyScreen() {
  const c = Colors[useColorScheme()];
  const { t } = useLanguage();

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('stackTitlePrivacy') }} />
      <View style={styles.inner}>
        <Text style={[styles.heading, { color: c.text }]}>MyCustomers Privacy Policy</Text>
        <Text style={[styles.updated, { color: c.textMuted }]}>Last updated: December 29, 2026</Text>

        <SectionCard title="1. Local-First Data Storage" padded contentStyle={styles.cardBody}>
          <Text style={[styles.paragraph, { color: c.textSecondary }]}>
            MyCustomers stores your customer records, areas, business contacts, sales, stock items,
            LIC policy records, and visit lists locally in a private SQLite database on your own
            device or browser. MyCustomers does not operate a central server and does not collect,
            sell, or share your business data with the developer or third parties.
          </Text>
        </SectionCard>

        <SectionCard title="2. Google Drive Backup (Optional)" padded contentStyle={styles.cardBody}>
          <Text style={[styles.paragraph, { color: c.textSecondary }]}>
            If you choose to connect Google Drive, MyCustomers requests only your basic profile
            email (to display the connected account) and the non-sensitive{' '}
            <Text style={styles.code}>drive.appdata</Text> permission. Backups are saved exclusively
            inside your own private, hidden Google Drive app data folder and can only be read or
            restored by you. MyCustomers cannot view, modify, or delete any other files in your
            Google Drive.
          </Text>
          <Text style={[styles.paragraph, { color: c.textSecondary }]}>
            On Android, OAuth tokens are stored securely on your device using encrypted OS storage.
            On Web, tokens are kept in memory for the active browser session only. You can
            disconnect Google Drive at any time from Settings, which revokes the token and removes
            it from the app.
          </Text>
        </SectionCard>

        <SectionCard title="3. Contacts Permission (Optional)" padded contentStyle={styles.cardBody}>
          <Text style={[styles.paragraph, { color: c.textSecondary }]}>
            On mobile devices, if you enable phone contacts sync in Settings, MyCustomers reads and
            saves customer entries solely to your device contacts to help avoid duplicates. Contacts
            are never uploaded to any developer server.
          </Text>
        </SectionCard>

        <SectionCard title="4. Data Control & Deletion" padded contentStyle={styles.cardBody}>
          <Text style={[styles.paragraph, { color: c.textSecondary }]}>
            You can export your data as CSV, clear local records, disconnect Google Drive, or delete
            app data directly from Settings or by uninstalling the app. You may also revoke access
            anytime from your Google Account permissions page.
          </Text>
        </SectionCard>

        <SectionCard title="5. Contact" padded contentStyle={styles.cardBody}>
          <Text style={[styles.paragraph, { color: c.textSecondary }]}>
            For privacy questions or support, contact the developer at omshukal04@gmail.com.
          </Text>
        </SectionCard>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 640,
    gap: spacing.lg,
  },
  heading: {
    ...typography.hero,
  },
  updated: {
    ...typography.caption,
    marginTop: -spacing.sm,
  },
  cardBody: {
    gap: spacing.sm,
  },
  paragraph: {
    ...typography.body,
  },
  code: {
    fontFamily: 'monospace',
    fontWeight: '600',
  },
});
