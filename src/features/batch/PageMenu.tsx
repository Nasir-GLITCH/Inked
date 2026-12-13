import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

export type PageMenuProps = {
  /** 0-based index of the page the menu is for, or null when closed. */
  pageIndex: number | null;
  pageCount: number;
  onMoveEarlier: () => void;
  onMoveLater: () => void;
  onRemove: () => void;
  onClose: () => void;
};

type Item = { label: string; icon: IconName; danger?: boolean; onPress: () => void };

/**
 * Actions for one page of the batch. Moving earlier or later here is also how people who
 * cannot drag (for example with a screen reader) reorder the pages.
 */
export function PageMenu({
  pageIndex,
  pageCount,
  onMoveEarlier,
  onMoveLater,
  onRemove,
  onClose,
}: PageMenuProps) {
  const visible = pageIndex !== null;
  const items: Item[] = [];
  if (pageIndex !== null && pageIndex > 0) {
    items.push({ label: 'Move earlier', icon: 'arrow-upward', onPress: onMoveEarlier });
  }
  if (pageIndex !== null && pageIndex < pageCount - 1) {
    items.push({ label: 'Move later', icon: 'arrow-downward', onPress: onMoveLater });
  }
  items.push({ label: 'Remove page', icon: 'delete-outline', danger: true, onPress: onRemove });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close page options"
        style={styles.backdrop}
        onPress={onClose}
      />
      <View style={styles.sheet}>
        <Text variant="heading" accessibilityRole="header">
          {pageIndex === null ? '' : `Page ${pageIndex + 1}`}
        </Text>
        {items.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              item.onPress();
            }}
            style={styles.item}>
            <Icon name={item.icon} color={item.danger ? 'danger' : 'text'} />
            <Text variant="body" color={item.danger ? 'danger' : 'text'}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
  },
});
