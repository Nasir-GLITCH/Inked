import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Icon, type IconName } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import { pickImages } from '@/features/capture/imageImport';
import { scanPages } from '@/features/capture/documentScanner';
import { ProfileButton } from '@/features/profile/ProfileButton';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { useBatch } from './BatchProvider';
import { BatchPageCard, cardHeightFor } from './BatchPageCard';
import { batchProgress, MAX_BATCH_PAGES } from './batchReducer';
import { PageMenu } from './PageMenu';
import { SortableGrid } from './SortableGrid';
import { useAddPages } from './useAddPages';

const GRID_GAP = spacing.md;

/**
 * The Batch OCR Queue: every page captured so far, in reading order, with its reading
 * status. Pages can be added, reordered and removed before the batch is reviewed page by
 * page and filed as one note.
 */
export function BatchQueueScreen() {
  const router = useRouter();
  const batch = useBatch();
  const { addFrom, busy, notice } = useAddPages();
  const [menuIndex, setMenuIndex] = useState<number | null>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);

  const { pages } = batch;
  const progress = batchProgress(pages);
  const count = pages.length;

  function addPage() {
    Alert.alert('Add a page', 'Where is the next page?', [
      { text: 'Scan with camera', onPress: () => void addFrom(scanPages) },
      { text: 'Choose from photos', onPress: () => void addFrom(pickImages) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function clearAll() {
    Alert.alert('Clear all pages?', 'The pages in this batch and their text will be discarded.', [
      { text: 'Keep pages', style: 'cancel' },
      {
        text: 'Clear all',
        style: 'destructive',
        onPress: () => {
          batch.clear();
          router.back();
        },
      },
    ]);
  }

  function retake() {
    Alert.alert('Retake pages?', 'This discards the pages in the batch so you can capture again.', [
      { text: 'Keep pages', style: 'cancel' },
      {
        text: 'Retake',
        style: 'destructive',
        onPress: () => {
          batch.clear();
          router.back();
        },
      },
    ]);
  }

  function review() {
    const first = pages[0];
    if (first) router.push({ pathname: '/editor', params: { pageId: first.id } });
  }

  const menuPage = menuIndex === null ? undefined : pages[menuIndex];

  return (
    <SafeAreaView style={styles.root}>
      <BackHeader title="Camera Capture" right={<ProfileButton />} />
      <ScrollView
        scrollEnabled={scrollEnabled}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <Text variant="title" accessibilityRole="header">
              Batch OCR Queue
            </Text>
            <View style={styles.subtitleRow}>
              <View style={styles.bullet} />
              <Text variant="bodySmall" color="textSecondary" numberOfLines={1}>
                {`${count} ${count === 1 ? 'Page' : 'Pages'} Selected · ${
                  count > 1 ? 'Multi-Page Note' : 'Single Page'
                }`}
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear all pages"
            disabled={count === 0}
            onPress={clearAll}
            style={[styles.clearPill, count === 0 && styles.disabled]}>
            <Text variant="bodySmall">Clear All</Text>
          </Pressable>
        </View>

        {count > 1 ? (
          <View style={styles.sortRow}>
            <Text variant="overline" color="textSecondary" style={styles.flex}>
              {`Drag to reorder sequence (page 1 to ${count})`}
            </Text>
            <Icon name="drag-indicator" size={16} color="textSecondary" />
            <Text variant="caption" color="textSecondary">
              Hold to sort
            </Text>
          </View>
        ) : null}

        <SortableGrid
          items={pages}
          cardHeightFor={cardHeightFor}
          gap={GRID_GAP}
          onMove={batch.movePage}
          onDragStateChange={(dragging) => setScrollEnabled(!dragging)}
          renderItem={(page, index) => (
            <BatchPageCard page={page} index={index} onOpenMenu={() => setMenuIndex(index)} />
          )}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add page from camera or photos"
          accessibilityState={{ disabled: busy || count >= MAX_BATCH_PAGES }}
          disabled={busy || count >= MAX_BATCH_PAGES}
          onPress={addPage}
          style={styles.addCard}>
          <View style={styles.addIcon}>
            <Icon name="add-a-photo" size={24} color="textSecondary" />
          </View>
          <Text variant="heading">Add Page from Camera / Roll</Text>
          <Text variant="bodySmall" color="textSecondary" style={styles.centered}>
            {count >= MAX_BATCH_PAGES
              ? `A note can hold up to ${MAX_BATCH_PAGES} pages`
              : `Scan with the camera or pick photos · up to ${MAX_BATCH_PAGES} pages`}
          </Text>
        </Pressable>

        {notice ? (
          <View accessible accessibilityRole="alert" style={styles.alert}>
            <Text variant="bodySmall" color="danger">
              {notice}
            </Text>
          </View>
        ) : null}

        <Text variant="overline" color="textSecondary" style={styles.sectionLabel}>
          Engine configurations
        </Text>
        <View style={styles.panel}>
          <ConfigRow
            icon="menu-book"
            title="Stitch into one multi-page note"
            detail="Compiles the pages, in order, into a single note"
            value
            locked
          />
          <ConfigRow
            icon="auto-fix-high"
            title="Auto-deskew & crease fix"
            detail="Removes gutter shadows and warping"
            value={false}
            soon
            onPress={() => showComingSoon('Auto-deskew & crease fix')}
          />
          <Text variant="overline" color="textSecondary" style={styles.modelLabel}>
            Recognition model
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Recognition model: on-device and cloud. Changing it is coming soon."
            onPress={() => showComingSoon('Choosing a recognition model')}
            style={styles.model}>
            <Icon name="translate" size={20} />
            <Text variant="body" style={styles.flex} numberOfLines={1}>
              On-device + Cloud (Gemini)
            </Text>
            <Icon name="unfold-more" size={20} color="textSecondary" />
          </Pressable>
        </View>

        <View style={styles.panel}>
          <View style={styles.liveHeader}>
            <Icon name="sync" size={20} color="textSecondary" />
            <Text variant="heading" style={styles.flex}>
              Live Batch Extraction
            </Text>
            <View style={styles.percentPill}>
              <Text variant="caption">{`${progress.percent}%`}</Text>
            </View>
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Batch extraction progress"
            accessibilityValue={{ min: 0, max: 100, now: progress.percent }}
            style={styles.track}>
            <View style={[styles.fill, { width: `${progress.percent}%` }]} />
          </View>
          <Text variant="bodySmall" color="textSecondary">
            {`Overall status: ${progress.finished} of ${progress.total} ${
              progress.total === 1 ? 'page' : 'pages'
            } transcribed`}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Process batch and review all ${count} pages`}
          accessibilityState={{ disabled: count === 0 }}
          disabled={count === 0}
          onPress={review}
          style={[styles.primary, count === 0 && styles.disabled]}>
          <Text variant="bodyStrong" color="onPrimary">
            {`Process Batch & Review All (${count})`}
          </Text>
          <Icon name="arrow-forward" size={20} color="onPrimary" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retake pages"
          disabled={count === 0}
          onPress={retake}
          style={[styles.secondary, count === 0 && styles.disabled]}>
          <Icon name="refresh" size={20} />
          <Text variant="bodyStrong">Retake Pages</Text>
        </Pressable>
      </ScrollView>

      <PageMenu
        pageIndex={menuPage ? menuIndex : null}
        pageCount={count}
        onClose={() => setMenuIndex(null)}
        onMoveEarlier={() => menuIndex !== null && batch.movePage(menuIndex, menuIndex - 1)}
        onMoveLater={() => menuIndex !== null && batch.movePage(menuIndex, menuIndex + 1)}
        onRemove={() => menuPage && batch.removePage(menuPage.id)}
      />
    </SafeAreaView>
  );
}

type ConfigRowProps = {
  icon: IconName;
  title: string;
  detail: string;
  value: boolean;
  /** Always on: the only way this app works today. */
  locked?: boolean;
  soon?: boolean;
  onPress?: () => void;
};

function ConfigRow({ icon, title, detail, value, locked, soon, onPress }: ConfigRowProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={soon ? `${title}. Coming soon.` : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={styles.configRow}>
      <View style={styles.configIcon}>
        <Icon name={icon} size={20} color="textSecondary" />
      </View>
      <View style={styles.flex}>
        <View style={styles.configTitleRow}>
          <Text variant="bodyStrong" numberOfLines={2} style={styles.configTitle}>
            {title}
          </Text>
          {soon ? (
            <View style={styles.soonTag}>
              <Text variant="overline" color="textSecondary">
                Soon
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption" color="textSecondary">
          {detail}
        </Text>
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        disabled
        trackColor={{ true: colors.text, false: colors.surfaceInput }}
        thumbColor={value ? colors.background : colors.textMuted}
        // A locked switch is on because it is the only mode; it is not a missing feature.
        accessibilityHint={locked ? 'Always on' : undefined}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text },
  clearPill: {
    minHeight: MIN_TOUCH_TARGET - spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  disabled: { opacity: 0.4 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  addCard: {
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  addIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  centered: { textAlign: 'center' },
  alert: { backgroundColor: colors.dangerSurface, borderRadius: radii.md, padding: spacing.md },
  sectionLabel: { marginTop: spacing.sm },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  configRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  configIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  configTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  configTitle: { flexShrink: 1 },
  soonTag: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
  },
  modelLabel: { marginBottom: -spacing.sm },
  model: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  liveHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  percentPill: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.text },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
});
