import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import type { Category } from '@/db/categoryRepository';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

export type NotebookPickerProps = {
  visible: boolean;
  categories: readonly Category[];
  total: number;
  /** null = all notes. */
  selectedId: string | null;
  onSelect: (categoryId: string | null) => void;
  onClose: () => void;
};

/** Bottom list for choosing which notebook (category) the reader shows. */
export function NotebookPicker({
  visible,
  categories,
  total,
  selectedId,
  onSelect,
  onClose,
}: NotebookPickerProps) {
  const options = [
    { id: null, name: 'All Notes', count: total },
    ...categories
      .filter((c) => c.noteCount > 0)
      .map((c) => ({ id: c.id, name: c.name, count: c.noteCount })),
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close notebook list"
        style={styles.backdrop}
        onPress={onClose}
      />
      <View style={styles.sheet}>
        <Text variant="heading" accessibilityRole="header">
          Choose a notebook
        </Text>
        <ScrollView>
          {options.map((option) => {
            const selected = option.id === selectedId;
            return (
              <Pressable
                key={option.id ?? 'all'}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`${option.name}, ${option.count} notes`}
                onPress={() => {
                  onSelect(option.id);
                  onClose();
                }}
                style={styles.option}>
                <Icon
                  name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
                  color={selected ? 'text' : 'textMuted'}
                />
                <Text variant="body" style={styles.name} numberOfLines={1}>
                  {option.name}
                </Text>
                <Text variant="caption" color="textSecondary">
                  {option.count}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    maxHeight: '60%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
  },
  name: { flex: 1 },
});
