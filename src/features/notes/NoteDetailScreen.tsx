import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import { useDatabase } from '@/db/DatabaseProvider';
import type { Note } from '@/db/noteRepository';
import { colors, spacing } from '@/theme';

import { deleteNote } from './deleteNote';
import { NoteReaderCard } from './NoteReaderCard';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; note: Note }
  | { status: 'missing' }
  | { status: 'error' };

/** One saved note opened on its own, in the same reading card the Notes tab uses. */
export function NoteDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const database = useDatabase();
  const [loaded, setLoaded] = useState<LoadState>({ status: 'loading' });
  const [deleteFailed, setDeleteFailed] = useState(false);

  useEffect(() => {
    if (database.status !== 'ready') return;
    let active = true;
    database.repositories.notes
      .get(id)
      .then((note) => {
        if (active) setLoaded(note ? { status: 'ready', note } : { status: 'missing' });
      })
      .catch(() => {
        if (active) setLoaded({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [database, id]);

  const state: LoadState = database.status === 'error' ? { status: 'error' } : loaded;

  async function remove(note: Note) {
    if (database.status !== 'ready') return;
    setDeleteFailed(false);
    if (await deleteNote(database.repositories, note)) {
      router.back();
    } else {
      setDeleteFailed(true);
    }
  }

  if (state.status === 'missing' || state.status === 'error') {
    return (
      <EmptyState
        icon="error-outline"
        title={state.status === 'missing' ? 'Note not found' : 'Note could not be opened'}
        message={
          state.status === 'missing'
            ? 'It may have been deleted.'
            : 'Something went wrong while opening this note.'
        }
        action={{ label: 'Go back', onPress: () => router.back() }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <BackHeader title="Note" subtitle={state.status === 'ready' ? state.note.categoryName : ''} />
      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textSecondary} accessibilityLabel="Loading note" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <NoteReaderCard note={state.note} onDelete={() => void remove(state.note)} />
          {deleteFailed ? (
            <Text variant="bodySmall" color="danger" accessibilityRole="alert">
              The note could not be deleted. Please try again.
            </Text>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
});
