import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/layout/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import { useDatabase } from '@/db/DatabaseProvider';
import { colors, MAX_FONT_SCALE_UI, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { deleteNote } from './deleteNote';
import { NotebookPicker } from './NotebookPicker';
import { NoteReaderCard } from './NoteReaderCard';
import { useNotes } from './useNotes';

/** The Notes tab: a reader for saved notes, filtered by notebook (category). */
export function NotesScreen() {
  const router = useRouter();
  const database = useDatabase();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { state, reload } = useNotes(categoryId);

  const total =
    state.status === 'ready' ? state.categories.reduce((sum, c) => sum + c.noteCount, 0) : 0;

  function chooseCategory(next: string | null) {
    setCategoryId(next);
    setIndex(0);
  }

  function goTo(next: number) {
    setIndex(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <AppHeader subtitle="Knowledge & Synthesis" />
      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textSecondary} accessibilityLabel="Loading notes" />
        </View>
      ) : state.status === 'error' ? (
        <EmptyState
          icon="error-outline"
          title="Notes could not be loaded"
          message="Something went wrong while opening your notes on this phone."
          action={{ label: 'Try again', onPress: reload }}
        />
      ) : total === 0 ? (
        <EmptyState
          icon="description"
          title="No notes yet"
          message="Scan a page to create your first note. It will appear here once it has been transcribed."
          action={{ label: 'Scan a page', onPress: () => router.navigate('/capture') }}
        />
      ) : (
        <>
          <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
            <View style={styles.notebookRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose notebook"
                onPress={() => setPickerOpen(true)}
                style={styles.notebook}>
                <Text variant="bodyStrong" numberOfLines={1} style={styles.notebookName}>
                  {`Notebook: ${state.categories.find((c) => c.id === categoryId)?.name ?? 'All Notes'}`}
                </Text>
                <View style={styles.count}>
                  <Text variant="caption" color="textSecondary">
                    {`${state.notes.length} docs`}
                  </Text>
                </View>
                <Icon name="expand-more" color="textSecondary" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change layout"
                accessibilityHint="Not available yet"
                onPress={() => showComingSoon('Changing the layout')}
                style={styles.round}>
                <Icon name="grid-view" color="textSecondary" size={20} />
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
              accessibilityRole="tablist">
              <FilterChip
                label={`All (${total})`}
                selected={categoryId === null}
                onPress={() => chooseCategory(null)}
              />
              {state.categories
                .filter((category) => category.noteCount > 0)
                .map((category) => (
                  <FilterChip
                    key={category.id}
                    label={`${category.name} (${category.noteCount})`}
                    selected={categoryId === category.id}
                    onPress={() => chooseCategory(category.id)}
                  />
                ))}
            </ScrollView>

            {state.notes.length > 0 ? (
              <NoteReaderCard
                note={state.notes[Math.min(index, state.notes.length - 1)]}
                position={{
                  index: Math.min(index, state.notes.length - 1),
                  total: state.notes.length,
                  onPrev: () => goTo(Math.max(0, index - 1)),
                  onNext: () => goTo(Math.min(state.notes.length - 1, index + 1)),
                }}
                onDelete={async () => {
                  if (database.status !== 'ready') return;
                  const note = state.notes[Math.min(index, state.notes.length - 1)];
                  if (await deleteNote(database.repositories, note)) reload();
                }}
              />
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open the scanner"
              onPress={() => router.navigate('/capture')}
              style={styles.scanner}>
              <View style={styles.scannerIcon}>
                <Icon name="document-scanner" size={20} />
              </View>
              <View style={styles.flex}>
                <Text variant="overline">Scanner</Text>
                <Text variant="caption" color="textSecondary">
                  Scan or import a page to add a note
                </Text>
              </View>
            </Pressable>
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan or capture"
            onPress={() => router.navigate('/capture')}
            style={styles.fab}>
            <Icon name="photo-camera" color="onPrimary" />
            <Text variant="overline" color="onPrimary">
              Scan / Capture
            </Text>
          </Pressable>

          <NotebookPicker
            visible={pickerOpen}
            categories={state.categories}
            total={total}
            selectedId={categoryId}
            onSelect={chooseCategory}
            onClose={() => setPickerOpen(false)}
          />
        </>
      )}
    </SafeAreaView>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}>
      <Text
        variant="bodySmall"
        color={selected ? 'onPrimary' : 'text'}
        maxFontSizeMultiplier={MAX_FONT_SCALE_UI}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 120 },
  notebookRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  notebook: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
  },
  notebookName: { flexShrink: 1 },
  count: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  round: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { gap: spacing.sm },
  chip: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  scanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  scannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
});
