import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import { CategoryError, MAX_CATEGORY_NAME_LENGTH, type Category } from '@/db/categoryRepository';
import { useDatabase } from '@/db/DatabaseProvider';
import type { Note } from '@/db/noteRepository';
import { formatNoteDate, noteExcerpt, noteOcrBadge } from '@/features/notes/format';
import { useNotes } from '@/features/notes/useNotes';
import { ProfileButton } from '@/features/profile/ProfileButton';
import { colors, MAX_FONT_SCALE_BODY, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { filterNotes, type LibrarySort } from './libraryFilter';

const SORT_LABEL: Record<LibrarySort, string> = {
  recent: 'Recently Scanned',
  oldest: 'Oldest First',
};

/** The archive: every note on this phone, searchable, filterable by collection. */
export function LibraryScreen() {
  const router = useRouter();
  const database = useDatabase();
  const { state, reload } = useNotes(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sort, setSort] = useState<LibrarySort>('recent');
  const [creating, setCreating] = useState(false);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);

  const notes = state.status === 'ready' ? state.notes : [];
  const categories = state.status === 'ready' ? state.categories : [];
  // A collection that no longer exists (or was filtered away) falls back to "All".
  const activeCategory = categories.some((c) => c.id === categoryId) ? categoryId : null;
  const visible = filterNotes(notes, { search, categoryId: activeCategory, sort });
  const filtering = search.trim() !== '' || activeCategory !== null;
  const folioCount = notes.length;
  const collectionCount = categories.length;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.topBar}>
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          Library Profile
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search the library"
          onPress={() => searchRef.current?.focus()}
          style={styles.iconButton}>
          <Icon name="search" size={22} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More options"
          onPress={() => showComingSoon('More library options')}
          style={styles.iconButton}>
          <Icon name="more-vert" size={22} />
        </Pressable>
        <ProfileButton />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <Text variant="title" accessibilityRole="header">
              Library & Archive
            </Text>
            <Text variant="bodySmall" color="textSecondary">
              {`${folioCount} Scanned ${folioCount === 1 ? 'Folio' : 'Folios'} · ${collectionCount} ${
                collectionCount === 1 ? 'Collection' : 'Collections'
              }`}
            </Text>
          </View>
          <Text variant="overline" color="textSecondary">
            On this phone
          </Text>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBar}>
            <Icon name="search" size={20} color="textSecondary" />
            <TextInput
              ref={searchRef}
              accessibilityLabel="Search folios, marginalia, keywords"
              value={search}
              onChangeText={setSearch}
              placeholder="Search folios, marginalia…"
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={styles.searchInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voice search. Coming soon."
              onPress={() => showComingSoon('Voice search')}
              hitSlop={8}>
              <Icon name="mic" size={20} color="textSecondary" />
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filters. Coming soon."
            onPress={() => showComingSoon('Advanced filters')}
            style={styles.filterButton}>
            <Icon name="tune" size={22} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          <Chip
            label={`All (${folioCount})`}
            selected={activeCategory === null}
            onPress={() => setCategoryId(null)}
          />
          {categories.map((category) => (
            <Chip
              key={category.id}
              label={`${category.name} (${category.noteCount})`}
              selected={activeCategory === category.id}
              onPress={() => setCategoryId(category.id)}
            />
          ))}
        </ScrollView>

        <View style={styles.sortRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sort: ${SORT_LABEL[sort]}. Press to change.`}
            onPress={() => setSort(sort === 'recent' ? 'oldest' : 'recent')}
            style={styles.sortButton}>
            <Icon name="swap-vert" size={18} />
            <Text variant="bodySmall">{SORT_LABEL[sort]}</Text>
            <Icon name="expand-more" size={18} color="textSecondary" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select notes. Coming soon."
            onPress={() => showComingSoon('Selecting several notes')}
            style={styles.selectButton}>
            <Text variant="bodySmall">Select</Text>
          </Pressable>
          <View style={styles.flex} />
          <View style={styles.viewToggle}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Grid view. Coming soon."
              onPress={() => showComingSoon('Grid view')}
              style={styles.viewButton}>
              <Icon name="grid-view" size={18} color="textSecondary" />
            </Pressable>
            <View
              accessible
              accessibilityLabel="List view, selected"
              style={[styles.viewButton, styles.viewButtonOn]}>
              <Icon name="view-agenda" size={18} />
            </View>
          </View>
        </View>

        {state.status === 'loading' ? (
          <EmptyState icon="hourglass-empty" title="Opening your library…" message="One moment." />
        ) : state.status === 'error' ? (
          <EmptyState
            icon="error-outline"
            title="Could not open your library"
            message="Your notes are stored on this phone. Try again."
            action={{ label: 'Retry', onPress: reload }}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={filtering ? 'search-off' : 'folder-open'}
            title={filtering ? 'No folios match' : 'Your library is empty'}
            message={
              filtering
                ? 'Try different words or another collection.'
                : 'Scan a page and file it, and it will be archived here.'
            }
            action={
              filtering
                ? {
                    label: 'Clear search',
                    onPress: () => {
                      setSearch('');
                      setCategoryId(null);
                    },
                  }
                : { label: 'Scan a page', onPress: () => router.navigate('/capture') }
            }
          />
        ) : (
          <View style={styles.list}>
            {visible.map((note, index) => (
              <FolioCard
                key={note.id}
                note={note}
                hero={index === 0}
                onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.dockWrap} pointerEvents="box-none">
        <View style={styles.dock}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New collection"
            onPress={() => setCreating(true)}
            style={styles.dockPrimary}>
            <Icon name="add" size={20} color="onPrimary" />
            <Text variant="bodyStrong" color="onPrimary">
              New Collection
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Import PDF or ZIP. Coming soon."
            onPress={() => showComingSoon('Importing a PDF or ZIP')}
            style={styles.dockSecondary}>
            <Icon name="file-upload" size={20} />
            <Text variant="bodyStrong">Import PDF/ZIP</Text>
          </Pressable>
        </View>
      </View>

      <NewCollectionSheet
        visible={creating}
        existing={categories}
        onClose={() => setCreating(false)}
        onCreate={async (name) => {
          if (database.status !== 'ready') return 'The library is not ready yet.';
          try {
            await database.repositories.categories.create({ name });
            reload();
            return null;
          } catch (error) {
            if (error instanceof CategoryError) {
              return error.code === 'duplicate_name'
                ? 'You already have a collection with that name.'
                : 'Enter a name for the collection.';
            }
            return 'The collection could not be created. Please try again.';
          }
        }}
      />
    </SafeAreaView>
  );
}

function Chip({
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
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}>
      <Text variant="bodySmall" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </Text>
    </Pressable>
  );
}

function FolioCard({ note, hero, onPress }: { note: Note; hero: boolean; onPress: () => void }) {
  const excerpt = noteExcerpt(note, 110) || note.body.replace(/\s+/g, ' ').slice(0, 110);
  const pageCount = Math.max(note.pages.length, note.imageUri ? 1 : 0);
  const cover = note.imageUri;
  const firstTag = note.tags[0];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${note.title}, ${note.categoryName}`}
      onPress={onPress}
      style={styles.card}>
      {hero && cover ? (
        <View style={styles.hero}>
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
          {note.pinned ? (
            <View style={styles.pin} accessible accessibilityLabel="Pinned">
              <Icon name="bookmark" size={18} />
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={styles.cardBody}>
        <View style={styles.tagRow}>
          <View style={styles.categoryPill}>
            <Text variant="caption" numberOfLines={1}>
              {note.categoryName}
            </Text>
          </View>
          {firstTag ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.flex}>
              {`#${firstTag}`}
            </Text>
          ) : (
            <View style={styles.flex} />
          )}
          {note.pinned && !(hero && cover) ? <Icon name="bookmark" size={16} /> : null}
        </View>
        <View style={styles.cardMain}>
          <View style={styles.flex}>
            <Text variant="heading" numberOfLines={2}>
              {note.title}
            </Text>
            {excerpt ? (
              <Text variant="bodySmall" color="textSecondary" numberOfLines={2}>
                {`“${excerpt}”`}
              </Text>
            ) : null}
          </View>
          {!hero && cover ? (
            <Image source={{ uri: cover }} style={styles.thumb} contentFit="cover" />
          ) : null}
        </View>
        <View style={styles.cardFooter}>
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            {`${formatNoteDate(note.createdAt)}${
              pageCount > 0 ? ` · ${pageCount} ${pageCount === 1 ? 'Page' : 'Pages'}` : ''
            }`}
          </Text>
          <View style={styles.badge}>
            {note.engine === 'on_device' ? <View style={styles.badgeDot} /> : null}
            <Text variant="caption">{noteOcrBadge(note)}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function NewCollectionSheet({
  visible,
  existing,
  onClose,
  onCreate,
}: {
  visible: boolean;
  existing: readonly Category[];
  onClose: () => void;
  /** Resolves to an error message, or null on success. */
  onCreate: (name: string) => Promise<string | null>;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function close() {
    setName('');
    setError(null);
    onClose();
  }

  async function submit() {
    if (saving) return;
    setSaving(true);
    const problem = await onCreate(name);
    setSaving(false);
    if (problem) {
      setError(problem);
      return;
    }
    close();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close new collection"
          style={styles.backdrop}
          onPress={close}
        />
        <View style={styles.sheet}>
          <Text variant="heading" accessibilityRole="header">
            New Collection
          </Text>
          <TextInput
            accessibilityLabel="Collection name"
            value={name}
            onChangeText={(value) => {
              setName(value);
              setError(null);
            }}
            onSubmitEditing={submit}
            placeholder={`Name (you have ${existing.length})`}
            placeholderTextColor={colors.textMuted}
            maxLength={MAX_CATEGORY_NAME_LENGTH}
            autoFocus
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={styles.sheetInput}
          />
          {error ? (
            <Text variant="bodySmall" color="danger" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create collection"
            disabled={saving}
            onPress={submit}
            style={[styles.sheetButton, saving && styles.dim]}>
            <Text variant="bodyStrong" color="onPrimary">
              Create
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  dim: { opacity: 0.5 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 140 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  searchRow: { flexDirection: 'row', gap: spacing.md },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 14,
    paddingVertical: spacing.sm,
  },
  filterButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: {
    minHeight: MIN_TOUCH_TARGET - spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET - spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  selectButton: { minHeight: MIN_TOUCH_TARGET - spacing.sm, justifyContent: 'center' },
  viewToggle: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  viewButton: {
    width: 40,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewButtonOn: { backgroundColor: colors.surfaceRaised },
  list: { gap: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radii.xl, overflow: 'hidden' },
  hero: { height: 180, backgroundColor: colors.surfaceInput },
  pin: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  cardBody: { padding: spacing.lg, gap: spacing.md },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  categoryPill: {
    flexShrink: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  cardMain: { flexDirection: 'row', gap: spacing.md },
  thumb: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surfaceInput },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text },
  dockWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.lg,
    alignItems: 'center',
  },
  dock: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dockPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  dockSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sheetInput: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceInput,
    color: colors.text,
    fontSize: 16,
  },
  sheetButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
});
