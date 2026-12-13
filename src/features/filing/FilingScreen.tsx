import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/layout/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import {
  CategoryError,
  MAX_CATEGORY_NAME_LENGTH,
  MAX_CATEGORY_SUBTITLE_LENGTH,
  type Category,
} from '@/db/categoryRepository';
import { useDatabase } from '@/db/DatabaseProvider';
import { MAX_TAGS_PER_NOTE, normalizeTag, normalizeTags } from '@/db/tags';
import { useBatch } from '@/features/batch/BatchProvider';
import { draftConfidence, draftEngine, draftText } from '@/features/editor/filingDraft';
import { useFilingDraft } from '@/features/editor/FilingDraftProvider';
import { countWords } from '@/features/ocr/confidence';
import { formatNoteDate, formatNoteTime } from '@/features/notes/format';
import { colors, MAX_FONT_SCALE_BODY, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { saveFailureMessage, saveNote } from './saveNote';
import { useCategories } from './useCategories';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** Short id shown in the step bar, taken from the id the note will be saved under. */
function archiveLabel(id: string): string {
  return `#${id.slice(0, 3)}-${id.slice(3, 4)}`.toUpperCase();
}

/** Second step of capture: choose a category, add tags, then save the note on this phone. */
export function FilingScreen() {
  const router = useRouter();
  const database = useDatabase();
  const { draft, setDraft } = useFilingDraft();
  const batch = useBatch();
  const { state, reload } = useCategories();

  const [noteId] = useState(() => randomUUID());
  const [now] = useState(() => new Date().toISOString());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!draft) {
    return (
      <EmptyState
        icon="error-outline"
        title="Nothing to file"
        message="Capture a page and confirm its text first."
        action={{ label: 'Go back', onPress: () => router.back() }}
      />
    );
  }

  const text = draftText(draft);
  const confidence = draftConfidence(draft);
  const badge =
    draftEngine(draft) === 'cloud'
      ? 'CLOUD TEXT'
      : confidence === null
        ? 'ON-DEVICE'
        : `CONFIDENCE: ${(confidence * 100).toFixed(1)}%`;
  const pageCount = draft.pages.length;
  const categories: Category[] = state.status === 'ready' ? state.categories : [];
  const canSave = selectedId !== null && database.status === 'ready' && !saving;
  const excerpt = text.replace(/\s+/g, ' ').trim();

  async function createCategory() {
    if (database.status !== 'ready') return;
    try {
      const created = await database.repositories.categories.create({
        name: newName,
        subtitle: newSubtitle,
      });
      reload();
      setSelectedId(created.id);
      setNewName('');
      setNewSubtitle('');
      setCreating(false);
      setCategoryError(null);
    } catch (error) {
      if (error instanceof CategoryError) {
        setCategoryError(
          error.code === 'duplicate_name'
            ? 'You already have a category with that name.'
            : 'Enter a name for the category.',
        );
      } else {
        setCategoryError('The category could not be created. Please try again.');
      }
    }
  }

  function addTag() {
    const tag = normalizeTag(tagInput);
    setTagInput('');
    if (!tag) return;
    setTags(normalizeTags([...tags, tag]));
  }

  async function save() {
    if (!draft || database.status !== 'ready' || !selectedId || saving) return;
    setSaving(true);
    setSaveError(null);
    const result = await saveNote(database.repositories, draft, {
      id: noteId,
      categoryId: selectedId,
      tags,
      pinned,
    });
    if (!result.ok) {
      setSaving(false);
      setSaveError(saveFailureMessage(result.failure));
      if (result.failure === 'unknown_category') {
        setSelectedId(null);
        reload();
      }
      return;
    }
    setDraft(null);
    batch.clear();
    router.dismissTo('/');
  }

  return (
    <SafeAreaView style={styles.root}>
      <AppHeader subtitle="Library" compact />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to edit"
              onPress={() => router.back()}
              style={styles.back}>
              <Icon name="arrow-back" size={18} color="textSecondary" />
              <Text variant="overline" color="textSecondary" style={styles.caps}>
                Back to edit
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save note"
              accessibilityState={{ disabled: !canSave }}
              disabled={!canSave}
              onPress={save}
              style={[styles.savePill, !canSave && styles.dimmed]}>
              <Icon name="check" size={18} />
              <Text variant="overline" style={styles.caps}>
                Save note
              </Text>
            </Pressable>
          </View>

          <View style={styles.stepBar}>
            <Text variant="overline" style={[styles.tiny, styles.flex]} numberOfLines={1}>
              Step 2 of 2 • Filing & Taxonomy
            </Text>
            <Text
              variant="caption"
              color="textSecondary"
              style={[styles.mono, styles.tiny]}
              numberOfLines={1}>
              {`ARCHIVE_ID ${archiveLabel(noteId)}`}
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text variant="overline" color="textSecondary" style={[styles.micro, styles.flex]}>
                Excerpt translation // confirmation
              </Text>
              <Text variant="caption" color="textSecondary" style={[styles.micro, styles.dateText]}>
                {`${formatNoteDate(now)} • ${formatNoteTime(now)}`}
              </Text>
            </View>
            <Text variant="heading" numberOfLines={3} style={styles.quote}>
              {`“${excerpt}”`}
            </Text>
            <View style={styles.cardBottom}>
              <Text variant="caption" color="textSecondary" style={styles.micro}>
                {`${countWords(text).toLocaleString()} words  •  ${text.length.toLocaleString()} chars`}
              </Text>
              <View style={styles.pill}>
                <Text variant="caption" style={styles.micro}>
                  {badge}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHead}>
            <Text variant="overline" accessibilityRole="header" style={styles.caps}>
              Select category
            </Text>
            <Text variant="overline" color="textSecondary" style={styles.caps}>
              Mandatory entry
            </Text>
          </View>

          {state.status === 'loading' ? (
            <ActivityIndicator
              color={colors.textSecondary}
              accessibilityLabel="Loading categories"
            />
          ) : state.status === 'error' ? (
            <View accessible accessibilityRole="alert" style={styles.banner}>
              <Text variant="bodySmall" color="textSecondary" style={styles.flex}>
                Your categories could not be loaded.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry loading categories"
                onPress={reload}
                style={styles.inlineAction}>
                <Text variant="bodyStrong">Retry</Text>
              </Pressable>
            </View>
          ) : (
            <View accessibilityRole="radiogroup" style={styles.list}>
              {categories.length === 0 && !creating ? (
                <Text variant="bodySmall" color="textSecondary">
                  You have no categories yet. Create your first one.
                </Text>
              ) : null}
              {categories.map((category) => {
                const selected = category.id === selectedId;
                const count = `${category.noteCount} ${category.noteCount === 1 ? 'note' : 'notes'}`;
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`${category.name}, ${count}`}
                    onPress={() => setSelectedId(category.id)}
                    style={[styles.option, selected && styles.optionSelected]}>
                    <Check checked={selected} />
                    <View style={styles.flex}>
                      <Text variant="bodyStrong" numberOfLines={2}>
                        {category.name}
                      </Text>
                      {category.subtitle ? (
                        <Text
                          variant="caption"
                          color="textSecondary"
                          numberOfLines={1}
                          style={styles.micro}>
                          {category.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="caption" style={styles.micro}>
                      {count}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {state.status === 'ready' ? (
            creating ? (
              <View style={styles.createBox}>
                <TextInput
                  accessibilityLabel="New category name"
                  value={newName}
                  onChangeText={(value) => {
                    setNewName(value);
                    setCategoryError(null);
                  }}
                  placeholder="Category name"
                  placeholderTextColor={colors.textMuted}
                  maxLength={MAX_CATEGORY_NAME_LENGTH}
                  autoFocus
                  returnKeyType="next"
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={styles.input}
                />
                <TextInput
                  accessibilityLabel="New category description"
                  value={newSubtitle}
                  onChangeText={setNewSubtitle}
                  placeholder="Short description (optional)"
                  placeholderTextColor={colors.textMuted}
                  maxLength={MAX_CATEGORY_SUBTITLE_LENGTH}
                  returnKeyType="done"
                  onSubmitEditing={createCategory}
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={styles.input}
                />
                {categoryError ? (
                  <Text variant="caption" color="danger" accessibilityRole="alert">
                    {categoryError}
                  </Text>
                ) : null}
                <View style={styles.row}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cancel"
                    onPress={() => {
                      setCreating(false);
                      setNewName('');
                      setNewSubtitle('');
                      setCategoryError(null);
                    }}
                    style={[styles.smallButton, styles.flex]}>
                    <Text variant="bodyStrong">Cancel</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Create"
                    onPress={createCategory}
                    style={[styles.smallButton, styles.smallButtonPrimary, styles.flex]}>
                    <Text variant="bodyStrong" color="onPrimary">
                      Create
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create new category"
                onPress={() => setCreating(true)}
                style={styles.createRow}>
                <Icon name="add-circle-outline" size={20} />
                <Text variant="overline" style={styles.caps}>
                  + Create new category
                </Text>
              </Pressable>
            )
          ) : null}

          <View style={styles.plate}>
            <View style={styles.plateText}>
              <View style={styles.plateTop}>
                <Text variant="overline" color="textSecondary" style={styles.caps}>
                  Archival plate 01
                </Text>
                <Icon name="menu-book" size={18} color="textSecondary" />
              </View>
              <Text variant="heading">Ink-Index Matrix</Text>
              <Text variant="caption" color="textSecondary">
                {pageCount > 1
                  ? `${pageCount} pages • Stored on this phone`
                  : 'Stored on this phone'}
              </Text>
            </View>
            <View style={styles.plateImageBox}>
              <Image
                source={{ uri: draft.pages[0]?.imageUri }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                accessibilityLabel="Scanned page"
              />
            </View>
          </View>

          <View style={styles.sectionHead}>
            <Text variant="overline" accessibilityRole="header" style={styles.caps}>
              Labels & tags
            </Text>
            <Text variant="overline" color="textSecondary" style={styles.caps}>
              {`${tags.length} applied`}
            </Text>
          </View>
          {tags.length < MAX_TAGS_PER_NOTE ? (
            <View style={styles.tagBar}>
              <Icon name="local-offer" size={18} color="textSecondary" />
              <TextInput
                accessibilityLabel="Add a tag"
                value={tagInput}
                onChangeText={setTagInput}
                onSubmitEditing={addTag}
                onBlur={addTag}
                placeholder="Add tag (press Enter)..."
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                returnKeyType="done"
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={styles.tagInput}
              />
              <Text
                variant="caption"
                color="textSecondary"
                style={[styles.micro, styles.keyHint]}
                numberOfLines={1}>
                ↵ Enter
              </Text>
            </View>
          ) : (
            <Text variant="caption" color="textSecondary">
              {`Up to ${MAX_TAGS_PER_NOTE} tags per note.`}
            </Text>
          )}
          <View style={styles.chips}>
            {tags.map((tag) => (
              <Pressable
                key={tag}
                accessibilityRole="button"
                accessibilityLabel={`Remove tag ${tag}`}
                onPress={() => setTags(tags.filter((t) => t !== tag))}
                style={styles.tagChip}>
                <Text variant="bodySmall">{`#${tag}`}</Text>
                <Icon name="close" size={16} color="textSecondary" />
              </Pressable>
            ))}
          </View>

          <Text variant="overline" accessibilityRole="header" style={styles.caps}>
            Filing preferences
          </Text>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: false }}
            accessibilityLabel="Auto-generate AI executive summary upon save"
            accessibilityHint="Not available yet"
            onPress={() => showComingSoon('AI summaries')}
            style={[styles.pref, styles.dimmed]}>
            <Check checked={false} />
            <View style={styles.flex}>
              <View style={styles.prefTitleRow}>
                <Text variant="bodyStrong" style={styles.flex}>
                  Auto-generate AI executive summary upon save
                </Text>
                <View style={styles.pill}>
                  <Text variant="overline" color="textSecondary">
                    Soon
                  </Text>
                </View>
              </View>
              <Text variant="caption" color="textSecondary">
                Synthesizes key claims and citations automatically into a summary.
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: pinned }}
            accessibilityLabel="Pin to Home Screen container"
            onPress={() => setPinned(!pinned)}
            style={styles.pref}>
            <Check checked={pinned} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">Pin to Home Screen container</Text>
              <Text variant="caption" color="textSecondary">
                Keeps this note at the top of your Notes list for quick reading.
              </Text>
            </View>
          </Pressable>

          {saveError ? (
            <Text variant="bodySmall" color="danger" accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save & Index Note"
            accessibilityState={{ disabled: !canSave, busy: saving }}
            accessibilityHint={selectedId ? undefined : 'Choose a category first'}
            disabled={!canSave}
            onPress={save}
            style={[styles.saveButton, !canSave && styles.dimmed]}>
            {saving ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <>
                <Icon name="save-alt" size={22} color="onPrimary" />
                <Text variant="bodyStrong" color="onPrimary" style={styles.saveLabel}>
                  SAVE & INDEX NOTE
                </Text>
              </>
            )}
          </Pressable>

          <View style={styles.footer}>
            <Icon name="check-circle-outline" size={16} color="textSecondary" />
            <Text variant="overline" color="textSecondary" style={styles.caps}>
              Inked archival ledger • Stored on this phone
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Round check indicator used by the category rows and the preference cards. */
function Check({ checked }: { checked: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[styles.check, checked && styles.checkOn]}>
      {checked ? <Icon name="check" size={16} color="onPrimary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, minWidth: 0 },
  caps: { textTransform: 'uppercase', letterSpacing: 1 },
  tiny: { textTransform: 'uppercase', letterSpacing: 0.4, fontSize: 10, lineHeight: 14 },
  keyHint: { flexShrink: 0 },
  micro: { textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 11, lineHeight: 15 },
  mono: { fontFamily: MONO },
  dimmed: { opacity: 0.55 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
  },
  savePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.text,
  },
  stepBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  dateText: { textAlign: 'right', flexShrink: 1 },
  quote: { lineHeight: 26 },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  pill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surfaceRaised,
  },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  list: { gap: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionSelected: { borderColor: colors.text, borderWidth: 2, backgroundColor: colors.background },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  createBox: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceInput,
    color: colors.text,
  },
  smallButton: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallButtonPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  plate: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'stretch',
  },
  plateText: {
    flex: 3,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  plateTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  plateImageBox: {
    flex: 2,
    minHeight: 110,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceInput,
    overflow: 'hidden',
  },
  tagBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  tagInput: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET - spacing.md,
    color: colors.text,
    paddingHorizontal: spacing.sm,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pref: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prefTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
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
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    minHeight: 60,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  saveLabel: { letterSpacing: 1.5 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
