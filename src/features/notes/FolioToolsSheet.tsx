import { useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import type { Note } from '@/db/noteRepository';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { noteToMarkdown } from './noteMarkdown';

export type FolioToolsSheetProps = {
  visible: boolean;
  note: Note;
  onClose: () => void;
};

type Tab = 'synthesis' | 'format';

/**
 * "Folio Intelligence & Tools" for one note. Export as Markdown works through the system
 * share sheet; the AI, typography, PDF and Kindle tools are not built yet and say so.
 */
export function FolioToolsSheet({ visible, note, onClose }: FolioToolsSheetProps) {
  const [tab, setTab] = useState<Tab>('synthesis');
  const [problem, setProblem] = useState<string | null>(null);

  async function exportMarkdown() {
    setProblem(null);
    try {
      await Share.share({ title: note.title, message: noteToMarkdown(note) });
    } catch {
      setProblem('The note could not be shared. Please try again.');
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close folio tools"
        style={styles.backdrop}
        onPress={onClose}
      />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Icon name="psychology" size={22} />
          <View style={styles.flex}>
            <Text variant="heading" accessibilityRole="header">
              Folio Intelligence & Tools
            </Text>
            <Text variant="caption" color="textSecondary">
              AI Synthesis • Export • Typography
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            style={styles.close}>
            <Icon name="close" size={20} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.tabs} accessibilityRole="tablist">
            <TabButton
              label="AI Synthesis"
              icon="auto-awesome"
              selected={tab === 'synthesis'}
              onPress={() => setTab('synthesis')}
            />
            <TabButton
              label="Format & Typography"
              icon="text-fields"
              selected={tab === 'format'}
              onPress={() => setTab('format')}
            />
          </View>

          <View style={styles.panel}>
            <View style={styles.soon}>
              <Text variant="overline" color="textSecondary">
                Soon
              </Text>
            </View>
            <Text variant="bodyStrong">
              {tab === 'synthesis' ? 'Executive synthesis' : 'Format & typography'}
            </Text>
            <Text variant="bodySmall" color="textSecondary">
              {tab === 'synthesis'
                ? 'Short AI summaries and key points for this note will appear here in a later update.'
                : 'Choose reading fonts, spacing and ligature handling in a later update.'}
            </Text>
          </View>

          <Text variant="overline" color="textSecondary" style={styles.sectionLabel}>
            Quick export & engine ops
          </Text>
          <View style={styles.grid}>
            <Tool
              icon="description"
              title="Markdown (.md)"
              detail="Share with front matter"
              onPress={() => void exportMarkdown()}
            />
            <Tool
              icon="picture-as-pdf"
              title="Searchable PDF"
              detail="Soon"
              soon
              onPress={() => showComingSoon('Searchable PDF export')}
            />
            <Tool
              icon="menu-book"
              title="Send to e-reader"
              detail="Soon"
              soon
              onPress={() => showComingSoon('Sending to an e-reader')}
            />
            <Tool
              icon="autorenew"
              title="Regenerate AI"
              detail="Soon"
              soon
              onPress={() => showComingSoon('Regenerating AI insights')}
            />
          </View>

          {problem ? (
            <View accessible accessibilityRole="alert" style={styles.alert}>
              <Text variant="bodySmall" color="danger">
                {problem}
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Done"
            onPress={onClose}
            style={styles.done}>
            <Icon name="check-circle-outline" size={20} color="onPrimary" />
            <Text variant="bodyStrong" color="onPrimary">
              Done
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

function TabButton({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.tab, selected && styles.tabOn]}>
      <Icon name={icon} size={16} color={selected ? 'onPrimary' : 'text'} />
      <Text variant="bodySmall" color={selected ? 'onPrimary' : 'text'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Tool({
  icon,
  title,
  detail,
  soon,
  onPress,
}: {
  icon: IconName;
  title: string;
  detail: string;
  soon?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={soon ? `${title}. Coming soon.` : title}
      onPress={onPress}
      style={styles.tool}>
      <View style={styles.toolIcon}>
        <Icon name={icon} size={18} color={soon ? 'textSecondary' : 'text'} />
      </View>
      <Text variant="bodyStrong" color={soon ? 'textSecondary' : 'text'}>
        {title}
      </Text>
      <Text variant="caption" color="textSecondary">
        {detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingTop: spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  close: {
    width: MIN_TOUCH_TARGET - spacing.sm,
    height: MIN_TOUCH_TARGET - spacing.sm,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  body: { padding: spacing.lg, paddingTop: 0, gap: spacing.lg },
  tabs: { flexDirection: 'row', gap: spacing.sm },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  tabOn: { backgroundColor: colors.primary },
  panel: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
  },
  soon: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
  },
  sectionLabel: { marginTop: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tool: {
    width: '47.5%',
    flexGrow: 1,
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceRaised,
  },
  toolIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    marginBottom: spacing.xs,
  },
  alert: { backgroundColor: colors.dangerSurface, borderRadius: radii.md, padding: spacing.md },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    marginBottom: spacing.lg,
  },
});
