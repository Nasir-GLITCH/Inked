import { useCallback, useEffect, useState } from 'react';
import {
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

import { AppHeader } from '@/components/layout/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useDatabase } from '@/db/DatabaseProvider';
import {
  MAX_STICKY_LENGTH,
  StickyError,
  type Sticky,
  type StickyKind,
} from '@/db/stickyRepository';
import { colors, MAX_FONT_SCALE_BODY, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { filterStickies, timeAgo, type StickyFilter } from './stickyFilter';

const FILTERS: { value: StickyFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'note', label: 'Notes' },
  { value: 'todo', label: 'To-dos' },
];

type Loaded = { status: 'loading' } | { status: 'ready'; stickies: Sticky[] } | { status: 'error' };

/** Quick jottings and to-dos, kept on this phone. */
export function StickyScreen() {
  const database = useDatabase();
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState<StickyFilter>('all');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [kind, setKind] = useState<StickyKind>('note');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (database.status !== 'ready') return;
    let active = true;
    database.repositories.stickies
      .list()
      .then((stickies) => {
        if (active) setLoaded({ status: 'ready', stickies });
      })
      .catch(() => {
        if (active) setLoaded({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [database, version]);

  const state: Loaded = database.status === 'error' ? { status: 'error' } : loaded;
  const stickies = state.status === 'ready' ? state.stickies : [];
  const visible = filterStickies(stickies, { filter, search });
  const counts = {
    all: stickies.length,
    note: stickies.filter((s) => s.kind === 'note').length,
    todo: stickies.filter((s) => s.kind === 'todo').length,
  };

  async function pin() {
    if (database.status !== 'ready' || saving) return;
    setSaving(true);
    setError(null);
    try {
      await database.repositories.stickies.create({ body: draft, kind });
      setDraft('');
      reload();
    } catch (failure) {
      if (failure instanceof StickyError) {
        setError(
          failure.code === 'empty'
            ? 'Write something to pin first.'
            : `Keep it under ${MAX_STICKY_LENGTH} characters.`,
        );
      } else {
        setError('The sticky could not be saved. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleDone(sticky: Sticky) {
    if (database.status !== 'ready') return;
    try {
      await database.repositories.stickies.setDone(sticky.id, !sticky.done);
    } finally {
      reload();
    }
  }

  function confirmRemove(sticky: Sticky) {
    Alert.alert('Delete this sticky?', 'It will be removed from this phone.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (database.status !== 'ready') return;
          try {
            await database.repositories.stickies.remove(sticky.id);
          } finally {
            reload();
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <AppHeader subtitle="Sticky Notes" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View>
            <Text variant="display" accessibilityRole="header">
              Sticky Notes
            </Text>
            <Text variant="bodySmall" color="textSecondary">
              Quick snippets, saved lines & micro-jottings.
            </Text>
          </View>

          <View style={styles.searchBar}>
            <Icon name="search" size={20} color="textSecondary" />
            <TextInput
              accessibilityLabel="Filter snippets or search notes"
              value={search}
              onChangeText={setSearch}
              placeholder="Filter snippets or search notes..."
              placeholderTextColor={colors.textMuted}
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={styles.searchInput}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}>
            {FILTERS.map((item) => {
              const selected = filter === item.value;
              const label = `${item.label} (${counts[item.value]})`;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={label}
                  onPress={() => setFilter(item.value)}
                  style={[styles.chip, selected && styles.chipOn]}>
                  <Text variant="bodySmall" color={selected ? 'onPrimary' : 'text'}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.metaRow}>
            <View style={styles.metaLeft}>
              <View style={styles.dot} />
              <Text variant="overline" color="textSecondary">
                {`${visible.length} displayed`}
              </Text>
            </View>
            <Text variant="caption" color="textSecondary">
              Arranged by recency
            </Text>
          </View>

          {state.status === 'loading' ? (
            <EmptyState
              icon="hourglass-empty"
              title="Opening your stickies…"
              message="One moment."
            />
          ) : state.status === 'error' ? (
            <EmptyState
              icon="error-outline"
              title="Could not open your stickies"
              message="They are stored on this phone. Try again."
              action={{ label: 'Retry', onPress: reload }}
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon="sticky-note-2"
              title={stickies.length === 0 ? 'No sticky notes yet' : 'Nothing matches'}
              message={
                stickies.length === 0
                  ? 'Jot something down below and pin it here.'
                  : 'Try other words or another filter.'
              }
            />
          ) : (
            visible.map((sticky) => (
              <StickyCard
                key={sticky.id}
                sticky={sticky}
                onToggleDone={() => void toggleDone(sticky)}
                onRemove={() => confirmRemove(sticky)}
              />
            ))
          )}
        </ScrollView>

        <View style={styles.composerWrap}>
          {error ? (
            <Text variant="bodySmall" color="danger" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View style={styles.composer}>
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel="Pin as a to-do"
              accessibilityState={{ checked: kind === 'todo' }}
              onPress={() => setKind(kind === 'todo' ? 'note' : 'todo')}
              style={styles.kindButton}>
              <Icon
                name={kind === 'todo' ? 'check-box' : 'edit-note'}
                size={22}
                color={kind === 'todo' ? 'text' : 'textSecondary'}
              />
            </Pressable>
            <TextInput
              accessibilityLabel="New sticky"
              value={draft}
              onChangeText={(value) => {
                setDraft(value);
                setError(null);
              }}
              onSubmitEditing={pin}
              placeholder={
                kind === 'todo' ? 'Add a quick to-do...' : 'Scribble a new quick jotting...'
              }
              placeholderTextColor={colors.textMuted}
              maxLength={MAX_STICKY_LENGTH}
              returnKeyType="done"
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={styles.composerInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Pin"
              disabled={saving}
              onPress={pin}
              style={[styles.pinButton, saving && styles.dim]}>
              <Text variant="bodyStrong" color="onPrimary">
                Pin
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StickyCard({
  sticky,
  onToggleDone,
  onRemove,
}: {
  sticky: Sticky;
  onToggleDone: () => void;
  onRemove: () => void;
}) {
  const isTodo = sticky.kind === 'todo';
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.tag}>
          <Text variant="overline" color="onPrimary">
            {isTodo ? '#TODO' : '#NOTE'}
          </Text>
        </View>
        <View style={styles.flex} />
        <Icon name="schedule" size={14} color="textSecondary" />
        <Text variant="caption" color="textSecondary">
          {timeAgo(sticky.createdAt)}
        </Text>
      </View>

      {isTodo ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: sticky.done }}
          accessibilityLabel={sticky.body}
          onPress={onToggleDone}
          style={styles.todoRow}>
          <Icon
            name={sticky.done ? 'check-box' : 'check-box-outline-blank'}
            size={22}
            color={sticky.done ? 'textSecondary' : 'text'}
          />
          <Text
            variant="body"
            color={sticky.done ? 'textMuted' : 'text'}
            style={[styles.flex, sticky.done && styles.struck]}>
            {sticky.body}
          </Text>
        </Pressable>
      ) : (
        <Text variant="body" selectable>
          {sticky.body}
        </Text>
      )}

      <View style={styles.cardBottom}>
        {isTodo ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={sticky.done ? 'Mark not done' : 'Mark done'}
            onPress={onToggleDone}
            style={styles.doneButton}>
            <Text variant="bodySmall">{sticky.done ? 'Undo' : 'Mark Done'}</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete sticky"
          onPress={onRemove}
          hitSlop={8}
          style={styles.roundAction}>
          <Icon name="delete-outline" size={18} color="textSecondary" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  dim: { opacity: 0.5 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 15,
    paddingVertical: spacing.sm,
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
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  tag: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginRight: spacing.sm,
  },
  todoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  struck: { textDecorationLine: 'line-through' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  doneButton: {
    minHeight: MIN_TOUCH_TARGET - spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  roundAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  composerWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.xs },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kindButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInput: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 15,
    paddingVertical: spacing.sm,
  },
  pinButton: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
});
