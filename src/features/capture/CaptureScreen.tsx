import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { ProfileButton } from '@/features/profile/ProfileButton';
import { colors, radii, spacing } from '@/theme';

import { useBatch } from '@/features/batch/BatchProvider';
import { useAddPages } from '@/features/batch/useAddPages';

import { scanPages, type ScanResult } from './documentScanner';
import { pickImages } from './imageImport';

export function CaptureScreen() {
  const router = useRouter();
  const { pages } = useBatch();
  const { addFrom, busy, notice } = useAddPages();

  /** Adds the pages from one source to the batch, then shows the queue. */
  async function capture(source: (maxPages: number) => Promise<ScanResult>) {
    if (await addFrom(source)) router.push('/batch');
  }

  return (
    <Screen
      title="Capture"
      subtitle="Scan pages and extract their text"
      headerRight={<ProfileButton />}>
      <View style={styles.content}>
        {pages.length > 0 ? (
          <Button
            label={`Continue batch (${pages.length} ${pages.length === 1 ? 'page' : 'pages'})`}
            variant="secondary"
            leadingIcon="collections"
            onPress={() => router.push('/batch')}
          />
        ) : null}
        <Button
          label="Scan page"
          leadingIcon="document-scanner"
          onPress={() => capture(scanPages)}
          loading={busy}
        />
        <Button
          label="Import from gallery"
          variant="secondary"
          leadingIcon="photo-library"
          onPress={() => capture(pickImages)}
          loading={busy}
        />

        {notice ? (
          <View accessible accessibilityRole="alert" style={styles.alert}>
            <Text variant="bodySmall" color="danger">
              {notice}
            </Text>
          </View>
        ) : null}

        <View style={styles.infoCard}>
          <Icon name="info-outline" color="textSecondary" size={20} />
          <Text variant="bodySmall" color="textSecondary" style={styles.infoText}>
            Pages are read on your phone first. For better accuracy, especially on handwriting, the
            page image is also sent to Google to be read in the cloud. Do not scan pages you do not
            want Google to process.
          </Text>
        </View>

        {__DEV__ ? (
          <Button
            label="Open OCR lab (dev only)"
            variant="ghost"
            onPress={() => router.push('/ocr-lab')}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  alert: { backgroundColor: colors.dangerSurface, borderRadius: radii.md, padding: spacing.md },
  infoCard: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  infoText: { flex: 1 },
});
