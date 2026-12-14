import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import type { Note } from '@/db/noteRepository';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { FolioToolsSheet } from './FolioToolsSheet';
import { formatNoteDate, formatNoteTime, noteOcrBadge } from './format';

export type ReaderPosition = {
  /** 0-based index of this note in the list being read. */
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
};

export type NoteReaderCardProps = {
  note: Note;
  /** Omit to hide the Prev/Next controls (a single note opened on its own). */
  position?: ReaderPosition;
  onDelete: () => void;
};

/** One note laid out as a reading card, as in the Notes design. */
export function NoteReaderCard({ note, position, onDelete }: NoteReaderCardProps) {
  const [toolsOpen, setToolsOpen] = useState(false);

  function openMenu() {
    Alert.alert(note.title, undefined, [
      { text: 'Folio tools', onPress: () => setToolsOpen(true) },
      { text: 'Delete note', style: 'destructive', onPress: confirmDelete },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function confirmDelete() {
    Alert.alert('Delete this note?', 'The text and page image will be removed from this phone.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]);
  }

  const scanned = [
    formatNoteDate(note.createdAt),
    `Scanned ${formatNoteTime(note.createdAt)}`,
    ...(note.tags.length > 0 ? [note.tags.map((tag) => `#${tag}`).join(' ')] : []),
  ];
  const hasPrev = position !== undefined && position.index > 0;
  const hasNext = position !== undefined && position.index < position.total - 1;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.topRow}>
          <View style={[styles.pill, styles.categoryPill]}>
            <Text variant="overline" numberOfLines={2}>
              {note.categoryName}
            </Text>
          </View>
          <View style={styles.pill}>
            <View style={styles.dot} />
            <Text variant="caption">{noteOcrBadge(note)}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More actions"
            onPress={openMenu}
            style={styles.more}>
            <Icon name="more-horiz" color="textSecondary" />
          </Pressable>
        </View>
        <Text variant="title" accessibilityRole="header" style={styles.title}>
          {note.title}
        </Text>
        <Text variant="caption" color="textSecondary">
          {scanned.join('  •  ')}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.folioRow}>
          <Text variant="overline" color="textSecondary">
            {`${position ? `Note ${String(position.index + 1).padStart(2, '0')}` : 'Note'}${
              note.pages.length > 1 ? `  •  ${note.pages.length} pages` : ''
            }`}
          </Text>
          {note.memo ? (
            <Text variant="overline" color="textSecondary" numberOfLines={1} style={styles.memo}>
              {note.memo}
            </Text>
          ) : null}
        </View>

        <Text variant="body" selectable style={styles.text}>
          {note.body}
        </Text>

        <View style={styles.synthesis} accessibilityLabel="AI synthesis, coming soon">
          <View style={styles.synthesisHead}>
            <View style={styles.synthesisIcon}>
              <Icon name="auto-awesome" size={16} color="onPrimary" />
            </View>
            <Text variant="overline" style={styles.flex}>
              AI • Synthesis
            </Text>
            <View style={styles.pill}>
              <Text variant="overline" color="textSecondary">
                Soon
              </Text>
            </View>
          </View>
          <Text variant="bodySmall" color="textSecondary" style={styles.italic}>
            AI insights for this note will appear here in a later update.
          </Text>
          <View style={styles.synthesisActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy insight"
              accessibilityHint="Not available yet"
              onPress={() => showComingSoon('Copying AI insights')}
              style={styles.ghostButton}>
              <Icon name="content-copy" size={18} color="textSecondary" />
              <Text variant="bodySmall" color="textSecondary">
                Copy
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save insight as sticky note"
              accessibilityHint="Not available yet"
              onPress={() => showComingSoon('Saving to Sticky notes')}
              style={styles.solidButton}>
              <Icon name="push-pin" size={18} color="onPrimary" />
              <Text variant="bodySmall" color="onPrimary">
                Save Sticky
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {position ? (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous note"
            accessibilityState={{ disabled: !hasPrev }}
            disabled={!hasPrev}
            onPress={position.onPrev}
            style={[styles.pageButton, !hasPrev && styles.disabled]}>
            <Icon name="arrow-back" size={16} color={hasPrev ? 'text' : 'textMuted'} />
            <Text variant="bodySmall" color={hasPrev ? 'text' : 'textMuted'}>
              Prev
            </Text>
          </Pressable>
          <View style={styles.centered}>
            <Text variant="bodyStrong">{`Note ${position.index + 1} of ${position.total}`}</Text>
            <Text variant="caption" color="textSecondary">
              {`${note.wordCount} words • ${note.tags.length} ${note.tags.length === 1 ? 'tag' : 'tags'}`}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next note"
            accessibilityState={{ disabled: !hasNext }}
            disabled={!hasNext}
            onPress={position.onNext}
            style={[styles.pageButton, !hasNext && styles.disabled]}>
            <Text variant="bodySmall" color={hasNext ? 'text' : 'textMuted'}>
              Next
            </Text>
            <Icon name="arrow-forward" size={16} color={hasNext ? 'text' : 'textMuted'} />
          </Pressable>
        </View>
      ) : null}
      <FolioToolsSheet visible={toolsOpen} note={note} onClose={() => setToolsOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  head: { padding: spacing.lg, gap: spacing.md },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceRaised,
  },
  categoryPill: { flex: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text },
  more: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 26, lineHeight: 32 },
  body: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  folioRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  memo: { flexShrink: 1 },
  text: { fontSize: 17, lineHeight: 28 },
  synthesis: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  synthesisHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  synthesisIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  italic: { fontStyle: 'italic' },
  synthesisActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  ghostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  solidButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  centered: { alignItems: 'center', flexShrink: 1 },
  pageButton: {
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
  disabled: { opacity: 0.5 },
});
