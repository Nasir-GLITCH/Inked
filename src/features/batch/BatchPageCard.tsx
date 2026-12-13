import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { pageStatus, pageWordCount, type BatchPage } from './batchReducer';

/** Height of the filename row under the image. */
export const CARD_LABEL_HEIGHT = 40;
/** Image height as a multiple of card width, as in the design's tall page cards. */
const IMAGE_ASPECT = 1.3;

export function cardHeightFor(cardWidth: number): number {
  return Math.round(cardWidth * IMAGE_ASPECT) + CARD_LABEL_HEIGHT;
}

function statusText(page: BatchPage): string {
  switch (pageStatus(page)) {
    case 'extracted':
      return `Extracted  ·  ${pageWordCount(page)}w`;
    case 'no_text':
      return 'No text found';
    case 'reading':
      return 'Reading…';
    case 'queued':
      return 'In queue';
  }
}

export type BatchPageCardProps = {
  page: BatchPage;
  index: number;
  onOpenMenu: () => void;
};

/** One page in the Batch OCR Queue: image, page number, reading status and filename. */
export function BatchPageCard({ page, index, onOpenMenu }: BatchPageCardProps) {
  const status = pageStatus(page);
  const label = statusText(page);

  return (
    <View style={styles.card}>
      <View style={styles.imageBox}>
        <Image
          source={{ uri: page.imageUri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel={`Page ${index + 1} image`}
        />
        <View style={styles.pageChip}>
          <Text variant="overline">{`PAGE ${index + 1}`}</Text>
        </View>
        <View style={styles.statusIcon} accessible accessibilityLabel={label}>
          {status === 'reading' ? (
            <ActivityIndicator size="small" color={colors.text} />
          ) : (
            <Icon
              name={
                status === 'extracted'
                  ? 'check-circle-outline'
                  : status === 'no_text'
                    ? 'error-outline'
                    : 'schedule'
              }
              size={20}
            />
          )}
        </View>
        <View style={styles.statusBar}>
          {status === 'reading' ? <View style={styles.dot} /> : null}
          <Text variant="bodySmall" style={styles.statusText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </View>
      <View style={styles.labelRow}>
        <Text variant="bodySmall" numberOfLines={1} style={styles.fileName}>
          {page.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Options for page ${index + 1}`}
          onPress={onOpenMenu}
          hitSlop={8}
          style={styles.menu}>
          <Icon name="more-vert" size={20} color="textSecondary" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.sm,
    overflow: 'hidden',
  },
  imageBox: {
    flex: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceInput,
  },
  pageChip: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.overlay,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  statusIcon: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  statusBar: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.overlay,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  statusText: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
  labelRow: {
    height: CARD_LABEL_HEIGHT - spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.xs,
  },
  fileName: { flex: 1 },
  menu: { minWidth: MIN_TOUCH_TARGET / 2, alignItems: 'center', justifyContent: 'center' },
});
