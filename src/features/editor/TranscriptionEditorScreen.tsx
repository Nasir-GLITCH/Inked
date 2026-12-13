import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Icon } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { EmptyState } from '@/components/ui/EmptyState';
import { useBatch } from '@/features/batch/BatchProvider';
import { countWords } from '@/features/ocr/confidence';
import { cloudFailureMessage } from '@/features/ocr/cloudOcrService';
import { ProfileButton } from '@/features/profile/ProfileButton';
import { colors, MAX_FONT_SCALE_BODY, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme';

import { draftConfidence, isDraftBusy } from './draftReducer';
import { useFilingDraft } from './FilingDraftProvider';
import { PageOverlay } from './PageOverlay';
import { fixLigatures, trimSpaces } from './textTools';

type View_ = 'text' | 'overlay';

const VIEW_OPTIONS = [
  { value: 'text', label: 'Editable Text' },
  { value: 'overlay', label: 'Image Overlay' },
] as const;

/** Joins the index notes typed for each page into the note's single memo. */
function combinedMemo(memos: readonly string[]): string {
  return memos
    .map((memo) => memo.trim())
    .filter((memo) => memo !== '')
    .join('\n');
}

/**
 * Proofread the text of one page of the batch, then continue to the next page, or to
 * filing after the last one.
 */
export function TranscriptionEditorScreen({ pageId }: { pageId: string }) {
  const router = useRouter();
  const { setDraft } = useFilingDraft();
  const batch = useBatch();
  const [view, setView] = useState<View_>('text');

  const pageIndex = batch.pages.findIndex((candidate) => candidate.id === pageId);
  const page = batch.pages[pageIndex];
  if (!page) {
    return (
      <EmptyState
        icon="error-outline"
        title="Page not found"
        message="This page is no longer in your batch. Go back and capture it again."
        action={{ label: 'Go back', onPress: () => router.back() }}
      />
    );
  }

  const imageUri = page.imageUri;
  const state = page.draft;
  const memo = page.memo;
  const nextPage = batch.pages[pageIndex + 1];
  const edit = (text: string) => batch.editText(pageId, text);

  const recognition = state.onDevice.status === 'done' ? state.onDevice.recognition : null;
  const busy = isDraftBusy(state);
  const hasText = state.text.trim() !== '';
  const confidence = draftConfidence(state);

  const headline = hasText
    ? busy
      ? 'Transcription draft'
      : 'Transcription ready'
    : busy
      ? 'Reading your page…'
      : 'No text found';

  const engineLabel =
    state.baseEngine === 'cloud'
      ? 'Cloud · Google Gemini'
      : state.baseEngine === 'on_device'
        ? 'On-device'
        : null;

  const badge =
    state.baseEngine === 'cloud'
      ? 'CLOUD TEXT'
      : state.baseEngine === 'on_device'
        ? confidence === null
          ? 'ON-DEVICE'
          : `${(confidence * 100).toFixed(1)}% CONF`
        : busy
          ? 'READING…'
          : null;

  const lineCount = state.text.split('\n').filter((line) => line.trim() !== '').length;

  function leave() {
    if (!state.edited) {
      router.back();
      return;
    }
    Alert.alert('Discard this page?', 'Your edits will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  }

  function confirm() {
    if (nextPage) {
      router.push({ pathname: '/editor', params: { pageId: nextPage.id } });
      return;
    }
    const pages = batch.pages
      .filter((candidate) => candidate.draft.text.trim() !== '')
      .map((candidate) => ({
        imageUri: candidate.imageUri,
        text: candidate.draft.text.trim(),
        engine: candidate.draft.baseEngine ?? ('on_device' as const),
        confidence: draftConfidence(candidate.draft),
      }));
    setDraft({ pages, memo: combinedMemo(batch.pages.map((candidate) => candidate.memo)) });
    router.push('/filing');
  }

  return (
    <SafeAreaView style={styles.root}>
      <BackHeader
        title="Transcription Editor"
        subtitle={`Page ${pageIndex + 1} of ${batch.pages.length}`}
        onBack={leave}
        right={
          <View style={styles.headerRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Editor settings"
              onPress={() => showComingSoon('Editor settings')}
              style={styles.iconButton}>
              <Icon name="tune" size={22} color="textSecondary" />
            </Pressable>
            <ProfileButton />
          </View>
        }
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <View style={styles.preview}>
            <Image
              source={{ uri: imageUri }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessibilityLabel="Captured page"
            />
            <View style={styles.pageChip}>
              <View style={styles.dot} />
              <Text variant="caption">{`PAGE ${pageIndex + 1} OF ${batch.pages.length}`}</Text>
            </View>
            <View style={[styles.corner, styles.cornerTopRight]} />
            <View style={[styles.corner, styles.cornerBottomLeft]} />
            <View style={styles.badgeGroup}>
              {recognition && recognition.imageWidth > 0 ? (
                <View style={styles.badge}>
                  <Text variant="caption">{`${recognition.imageWidth}×${recognition.imageHeight}`}</Text>
                </View>
              ) : null}
              {badge ? (
                <View style={[styles.badge, styles.badgeStrong]}>
                  <Text variant="caption">{badge}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.panel}>
            <View style={styles.handle} />
            <View style={styles.panelHeader}>
              <View style={styles.flex}>
                <Text variant="overline" color="textSecondary">
                  Automated parsing
                </Text>
                <Text variant="title" accessibilityRole="header">
                  {headline}
                </Text>
              </View>
              {engineLabel ? (
                <View style={styles.chip}>
                  <Icon name="check-circle-outline" size={16} color="textSecondary" />
                  <Text variant="caption" color="textSecondary">
                    {engineLabel}
                  </Text>
                </View>
              ) : null}
            </View>

            <SegmentedControl
              accessibilityLabel="Editor view"
              options={VIEW_OPTIONS}
              value={view}
              onChange={setView}
            />

            {state.cloud.status === 'running' && state.onDevice.status !== 'running' ? (
              <View style={styles.banner}>
                <ActivityIndicator color={colors.textSecondary} />
                <Text variant="bodySmall" color="textSecondary" style={styles.flex}>
                  Improving the text with cloud reading…
                </Text>
              </View>
            ) : null}

            {state.cloud.status === 'failed' ? (
              <View accessible accessibilityRole="alert" style={styles.banner}>
                <Text variant="bodySmall" color="textSecondary" style={styles.flex}>
                  {cloudFailureMessage(state.cloud.code)}
                  {hasText ? ' Showing the on-device text.' : ''}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retry cloud reading"
                  onPress={() => batch.retryCloud(pageId)}
                  style={styles.inlineAction}>
                  <Text variant="bodyStrong">Retry</Text>
                </Pressable>
              </View>
            ) : null}

            {state.cloudOffered ? (
              <View style={styles.banner}>
                <Text variant="bodySmall" color="textSecondary" style={styles.flex}>
                  Cloud text is ready. Using it replaces your edits.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Use cloud text"
                  onPress={() => batch.applyCloudText(pageId)}
                  style={styles.inlineAction}>
                  <Text variant="bodyStrong">Use cloud text</Text>
                </Pressable>
              </View>
            ) : null}

            {view === 'text' ? (
              <View style={styles.buffer}>
                <View style={styles.bufferHeader}>
                  <Text variant="overline" color="textSecondary">
                    Transcription buffer
                  </Text>
                  <Text variant="caption" color="textSecondary">
                    {`${countWords(state.text)} words • ${lineCount} lines`}
                  </Text>
                </View>
                <TextInput
                  accessibilityLabel="Transcription text"
                  multiline
                  value={state.text}
                  onChangeText={edit}
                  placeholder={busy ? 'Reading your page…' : 'Type or paste the text here'}
                  placeholderTextColor={colors.textMuted}
                  textAlignVertical="top"
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={styles.textInput}
                />
                <View style={styles.bufferFooter}>
                  <Text variant="caption" color="textSecondary">
                    {state.edited ? 'Edited' : 'Ready for input'}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear text"
                    disabled={!hasText}
                    onPress={() => edit('')}
                    style={styles.clear}>
                    <Text variant="overline" color={hasText ? 'textSecondary' : 'textMuted'}>
                      Clear
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <PageOverlay imageUri={imageUri} recognition={recognition} />
            )}

            <View style={styles.chips}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fix ligatures"
                onPress={() => edit(fixLigatures(state.text))}
                style={styles.toolChip}>
                <Text variant="bodySmall">Fix Ligatures</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Trim spaces"
                onPress={() => edit(trimSpaces(state.text))}
                style={styles.toolChip}>
                <Text variant="bodySmall">Trim Spaces</Text>
              </Pressable>
              <View
                style={styles.localOnly}
                accessible
                accessibilityLabel="Stored on this phone only">
                <Icon name="cloud-off" size={16} color="textMuted" />
                <Text variant="caption" color="textMuted">
                  Local only
                </Text>
              </View>
            </View>

            <View style={styles.memoRow}>
              <Icon name="label-outline" size={20} color="textSecondary" />
              <TextInput
                accessibilityLabel="Index tag or metadata notes"
                value={memo}
                onChangeText={(value) => batch.setMemo(pageId, value)}
                placeholder="Add index tag or metadata notes..."
                placeholderTextColor={colors.textMuted}
                maxLength={200}
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={styles.memoInput}
              />
            </View>
          </View>

          <View style={styles.actions}>
            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Discard / Retake"
                onPress={leave}
                style={[styles.secondaryAction, styles.flex]}>
                <Icon name="refresh" size={18} />
                <Text variant="bodyStrong">Discard / Retake</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quick markup. Coming soon."
                onPress={() => showComingSoon('Quick markup')}
                style={[styles.secondaryAction, styles.flex]}>
                <Icon name="edit" size={18} color="textSecondary" />
                <Text variant="bodyStrong" color="textSecondary">
                  Quick Markup
                </Text>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={nextPage ? 'Confirm & next page' : 'Confirm & assign category'}
              accessibilityState={{ disabled: !hasText }}
              accessibilityHint={hasText ? undefined : 'Enter or recognize some text first'}
              disabled={!hasText}
              onPress={confirm}
              style={[styles.confirm, !hasText && styles.confirmDisabled]}>
              <Text variant="bodyStrong" color="onPrimary" style={styles.confirmText}>
                {nextPage ? 'Confirm & next page' : 'Confirm & assign category'}
              </Text>
              <Icon name="arrow-forward" size={20} color="onPrimary" />
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  preview: {
    height: 210,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceInput,
  },
  pageChip: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.overlay,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderColor: colors.text,
  },
  cornerTopRight: { top: spacing.md, right: spacing.md, borderTopWidth: 2, borderRightWidth: 2 },
  cornerBottomLeft: {
    bottom: spacing.md,
    left: spacing.md,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  badgeGroup: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  badge: {
    backgroundColor: colors.overlay,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  badgeStrong: { backgroundColor: colors.background },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  localOnly: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  actionRow: { flexDirection: 'row', gap: spacing.md },
  secondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  confirm: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    minHeight: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  confirmDisabled: { opacity: 0.4 },
  confirmText: { textTransform: 'uppercase', letterSpacing: 0.5 },
  panelHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  inlineAction: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  buffer: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  bufferHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  textInput: {
    ...typography.body,
    color: colors.text,
    minHeight: 160,
    padding: 0,
  },
  bufferFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  clear: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center', paddingLeft: spacing.lg },
  chips: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  toolChip: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  memoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceInput,
  },
  memoInput: { ...typography.bodySmall, flex: 1, color: colors.text, paddingVertical: spacing.md },
  actions: { gap: spacing.md },
});
